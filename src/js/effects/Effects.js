import * as T from "../../vendor/three.module.js";

// A single instanced draw call for sparks, casings, bursts and movement trails.
export class Effects {
  constructor(g) {
    this.g = g;
    this.capacity = 192;
    this.cursor = 0;
    this.items = Array.from({ length: this.capacity }, () => ({
      pos: new T.Vector3(),
      vel: new T.Vector3(),
      life: 0,
      max: 1,
      size: 0.05,
      gravity: 12,
    }));
    this.dummy = new T.Object3D();
    this.color = new T.Color();
    this.mesh = new T.InstancedMesh(
      new T.IcosahedronGeometry(1, 0),
      new T.MeshBasicMaterial({ color: 0xffffff }),
      this.capacity,
    );
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    g.scene.add(this.mesh);
    this.clear();
    this.marks = [];
    this.markIndex = 0;
    const geo = new T.RingGeometry(0.018, 0.065, 8);
    const mat = new T.MeshBasicMaterial({
      color: 0x15242e,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
      side: T.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    for (let i = 0; i < 24; i++) {
      const m = new T.Mesh(geo, mat);
      m.visible = false;
      g.scene.add(m);
      this.marks.push(m);
    }
    this.normal = new T.Vector3();
    this.up = new T.Vector3(0, 0, 1);
    this.killRings = Array.from({length:8}, () => {
      const ring = new T.Mesh(new T.RingGeometry(0.92,1,32), new T.MeshBasicMaterial({color:0x88ffdf,transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false}));
      ring.visible=false; g.scene.add(ring); return {mesh:ring,life:0};
    });
    this.killCursor=0;
  }
  clear() {
    for (let i = 0; i < this.capacity; i++) {
      this.items[i].life = 0;
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.marks) for (const m of this.marks) m.visible = false;
    if(this.killRings) for(const r of this.killRings) {r.life=0;r.mesh.visible=false;}
  }
  burst(
    pos,
    color = 0xffd599,
    count = 12,
    power = 4,
    life = 0.5,
    gravity = 12,
  ) {
    const s = this.g.profile.data.settings;
    if (!s.effects || !s.particles) return;
    count = Math.min(count, Math.ceil(s.particles * 0.65));
    for (let n = 0; n < count; n++) {
      const i = this.cursor++ % this.capacity,
        p = this.items[i];
      p.pos.copy(pos);
      p.vel.set(
        (Math.random() - 0.5) * power,
        (0.1 + Math.random()) * power,
        (Math.random() - 0.5) * power,
      );
      p.life = p.max = life * (0.55 + Math.random() * 0.45);
      p.size = 0.025 + Math.random() * 0.055;
      p.gravity = gravity;
      this.mesh.setColorAt(i, this.color.set(color));
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  impact(hit, color) {
    if (!hit) return;
    this.burst(hit.point, color, 9, 3, 0.5);
    if (!this.g.profile.data.settings.effects) return;
    const m = this.marks[this.markIndex++ % this.marks.length];
    this.normal.copy(hit.face?.normal || this.up);
    if (hit.object) this.normal.transformDirection(hit.object.matrixWorld);
    m.position.copy(hit.point).addScaledVector(this.normal, 0.012);
    m.quaternion.setFromUnitVectors(this.up, this.normal);
    m.visible = true;
  }
  eliminate(pos, headshot=false) {
    const settings=this.g.profile.data.settings;
    this.burst(pos, headshot?0xffda89:0x8bffe2,32,8,0.9,3);
    if(!settings.effects || settings.reduceFlashes)return;
    const r=this.killRings[this.killCursor++%this.killRings.length];
    r.life=0.65;r.mesh.position.copy(pos);r.mesh.quaternion.copy(this.g.camera.quaternion);
    r.mesh.material.color.set(headshot?0xffda89:0x8bffe2);r.mesh.scale.setScalar(0.2);r.mesh.visible=true;
  }
  update(dt) {
    for(const r of this.killRings){r.life=Math.max(0,r.life-dt);r.mesh.visible=r.life>0&&this.g.profile.data.settings.effects&&!this.g.profile.data.settings.reduceFlashes;const t=1-r.life/0.65;r.mesh.scale.setScalar(this.g.profile.data.settings.reduceMotion?0.6:0.2+t*1.8);r.mesh.material.opacity=r.life/0.65*0.65;}
    const enabled =
      this.g.profile.data.settings.effects &&
      this.g.profile.data.settings.particles > 0;
    this.mesh.visible = enabled;
    for (let i = 0; i < this.capacity; i++) {
      const p = this.items[i];
      if (p.life <= 0) continue;
      p.life = Math.max(0, p.life - dt);
      p.vel.y -= p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      this.dummy.position.copy(p.pos);
      this.dummy.rotation.set(p.life * 4, p.life * 7, p.life * 3);
      this.dummy.scale.setScalar(
        enabled ? p.size * Math.min(1, p.life * 5) : 0,
      );
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    for (const m of this.marks) if (!enabled) m.visible = false;
  }
}
