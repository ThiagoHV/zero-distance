import { addTraversal } from "./Traversal.js";
import * as T from "../../vendor/three.module.js";
import { dressArena, animateArena } from "./ArtDirection.js";
import { attachMapScenery, animateMapScenery } from "./MapScenery.js";
import { Physics } from "../core/Physics.js";
import { MAPS, resolveMapId } from "./MapCatalog.js";
import { buildOpenFireMap, animateOpenFireMap, OPENFIRE_MAP_IDS } from "./OpenFireMaps.js";
import { buildIonfallMap, animateIonfallMap, IONFALL_MAP_IDS } from "./IonfallMaps.js";
import { attachRealCsMap, REAL_CS_MAP_IDS } from "./RealCsMaps.js";
export class Skybreak {
  constructor(scene, mapId = "skybreak") {
    this.scene = scene;
    this.id = resolveMapId(mapId);
    this.meta = MAPS[this.id];
    this.root = new T.Group();
    scene.add(this.root);
    this.physics = new Physics();
    this.surfaces = [];
    this.pads = [];
    this.nodes = [];
    this.spawns = [];
    this.decor = [];
    this.animated = [];
    this.mapAnimated = [];
    this.sharedGeo = new T.BoxGeometry(1, 1, 1);
    this.materials = new Map();
    this.ray = new T.Raycaster();
    this.tmp = new T.Vector3();
    this.hits = [];
    this.waterZones = [];
    this.voidStartY = -2.5;
    this.voidSeconds = 4;
    this.aiBounds = { x: 52, z: 52 };
    this.spawnYaw = -0.6;
    this.courseYaw = -Math.PI / 2;
    this.ready = Promise.resolve(this);
    const exactMap = OPENFIRE_MAP_IDS.includes(this.id) || IONFALL_MAP_IDS.includes(this.id);
    const isRealCs = REAL_CS_MAP_IDS.includes(this.id);
    if (OPENFIRE_MAP_IDS.includes(this.id)) {
      buildOpenFireMap(this, this.id);
    } else if (IONFALL_MAP_IDS.includes(this.id)) {
      buildIonfallMap(this, this.id);
    } else if (isRealCs) {
      attachRealCsMap(this, this.id);
    } else {
      this.build();
      addTraversal(this);
      dressArena(this);
      attachMapScenery(this, this.id);
    }
    this.trainingSpawn ||= new T.Vector3(24, 0.1, 31);
    this.trainingYaw ??= 0;
    this.trainingTargets ||= Array.from({ length: 7 }, (_, i) =>
      new T.Vector3(12 + i * 4, 0.1, i === 4 ? -36 : 8 - (i % 2) * 8),
    );
    this.courseSpawn ||= new T.Vector3(-44, 0.1, -37);
    if (exactMap) {
      this.ready = Promise.resolve(this.ready).then(() => {
        this.connectNodes();
        this.markNavigable();
        this.validateSpawns();
        return this;
      });
    } else if (!isRealCs) {
      this.markNavigable();
      this.validateSpawns();
    }
    this.batchStatic();
  }

  update(time, settings) {
    if (OPENFIRE_MAP_IDS.includes(this.id)) animateOpenFireMap(this, time);
    else if (IONFALL_MAP_IDS.includes(this.id)) animateIonfallMap(this, time, 0);
    else if (REAL_CS_MAP_IDS.includes(this.id)) {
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
    } else animateArena(this, time, settings);
    animateMapScenery(this, time);
  }
  pad(x, y, z, vx = 0, vy = 24, vz = 0, label = "JUMP PAD", target = null) {
    const p = new T.Vector3(x, y, z);
    p.velocity = new T.Vector3(vx, vy, vz);
    p.directional = Math.abs(vx) + Math.abs(vz) > 0.01;
    p.label = label;
    p.radius = 1.7;
    p.target = target?.clone?.() || null;
    this.pads.push(p);
    this.node(x, y + 0.02, z, "JUMP_PAD");
    return p;
  }
  connectNodes() {
    for (const n of this.nodes) n.links.length = 0;
    const cell=15,buckets=new Map(),key=(x,z)=>x+","+z;
    for(let i=0;i<this.nodes.length;i++){
      const p=this.nodes[i].pos,k=key(Math.floor(p.x/cell),Math.floor(p.z/cell));
      if(!buckets.has(k))buckets.set(k,[]);
      buckets.get(k).push(i);
    }
    for(let i=0;i<this.nodes.length;i++){
      const a=this.nodes[i],cx=Math.floor(a.pos.x/cell),cz=Math.floor(a.pos.z/cell);
      for(let ox=-1;ox<=1;ox++)for(let oz=-1;oz<=1;oz++){
        const list=buckets.get(key(cx+ox,cz+oz));if(!list)continue;
        for(const j of list){
          if(j<=i)continue;
          const b=this.nodes[j],dist=a.pos.distanceTo(b.pos),dy=Math.abs(a.pos.y-b.pos.y);
          if(dist<15&&dy<4&&this.visible(
            a.pos.clone().add(new T.Vector3(0,1.6,0)),
            b.pos.clone().add(new T.Vector3(0,1.6,0)),
          )){a.links.push(j);b.links.push(i);}
        }
      }
    }
    const nearestRaw=(pos)=>{
      let best=0,d=Infinity;
      for(let i=0;i<this.nodes.length;i++){
        const dist=this.nodes[i].pos.distanceToSquared(pos);
        if(dist<d){d=dist;best=i;}
      }
      return best;
    };
    for(const pad of this.pads){
      if(!pad.target)continue;
      const a=nearestRaw(pad),b=nearestRaw(pad.target);
      if(a!==b){
        if(!this.nodes[a].links.includes(b))this.nodes[a].links.push(b);
        if(!this.nodes[b].links.includes(a))this.nodes[b].links.push(a);
      }
    }
  }
  isWaterColumn(pos) {
    return this.waterZones.some(z => pos.x >= z.minX && pos.x <= z.maxX && pos.z >= z.minZ && pos.z <= z.maxZ);
  }
  waterAt(pos) {
    return this.waterZones.some(z => pos.x >= z.minX && pos.x <= z.maxX && pos.z >= z.minZ && pos.z <= z.maxZ && pos.y <= z.level);
  }
  isVoidFall(pos) {
    return pos.y < this.voidStartY && !this.isWaterColumn(pos);
  }
  markNavigable() {
    const seen = new Set(), components = [];
    for (let start = 0; start < this.nodes.length; start++) {
      if (seen.has(start)) continue;
      const queue = [start], component = [];
      seen.add(start);
      while (queue.length) {
        const i = queue.shift(); component.push(i);
        for (const next of this.nodes[i].links) if (!seen.has(next)) { seen.add(next); queue.push(next); }
      }
      components.push(component);
    }
    const main = components.sort((a,b)=>b.length-a.length)[0] || [];
    const mainSet = new Set(main);
    this.nodes.forEach((n,i)=>n.navigable=mainSet.has(i));
  }
  nearestNode(pos) {
    let best = 0,
      d = Infinity;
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
  route(from, to) {
    const start = this.nearestNode(from),
      goal = this.nearestNode(to);
    if (start === goal) return [this.nodes[goal]];
    const cost = new Float32Array(this.nodes.length).fill(Infinity),
      parent = new Int16Array(this.nodes.length).fill(-1),
      open = new Set([start]);
    cost[start] = 0;
    while (open.size) {
      let current = -1,
        best = Infinity;
      for (const n of open) {
        const score =
          cost[n] + this.nodes[n].pos.distanceTo(this.nodes[goal].pos);
        if (score < best) {
          best = score;
          current = n;
        }
      }
      if (current === goal) break;
      open.delete(current);
      for (const next of this.nodes[current].links) {
        const step =
          cost[current] +
          this.nodes[current].pos.distanceTo(this.nodes[next].pos);
        if (step < cost[next]) {
          cost[next] = step;
          parent[next] = current;
          open.add(next);
        }
      }
    }
    if (parent[goal] < 0) return [];
    const path = [];
    for (let n = goal; n !== start; n = parent[n]) {
      if (n < 0) return [];
      path.push(this.nodes[n]);
    }
    return path.reverse();
  }
  batchStatic() {
    const groups = new Map();
    for (const m of [...this.root.children]) {
      if (m.geometry !== this.sharedGeo || m.isInstancedMesh) continue;
      if (!groups.has(m.material)) groups.set(m.material, []);
      groups.get(m.material).push(m);
      this.root.remove(m);
    }
    for (const [mat, meshes] of groups) {
      const inst = new T.InstancedMesh(this.sharedGeo, mat, meshes.length);
      meshes.forEach((m, i) => {
        m.updateMatrix();
        inst.setMatrixAt(i, m.matrix);
      });
      inst.castShadow = true;
      inst.receiveShadow = true;
      inst.computeBoundingSphere();
      this.root.add(inst);
    }
  }
  material(c) {
    if (!this.materials.has(c))
      this.materials.set(c, new T.MeshLambertMaterial({ color: c }));
    return this.materials.get(c);
  }
  box(x, y, z, w, h, d, c = 0x324956, solid = true) {
    const m = new T.Mesh(this.sharedGeo, this.material(c));
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    m.castShadow = solid;
    m.receiveShadow = true;
    this.root.add(m);
    if (solid) {
      this.physics.add(m);
      this.surfaces.push(m);
    }
    return m;
  }
  node(x, y, z, tag = "COVER") {
    const n = { pos: new T.Vector3(x, y, z), tag, links: [] };
    this.nodes.push(n);
    return n;
  }
  platform(x, y, z, w, d, c = 0x3c5662) {
    this.box(x, y - 0.4, z, w, 0.8, d, c);
    this.box(x, y + 0.025, z, w, 0.05, 0.1, 0xa4bab4, false);
    this.node(x, y + 0.02, z, "HIGH_GROUND");
  }
  build() {
    this.box(0, -2, 0, 112, 4, 112, 0x526766);
    // The underground passes beneath a raised industrial deck, with two open exits.
    this.platform(-24, 5, 0, 24, 22);
    for (const x of [-35, -13]) {
      this.box(x, 2.5, 0, 1, 5, 22, 0x253843);
    }
    for (let i = 0; i < 14; i++) {
      this.box(-24, 0.18 * i, -19 + i * 0.55, 7, 0.36 * (i + 1), 0.6, 0x40535a);
      this.node(-24, 0.36 * (i + 1), -19 + i * 0.55, "FLANK");
    }
    this.box(0, 5, 0, 9, 10, 9, 0x243c4b);
    this.platform(0, 10.2, 0, 14, 14);
    this.box(0, 13, 0, 4, 5.5, 4, 0x293e49);
    this.platform(0, 16, 0, 8, 8);
    this.box(0, 20, 0, 0.7, 8, 0.7, 0x99b2ac);
    this.box(0, 18.4, 0, 7, 0.3, 0.6, 0xdfff77, false);
    for (let i = 0; i < 27; i++) {
      const x = 9,
        z = 15 - i * 0.72,
        y = (i + 1) * 0.38;
      this.box(x, y / 2, z, 3, y, 0.75, 0x405967);
      this.node(x, y, z, "HIGH_GROUND");
    }
    this.platform(7, 10.26, -5, 5, 4);
    // Interrupted bridge and skyline route.
    for (const [x, y, z, w, d] of [
      [0, 8, 15, 6, 9],
      [0, 8, 28, 6, 9],
      [0, 8, 40, 8, 9],
      [18, 13, -16, 9, 7],
      [30, 17, -20, 8, 8],
      [20, 21, -32, 8, 8],
      [-10, 13, -16, 8, 8],
      [-23, 10, -23, 9, 8],
    ])
      this.platform(x, y, z, w, d);
    for (const z of [12, 29, 40]) {
      this.box(-2.8, 8.8, z, 0.2, 1.6, 4, 0x7b9694);
      this.box(2.8, 8.8, z, 0.2, 1.6, 4, 0x7b9694);
    }
    for (const [x, z] of [
      [-29, 5],
      [-19, -5],
      [-27, -5],
    ]) {
      this.box(x, 6.5, z, 5, 3, 4, 0x735e50);
      this.box(x, 8.02, z, 5.2, 0.08, 4.2, 0xb19875, false);
    }
    // Canyon cliffs remain reachable by the ten-metre grapple.
    for (let i = 0; i < 7; i++) {
      const x = 41 + (i % 2) * 3,
        z = -33 + i * 9,
        h = 5 + (i % 3) * 3;
      this.box(x, h / 2, z, 8, h, 7, 0x686d62);
      this.node(x, h, z, "GRAPPLE");
    }
    for (const [x, z, w, d] of [
      [-8, 24, 4, 3],
      [20, 26, 4, 3],
      [30, 12, 3, 5],
      [-36, 26, 5, 4],
      [18, -4, 3, 4],
      [-8, -30, 4, 3],
      [23, 40, 4, 4],
      [-35, -33, 5, 3],
      [-18, 32, 3, 3],
      [30, -37, 4, 3],
    ]) {
      this.box(x, 1.5, z, w, 3, d, 0x344c55);
      this.node(x + 4, 0, z, "COVER");
    }
    for (const [x, z] of [
      [7, 16],
      [-8, -10],
      [32, -21],
      [-25, -28],
      [0, 41],
    ]) {
      this.box(x, 0.13, z, 2.6, 0.26, 2.6, 0xdfff77);
      this.box(x, 0.28, z, 1.8, 0.03, 1.8, 0x182b33, false);
      this.pad(x, 0, z, 0, 24, 0);
    }
    this.regions = [
      ["CENTRAL TOWER", 0, 10.3, 5],
      ["BROKEN BRIDGE", 0, 8.1, 28],
      ["INDUSTRIAL DISTRICT", -24, 5.1, 8],
      ["CLIFFSIDE", 40, 5.1, -33],
      ["OPEN VALLEY", 26, 0.1, 29],
      ["UNDERGROUND", -24, 0.1, 0],
      ["SKY PLATFORMS", 20, 21.1, -32],
    ];
    for (const [x, z] of [
      [-42, 40],
      [38, 40],
      [-42, -40],
      [30, -42],
      [0, 46],
      [45, 0],
      [-43, 0],
      [15, 15],
      [-18, 24],
      [-4, -23],
    ]) {
      this.spawns.push(new T.Vector3(x, 0.05, z));
      this.node(x, 0.05, z, "FLANK");
    }
    for (let x = -40; x <= 40; x += 10)
      for (let z = -40; z <= 40; z += 10) {
        const pos = new T.Vector3(x, 0.1, z);
        let obstructed = false;
        for (const b of this.physics.query(pos, 1))
          if (b.containsPoint(new T.Vector3(x, 1, z))) obstructed = true;
        if (!obstructed) this.node(x, 0.02, z, "PATROL");
      }
    // Navigation edges are only linked through clear space. Special vertical links use jump/grapple.
    for (let i = 0; i < this.nodes.length; i++)
      for (let j = i + 1; j < this.nodes.length; j++) {
        const a = this.nodes[i],
          b = this.nodes[j],
          dist = a.pos.distanceTo(b.pos),
          dy = Math.abs(a.pos.y - b.pos.y);
        if (
          dist < 15 &&
          dy < 4 &&
          this.visible(
            a.pos.clone().add(new T.Vector3(0, 1.6, 0)),
            b.pos.clone().add(new T.Vector3(0, 1.6, 0)),
          )
        ) {
          a.links.push(j);
          b.links.push(i);
        }
      }
    const mountainGeo = new T.ConeGeometry(1, 1, 5);
    const mountains = new T.InstancedMesh(
      mountainGeo,
      this.material(0x718680),
      36,
    );
    const dummy = new T.Object3D();
    for (let i = 0; i < 36; i++) {
      const angle = (i / 36) * Math.PI * 2,
        rad = 88 + (i % 4) * 9;
      dummy.position.set(Math.sin(angle) * rad, 4, Math.cos(angle) * rad);
      dummy.scale.set(13 + (i % 5) * 4, 22 + (i % 7) * 8, 15 + (i % 3) * 5);
      dummy.rotation.y = i;
      dummy.updateMatrix();
      mountains.setMatrixAt(i, dummy.matrix);
    }
    this.root.add(mountains);
    this.decor.push(mountains);
    const lineMat = new T.LineBasicMaterial({
      color: 0xa4c4bc,
      transparent: true,
      opacity: 0.16,
    });
    const grid = new T.GridHelper(110, 22, 0x95c4b0, 0x95c4b0);
    grid.position.y = 0.012;
    grid.material.transparent = true;
    grid.material.opacity = 0.15;
    this.root.add(grid);
    // Repeated warning strips are instanced; material detail is adjustable.
    const stripes = new T.InstancedMesh(
      this.sharedGeo,
      this.material(0xa9b77e),
      36,
    );
    for (let i = 0; i < 36; i++) {
      dummy.position.set(-12 + i * 0.7, 0.04, 34);
      dummy.scale.set(0.28, 0.02, 1.2);
      dummy.rotation.set(0, -0.4, 0);
      dummy.updateMatrix();
      stripes.setMatrixAt(i, dummy.matrix);
    }
    this.root.add(stripes);
    this.stripes = stripes;
    this.checkpoints = [
      { p: new T.Vector3(-37, 1, -37), label: "SPRINT", action: "sprint" },
      { p: new T.Vector3(-30, 2, -37), label: "PULO", action: "jump" },
      { p: new T.Vector3(-18, 1, -37), label: "DASH", action: "dash" },
      { p: new T.Vector3(-10, 12, -16), label: "GRAPPLE", action: "grapple" },
      { p: new T.Vector3(0, 9, 15), label: "GLIDE", action: "glide" },
      { p: new T.Vector3(0, 9, 40), label: "COMBO • CHEGADA", action: "combo" },
    ];
    this.rings = this.checkpoints.map((c) => {
      const m = new T.Mesh(
        new T.TorusGeometry(1.3, 0.09, 6, 24),
        new T.MeshBasicMaterial({ color: 0xdfff77 }),
      );
      m.position.copy(c.p);
      m.visible = false;
      this.root.add(m);
      return m;
    });
  }
  visible(a, b) {
    this.tmp.subVectors(b, a);
    const d = this.tmp.length();
    this.ray.set(a, this.tmp.normalize());
    this.ray.far = Math.max(0, d - 0.2);
    this.hits.length = 0;
    this.ray.intersectObjects(this.surfaces, false, this.hits);
    return !this.hits.length;
  }
  cast(origin, dir, max = 200) {
    if(this.physics.triangleCollider)return this.physics.raycast(origin,dir,max);
    this.ray.set(origin, dir);
    this.ray.far = max;
    this.hits.length = 0;
    this.ray.intersectObjects(this.surfaces, false, this.hits);
    return this.hits[0] || null;
  }
  isPointClearForSpawn(pt) {
    const down = new T.Vector3(0, -1, 0);
    const up = new T.Vector3(0, 1, 0);
    const origin = new T.Vector3(pt.x, pt.y + 3.5, pt.z);
    const groundHit = this.cast(origin, down, 7.5);
    if (!groundHit || (groundHit.normal && groundHit.normal.y < 0.55)) return null;
    const y = groundHit.point.y + 0.06;
    const headHit = this.cast(new T.Vector3(pt.x, y + 0.35, pt.z), up, 2.0);
    if (headHit) return null;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const dir = new T.Vector3(Math.cos(a), 0, Math.sin(a));
      if (this.cast(new T.Vector3(pt.x, y + 0.85, pt.z), dir, 0.78)) return null;
    }
    if (!this.physics.triangleCollider && this.physics.boxes?.length) {
      for (const box of this.physics.boxes) {
        if (
          pt.x + 0.6 > box.min.x && pt.x - 0.6 < box.max.x &&
          pt.z + 0.6 > box.min.z && pt.z - 0.6 < box.max.z &&
          y + 1.75 > box.min.y + 0.08 && y + 0.15 < box.max.y
        ) {
          return null;
        }
      }
    }
    return new T.Vector3(pt.x, y, pt.z);
  }
  validateSpawns() {
    if (!this.spawns?.length) return;
    const validated = [];
    for (const s of this.spawns) {
      let clear = this.isPointClearForSpawn(s);
      if (!clear) {
        outer: for (const rad of [2.2, 4.8]) {
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            const candidate = new T.Vector3(s.x + Math.cos(a) * rad, s.y, s.z + Math.sin(a) * rad);
            clear = this.isPointClearForSpawn(candidate);
            if (clear) break outer;
          }
        }
      }
      if (!clear && this.nodes?.length) {
        // Test only up to 12 closest PATROL nodes so large maps never stall the thread
        const patrol = this.nodes.filter(n => n.tag === "PATROL");
        patrol.sort((a, b) => a.pos.distanceToSquared(s) - b.pos.distanceToSquared(s));
        for (let i = 0; i < Math.min(12, patrol.length); i++) {
          const test = this.isPointClearForSpawn(patrol[i].pos);
          if (test) { clear = test; break; }
        }
      }
      if (clear) validated.push(clear);
    }
    if (validated.length) this.spawns = validated;
    if (this.trainingSpawn) {
      const tClear = this.isPointClearForSpawn(this.trainingSpawn);
      if (tClear) this.trainingSpawn.copy(tClear);
      else if (this.spawns[0]) this.trainingSpawn.copy(this.spawns[0]);
    }
    if (this.courseSpawn) {
      const cClear = this.isPointClearForSpawn(this.courseSpawn);
      if (cClear) this.courseSpawn.copy(cClear);
      else if (this.spawns[0]) this.courseSpawn.copy(this.spawns[0]);
    }
    // Snap course checkpoints on combat maps out of any solid walls/obstacles
    if (this.checkpoints?.length && !this.teleporters?.length) {
      for (let idx = 0; idx < this.checkpoints.length; idx++) {
        const cp = this.checkpoints[idx];
        const test = this.isPointClearForSpawn(cp.p);
        if (test) {
          cp.p.set(test.x, Math.max(cp.p.y, test.y + 1.0), test.z);
        } else if (this.spawns?.length) {
          const fallback = this.spawns[idx % this.spawns.length];
          cp.p.set(fallback.x, fallback.y + 1.2, fallback.z);
        }
        if (this.rings?.[idx]) this.rings[idx].position.copy(cp.p);
      }
    }
  }
  safeSpawn(actors, recent = []) {
    let best = this.spawns[0],
      score = -Infinity;
    for (const p of this.spawns) {
      let value = 100, nearestActor = Infinity, visibleToNearest = false;
      for (const a of actors) {
        if (!a.alive) continue;
        const d = p.distanceTo(a.pos);
        const visible=this.visible(
          p.clone().add(new T.Vector3(0, 1.6, 0)),
          a.pos.clone().add(new T.Vector3(0, 1.6, 0)),
        );
        if(d<nearestActor){nearestActor=d;visibleToNearest=visible;}
        value = Math.min(value,d-(visible?20:0));
      }
      if(this.id==="wasteland"&&Number.isFinite(nearestActor)){
        value=100-Math.abs(nearestActor-82)-(visibleToNearest&&nearestActor<48?35:0);
      }
      for (const k of recent) if (p.distanceTo(k) < 10) value -= 25;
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
      for (const b of this.physics.boxes)
        this.debugGroup.add(new T.Box3Helper(b, 0xffaa55));
      const geo = new T.SphereGeometry(0.15, 5, 4),
        mat = new T.MeshBasicMaterial({ color: 0xff55aa });
      for (const n of this.nodes) {
        const m = new T.Mesh(geo, mat);
        m.position.copy(n.pos);
        this.debugGroup.add(m);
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
      if (Array.isArray(o.material)) o.material.forEach(m => materials.add(m));
      else if (o.material) materials.add(o.material);
    });
    geometries.add(this.sharedGeo);
    for (const g of geometries) g?.dispose?.();
    for (const m of materials) {
      if (!this.isRealCsCourse && m?.map) m.map.dispose?.();
      m?.dispose?.();
    }
    for (const tex of this.detailTextures || []) tex.dispose?.();
    this.groundTexture?.dispose?.();
    this.materials.clear();
    this.physics.triangleCollider?.dispose?.();
    this.physics.triangleCollider = null;
    this.physics.boxes.length = 0;
    this.physics.slopes.length = 0;
    this.physics.grid.clear();
    this.surfaces.length = 0;
    this.nodes.length = 0;
    this.spawns.length = 0;
    this.pads.length = 0;
  }
}
