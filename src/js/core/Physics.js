import * as T from "../../vendor/three.module.js";
export class Physics {
  constructor() {
    this.boxes = [];
    this.grid = new Map();
    this.cell = 8;
    this.candidates = new Set();
  }
  add(mesh) {
    mesh.updateMatrixWorld(true);
    const b = new T.Box3().setFromObject(mesh);
    this.boxes.push(b);
    for (let x = Math.floor(b.min.x / 8); x <= Math.floor(b.max.x / 8); x++)
      for (let z = Math.floor(b.min.z / 8); z <= Math.floor(b.max.z / 8); z++) {
        const k = x + "," + z;
        if (!this.grid.has(k)) this.grid.set(k, []);
        this.grid.get(k).push(b);
      }
    return b;
  }
  query(p, r = 0.4) {
    this.candidates.clear();
    for (let x = Math.floor((p.x - r) / 8); x <= Math.floor((p.x + r) / 8); x++)
      for (
        let z = Math.floor((p.z - r) / 8);
        z <= Math.floor((p.z + r) / 8);
        z++
      ) {
        const list = this.grid.get(x + "," + z);
        if (list) for (const b of list) this.candidates.add(b);
      }
    return this.candidates;
  }
  move(a, dt) {
    const steps = Math.max(1, Math.ceil((a.vel.length() * dt) / 0.22)),
      h = dt / steps,
      r = a.radius || 0.34,
      height = a.height || 1.75;
    const supported = a.grounded;
    let landed = 0;
    a.grounded = false;
    for (let i = 0; i < steps; i++)
      for (const axis of ["x", "z", "y"]) {
        if (Math.abs(a.vel[axis]) < 1e-9) continue;
        a.pos[axis] += a.vel[axis] * h;
        for (const b of this.query(a.pos, r)) {
          if (
            a.pos.x + r <= b.min.x + 1e-7 ||
            a.pos.x - r >= b.max.x - 1e-7 ||
            a.pos.z + r <= b.min.z + 1e-7 ||
            a.pos.z - r >= b.max.z - 1e-7 ||
            a.pos.y + height <= b.min.y + 1e-7 ||
            a.pos.y >= b.max.y - 1e-7
          )
            continue;
          if (axis === "y") {
            if (a.vel.y <= 0) {
              landed = Math.min(landed, a.vel.y);
              a.pos.y = b.max.y;
              a.grounded = true;
            } else a.pos.y = b.min.y - height;
            a.vel.y = 0;
          } else {
            const rise = b.max.y - a.pos.y;
            if (supported && a.vel.y <= 0 && rise > 0 && rise <= 0.42) {
              const top = b.max.y;
              let clear = true;
              for (const ceiling of this.boxes) {
                if (ceiling === b) continue;
                if (
                  a.pos.x + r > ceiling.min.x + 1e-7 &&
                  a.pos.x - r < ceiling.max.x - 1e-7 &&
                  a.pos.z + r > ceiling.min.z + 1e-7 &&
                  a.pos.z - r < ceiling.max.z - 1e-7 &&
                  top + height > ceiling.min.y + 1e-7 &&
                  top < ceiling.max.y - 1e-7
                ) {
                  clear = false;
                  break;
                }
              }
              if (clear) {
                a.pos.y = top;
                a.grounded = true;
                continue;
              }
            }
            a.pos[axis] = a.vel[axis] > 0 ? b.min[axis] - r : b.max[axis] + r;
            a.vel[axis] = 0;
          }
        }
      }
    return landed;
  }
}
