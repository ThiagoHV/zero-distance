import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as V3 from "../js/weapons/knives/KnifeAnimationsV3.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(here, "..");
const V3_ROOT = path.join(SRC, "assets", "knives", "v3");

function readGlbJson(file) {
  const data = fs.readFileSync(file);
  assert.equal(data.toString("ascii", 0, 4), "glTF", file + " is not a GLB");
  let offset = 12;
  while (offset + 8 <= data.length) {
    const length = data.readUInt32LE(offset);
    const type = data.readUInt32LE(offset + 4);
    offset += 8;
    if (type === 0x4e4f534a) {
      return JSON.parse(data.subarray(offset, offset + length).toString("utf8").replace(/\0+$/, ""));
    }
    offset += length;
  }
  throw new Error("GLB JSON chunk missing: " + file);
}

const modelNames = ["karambit", "talon", "butterfly", "tactical", "cord", "kukri", "canis", "falchion"];
const audioNames = [
  "knife-deploy", "knife-hit", "knife-stab", "knife-swing1", "knife-swing2", "knife-wall",
  "butterfly-draw", "butterfly-look1-a", "butterfly-look1-b",
  "butterfly-look2-a", "butterfly-look2-b", "butterfly-look3-a", "butterfly-look3-b",
];
const rareNames = ["draw2_butterfly", "draw2_kukri", "draw2_canis"];

const requirements = {
  karambit: {
    base: "karambit",
    secondary: ["talon"],
    draws: ["draw_karambit", "draw_talon"],
    inspects: ["lookat01_karambit", "lookat01_talon", "lookat02_talon"],
    attacks: [
      "light_miss1_karambit", "light_miss2_karambit", "light_hit1_karambit", "light_hit2_karambit", "heavy_miss1_karambit", "heavy_hit1_karambit",
      "light_miss1_talon", "light_miss2_talon", "light_hit1_talon", "light_hit2_talon", "heavy_miss1_talon", "heavy_hit1_talon",
    ],
  },
  butterfly: {
    base: "butterfly",
    secondary: [],
    draws: ["draw_butterfly", "draw2_butterfly"],
    inspects: ["lookat01_butterfly", "lookat02_butterfly", "lookat03_butterfly"],
    attacks: ["light_miss1_butterfly", "light_miss2_butterfly", "light_hit1_butterfly", "light_hit2_butterfly", "heavy_miss1_butterfly", "heavy_hit1_butterfly"],
  },
  tanto: {
    base: "tactical",
    secondary: ["cord"],
    draws: ["draw_tactical"],
    inspects: ["lookat01_cord", "lookat02_cord"],
    attacks: ["light_miss1_cord", "light_miss2_cord", "light_hit1_cord", "light_hit2_cord", "heavy_miss1_cord", "heavy_hit1_cord"],
  },
  tactical: {
    base: "kukri",
    secondary: ["canis", "falchion"],
    draws: ["draw_kukri", "draw2_kukri", "draw2_canis"],
    inspects: ["lookat01_falchion", "lookat02_falchion"],
    attacks: ["light_miss1_falchion", "light_miss2_falchion", "light_hit1_falchion", "light_hit2_falchion", "heavy_miss1_falchion", "heavy_hit1_falchion"],
  },
};

const models = Object.fromEntries(modelNames.map((name) => {
  const json = readGlbJson(path.join(V3_ROOT, "models", name + ".glb"));
  return [name, {
    json,
    clips: new Set((json.animations || []).map((a) => String(a.name || "").split("/").pop())),
    nodes: new Set((json.nodes || []).map((n) => n.name).filter(Boolean)),
  }];
}));

const rareDocs = Object.fromEntries(rareNames.map((name) => [
  name,
  JSON.parse(fs.readFileSync(path.join(V3_ROOT, "rare", name + ".json"), "utf8")),
]));

function sourceFor(req, clip) {
  if (rareDocs[clip]) return "rare";
  for (const family of [req.base, ...req.secondary]) {
    if (models[family].clips.has(clip)) return family;
  }
  return null;
}

test("V3 modules import cleanly", async () => {
  await import("../js/weapons/knives/KnifeV3Asset.js");
  await import("../js/weapons/Knife.js");
});

test("V3 ships every required model, rare draw and audio sample", () => {
  for (const name of modelNames) assert.ok(fs.existsSync(path.join(V3_ROOT, "models", name + ".glb")), "missing model " + name);
  for (const name of rareNames) assert.ok(fs.existsSync(path.join(V3_ROOT, "rare", name + ".json")), "missing rare clip " + name);
  for (const name of audioNames) assert.ok(fs.existsSync(path.join(V3_ROOT, "audio", name + ".ogg")), "missing audio " + name);
});

test("requested V3 draw, inspect and attack clips all exist", () => {
  for (const [type, req] of Object.entries(requirements)) {
    for (const clip of [...req.draws, ...req.inspects, ...req.attacks]) {
      assert.ok(sourceFor(req, clip), type + " is missing " + clip);
    }
  }
});

test("rare draw2 clips can retarget every animated bone to the visible GLB rig", () => {
  const baseFor = { draw2_butterfly: "butterfly", draw2_kukri: "kukri", draw2_canis: "kukri" };
  for (const [name, doc] of Object.entries(rareDocs)) {
    const nodes = models[baseFor[name]].nodes;
    for (const [boneName, channels] of Object.entries(doc.Clip.Bones || {})) {
      const animated = Object.values(channels || {}).some((channel) => Array.isArray(channel?.Times) && channel.Times.length > 1);
      if (!animated) continue;
      assert.ok(nodes.has(boneName) || nodes.has("vmrig_" + boneName), name + " cannot bind animated bone " + boneName);
    }
  }
});

test("runtime selector exposes the requested families and light/heavy hit/miss variants", () => {
  const plan = V3.V3_ANIMATION_PLAN;
  assert.ok(plan.karambit.draws.includes("draw_talon"));
  assert.deepEqual([...plan.butterfly.inspects], ["lookat01_butterfly", "lookat02_butterfly", "lookat03_butterfly"]);
  assert.deepEqual([...plan.tanto.attackFamilies], ["cord"]);
  assert.ok(plan.tactical.draws.includes("draw2_canis"));
  assert.deepEqual([...plan.tactical.attackFamilies], ["falchion"]);

  for (const type of Object.keys(requirements)) {
    for (const heavy of [false, true]) {
      for (const hit of [false, true]) {
        const clip = V3.selectAttack(type, 0, { heavy, hit });
        assert.equal(clip.startsWith("heavy_"), heavy, type + " heavy mismatch: " + clip);
        assert.ok(clip.includes(hit ? "_hit" : "_miss"), type + " hit/miss mismatch: " + clip);
      }
    }
  }
});
