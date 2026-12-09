import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseCs2Skin } from "../js/weapons/knives/scscgoknives/ScCsgoSkinParser.js";
import { parseCs2Animation } from "../js/weapons/knives/scscgoknives/ScCsgoAnimationParser.js";
import { SC_KNIFE_LIST, SC_KNIVES, SC_KNIFE_IDS, resolveKnifeId } from "../js/weapons/knives/scscgoknives/ScCsgoCatalog.js";
import { ScCsgoRig } from "../js/weapons/knives/scscgoknives/ScCsgoRig.js";
import { ScCsgoAnimationController } from "../js/weapons/knives/scscgoknives/ScCsgoAnimationController.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(here, "..");
const SC_ROOT = path.join(SRC, "assets", "knives", "scscgoknives");
const ANIM_DIR = path.join(SC_ROOT, "AnimationData");
const TEX_DIR = path.join(SC_ROOT, "Textures");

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

test("All 22 knives have .cs2.skin, .cs2.animation.json, and PBR textures", () => {
  assert.ok(fs.existsSync(path.join(ANIM_DIR, "cs2_arms.skin")));
  for (const p of ["cs2_arm", "cs2_glove"]) {
    assert.ok(fs.existsSync(path.join(TEX_DIR, `${p}.png`)));
    assert.ok(fs.existsSync(path.join(TEX_DIR, `${p}_normal.png`)));
    assert.ok(fs.existsSync(path.join(TEX_DIR, `${p}_orm.png`)));
  }
  for (const id of SC_KNIFE_IDS) {
    assert.ok(fs.existsSync(path.join(ANIM_DIR, `${id}.cs2.skin`)), `Missing ${id}.cs2.skin`);
    assert.ok(fs.existsSync(path.join(ANIM_DIR, `${id}.cs2.animation.json`)), `Missing ${id}.cs2.animation.json`);
    assert.ok(fs.existsSync(path.join(TEX_DIR, `${id}_cs2.png`)), `Missing ${id}_cs2.png`);
    assert.ok(fs.existsSync(path.join(TEX_DIR, `${id}_cs2_normal.png`)), `Missing ${id}_cs2_normal.png`);
    assert.ok(fs.existsSync(path.join(TEX_DIR, `${id}_cs2_orm.png`)), `Missing ${id}_cs2_orm.png`);
  }
});

test("cs2_arms.skin and all 22 knife .cs2.skin files parse cleanly", () => {
  const arms = parseCs2Skin(fs.readFileSync(path.join(ANIM_DIR, "cs2_arms.skin")));
  assert.ok(arms.joints.length > 0);
  assert.ok(arms.vertexCount > 0);
  assert.equal(arms.primitives.length, 2);

  for (const id of SC_KNIFE_IDS) {
    const skin = parseCs2Skin(fs.readFileSync(path.join(ANIM_DIR, `${id}.cs2.skin`)));
    assert.ok(skin.joints.length > 0, `${id} has no joints`);
    assert.ok(skin.vertexCount > 0, `${id} has no vertices`);
    assert.ok(skin.primitives.length >= 1, `${id} has no primitives`);
  }
});

test("All 22 knife animations parse and sample draw, idle, inspect, light, heavy", () => {
  for (const id of SC_KNIFE_IDS) {
    const raw = JSON.parse(fs.readFileSync(path.join(ANIM_DIR, `${id}.cs2.animation.json`), "utf8"));
    const anim = parseCs2Animation(raw);
    const rig = new ScCsgoRig(anim);
    const ctrl = new ScCsgoAnimationController(anim);

    assert.ok(ctrl.draws.length >= 1, `${id} missing draw`);
    assert.ok(ctrl.idles.length >= 1, `${id} missing idle`);
    assert.ok(ctrl.inspects.length >= 1, `${id} missing inspect`);
    assert.ok(ctrl.lightMiss.length >= 1, `${id} missing light attack`);
    assert.ok(ctrl.heavyMiss.length >= 1, `${id} missing heavy attack`);

    ctrl.sample(rig, ctrl.selectDraw(0), 0.5, 0.016, false);
    ctrl.sample(rig, null, null, 0.016, false);
    ctrl.sample(rig, ctrl.selectInspect(0), 0.5, 0.016, false);
    ctrl.sample(rig, ctrl.selectAttack(0, { heavy: false, hit: false }), 0.5, 0.016, false);
    ctrl.sample(rig, ctrl.selectAttack(0, { heavy: true, hit: true }), 0.5, 0.016, false);
  }
});

test("Legacy knife IDs migrate cleanly", () => {
  assert.equal(resolveKnifeId("karambit"), "karambit");
  assert.equal(resolveKnifeId("butterfly"), "butterfly");
  assert.equal(resolveKnifeId("tactical"), "tactical");
  assert.equal(resolveKnifeId("tanto"), "tactical");
  assert.equal(resolveKnifeId("unknown"), "tactical");
});
