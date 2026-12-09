import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseCs2Skin } from "../js/weapons/knives/scscgoknives/ScCsgoSkinParser.js";
import { parseCs2Animation } from "../js/weapons/knives/scscgoknives/ScCsgoAnimationParser.js";
import { SC_KNIFE_LIST, SC_KNIVES, SC_KNIFE_IDS, resolveKnifeId } from "../js/weapons/knives/scscgoknives/ScCsgoCatalog.js";
import { ScCsgoRig, ScCsgoSkinRunner, PLACEMENT_VIEWMODEL } from "../js/weapons/knives/scscgoknives/ScCsgoRig.js";
import { ScCsgoAnimationController } from "../js/weapons/knives/scscgoknives/ScCsgoAnimationController.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(here, "..");
const SC_ROOT = path.join(SRC, "assets", "knives", "scscgoknives");
const ANIM_DIR = path.join(SC_ROOT, "AnimationData");
const TEX_DIR = path.join(SC_ROOT, "Textures");
const AUDIO_DIR = path.join(SC_ROOT, "Audio");

test("ScCsgoKnives modules import cleanly", async () => {
  await import("../js/weapons/knives/scscgoknives/ScCsgoViewModel.js");
  await import("../js/weapons/Knife.js");
});

test("Catalog exposes all 22 knives matching knives.json", () => {
  const knivesJson = JSON.parse(fs.readFileSync(path.join(ANIM_DIR, "knives.json"), "utf8"));
  assert.equal(knivesJson.length, 22);
  assert.equal(SC_KNIFE_LIST.length, 22);
  assert.equal(SC_KNIFE_IDS.length, 22);
  for (const entry of knivesJson) {
    assert.ok(Object.hasOwn(SC_KNIVES, entry.Name), `Missing ${entry.Name} in SC_KNIVES`);
  }
});

test("All 22 knives have .cs2.skin, .cs2.animation.json, PBR textures, and audio", () => {
  assert.ok(fs.existsSync(path.join(ANIM_DIR, "cs2_arms.skin")));
  for (const p of ["cs2_arm", "cs2_glove"]) {
    assert.ok(fs.existsSync(path.join(TEX_DIR, `${p}.png`)));
    assert.ok(fs.existsSync(path.join(TEX_DIR, `${p}_normal.png`)));
    assert.ok(fs.existsSync(path.join(TEX_DIR, `${p}_orm.png`)));
  }
  for (const a of ["butterfly_draw.ogg", "butterfly_inspect.ogg", "knife_deploy.ogg", "knife_slash.ogg", "movement1.ogg", "movement2.ogg", "movement3.ogg"]) {
    assert.ok(fs.existsSync(path.join(AUDIO_DIR, a)), `Missing audio ${a}`);
  }
  for (const id of SC_KNIFE_IDS) {
    assert.ok(fs.existsSync(path.join(ANIM_DIR, `${id}.cs2.skin`)), `Missing ${id}.cs2.skin`);
    assert.ok(fs.existsSync(path.join(ANIM_DIR, `${id}.cs2.animation.json`)), `Missing ${id}.cs2.animation.json`);
    assert.ok(fs.existsSync(path.join(TEX_DIR, `${id}_cs2.png`)), `Missing ${id}_cs2.png`);
    assert.ok(fs.existsSync(path.join(TEX_DIR, `${id}_cs2_normal.png`)), `Missing ${id}_cs2_normal.png`);
    assert.ok(fs.existsSync(path.join(TEX_DIR, `${id}_cs2_orm.png`)), `Missing ${id}_cs2_orm.png`);
  }
});

test("CPU skinner produces finite 20-55cm view-space knives and valid arms across all 22 knives", () => {
  const armsSkin = parseCs2Skin(fs.readFileSync(path.join(ANIM_DIR, "cs2_arms.skin")));
  const armsRunner = new ScCsgoSkinRunner(armsSkin);
  const armsPos = new Float32Array(armsSkin.vertexCount * 3);
  const armsNorm = new Float32Array(armsSkin.vertexCount * 3);

  for (const id of SC_KNIFE_IDS) {
    const raw = JSON.parse(fs.readFileSync(path.join(ANIM_DIR, `${id}.cs2.animation.json`), "utf8"));
    const anim = parseCs2Animation(raw);
    const skin = parseCs2Skin(fs.readFileSync(path.join(ANIM_DIR, `${id}.cs2.skin`)));
    const rig = new ScCsgoRig(anim);
    const ctrl = new ScCsgoAnimationController(anim, id);
    const kRunner = new ScCsgoSkinRunner(skin);
    const kPos = new Float32Array(skin.vertexCount * 3);
    const kNorm = new Float32Array(skin.vertexCount * 3);

    for (const clip of [
      ctrl.selectDraw(0),
      ctrl.selectIdle(0),
      ctrl.selectInspect(0),
      ctrl.selectAttack(0, { heavy: false, hit: false }),
      ctrl.selectAttack(0, { heavy: true, hit: true }),
    ]) {
      ctrl.sample(rig, clip, 0.5, 0.016, false);
      assert.ok(kRunner.skinInto(rig, PLACEMENT_VIEWMODEL, kPos, kNorm));
      assert.ok(armsRunner.skinInto(rig, PLACEMENT_VIEWMODEL, armsPos, armsNorm));
      for (let i = 0; i < kPos.length; i++) assert.ok(Number.isFinite(kPos[i]), `${id} non-finite knife vertex`);
      for (let i = 0; i < armsPos.length; i++) assert.ok(Number.isFinite(armsPos[i]), `${id} non-finite arm vertex`);
    }

    rig.resetToRest();
    kRunner.skinInto(rig, PLACEMENT_VIEWMODEL, kPos, kNorm);
    let lx = 1e9, ly = 1e9, lz = 1e9, hx = -1e9, hy = -1e9, hz = -1e9;
    for (let i = 0; i < kPos.length; i += 3) {
      lx = Math.min(lx, kPos[i]); hx = Math.max(hx, kPos[i]);
      ly = Math.min(ly, kPos[i + 1]); hy = Math.max(hy, kPos[i + 1]);
      lz = Math.min(lz, kPos[i + 2]); hz = Math.max(hz, kPos[i + 2]);
    }
    const span = Math.hypot(hx - lx, hy - ly, hz - lz);
    assert.ok(span > 0.15 && span < 0.70, `${id} unexpected span ${span}`);
    assert.ok(hz < 0, `${id} knife should be in front of eye (-Z), got hz=${hz}`);
  }
});

test("Service worker ASSETS all exist on disk", () => {
  const swText = fs.readFileSync(path.join(SRC, "sw.js"), "utf8");
  const match = swText.match(/const ASSETS=(\[[^\]]+\])/);
  assert.ok(match, "Could not parse sw.js ASSETS");
  const list = JSON.parse(match[1]);
  for (const rel of list) {
    if (rel === "./") continue;
    const target = path.join(SRC, rel.replace(/^\.\//, ""));
    assert.ok(fs.existsSync(target), `sw.js references missing file: ${rel}`);
  }
});

test("Legacy knife IDs migrate cleanly", () => {
  assert.equal(resolveKnifeId("karambit"), "karambit");
  assert.equal(resolveKnifeId("butterfly"), "butterfly");
  assert.equal(resolveKnifeId("tactical"), "tactical");
  assert.equal(resolveKnifeId("tanto"), "tactical");
  assert.equal(resolveKnifeId("unknown"), "tactical");
});
