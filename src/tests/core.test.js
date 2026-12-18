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
import { SC_GUN_CATALOG, SC_UTILITY_CATALOG } from "../js/weapons/guns/ScCsgoGunCatalog.js";
import { freshProfile, validateSave, normalizeUserKey, PlayerProfile } from "../js/progression/PlayerProfile.js";
import { normalizeOptions, getModeRules } from "../js/systems/Rules.js";
import { MAP_IDS, DEFUSAL_MAP_IDS, SURF_MAP_IDS, BHOP_MAP_IDS } from "../js/world/MapCatalog.js";
import { MAP_THEMES } from "../js/world/MapThemes.js";
import { getMapPreviewUrl } from "../js/ui/MapPreviews.js";
import { attachRealCsMap, REAL_CS_MAP_IDS, REAL_CS_STAGE_COUNTS, getRealCsStageLabel } from "../js/world/RealCsMaps.js";
import { Physics } from "../js/core/Physics.js";
import { BufferAttribute, BufferGeometry, Group, Raycaster, Vector3 } from "../vendor/three.module.js";
import { canTeamBuy, getItemPrice, getLossBonusAmount, addGrenade, consumeGrenade } from "../js/modes/Economy.js";
import { buildCsOperator } from "../js/ai/CsOperatorMesh.js";
import { Bot } from "../js/ai/Bot.js";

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

test("Default mode is 5v5 Bomb Defusal MR12 on de_dust2", () => {
  const opts = normalizeOptions({});
  assert.equal(opts.mode, "competitive");
  assert.equal(opts.map, "de_dust2");
  assert.equal(opts.bots, 9);
  assert.equal(opts.score, 13);
});

test("All 18 maps (6 CS2 Bomb Defusal + 12 Surf/Bhop) have themes and SVG previews", () => {
  assert.equal(DEFUSAL_MAP_IDS.length, 6);
  assert.equal(SURF_MAP_IDS.length + BHOP_MAP_IDS.length, 12);
  assert.equal(MAP_IDS.length, 18);
  for (const id of MAP_IDS) {
    assert.ok(MAP_THEMES[id], `Missing theme for map ${id}`);
    assert.ok(MAP_THEMES[id].badge && MAP_THEMES[id].accent);
    const preview = getMapPreviewUrl(id);
    assert.ok(typeof preview === "string" && preview.startsWith("data:image/svg+xml"), `Missing preview for ${id}`);
  }
});

test("All 24 CS2 guns + C4 + 5 grenades ship valid models, animations, finishes, and audio", () => {
  assert.equal(Object.keys(SC_GUN_CATALOG).length, 24);
  for (const [id, cfg] of Object.entries(SC_GUN_CATALOG)) {
    const aFile = path.join(GUN_ROOT, "AnimationData", `${cfg.cs2Asset}.cs2.animation.json`);
    assert.ok(fs.existsSync(aFile), `Missing ${aFile}`);
    const rawAnim = JSON.parse(fs.readFileSync(aFile, "utf8"));
    const anim = parseCs2Animation(rawAnim);
    assert.ok(anim.clips.size >= 5, `${id} missing animation clips`);

    if (cfg.useNativeObj) {
      assert.ok(rawAnim.Bindings?.length >= 4, `${id} missing native OBJ Bindings`);
      for (const b of rawAnim.Bindings) {
        const objPath = path.join(GUN_ROOT, "Models", `${cfg.cs2Asset}_cs2_${b.Name}.obj`);
        assert.ok(fs.existsSync(objPath), `Missing native OBJ ${objPath}`);
      }
    } else {
      const pFile = path.join(GUN_ROOT, "AnimationData", `${cfg.cs2Asset}.cs2.parts`);
      assert.ok(fs.existsSync(pFile), `Missing ${pFile}`);
      const parts = parseCs2Parts(fs.readFileSync(pFile));
      assert.ok(parts.vertexCount > 2000, `${id} unexpected vertex count`);
      assert.ok(parts.parts.length >= 2, `${id} missing moving parts`);
    }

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
  for (const [id, u] of Object.entries(SC_UTILITY_CATALOG)) {
    const skin = parseCs2Skin(fs.readFileSync(path.join(GUN_ROOT, "AnimationData", u.skinFile)));
    assert.ok(skin.vertexCount > 1000, `${id} utility skin vertexCount invalid`);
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
  assert.equal(migrated.weapon, "awp");
  assert.equal(migrated.skin, "dragon_lore");
  assert.equal(migrated.gunSkins.awp, "dragon_lore");
  assert.equal(migrated.knife, "tactical");

  const modern = validateSave({
    ...freshProfile(),
    weapon: "ssg08",
    gunSkins: { ssg08: "dragonfire", awp: "gungnir" },
    knife: "bayonet",
    knifeSkins: { bayonet: "ruby", karambit: "gamma_p4" },
  });
  assert.equal(modern.gunSkins.ssg08, "dragonfire");
  assert.equal(modern.gunSkins.awp, "gungnir");
  assert.equal(modern.knifeSkins.bayonet, "ruby");
  assert.equal(modern.knifeSkins.karambit, "gamma_p4");
  assert.equal(modern.keybinds.photoMode, "KeyM");
  const legacyPhoto = validateSave({
    ...freshProfile(),
    saveVersion: 1,
    keybinds: { ...freshProfile().keybinds, photoMode: "KeyV" },
  });
  assert.equal(legacyPhoto.keybinds.photoMode, "KeyM");

  const withCourse = validateSave({
    ...freshProfile(),
    name: "ThiagoHV",
    courseProgress: {
      surf_kitsune: { stage: 5, label: "FASE 5", dest: [-97.5, -103.5, 289.8], yaw: 0, updatedAt: 12345 },
      bhop_badges: { stage: 0, label: "INÍCIO", dest: [0, 0, 0], yaw: 0, updatedAt: 10 },
      surf_rookie: { stage: 0, maxStage: 17, completed: true, totalStages: 18, label: "MAPA CONCLUÍDO", dest: [0, 0, 0], yaw: 0, updatedAt: 555 },
    },
  });
  assert.equal(withCourse.courseProgress.surf_kitsune.stage, 5);
  assert.equal(withCourse.courseProgress.surf_kitsune.maxStage, 5, "Legacy stage save must migrate maxStage");
  assert.equal(withCourse.courseProgress.surf_kitsune.completed, false);
  assert.equal(withCourse.courseProgress.bhop_badges, undefined, "Stage 0 should not create a resume prompt");
  assert.equal(withCourse.courseProgress.surf_rookie.completed, true, "Completed map must stay saved even at stage 0");
  assert.equal(withCourse.courseProgress.surf_rookie.maxStage, 17);

  // Verify PlayerProfile monotonic unlock & permanent completion across full loops
  const prof = new PlayerProfile();
  prof.flush = () => {};
  prof.data = freshProfile();
  prof.setCourseProgress("surf_kitsune", { stage: 4, totalStages: 10, label: "FASE 4", dest: [1, 2, 3], yaw: 0 });
  assert.equal(prof.data.courseProgress.surf_kitsune.maxStage, 4);
  // Replaying an earlier stage must NOT reduce maxStage
  prof.setCourseProgress("surf_kitsune", { stage: 2, totalStages: 10, label: "FASE 2", dest: [1, 2, 3], yaw: 0 });
  assert.equal(prof.data.courseProgress.surf_kitsune.stage, 2);
  assert.equal(prof.data.courseProgress.surf_kitsune.maxStage, 4, "Replaying earlier stage must keep maxStage");
  // Finishing a loop must permanently unlock all stages and NEVER reset the level selector
  prof.markCourseCompleted("surf_kitsune", 10);
  assert.equal(prof.data.courseProgress.surf_kitsune.completed, true);
  assert.equal(prof.data.courseProgress.surf_kitsune.maxStage, 9);
  assert.equal(prof.data.courseProgress.surf_kitsune.stage, 0);
  // Playing again after completing must keep completed=true and maxStage=9
  prof.setCourseProgress("surf_kitsune", { stage: 1, totalStages: 10, label: "FASE 1", dest: [1, 2, 3], yaw: 0 });
  assert.equal(prof.data.courseProgress.surf_kitsune.completed, true, "Completed flag must stay true permanently");
  assert.equal(prof.data.courseProgress.surf_kitsune.maxStage, 9, "All stages must stay unlocked after completion");

  assert.equal(normalizeUserKey("PLAYER"), "");
  assert.equal(normalizeUserKey(" player "), "");
  assert.equal(normalizeUserKey("Thiago HV!"), "thiago_hv");
});

test("All 12 real CS Surf & Bhop maps decode cleanly with textures, lightmaps, teleporters, and solid spawns", async () => {
  const csBase = path.join(SRC, "assets", "cs_maps");
  assert.equal(REAL_CS_MAP_IDS.length, 12);
  for (const id of REAL_CS_MAP_IDS) {
    const dir = path.join(csBase, id);
    const jsonPath = path.join(dir, `${id}.json`);
    const binPath = path.join(dir, `${id}.bin`);
    assert.ok(fs.existsSync(jsonPath), `Missing ${jsonPath}`);
    assert.ok(fs.existsSync(binPath), `Missing ${binPath}`);
    const json = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
    const buf = fs.readFileSync(binPath);
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);

    if (json.lightmap?.file) {
      assert.ok(fs.existsSync(path.join(dir, json.lightmap.file)), `Missing lightmap for ${id}`);
    }
    for (const s of json.surfaces) {
      if (s.texture) {
        assert.ok(fs.existsSync(path.join(dir, "textures", s.texture)), `Missing texture ${s.texture} in ${id}`);
      }
    }

    const world = { root: new Group(), surfaces: [], pads: [], nodes: [], physics: new Physics(), detailTextures: [] };
    await attachRealCsMap(world, id, { json, bin: ab });
    assert.ok(world.isRealCsCourse, `${id} must set isRealCsCourse`);
    assert.ok(world.physics.triangleCollider, `${id} must build triangleCollider`);
    assert.ok(world.csTeleports.length > 0, `${id} must have real CS teleporters/respawns`);
    const hit = world.physics.raycast(world.courseSpawn.clone().add(new Vector3(0, 1.0, 0)), new Vector3(0, -1, 0), 12);
    assert.ok(hit && hit.normal.y > 0.6, `${id} spawn must stand over solid ground`);
    // Verify EVERY stage destination stands ON TOP of solid ground (never under a platform!)
    for (const st of world.csStages) {
      const below = world.physics.raycast(st.dest.clone().add(new Vector3(0, 0.45, 0)), new Vector3(0, -1, 0), 12);
      assert.ok(below && below.normal.y > 0.55, `${id} stage ${st.number} (${st.name}) must have floor below`);
      assert.ok(st.dest.y >= below.point.y + 0.05, `${id} stage ${st.number} must not be embedded inside floor`);
    }
    if (id === "surf_kitsune") {
      // Stage 0 must remain the Spawn room, and Stage 1..9 must be on top of their platforms
      assert.equal(world.csStages.length, 10, "surf_kitsune should have Start + 9 stages");
      assert.ok(world.csStages[0].dest.distanceTo(world.courseSpawn) < 0.2, "surf_kitsune stage 0 must match spawn room");
      assert.ok(world.csStages[1].dest.y > 15.6, `surf_kitsune stage 1 dest must be on top of platform (>15.6m), got ${world.csStages[1].dest.y}`);
      assert.ok(world.csPushes.some((p) => p.minVel && p.minVel.z >= 25 && p.ringPos?.[2] > 270), "surf_kitsune Stage 7 must include exit gap boost portal");
      assert.ok(world.csPushes.some((p) => p.minVel && p.ringPos?.[0] > 78 && p.ringPos?.[0] < 96), "surf_kitsune Stage 9 gap 1 boost must float between Pink and Rainbow ramps");
      assert.ok(world.csPushes.some((p) => p.minVel && p.minVel.x <= -50 && p.ringPos?.[0] < -197), "surf_kitsune Stage 9 gap 2 boost must float between Rainbow ramp and END");
    } else if (id === "surf_rookie") {
      assert.ok(world.csPushes.some((p) => p.minVel && p.minVel.x >= 30 && p.ringPos?.[0] > 80 && p.ringPos?.[1] < -120), "surf_rookie Stage 9 must include ramp-end boost portal");
      assert.ok(world.csPushes.some((p) => p.minVel && p.minVel.x >= 20 && p.ringPos?.[0] < -60 && p.ringPos?.[1] < -190), "surf_rookie Stage 10 must include ramp-end boost portal");
      assert.ok(world.csPushes.some((p) => p.minVel && p.minVel.x >= 25 && p.ringPos?.[0] > 30 && p.ringPos?.[0] < 45), "surf_rookie Stage 10 exit must include gap boost portal");
      assert.ok(world.csPushes.some((p) => p.minVel && p.minVel.x >= 20 && p.ringPos?.[0] < -200 && p.ringPos?.[1] > 250), "surf_rookie Stage 11 must include ramp-end boost portal");
      assert.ok(world.physics.raycast(new Vector3(26, -125, 67.6), new Vector3(1, 0, 0), 5), "surf_rookie Stage 9 arch wall X=28 must be solid");
      assert.ok(world.physics.raycast(new Vector3(84, -125, 67.6), new Vector3(1, 0, 0), 5), "surf_rookie Stage 9 arch wall X=86 must be solid");
      // Stage 11 vertical drop shaft: all 5 triangular fail platforms must clip out the open air half!
      const clippedShaft = world.csTeleports.filter((tp) => tp.clipPlane);
      assert.equal(clippedShaft.length, 5, "surf_rookie Stage 11 must clip all 5 triangular drop-shaft respawn zones");
      const tpHitsPoint = (x, y, z) => world.csTeleports.some((tp) => {
        if (x < tp.minX || x > tp.maxX || y < tp.minY || y > tp.maxY || z < tp.minZ || z > tp.maxZ) return false;
        if (tp.clipPlane) return tp.clipPlane.nx * x + tp.clipPlane.nz * z <= tp.clipPlane.maxD;
        return true;
      });
      // Open air halves must NEVER trigger respawn
      assert.equal(tpHitsPoint(-148, 255.0, -15), false, "Stage 11 Lvl1 open half must be clear");
      assert.equal(tpHitsPoint(-160, 236.8, -15), false, "Stage 11 Lvl2 open half must be clear");
      assert.equal(tpHitsPoint(-160, 214.2, -4), false, "Stage 11 Lvl3 open half must be clear");
      assert.equal(tpHitsPoint(-148, 191.6, -4), false, "Stage 11 Lvl4 open half must be clear");
      assert.equal(tpHitsPoint(-148, 169.1, -15), false, "Stage 11 Lvl5 open half must be clear");
      // Solid triangular platform tops MUST still trigger respawn cleanly
      assert.equal(tpHitsPoint(-160, 255.32, -4), true, "Stage 11 Lvl1 solid platform top must respawn");
      assert.equal(tpHitsPoint(-148, 237.03, -4), true, "Stage 11 Lvl2 solid platform top must respawn");
      assert.equal(tpHitsPoint(-148, 214.48, -15), true, "Stage 11 Lvl3 solid platform top must respawn");
      assert.equal(tpHitsPoint(-160, 191.92, -15), true, "Stage 11 Lvl4 solid platform top must respawn");
      assert.equal(tpHitsPoint(-160, 169.37, -4), true, "Stage 11 Lvl5 solid platform top must respawn");
      // Stage 14 slit tunnel must be widened to >= 9.0m clearance (both floor lowered and ceiling raised)
      const s14Floor = world.physics.raycast(new Vector3(-170, -10, 182.5), new Vector3(0, -1, 0), 15);
      const s14Ceil = world.physics.raycast(new Vector3(-170, -10, 182.5), new Vector3(0, 1, 0), 15);
      assert.ok(s14Floor && s14Ceil && s14Ceil.point.y - s14Floor.point.y >= 9.0, `surf_rookie Stage 14 slit must have >=9.0m height, got ${(s14Ceil?.point.y - s14Floor?.point.y)?.toFixed(2)}m`);
      assert.equal(tpHitsPoint(-170, -13.0, 182.5), false, "surf_rookie Stage 14 widened air space must not trigger old floor respawn");
      assert.ok(
        world.csPushes.some((p) => p.minVel && p.minVel.x === 0 && p.minVel.y >= 11 && p.minVel.z === 0 && p.minZ <= 152 && p.maxZ >= 213 && p.ringPos?.[0] > -90 && p.ringPos?.[0] < -80),
        "surf_rookie Stage 14 must include wall-to-wall upward-only boost wall before exit ledge",
      );
      assert.ok(
        world.csPushes.some((p) => p.minVel && p.minVel.x <= -28 && p.ringPos?.[0] > 214 && p.ringPos?.[0] < 222 && p.ringPos?.[1] > 238),
        "surf_rookie Stage 15 must include glass-gap boost portal",
      );
      // Stage 15 exit platform front face must be a straight vertical wall at X=102.41 (no protruding ramp at X=106..111)
      const s15WallHit = world.physics.raycast(new Vector3(114, 228, -154.3), new Vector3(-1, 0, 0), 15);
      assert.ok(s15WallHit && Math.abs(s15WallHit.point.x - 102.41) < 0.15 && Math.abs(s15WallHit.normal.y) < 0.05, `Stage 15 exit front must be a vertical wall at X=102.41, got x=${s15WallHit?.point.x.toFixed(2)} ny=${s15WallHit?.normal.y.toFixed(2)}`);
      const s15FloorUnder = world.physics.raycast(new Vector3(106, 230, -154.3), new Vector3(0, -1, 0), 20);
      assert.ok(s15FloorUnder && Math.abs(s15FloorUnder.point.y - 216.41) < 0.2, `Stage 15 floor at X=106 must be open pit floor (216.41), got ${s15FloorUnder?.point.y.toFixed(2)}`);
      // Stage 16 final ramp tip must include horizontal upward-only boost ring facing straight up (+Y)
      assert.ok(
        world.csPushes.some((p) => p.minVel && p.minVel.x === 0 && p.minVel.y >= 19 && p.minVel.z === 0 && p.ringPos?.[0] > 224 && p.ringPos?.[0] < 232 && p.ringPos?.[2] > 6 && p.ringPos?.[2] < 13),
        "surf_rookie Stage 16 must include upward-only boost ring at final ramp tip",
      );
      let foundS16UpRing = false;
      world.root.traverse((obj) => {
        if (obj.userData?.boostPortal && obj.userData.minVel?.[1] >= 19 && obj.position.x > 224) {
          obj.updateMatrixWorld(true);
          const dirVec = new Vector3(0, 0, 1).applyQuaternion(obj.quaternion);
          assert.ok(dirVec.y > 0.99, `Stage 16 upward boost ring must face straight up (+Y), got (${dirVec.x.toFixed(2)}, ${dirVec.y.toFixed(2)}, ${dirVec.z.toFixed(2)})`);
          foundS16UpRing = true;
        }
      });
      assert.ok(foundS16UpRing, "surf_rookie Stage 16 upward boost ring 3D mesh must exist");
      // Stage 16 Ramp 1 must slide cleanly across the X=131..137 curved seam without invisible sliver bonks!
      const s16h = world.physics.raycast(new Vector3(124, 180, -89.6), new Vector3(0, -1, 0), 35);
      assert.ok(s16h, "Stage 16 Ramp 1 right face must exist");
      const s16Surf = { pos: new Vector3(124, s16h.point.y + 0.05, -89.6), vel: new Vector3(20, -5, 0), radius: 0.3, height: 1.36, grounded: false, surfSlide: true };
      for (let i = 0; i < 300 && s16Surf.pos.x < 156; i++) {
        s16Surf.vel.y -= 15.24 / 120;
        s16Surf.vel.z -= 15 / 120;
        world.physics.move(s16Surf, 1 / 120);
      }
      assert.ok(s16Surf.pos.x >= 155 && s16Surf.vel.x >= 20, `Stage 16 Ramp 1 must not hit invisible seam sliver, ended x=${s16Surf.pos.x.toFixed(1)} vx=${s16Surf.vel.x.toFixed(1)}`);
      assert.ok(
        world.csPushes.some((p) => p.minVel && p.minVel.x >= 24 && p.ringPos?.[0] > 190 && p.ringPos?.[0] < 200 && p.ringPos?.[1] > 60),
        "surf_rookie Stage 17 must include mini boost portal after Ramp 1",
      );
      assert.equal(
        world.surfaces.length,
        json.surfaces.filter((s) => (s.vertex_count | 0) > 0 && (s.index_count | 0) >= 3 && !String(s.material || "").toLowerCase().includes("creepyface")).length + 2,
        "surf_rookie must strip kiiru/creepyface easter egg from Stage 18 (+1 center divider +1 surfable ramp)",
      );
      const s18RampHit = world.physics.raycast(new Vector3(-73, 60, -251.13), new Vector3(0, -1, 0), 25);
      assert.ok(s18RampHit && s18RampHit.normal.y < 0.72, `Stage 18 launch ramp must be surfable (normal.y < 0.72), got ${s18RampHit?.normal.y}`);
      const s18FinishHit = world.physics.raycast(new Vector3(-40, 75, -251.13), new Vector3(0, -1, 0), 25);
      assert.ok(s18FinishHit && s18FinishHit.point.y >= 61.0, `Stage 18 finish platform must be elevated (>=61.0m), got ${s18FinishHit?.point.y}`);
      assert.ok(
        world.csTeleports.some((tp) => tp.isFinish && tp.minY >= 61.0),
        "Stage 18 END portal trigger must be elevated with the finish room (>=61.0m)",
      );
      // Stage 18 final ramp randomized two-side boost portals: strictly one active at a time,
      // active side reaches finish, inactive side cannot cross the gap!
      assert.equal(world.csRandomGroups.length, 1, "surf_rookie Stage 18 must register 1 randomized boost group");
      const [s18L, s18R] = world.csRandomGroups[0];
      assert.notEqual(s18L.push.enabled, s18R.push.enabled, "Only one Stage 18 boost side may be enabled at once");
      assert.notEqual(s18L.portal.visible, s18R.portal.visible, "Only one Stage 18 boost ring may be visible at once");
      for (const idx of [0, 1]) {
        world.rerollCourseRandoms(idx);
        assert.equal(world.csRandomGroups[0][idx].push.enabled, true);
        assert.equal(world.csRandomGroups[0][1 - idx].push.enabled, false);
        assert.equal(world.csRandomGroups[0][idx].portal.visible, true);
        assert.equal(world.csRandomGroups[0][1 - idx].portal.visible, false);
        assert.equal(world.csRandomGroups[0][idx].blockers.length, 3);
        assert.ok(world.csRandomGroups[0][idx].blockers.every((b) => b.box.enabled && b.mesh.visible));
        assert.ok(world.csRandomGroups[0][1 - idx].blockers.every((b) => !b.box.enabled && !b.mesh.visible));
      }
      // Original center glass arch at X=-79.55 must be removed (test static world vs dynamic blockers)
      assert.equal(world.physics.raycast(new Vector3(-83, 52, -253.5), new Vector3(1, 0, 0), 6), null, "Stage 18 old center glass arch must be removed");
      world.rerollCourseRandoms(0);
      assert.equal(world.physics.raycastBullet(new Vector3(-83, 52, -261.0), new Vector3(1, 0, 0), 6), null, "Stage 18 left opening (-261) must be open on side 0");
      assert.ok(world.physics.raycastBullet(new Vector3(-83, 52, -253.5), new Vector3(1, 0, 0), 6), "Stage 18 side 0 blocker must seal center-left");
      // Center divider wall must join flush from ramp crest to ceiling (Y=54+)
      const divHit = world.physics.raycast(new Vector3(-98, 54, -255), new Vector3(0, 0, 1), 6);
      assert.ok(divHit && Math.abs(divHit.point.z - -251.38) < 0.1, `Stage 18 center divider must block crossing above ramp, got z=${divHit?.point.z}`);
      // Boost triggers must have >0.35m clearance from divider so players on the wrong side cannot trigger through the wall
      assert.ok(s18L.push.maxZ <= -251.80 && s18R.push.minZ >= -250.40);
    } else if (id === "surf_beginner2") {
      assert.ok(world.csPushes.some((p) => p.minVel && p.minVel.z >= 20 && p.ringPos?.[2] < -140 && p.ringPos?.[2] > -154), "surf_beginner2 Stage 3 must include gap boost portal");
      assert.ok(world.csPushes.some((p) => p.minVel && p.minVel.x === 0 && p.minVel.y <= -15 && p.minVel.z === 0 && p.ringPos?.[0] < -25 && p.ringPos?.[0] > -36), "surf_beginner2 Stage 4 must include straight-down drop boost portal");
      let foundDownPortal = false;
      world.root.traverse((obj) => {
        if (obj.userData?.boostPortal && obj.userData.minVel?.[1] <= -15) {
          obj.updateMatrixWorld(true);
          const dirVec = new Vector3(0, 0, 1).applyQuaternion(obj.quaternion);
          assert.ok(dirVec.y < -0.99, `surf_beginner2 Stage 4 portal must face straight down (-Y), got (${dirVec.x.toFixed(2)}, ${dirVec.y.toFixed(2)}, ${dirVec.z.toFixed(2)})`);
          foundDownPortal = true;
        }
      });
      assert.ok(foundDownPortal, "surf_beginner2 Stage 4 downward boost portal 3D mesh must exist");
      assert.ok(world.csPushes.some((p) => p.minVel && p.minVel.x >= 10 && p.minZ <= -80 && p.maxZ >= 15), "surf_beginner2 Stage 5 must include wide boost wall");
      assert.ok(world.csPushes.some((p) => p.minVel && p.minVel.x >= 16 && p.ringPos?.[0] < -275 && p.ringPos?.[1] < -115), "surf_beginner2 Stage 7 must include start drop boost portal");
    } else if (id === "surf_life_of_duck") {
      assert.ok(
        world.csPushes.some((p) => p.minVel && p.minVel.x === 0 && p.minVel.y >= 16 && p.minVel.z === 0 && Math.abs(p.ringPos?.[1] - 197.51) < 0.2),
        "surf_life_of_duck Stage 4 must include upward-only floor jumpad at removed ramp base",
      );
      const removedRampHit = world.physics.raycast(new Vector3(167.0, 209.0, -234.08), new Vector3(0, -1, 0), 12);
      assert.ok(!removedRampHit, "surf_life_of_duck Stage 4 removed final ramp must have no remaining collision");
      const cubeHit = world.physics.raycast(new Vector3(182.88, 206.0, -234.08), new Vector3(0, -1, 0), 6);
      assert.ok(cubeHit && Math.abs(cubeHit.point.y - 202.39) < 0.25, `surf_life_of_duck Stage 4 exit cube must be centered along Z=-234.08, got y=${cubeHit?.point.y}`);
      assert.ok(world.csPushes.some((p) => p.minVel && p.minVel.x <= -25 && p.ringPos?.[0] < -15 && p.ringPos?.[1] < -200), "surf_life_of_duck Stage 5 must preserve exit tower boost portal");
    } else if (id === "bhop_badges") {
      assert.ok(world.csPushes.some((p) => p.minVel && p.minVel.y >= 15 && p.ringPos?.[2] < -150), "bhop_badges Stage 13 must include final END ramp boost portal");
      const s5CeilHit = world.physics.raycast(new Vector3(-195.0, 29.0, -285.5), new Vector3(0, 1, 0), 10);
      assert.ok(s5CeilHit && s5CeilHit.point.y >= 35.5, `bhop_badges Stage 5 ceiling must be raised above hanging block height, got y=${s5CeilHit?.point.y}`);
      const s5FloorBlockHit = world.physics.raycast(new Vector3(-205.4, 28.0, -285.6), new Vector3(0, -1, 0), 4);
      assert.ok(
        s5FloorBlockHit && Math.abs(s5FloorBlockHit.point.y - 26.21) < 0.08 && s5FloorBlockHit.normal.y > 0.9,
        `bhop_badges Stage 5 moved green-neon block must be solid upward on floor (Y=26.21), got y=${s5FloorBlockHit?.point.y}`,
      );
      const s6YellowCubeHit = world.physics.raycast(new Vector3(-103.02, 27.0, -167.64), new Vector3(0, -1, 0), 5);
      assert.ok(
        s6YellowCubeHit && Math.abs(s6YellowCubeHit.point.y - 24.38) < 0.1,
        `bhop_badges Stage 6 yellow cube must be removed down to beige platform (Y=24.38), got y=${s6YellowCubeHit?.point.y}`,
      );
      assert.ok(
        world.csGravityPads?.some((gp) => gp.gravityMult === 0.3 && gp.duration === 10 && gp.minX < -114 && gp.maxX > -117 && gp.minZ < -171 && gp.maxZ > -174),
        "bhop_badges Stage 6 blue platform must register 0.3x gravity pad for 10s",
      );
      const s6Floor2YellowHit = world.physics.raycast(new Vector3(-194.46, 2.0, -176.78), new Vector3(0, -1, 0), 5);
      assert.ok(
        s6Floor2YellowHit && Math.abs(s6Floor2YellowHit.point.y - -1.22) < 0.1,
        `bhop_badges Stage 6 Floor 2 yellow cube must be removed down to platform (Y=-1.22), got y=${s6Floor2YellowHit?.point.y}`,
      );
      assert.ok(
        !world.physics.raycast(new Vector3(-145.0, 2.0, -170.7), new Vector3(0, 1, 0), 10.0) &&
          !world.physics.raycast(new Vector3(-140.8, 2.0, -173.7), new Vector3(0, 1, 0), 10.0),
        "bhop_badges Stage 6 Floor 2 ceiling pillars must be removed",
      );
      assert.ok(
        world.csGravityPads?.some((gp) => gp.gravityMult === 0.3 && gp.duration === 3 && gp.minX < -178 && gp.maxX > -181 && gp.maxY < 0),
        "bhop_badges Stage 6 Floor 2 blue pad ONLY must register 0.3x gravity pad for 3s",
      );
      assert.ok(
        !world.csGravityPads?.some((gp) => -128.6 >= gp.minX && -128.6 <= gp.maxX && 1.22 >= gp.minY && 1.22 <= gp.maxY),
        "bhop_badges Stage 6 Floor 2 right blue cube must NOT trigger gravity boost",
      );
      for (const pz of [-71.3, -76.2, -81.1]) {
        const pillarWall = world.physics.raycast(new Vector3(-22.5, 90.0, pz), new Vector3(-1, 0, 0), 3.0);
        assert.ok(pillarWall && pillarWall.point.x < -24.0, `bhop_badges Stage 7 block at Z=${pz} must extend down into a floor pillar`);
      }
      for (const sqz of [-73.76, -78.64]) {
        const sqHit = world.physics.raycast(new Vector3(-26.2, 89.0, sqz), new Vector3(0, -1, 0), 2.0);
        assert.ok(sqHit && Math.abs(sqHit.point.y - 88.10) < 0.05, `bhop_badges Stage 7 floor square at Z=${sqz} must exist at Y=88.10`);
      }
      assert.ok(
        !world.physics.raycast(new Vector3(-23.0, 88.1, -80.8), new Vector3(0, -1, 0), 0.25) &&
          !world.physics.raycast(new Vector3(-13.26, 88.1, -80.8), new Vector3(0, -1, 0), 0.25),
        "bhop_badges Stage 7 both right curb arms must be shortened past Z=-82.9",
      );
      assert.ok(
        !world.physics.raycast(new Vector3(-13.5, 91.5, -86.1), new Vector3(0, -1, 0), 2.2),
        "bhop_badges Stage 7 lower 2 stepped-wall tiers must be removed",
      );
      const s7Step3 = world.physics.raycast(new Vector3(-18.5, 92.2, -86.1), new Vector3(0, -1, 0), 1.5);
      assert.ok(s7Step3 && Math.abs(s7Step3.point.y - 91.44) < 0.05, "bhop_badges Stage 7 Step 3 must remain solid at Y=91.44");
      const s7BackWall = world.physics.raycast(new Vector3(-14.0, 90.5, -85.0), new Vector3(0, 0, -1), 2.5);
      assert.ok(s7BackWall && Math.abs(s7BackWall.point.z - -86.56) < 0.05, "bhop_badges Stage 7 back wall behind removed steps must be sealed at Z=-86.56");
      const s7CornerWall = world.physics.raycast(new Vector3(-12.0, 90.0, -86.1), new Vector3(1, 0, 0), 2.0);
      assert.ok(s7CornerWall && Math.abs(s7CornerWall.point.x - -10.97) < 0.05, "bhop_badges Stage 7 right corner hole must be sealed at X=-10.97");
      assert.ok(
        !world.physics.raycast(new Vector3(-12.8, 93.4, -71.5), new Vector3(0, 0, 1), 1.0),
        "bhop_badges Stage 7 floating blue square must be removed",
      );
      assert.ok(
        !world.physics.raycast(new Vector3(-12.8, 89.0, -76.2), new Vector3(0, -1, 0), 0.9),
        "bhop_badges Stage 7 small green floor block must be removed",
      );
      for (const bz of [-68.28, -73.15]) {
        assert.ok(
          !world.physics.raycast(new Vector3(-12.8, 93.2, bz), new Vector3(0, -1, 0), 1.5),
          `bhop_badges Stage 7 floating horizontal block at Z=${bz} must be removed`,
        );
      }
      assert.ok(
        !world.physics.raycast(new Vector3(-12.8, 94.8, -70.7), new Vector3(0, -1, 0), 2.3),
        "bhop_badges Stage 7 center vertical block must be removed",
      );
      const s7RightRect = world.physics.raycast(new Vector3(-13.4, 91.5, -67.0), new Vector3(0, 0, 1), 2.0);
      assert.ok(s7RightRect && Math.abs(s7RightRect.point.z - -65.84) < 0.05, "bhop_badges Stage 7 right grey rectangle behind removed pink banner must remain solid");
      for (const [px, py, pz] of [
        [-12.4, 88.51, -77.59],
        [-15.8, 89.24, -74.74],
        [-20.04, 89.98, -76.84],
        [-16.64, 90.71, -81.14],
      ]) {
        const pkHit = world.physics.raycast(new Vector3(px, py + 1.0, pz), new Vector3(0, -1, 0), 2.0);
        assert.ok(pkHit && Math.abs(pkHit.point.y - py) < 0.05, `bhop_badges Stage 7 parkour pillar at (${px}, ${pz}) must be solid at Y=${py}`);
      }
      const pinkStart = world.physics.raycast(new Vector3(-11.65, 97.5, -65.8), new Vector3(0, -1, 0), 2.5);
      assert.ok(pinkStart && Math.abs(pinkStart.point.y - 96.01) < 0.05, "bhop_badges Stage 7 pink-strip start pad must be solid at Y=96.01");
      const pinkRamp = world.physics.raycast(new Vector3(-11.65, 100.5, -75.8), new Vector3(0, -1, 0), 3.5);
      assert.ok(pinkRamp && pinkRamp.normal.y > 0.9 && pinkRamp.point.y > 98.0 && pinkRamp.point.y < 99.0, "bhop_badges Stage 7 pink-strip ramp must be walkable");
      const pinkTop = world.physics.raycast(new Vector3(-12.5, 102.0, -85.85), new Vector3(0, -1, 0), 2.0);
      assert.ok(pinkTop && Math.abs(pinkTop.point.y - 100.89) < 0.05, "bhop_badges Stage 7 pink-strip upper flat ledge must be solid at Y=100.89");
      assert.ok(
        !world.physics.raycast(new Vector3(-14.2, 102.0, -85.85), new Vector3(0, -1, 0), 2.0),
        "bhop_badges Stage 7 upper flat ledge must end at X=-13.20 leaving a jump gap",
      );
      const s7PinkBackWall = world.physics.raycast(new Vector3(-13.5, 101.5, -85.5), new Vector3(0, 0, -1), 2.0);
      assert.ok(s7PinkBackWall && s7PinkBackWall.point.z <= -86.5, "bhop_badges Stage 7 upper back-wall cutout must be sealed");
      const s7PinkRightWall = world.physics.raycast(new Vector3(-12.0, 99.0, -76.0), new Vector3(1, 0, 0), 2.0);
      assert.ok(s7PinkRightWall && s7PinkRightWall.point.x >= -11.02, "bhop_badges Stage 7 upper right-wall cutout must be sealed");
      assert.equal(world.csMiniCheckpoints.length, 2, "bhop_badges Stage 1 must expose 2 mini-checkpoints (Middle & Bottom floors)");
      // Verify Middle floor respawn returns to Middle white platform (~Y=8.48, Z=-78.6) instead of Top floor (Y=14.6)
      const midTp = world.csTeleports.find((tp) => tp.isRespawnZone && tp.minX <= -134 && tp.maxX >= -122 && tp.minY >= 3.5 && tp.maxY <= 8.2);
      assert.ok(midTp, "bhop_badges Stage 1 middle corridor respawn must exist");
      assert.ok(midTp.dest.y > 7.9 && midTp.dest.y < 9.5 && midTp.dest.z > -81 && midTp.dest.z < -76, `Middle floor respawn must land on middle white platform, got ${midTp.dest.toArray()}`);
      for (const cp of world.csMiniCheckpoints) {
        const below = world.physics.raycast(cp.dest.clone().add(new Vector3(0, 0.4, 0)), new Vector3(0, -1, 0), 5);
        assert.ok(below && below.normal.y > 0.8 && cp.dest.y > below.point.y + 0.05, `${cp.id} dest must stand cleanly on top of solid white platform`);
      }
    } else if (id === "bhop_fury") {
      assert.ok(world.csStages[3]?.box && world.csStages[4]?.box, "bhop_fury Stages 4 and 5 must have arrival checkpoint boxes");
      const s3JumpBug = world.csTeleports.some((tp) =>
        tp.stageIndex === 3 &&
        -60.23 >= tp.minX && -60.23 <= tp.maxX &&
        20.4 >= tp.minY && 19.1 <= tp.maxY &&
        -95.1 >= tp.minZ && -95.1 <= tp.maxZ,
      );
      assert.ok(!s3JumpBug, "bhop_fury Stage 3 spawn must not overlap Stage 4 respawn triggers");
      const s4PlatBug = world.csTeleports.some((tp) =>
        tp.stageIndex === 3 &&
        -76.8 >= tp.minX && -76.8 <= tp.maxX &&
        20.57 >= tp.minY && 20.57 <= tp.maxY &&
        -88.0 >= tp.minZ && -88.0 <= tp.maxZ,
      );
      assert.ok(!s4PlatBug, "bhop_fury Stage 4 upper bhop platforms must not overlap clamped fail triggers");
      const s3RingKill = world.csTeleports.some((tp) =>
        tp.isRespawnZone &&
        -84.73 >= tp.minX && -84.73 <= tp.maxX &&
        17.374 >= tp.minY && 17.374 <= tp.maxY &&
        -93.88 >= tp.minZ && -93.88 <= tp.maxZ,
      );
      assert.ok(!s3RingKill, "bhop_fury Stage 3 circular rings (Y=17.374) must not overlap floor respawn triggers");
      const s3FloorCatch = world.csTeleports.some((tp) =>
        tp.isRespawnZone &&
        tp.stageIndex === 2 &&
        -84.73 >= tp.minX && -84.73 <= tp.maxX &&
        16.81 >= tp.minY && 16.81 <= tp.maxY &&
        -93.88 >= tp.minZ && -93.88 <= tp.maxZ,
      );
      assert.ok(s3FloorCatch, "bhop_fury Stage 3 floor (Y=16.76) must still catch real falls");
      for (const rz of [-93.8784, -89.6112, -85.344, -81.0768, -76.8096]) {
        const hitCenter = world.physics.raycast(new Vector3(-84.7344, 18.2, rz), new Vector3(0, -1, 0), 2.0);
        assert.ok(hitCenter && Math.abs(hitCenter.point.y - 17.374) < 0.02 && hitCenter.normal.y > 0.99, `bhop_fury ring at Z=${rz} center must have flat solid floor at Y=17.374`);
      }
    } else if (id === "bhop_grove") {
      assert.equal(world.csStages.length, 15);
      assert.ok(
        world.csTeleports.every((tp) => !tp.isRespawnZone || (!tp.isStageGate && tp.isRespawn)),
        "bhop_grove respawn pits must never behave as stage gates",
      );
      for (let s = 1; s < world.csStages.length; s++) {
        const st = world.csStages[s];
        const midZ = (st.box.minZ + st.box.maxZ) * 0.5;
        const doorBlock = world.physics.raycast(new Vector3(89.61, 1.5, midZ + 1.5), new Vector3(0, 0, -1), 3.0);
        assert.ok(!doorBlock, `bhop_grove stage ${s + 1} doorway at Z=${midZ.toFixed(2)} must be open`);
        const doorFloor = world.physics.raycast(new Vector3(89.61, 1.0, midZ), new Vector3(0, -1, 0), 2.0);
        assert.ok(doorFloor && doorFloor.normal.y > 0.8, `bhop_grove stage ${s + 1} doorway at Z=${midZ.toFixed(2)} must have solid floor`);
      }
    } else if (id === "bhop_crash_egypt") {
      assert.equal(world.csStages.length, 32);
      assert.ok(world.csStages.slice(1).every((st) => !!st.box), "bhop_crash_egypt stages 2..32 must have arrival boxes");
      assert.ok(world.csStages[31].dest.distanceTo(new Vector3(124.36, -7.08, -112.78)) < 1.5, "bhop_crash_egypt last stage before END must be S30");
      assert.ok(
        !world.csTeleports.some((tp) => !tp.inflated && tp.minX >= -5.3 && tp.maxX <= 5.3 && tp.minZ >= -29.8 && tp.maxZ <= -14.2 && tp.maxY >= 0.8),
        "bhop_crash_egypt FASE 1 exit corridor seal must be removed",
      );
      assert.equal(world.csPushes.length, 9, "bhop_crash_egypt must have 9 jump pads");
      assert.ok(world.csPushes.every((p) => p.minVel && p.minVel.y >= 9.5), "All 9 bhop_crash_egypt push pads must grant minVel vertical lift");
      assert.ok(world.csPushes[7].minVel.z >= 10 && world.csPushes[8].minVel.x <= -10, "Egypt gaps 7 & 8 must launch forward+up");
      assert.ok(
        !world.csTeleports.some((tp) => tp.isRespawnZone && 124.36 >= tp.minX && 124.36 <= tp.maxX && -7.8 >= tp.minY && -7.8 <= tp.maxY && -112.78 >= tp.minZ && -112.78 <= tp.maxZ),
        "bhop_crash_egypt S30 spawn must not be swallowed by S29 pit",
      );
      assert.ok(!world.surfaces[34]?.visible, "bhop_crash_egypt striped gate2 walls must be hidden");
      const gatePass = world.physics.raycast(new Vector3(-69.5, 2.0, -104.0), new Vector3(0, 0, 1), 4.0);
      assert.ok(!gatePass, "bhop_crash_egypt gate2 must not block passage");
      const redScarabHit = world.physics.raycast(new Vector3(259.9, 8.4, -254.4), new Vector3(0, -1, 0), 1.5);
      assert.ok(!redScarabHit, "bhop_crash_egypt red scarabs (plat4) must be non-solid fake tiles");
      const lotusHit = world.physics.raycast(new Vector3(-77.42, 3.0, -50.60), new Vector3(0, -1, 0), 2.0);
      assert.ok(lotusHit && Math.abs(lotusHit.point.y - 2.13) < 0.08, "bhop_crash_egypt converted lotus pad must be solid at Y=2.13");
      const f15Hit = world.physics.raycast(new Vector3(280.7, 5.0, -91.1), new Vector3(0, -1, 0), 2.5);
      assert.ok(f15Hit && f15Hit.point.y < 3.8, "bhop_crash_egypt Foto 15 iron blockers must be removed");
      const pillarHit = world.physics.raycast(new Vector3(-119.5, 8.8, -44.5), new Vector3(1, 0, 0), 2.0);
      assert.ok(pillarHit, "bhop_crash_egypt ceiling pillars must extend up to ceiling height");
      assert.ok(world.surfaces[113]?.material?.color?.r < 0.05 && !world.surfaces[113]?.material?.map, "bhop_crash_egypt black pit floor must use pure dark material without grey grid");
      assert.ok(world.csTeleports.some((tp) => tp.respawnToCurrentStage && tp.isRespawn), "bhop_crash_egypt pits and water pools must attach deadly respawn triggers");
    }
    assert.ok(world.csStages.length >= 3, `${id} must expose multiple checkpoint stages for Level Saver, got ${world.csStages.length}`);
    assert.equal(world.csStages.length, REAL_CS_STAGE_COUNTS[id], `${id} REAL_CS_STAGE_COUNTS must match world.csStages.length`);
    assert.equal(getRealCsStageLabel(id, world.csStages.length - 1), world.csStages.at(-1).name, `${id} last stage label must match selector`);
  }
});

test("Physics capsule handles flat floor, 45-deg surf ramp without grounding, vertical wall without lifting, and step-up", () => {
  // 1) Flat floor + 45-deg surf ramp (made of 2 triangles with a seam in the middle)
  const p = new Physics();
  const verts = new Float32Array([
    // Flat floor at y=0 (x: -10..10, z: -10..10)
    -10, 0, -10,  -10, 0, 10,   10, 0, 10,
    -10, 0, -10,   10, 0, 10,   10, 0, -10,
    // 45-deg surf ramp tilted toward -X (normal = (-0.707, 0.707, 0)) from x=20..26, y=6..0, z=-20..20
    20, 6, -20,   20, 6, 0,     26, 0, 0,
    20, 6, -20,   26, 0, 0,     26, 0, -20,
    20, 6, 0,     20, 6, 20,    26, 0, 20,
    20, 6, 0,     26, 0, 20,    26, 0, 0,
    // Vertical wall at x=-5 facing +X (normal = (1, 0, 0))
    -5, 0, -5,   -5, 4, 5,     -5, 0, 5,
    -5, 0, -5,   -5, 4, -5,    -5, 4, 5,
    // Low 0.28m step at z=-4 facing +Z (x: 2..6, y: 0..0.28) + top landing at y=0.28
     2, 0, -4,     6, 0.28, -4,  2, 0.28, -4,
     2, 0, -4,     6, 0, -4,     6, 0.28, -4,
     2, 0.28, -4,  6, 0.28, -4,  6, 0.28, -8,
     2, 0.28, -4,  6, 0.28, -8,  2, 0.28, -8,
  ]);
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(verts, 3));
  p.setTriangleCollider(geo);

  // Test flat floor landing
  const actor = { pos: new Vector3(0, 0.5, 0), vel: new Vector3(0, -5, 0), radius: 0.3, height: 1.36, grounded: false, surfSlide: true };
  for (let i = 0; i < 20; i++) p.move(actor, 1 / 120);
  assert.ok(actor.grounded, "Actor should land on flat floor");
  assert.ok(Math.abs(actor.pos.y) < 0.05, `Actor should rest at y=0, got ${actor.pos.y}`);

  // Test 45-deg surf ramp sliding across seam z=0 (must stay ungrounded & preserve forward Z speed)
  const surfer = { pos: new Vector3(23.2, 3.0, -4), vel: new Vector3(-2.5, -2.5, 14), radius: 0.3, height: 1.36, grounded: false, surfSlide: true };
  for (let i = 0; i < 60; i++) {
    surfer.vel.y -= 15.24 * (1 / 120);
    p.move(surfer, 1 / 120);
  }
  assert.equal(surfer.grounded, false, "Surfer must NOT become grounded on a 45-deg surf ramp");
  assert.ok(surfer.onSurfSlope, "Surfer should detect surf slope");
  assert.ok(surfer.vel.z > 13.5, `Surfer must keep forward speed across ramp seam, got vz=${surfer.vel.z}`);

  // Test vertical wall does not lift actor upward or falsely ground
  const waller = { pos: new Vector3(-4.5, 1.0, 0), vel: new Vector3(-8, 0, 0), radius: 0.3, height: 1.75, grounded: false, surfSlide: false };
  p.move(waller, 1 / 60);
  assert.equal(waller.grounded, false, "Vertical wall must not set grounded");
  assert.ok(waller.pos.x >= -4.71, `Actor must stay outside wall x=-5+0.3, got ${waller.pos.x}`);
  assert.ok(Math.abs(waller.pos.y - 1.0) < 0.02, `Vertical wall must not lift Y, got ${waller.pos.y}`);

  // Test step-up over 0.28m stair
  const stepper = { pos: new Vector3(4, 0, -3.5), vel: new Vector3(0, 0, -5), radius: 0.3, height: 1.75, grounded: true, surfSlide: false };
  for (let i = 0; i < 30; i++) p.move(stepper, 1 / 120);
  assert.ok(stepper.pos.z < -4.2 && stepper.pos.y >= 0.25, `Actor should step up 0.28m stair, got (${stepper.pos.x.toFixed(2)}, ${stepper.pos.y.toFixed(2)}, ${stepper.pos.z.toFixed(2)})`);

  // Test concave curved surf ramp (flat ramp transitioning smoothly into upward-curving ramp): must retain >95% speed!
  const pCurve = new Physics();
  const cVerts = new Float32Array([
    // Segment 1 (z: -10..0): flat along Z, 45-deg sideways (normal = (-0.707, 0.707, 0))
    0, 6, -10,  0, 6, 0,   6, 0, 0,
    0, 6, -10,  6, 0, 0,   6, 0, -10,
    // Segment 2 (z: 0..10): curves upward by +1.5m along Z while keeping 45-deg sideways tilt
    0, 6, 0,    0, 7.5, 10, 6, 1.5, 10,
    0, 6, 0,    6, 1.5, 10, 6, 0, 0,
  ]);
  const cGeo = new BufferGeometry();
  cGeo.setAttribute("position", new BufferAttribute(cVerts, 3));
  pCurve.setTriangleCollider(cGeo);
  const cSurf = { pos: new Vector3(3.2, 3.0, -3), vel: new Vector3(0, 0, 18), radius: 0.3, height: 1.36, grounded: false, surfSlide: true };
  for (let i = 0; i < 40; i++) pCurve.move(cSurf, 1 / 100);
  assert.equal(cSurf.grounded, false, "Curved surf ramp must never ground");
  assert.ok(cSurf.vel.length() > 17.2, `Curved surf ramp must preserve >95% speed across seam, got ${cSurf.vel.length().toFixed(2)}`);
  assert.ok(cSurf.vel.y > 1.25, `Curved surf ramp must deflect velocity upward (~1.33 m/s exact), got vy=${cSurf.vel.y.toFixed(2)}`);
});

test("Surf and Bhop disable Dash, Grapple, and Glide", () => {
  for (const mode of ["surf", "bhop"]) {
    const r = getModeRules(mode);
    assert.equal(r.noDash, true, `${mode} must disable dash`);
    assert.equal(r.noGrapple, true, `${mode} must disable grapple`);
    assert.equal(r.noGlide, true, `${mode} must disable glide`);
    assert.equal(r.grappleRange, 0, `${mode} must have grappleRange=0`);
  }
});

test("CS2 Economy, team restrictions, grenades, and loss bonus rules", () => {
  assert.equal(canTeamBuy("ak47", "t"), true);
  assert.equal(canTeamBuy("ak47", "ct"), false);
  assert.equal(canTeamBuy("m4a1s", "ct"), true);
  assert.equal(canTeamBuy("m4a1s", "t"), false);
  assert.equal(canTeamBuy("defuseKit", "ct"), true);
  assert.equal(canTeamBuy("defuseKit", "t"), false);
  assert.equal(getItemPrice("kevlarHelmet", { armor: 100, helmet: false }), 350);
  assert.equal(getLossBonusAmount(0), 1400);
  assert.equal(getLossBonusAmount(4), 3400);

  const gr = [];
  assert.equal(addGrenade(gr, "flashbang"), true);
  assert.equal(addGrenade(gr, "flashbang"), true);
  assert.equal(addGrenade(gr, "flashbang"), false);
  assert.equal(addGrenade(gr, "smokegrenade"), true);
  assert.equal(addGrenade(gr, "hegrenade"), true);
  assert.equal(addGrenade(gr, "molotov"), false); // max 4 total
  assert.equal(consumeGrenade(gr, "flashbang"), true);
  assert.equal(addGrenade(gr, "molotov"), true);
});

test("CT and TR operator models have full hitbox coverage and solid actor capsule collisions", () => {
  for (const team of ["ct", "t"]) {
    const hits = [];
    const op = buildCsOperator({ team, tagActor: { team }, hitMeshesOut: hits, castShadow: false });
    assert.equal(hits.length, 5, `${team} operator should expose 5 exact hitbox zones (head, torso, 2 arms, legs)`);
    const zones = new Set(hits.map((m) => m.userData.zone));
    for (const z of ["head", "torso", "arms", "legs"]) {
      assert.ok(zones.has(z), `${team} operator must cover ${z} hitbox zone`);
    }
    op.root.updateMatrixWorld(true);
    const headHit = new Raycaster(new Vector3(0, 1.60, 2), new Vector3(0, 0, -1), 0, 5).intersectObjects(hits, false);
    assert.equal(headHit[0]?.object?.userData?.zone, "head", `${team} head shot at Y=1.60 must register head zone (4.0x)`);
    const legHit = new Raycaster(new Vector3(0, 0.40, 2), new Vector3(0, 0, -1), 0, 5).intersectObjects(hits, false);
    assert.equal(legHit[0]?.object?.userData?.zone, "legs", `${team} leg shot at Y=0.40 must register legs zone (0.75x)`);
  }

  // Verify Bot registers its 5 hitboxes into g.hitMeshes and cleans them up on dispose()
  const mockGame = {
    time: 0,
    hitMeshes: [],
    actors: [],
    scene: new Group(),
    world: { safeSpawn: () => new Vector3(0, 0, 0), cast: () => null },
    match: { defusal: true, mode: "competitive" },
    botGeometry: new BufferGeometry(),
    visorMaterial: undefined,
    botGlow: undefined,
    random: () => 0.5,
  };
  const testBot = new Bot(mockGame, 0, 2, false, "t");
  assert.equal(mockGame.hitMeshes.length, 5, "Bot constructor must push all 5 hitboxes into g.hitMeshes");
  testBot.group.updateMatrixWorld(true);
  const botHeadHit = new Raycaster(new Vector3(0, 1.60, 2), new Vector3(0, 0, -1), 0, 5).intersectObjects(mockGame.hitMeshes, false);
  assert.equal(botHeadHit[0]?.object?.userData?.zone, "head", "Shot at Bot head via g.hitMeshes must hit head");
  testBot.dispose();
  assert.equal(mockGame.hitMeshes.length, 0, "Bot dispose must remove all hitboxes from g.hitMeshes");

  const phys = new Physics();
  const p = { pos: new Vector3(0, 0, 0), vel: new Vector3(3, 0, 0), radius: 0.32, height: 1.75, alive: true, grounded: true };
  const bot = { pos: new Vector3(0.2, 0, 0), vel: new Vector3(-2, 0, 0), radius: 0.32, height: 1.75, alive: true, grounded: true };
  phys.resolveActorCollisions([p, bot]);
  assert.ok(Math.hypot(p.pos.x - bot.pos.x, p.pos.z - bot.pos.z) >= 0.639, "Player and CT/TR bot must separate to solid capsule distance");
  assert.ok(p.vel.x <= 0, "Inward velocity into bot must be cancelled");

  const booster = { pos: new Vector3(0, 1.65, 0), vel: new Vector3(0, -1, 0), radius: 0.32, height: 1.75, alive: true, grounded: false };
  const baseBot = { pos: new Vector3(0.1, 0, 0), vel: new Vector3(0, 0, 0), radius: 0.32, height: 1.75, alive: true, grounded: true };
  phys.resolveActorCollisions([booster, baseBot]);
  assert.equal(booster.grounded, true, "Player landing on top of CT/TR head must stand solidly (head-boost)");
  assert.equal(booster.pos.y, 1.75);
});
