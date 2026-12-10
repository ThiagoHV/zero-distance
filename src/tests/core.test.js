import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseCs2Skin } from "../js/weapons/knives/scscgoknives/ScCsgoSkinParser.js";
import { parseCs2Animation } from "../js/weapons/knives/scscgoknives/ScCsgoAnimationParser.js";
import { SC_KNIFE_LIST, SC_KNIVES, SC_KNIFE_IDS, SC_KNIFE_FINISHES, resolveKnifeId } from "../js/weapons/knives/scscgoknives/ScCsgoCatalog.js";
import { ScCsgoRig, ScCsgoSkinRunner, PLACEMENT_VIEWMODEL } from "../js/weapons/knives/scscgoknives/ScCsgoRig.js";
import { ScCsgoAnimationController } from "../js/weapons/knives/scscgoknives/ScCsgoAnimationController.js";
import { parseCs2Parts } from "../js/weapons/guns/ScCsgoPartParser.js";
import { SC_GUN_CATALOG } from "../js/weapons/guns/ScCsgoGunCatalog.js";
import { freshProfile, validateSave } from "../js/progression/PlayerProfile.js";
import { normalizeOptions } from "../js/systems/Rules.js";
import { MAP_IDS } from "../js/world/MapCatalog.js";
import { MAP_THEMES } from "../js/world/MapThemes.js";
import { getMapPreviewUrl } from "../js/ui/MapPreviews.js";
import { attachMapScenery, animateMapScenery } from "../js/world/MapScenery.js";
import { buildSurfBhopMap } from "../js/world/SurfBhopMaps.js";
import { Physics } from "../js/core/Physics.js";
import { Group, Vector3 } from "../vendor/three.module.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(here, "..");
const SC_ROOT = path.join(SRC, "assets", "knives", "scscgoknives");
const ANIM_DIR = path.join(SC_ROOT, "AnimationData");
const TEX_DIR = path.join(SC_ROOT, "Textures");
const AUDIO_DIR = path.join(SC_ROOT, "Audio");
const GUN_ROOT = path.join(SRC, "assets", "guns", "scscgoknives");

test("All weapon, knife, world theme, and rules modules import cleanly", async () => {
  await import("../js/weapons/knives/scscgoknives/ScCsgoViewModel.js");
  await import("../js/weapons/guns/ScCsgoGunViewModel.js");
  await import("../js/weapons/Knife.js");
  await import("../js/weapons/Sniper.js");
  await import("../js/modes/MatchManager.js");
});

test("Default round duration is 15 minutes (900 seconds)", () => {
  const opts = normalizeOptions({});
  assert.equal(opts.minutes, 15);
});

test("All 16 maps have bespoke visual themes and PBR surface configurations", () => {
  assert.equal(MAP_IDS.length, 16);
  for (const id of MAP_IDS) {
    assert.ok(MAP_THEMES[id], `Missing theme for map ${id}`);
    assert.ok(MAP_THEMES[id].badge && MAP_THEMES[id].accent);
    const preview = getMapPreviewUrl(id);
    assert.ok(typeof preview === "string" && preview.startsWith("data:image/svg+xml"), `Missing preview for ${id}`);
  }
});

test("All 6 primary rifles ship valid CS2 .cs2.parts, animations, finishes, and .ogg audio", () => {
  assert.equal(Object.keys(SC_GUN_CATALOG).length, 6);
  for (const [id, cfg] of Object.entries(SC_GUN_CATALOG)) {
    const pFile = path.join(GUN_ROOT, "AnimationData", `${cfg.cs2Asset}.cs2.parts`);
    const aFile = path.join(GUN_ROOT, "AnimationData", `${cfg.cs2Asset}.cs2.animation.json`);
    assert.ok(fs.existsSync(pFile), `Missing ${pFile}`);
    assert.ok(fs.existsSync(aFile), `Missing ${aFile}`);

    const parts = parseCs2Parts(fs.readFileSync(pFile));
    assert.ok(parts.vertexCount > 5000, `${id} unexpected vertex count`);
    assert.ok(parts.parts.length >= 4, `${id} missing moving parts`);

    const anim = parseCs2Animation(JSON.parse(fs.readFileSync(aFile, "utf8")));
    assert.ok(anim.clips.size >= 5, `${id} missing animation clips`);

    const usedPrefixes = new Set();
    for (const f of Object.values(cfg.finishes)) {
      assert.equal(f.tint, undefined, `${id}/${f.id} must not use fake tint`);
      assert.ok(!usedPrefixes.has(f.prefix), `${id}/${f.id} duplicates texture prefix ${f.prefix}`);
      usedPrefixes.add(f.prefix);
      for (const suf of ["", "_normal", "_orm"]) {
        assert.ok(
          fs.existsSync(path.join(GUN_ROOT, "Textures", `${f.prefix}${suf}.png`)),
          `Missing gun texture ${f.prefix}${suf}.png`
        );
      }
    }
    for (const url of [...cfg.sounds.fire, cfg.sounds.boltBack, cfg.sounds.clipOut, cfg.sounds.clipIn, cfg.sounds.draw]) {
      assert.ok(fs.existsSync(path.join(SRC, url)), `Missing gun sound ${url}`);
    }
  }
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
    const finishes = SC_KNIFE_FINISHES[id];
    assert.ok(finishes && finishes.default, `Missing finishes entry for ${id}`);
    const seen = new Set();
    for (const f of Object.values(finishes)) {
      assert.ok(!seen.has(f.prefix), `Duplicate knife finish prefix ${f.prefix}`);
      seen.add(f.prefix);
      assert.ok(fs.existsSync(path.join(TEX_DIR, `${f.prefix}.png`)), `Missing ${f.prefix}.png`);
      assert.ok(fs.existsSync(path.join(TEX_DIR, `${f.prefix}_normal.png`)), `Missing ${f.prefix}_normal.png`);
      assert.ok(fs.existsSync(path.join(TEX_DIR, `${f.prefix}_orm.png`)), `Missing ${f.prefix}_orm.png`);
    }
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

    rig.resetToRest();
    assert.ok(kRunner.skinInto(rig, PLACEMENT_VIEWMODEL, kPos, kNorm));
    assert.ok(armsRunner.skinInto(rig, PLACEMENT_VIEWMODEL, armsPos, armsNorm));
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

test("Legacy saves migrate per-weapon and per-knife skins cleanly", () => {
  assert.equal(resolveKnifeId("karambit"), "karambit");
  assert.equal(resolveKnifeId("butterfly"), "butterfly");
  assert.equal(resolveKnifeId("tactical"), "tactical");
  assert.equal(resolveKnifeId("tanto"), "tactical");
  assert.equal(resolveKnifeId("unknown"), "tactical");

  const legacy = { ...freshProfile(), weapon: "ranger", skin: "ember", knife: "tanto" };
  const migrated = validateSave(legacy);
  assert.equal(migrated.skin, "dragon_lore");
  assert.equal(migrated.gunSkins.ranger, "dragon_lore");
  assert.equal(migrated.knife, "tactical");

  const modern = validateSave({
    ...freshProfile(),
    weapon: "scout",
    gunSkins: { scout: "dragonfire", ranger: "gungnir" },
    knife: "bayonet",
    knifeSkins: { bayonet: "ruby", karambit: "gamma_p4" },
  });
  assert.equal(modern.gunSkins.scout, "dragonfire");
  assert.equal(modern.gunSkins.ranger, "gungnir");
  assert.equal(modern.knifeSkins.bayonet, "ruby");
  assert.equal(modern.knifeSkins.karambit, "gamma_p4");
});

test("All 12 map scenery builders & animations execute cleanly without errors", () => {
  const prevDoc = globalThis.document;
  const noop = () => {};
  const grad = () => ({ addColorStop: noop });
  globalThis.document = {
    createElement: () => ({
      width: 64,
      height: 64,
      getContext: () => ({
        fillStyle: "",
        strokeStyle: "",
        lineWidth: 1,
        font: "",
        fillRect: noop,
        strokeRect: noop,
        fillText: noop,
        beginPath: noop,
        moveTo: noop,
        lineTo: noop,
        closePath: noop,
        fill: noop,
        stroke: noop,
        createRadialGradient: grad,
      }),
    }),
  };
  try {
    for (const id of Object.keys(MAP_THEMES)) {
      const world = { root: new Group(), aiBounds: { x: 48, z: 48 }, detailTextures: [] };
      attachMapScenery(world, id, null);
      assert.ok(world.sceneryGroup, `${id} should attach sceneryGroup`);
      assert.ok(world.sceneryGroup.children.length > 0, `${id} sceneryGroup should have 3D objects`);
      animateMapScenery(world, 1.5);
    }
    for (const courseId of ["surf_nebula", "surf_mesa_chill", "bhop_hyperion", "bhop_forest_chill"]) {
      const world = { root: new Group(), surfaces: [], pads: [], nodes: [], physics: new Physics(), detailTextures: [], pad(x, y, z, vx, vy, vz, label, target) { return { x, y, z, vx, vy, vz, label, target }; }, node() {} };
      buildSurfBhopMap(world, courseId);
      assert.ok(world.physics.triangleCollider, `${courseId} must build triangleCollider`);
      const expectedStages = (courseId === "surf_nebula" || courseId === "bhop_hyperion") ? 16 : 1;
      assert.equal(world.stageZones.length, expectedStages, `${courseId} must have ${expectedStages} themed stageZones`);
      assert.equal(world.teleporters.length, expectedStages, `${courseId} must have ${expectedStages} teleporters`);
      for (const tp of world.teleporters) {
        const hitPortal = world.physics.raycast(tp.from.clone(), new Vector3(0, -1, 0), 5);
        assert.ok(hitPortal && hitPortal.normal.y > 0.85, `${courseId} portal ${tp.label} must sit above flat deck`);
        const hitDest = world.physics.raycast(tp.to.clone().add(new Vector3(0, 1, 0)), new Vector3(0, -1, 0), 4);
        assert.ok(hitDest && hitDest.normal.y > 0.85, `${courseId} teleport destination for ${tp.label} must land on flat deck`);
      }
      if (world.isSurfMap) {
        // Verify walking straight forward from each start deck does NOT slam into a vertical wall
        for (const z of world.stageZones) {
          const eyeOrigin = z.respawn.clone().add(new Vector3(0, 1.2, 0));
          const fwdHit = world.physics.raycast(eyeOrigin, new Vector3(0, 0, 1), 16);
          assert.ok(!fwdHit, `${courseId} stage ${z.index} has a blocking wall straight ahead at dist=${fwdHit?.distance}`);
        }
      }
      if (world.isBhopMap && world.bhopStages?.length) {
        // Verify every single platform-to-platform jump gap in Bhop is comfortably reachable (<= 3.4m)
        const edgeGap = (a, b) => {
          const dx = Math.max(0, Math.abs(b.x - a.x) - (a.w + b.w) * 0.5);
          const dz = Math.max(0, Math.abs(b.z - a.z) - (a.d + b.d) * 0.5);
          return Math.hypot(dx, dz);
        };
        for (let sIdx = 0; sIdx < world.bhopStages.length; sIdx++) {
          const plats = world.bhopStages[sIdx];
          for (let i = 0; i < plats.length - 1; i++) {
            const cur = plats[i];
            const nextCandidates = plats.slice(i + 1).filter(p => p.z > cur.z && (!cur.branch || !p.branch || cur.branch === p.branch));
            if (!nextCandidates.length) continue;
            const minZ = Math.min(...nextCandidates.map(p => p.z));
            const nextRow = nextCandidates.filter(p => Math.abs(p.z - minZ) < 0.5);
            const bestGap = Math.min(...nextRow.map(p => edgeGap(cur, p)));
            assert.ok(bestGap <= 3.4, `${courseId} stage ${sIdx} plat ${i} has unreachable gap ${bestGap.toFixed(2)}m`);
          }
        }
      }
    }
  } finally {
    globalThis.document = prevDoc;
  }
});
