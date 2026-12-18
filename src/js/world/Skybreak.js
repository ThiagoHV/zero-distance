import * as T from "../../vendor/three.module.js";
import { Physics } from "../core/Physics.js";
import { MAPS, resolveMapId } from "./MapCatalog.js";
import { attachRealCsMap, REAL_CS_MAP_IDS } from "./RealCsMaps.js";
import { attachRealDefusalMap, REAL_DEFUSAL_MAP_IDS } from "./RealDefusalMaps.js";

export class Skybreak {
  constructor(scene, mapId = "de_dust2", options = {}) {
    this.scene = scene;
    this.id = resolveMapId(mapId);
    this.mapStyle = options.mapStyle || "original";
    this.meta = MAPS[this.id];
    this.root = new T.Group();
    scene.add(this.root);
    this.physics = new Physics();
    this.surfaces = [];
    this.pads = [];
    this.nodes = [];
    this.spawns = [];
    this.teamSpawns = { t: [], ct: [] };
    this.bombsites = [];
    this.buyZones = [];
    this.ladders = [];
    this.doors = [];
    this.smokes = [];
    this.decor = [];
    this.animated = [];
    this.mapAnimated = [];
    this.sharedGeo = new T.BoxGeometry(1, 1, 1);
    this.materials = new Map();
    this.ray = new T.Raycaster();
    this.tmp = new T.Vector3();
    this.hits = [];
    this.waterZones = [];
    this.voidStartY = -20;
    this.voidSeconds = 2;
    this.aiBounds = { x: 110, z: 110 };
    this.spawnYaw = 0;
    this.courseYaw = -Math.PI / 2;
    this.ready = Promise.resolve(this);

    const isRealCs = REAL_CS_MAP_IDS.includes(this.id);
    const isRealDefusal = REAL_DEFUSAL_MAP_IDS.includes(this.id);

    if (isRealDefusal) {
      attachRealDefusalMap(this, this.id, { renderer: options.renderer || null, mapStyle: this.mapStyle });
    } else if (isRealCs) {
      attachRealCsMap(this, this.id);
    }

    this.trainingSpawn ||= new T.Vector3(0, 0.2, 0);
    this.trainingYaw ??= 0;
    this.trainingTargets ||= [];
    this.courseSpawn ||= new T.Vector3(0, 0.2, 0);
  }

  update(time, _settings, dt = 0.016) {
    if (this.isRealDefusalMap) {
      this.updateDefusal?.(dt);
      return;
    }
    if (REAL_CS_MAP_IDS.includes(this.id)) {
      for (const a of this.mapAnimated || []) {
        if (a.type !== "surfTurbo") continue;
        a.ring.rotation.z = time * 1.4;
        a.inner.rotation.z = -time * 2.4;
        a.halo.scale.setScalar(0.96 + Math.sin(time * 4.5 + a.phase) * 0.08);
        if (a.chevrons) {
          for (let ci = 0; ci < a.chevrons.length; ci++) {
            const c = a.chevrons[ci];
            const cycle = ((time * 1.8 + ci / a.chevrons.length) % 1 + 1) % 1;
            if (a.upArrows) c.position.y = (cycle - 0.5) * 2.6;
            else c.position.z = (cycle - 0.5) * 2.2;
            c.material.opacity = Math.sin(cycle * Math.PI) * 0.92;
          }
        }
      }
    }
  }

  material(c) {
    if (!this.materials.has(c)) {
      this.materials.set(c, new T.MeshLambertMaterial({ color: c }));
    }
    return this.materials.get(c);
  }

  node(x, y, z, tag = "COVER") {
    const n = { pos: new T.Vector3(x, y, z), tag, links: [] };
    this.nodes.push(n);
    return n;
  }

  isWaterColumn(pos) {
    return this.waterZones.some(
      (z) => pos.x >= z.minX && pos.x <= z.maxX && pos.z >= z.minZ && pos.z <= z.maxZ,
    );
  }

  waterAt(pos) {
    return this.waterZones.some(
      (z) => pos.x >= z.minX && pos.x <= z.maxX && pos.z >= z.minZ && pos.z <= z.maxZ && pos.y <= z.level,
    );
  }

  isVoidFall(pos) {
    return pos.y < this.voidStartY && !this.isWaterColumn(pos);
  }

  nearestNode(pos) {
    let best = 0;
    let d = Infinity;
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.navigable === false) continue;
      const dist = n.pos.distanceToSquared(pos);
      if (dist < d) {
        d = dist;
        best = i;
      }
    }
    return best;
  }

  visible(a, b, checkSmokes = true) {
    this.tmp.subVectors(b, a);
    const d = this.tmp.length();
    if (d < 0.05) return true;
    const dir = this.tmp.multiplyScalar(1 / d);
    const maxD = Math.max(0, d - 0.15);
    if (this.physics.bulletCollider) {
      if (this.physics.raycastBullet(a, dir, maxD)) return false;
    } else if (this.physics.triangleCollider) {
      if (this.physics.raycast(a, dir, maxD)) return false;
    } else if (this.surfaces.length) {
      this.ray.set(a, dir);
      this.ray.far = maxD;
      this.hits.length = 0;
      this.ray.intersectObjects(this.surfaces, false, this.hits);
      if (this.hits.length) return false;
    }
    if (checkSmokes && this.smokes?.length) {
      for (const s of this.smokes) {
        if (!s.active) continue;
        // Distance from sphere center s.pos to segment a->b
        const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
        const apx = s.pos.x - a.x, apy = s.pos.y - a.y, apz = s.pos.z - a.z;
        const denom = abx * abx + aby * aby + abz * abz || 1;
        const t = Math.max(0, Math.min(1, (apx * abx + apy * aby + apz * abz) / denom));
        const cx = a.x + abx * t - s.pos.x;
        const cy = a.y + aby * t - s.pos.y;
        const cz = a.z + abz * t - s.pos.z;
        if (cx * cx + cy * cy + cz * cz <= s.radius * s.radius) return false;
      }
    }
    return true;
  }

  cast(origin, dir, max = 200) {
    if (this.physics.bulletCollider) return this.physics.raycastBullet(origin, dir, max);
    if (this.physics.triangleCollider) return this.physics.raycast(origin, dir, max);
    this.ray.set(origin, dir);
    this.ray.far = max;
    this.hits.length = 0;
    this.ray.intersectObjects(this.surfaces, false, this.hits);
    return this.hits[0] || null;
  }

  safeSpawn(actors = [], recent = [], team = null) {
    const pool =
      team && this.teamSpawns?.[team]?.length
        ? this.teamSpawns[team].map((s) => s.pos)
        : this.spawns;
    if (!pool?.length) return new T.Vector3(0, 0.2, 0);
    let best = pool[0];
    let score = -Infinity;
    for (const p of pool) {
      let value = 100;
      for (const a of actors) {
        if (!a?.alive) continue;
        const d = p.distanceTo(a.pos);
        const vis = this.visible(
          new T.Vector3(p.x, p.y + 1.6, p.z),
          new T.Vector3(a.pos.x, a.pos.y + 1.6, a.pos.z),
          false,
        );
        value = Math.min(value, d - (vis ? 22 : 0));
      }
      for (const k of recent) if (p.distanceTo(k) < 4) value -= 25;
      if (value > score) {
        score = value;
        best = p;
      }
    }
    return best.clone();
  }

  setDebug(enabled) {
    if (!this.debugGroup) {
      this.debugGroup = new T.Group();
      for (const b of this.physics.boxes) this.debugGroup.add(new T.Box3Helper(b, 0xffaa55));
      for (const s of this.bombsites || []) {
        this.debugGroup.add(
          new T.Box3Helper(
            new T.Box3(new T.Vector3(s.minX, s.minY, s.minZ), new T.Vector3(s.maxX, s.maxY, s.maxZ)),
            0xff4444,
          ),
        );
      }
      this.root.add(this.debugGroup);
    }
    this.debugGroup.visible = enabled;
  }

  dispose() {
    if (this.debugGroup?.parent) this.debugGroup.parent.remove(this.debugGroup);
    if (this.root?.parent) this.root.parent.remove(this.root);
    const geometries = new Set();
    const materials = new Set();
    this.root?.traverse?.((o) => {
      if (o.userData?.exactMapAsset) return;
      if (o.geometry) geometries.add(o.geometry);
      if (Array.isArray(o.material)) o.material.forEach((m) => materials.add(m));
      else if (o.material) materials.add(o.material);
    });
    geometries.add(this.sharedGeo);
    for (const g of geometries) g?.dispose?.();
    for (const m of materials) {
      if (!this.isRealCsCourse && m?.map) m.map.dispose?.();
      m?.dispose?.();
    }
    this.materials.clear();
    this.physics.triangleCollider?.dispose?.();
    this.physics.triangleCollider = null;
    this.physics.bulletCollider?.dispose?.();
    this.physics.bulletCollider = null;
    this.physics.dynamicBoxes.length = 0;
    this.physics.boxes.length = 0;
    this.physics.slopes.length = 0;
    this.physics.grid.clear();
    this.surfaces.length = 0;
    this.nodes.length = 0;
    this.spawns.length = 0;
    this.pads.length = 0;
  }
}
