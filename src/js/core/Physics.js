import * as T from "../../vendor/three.module.js";

class TriangleSpatialCollider {
  constructor(geometry) {
    this.geometry = geometry;
    this.pos = geometry.attributes.position;
    geometry.computeBoundingBox();
    this.bounds = geometry.boundingBox.clone();
    const size = this.bounds.getSize(new T.Vector3());
    this.cell = Math.max(2, Math.min(12, Math.max(size.x, size.z) / 48));
    this.grid = new Map();
    this.oversizedTris = [];
    this._ids = new Set();
    this._tri = new T.Triangle();
    this._a = new T.Vector3();
    this._b = new T.Vector3();
    this._c = new T.Vector3();
    this._ab = new T.Vector3();
    this._ac = new T.Vector3();
    this._faceNorm = new T.Vector3();
    this._closest = new T.Vector3();
    this._normal = new T.Vector3();
    this._center = new T.Vector3();
    this._ray = new T.Ray();
    this._hit = new T.Vector3();
    this._bestPoint = new T.Vector3();
    this._bestNormal = new T.Vector3();
    this._downOrigin = new T.Vector3();
    this._downDir = new T.Vector3(0, -1, 0);
    this._candList = [];
    // Pre-allocated scratch planes for authentic Source Engine multi-plane ClipVelocity (zero GC)
    this._planes = Array.from({ length: 16 }, () => ({ x: 0, y: 0, z: 0 }));
    this._primalVel = new T.Vector3();
    this._candVel = new T.Vector3();
    this._bestVel = new T.Vector3();
    this._crease = new T.Vector3();
    this.build();
  }
  key(x, z) {
    return (x + 524288) * 1048576 + (z + 524288);
  }
  cellX(x) {
    return Math.floor(x / this.cell);
  }
  cellZ(z) {
    return Math.floor(z / this.cell);
  }
  triAt(i) {
    this._a.fromBufferAttribute(this.pos, i);
    this._b.fromBufferAttribute(this.pos, i + 1);
    this._c.fromBufferAttribute(this.pos, i + 2);
    this._tri.set(this._a, this._b, this._c);
    return this._tri;
  }
  build() {
    const triCount = Math.floor(this.pos.count / 3);
    this.triMinY = new Float32Array(triCount);
    this.triMaxY = new Float32Array(triCount);
    this.triNorm = new Float32Array(triCount * 3);
    this.triValid = new Uint8Array(triCount);
    for (let t = 0, i = 0; t < triCount; t++, i += 3) {
      this.triAt(i);
      const a = this._a,
        b = this._b,
        c = this._c;
      this._ab.subVectors(b, a);
      this._ac.subVectors(c, a);
      this._faceNorm.crossVectors(this._ab, this._ac);
      const lenSq = this._faceNorm.lengthSq();
      if (lenSq < 1e-10) {
        this.triValid[t] = 0;
        continue;
      }
      this._faceNorm.multiplyScalar(1 / Math.sqrt(lenSq));
      this.triValid[t] = 1;
      this.triNorm[t * 3] = this._faceNorm.x;
      this.triNorm[t * 3 + 1] = this._faceNorm.y;
      this.triNorm[t * 3 + 2] = this._faceNorm.z;
      this.triMinY[t] = Math.min(a.y, b.y, c.y);
      this.triMaxY[t] = Math.max(a.y, b.y, c.y);
      const minX = Math.min(a.x, b.x, c.x),
        maxX = Math.max(a.x, b.x, c.x),
        minZ = Math.min(a.z, b.z, c.z),
        maxZ = Math.max(a.z, b.z, c.z);
      const cx0 = this.cellX(minX), cx1 = this.cellX(maxX);
      const cz0 = this.cellZ(minZ), cz1 = this.cellZ(maxZ);
      if ((cx1 - cx0 + 1) * (cz1 - cz0 + 1) > 2500) {
        this.oversizedTris.push(i);
        continue;
      }
      for (let x = cx0; x <= cx1; x++) {
        for (let z = cz0; z <= cz1; z++) {
          const k = this.key(x, z);
          let list = this.grid.get(k);
          if (!list) {
            list = [];
            this.grid.set(k, list);
          }
          list.push(i);
        }
      }
    }
  }
  query(minX, maxX, minZ, maxZ) {
    this._ids.clear();
    for (let x = this.cellX(minX); x <= this.cellX(maxX); x++) {
      for (let z = this.cellZ(minZ); z <= this.cellZ(maxZ); z++) {
        const list = this.grid.get(this.key(x, z));
        if (list) for (let k = 0; k < list.length; k++) this._ids.add(list[k]);
      }
    }
    for (let k = 0; k < this.oversizedTris.length; k++) this._ids.add(this.oversizedTris[k]);
    return this._ids;
  }
  raycast(origin, dir, max = 200) {
    const d = dir.clone().normalize();
    this._ray.set(origin, d);
    const step = Math.max(0.35, this.cell * 0.45),
      steps = Math.max(1, Math.ceil(max / step));
    this._ids.clear();
    for (let n = 0; n <= steps; n++) {
      const t = Math.min(max, n * step),
        x = origin.x + d.x * t,
        z = origin.z + d.z * t,
        list = this.grid.get(this.key(this.cellX(x), this.cellZ(z)));
      if (list) for (let k = 0; k < list.length; k++) this._ids.add(list[k]);
    }
    for (let k = 0; k < this.oversizedTris.length; k++) this._ids.add(this.oversizedTris[k]);
    let best = max + 1,
      found = false;
    for (const i of this._ids) {
      const ti = i / 3;
      if (!this.triValid[ti]) continue;
      const tri = this.triAt(i),
        p = this._ray.intersectTriangle(tri.a, tri.b, tri.c, false, this._hit);
      if (!p) continue;
      const dist = origin.distanceTo(p);
      if (dist < 1e-5 || dist > max || dist >= best) continue;
      best = dist;
      found = true;
      this._bestPoint.copy(p);
      this._bestNormal.set(
        this.triNorm[ti * 3],
        this.triNorm[ti * 3 + 1],
        this.triNorm[ti * 3 + 2],
      );
      if (this._bestNormal.dot(d) > 0) this._bestNormal.negate();
    }
    return found
      ? {
          point: this._bestPoint.clone(),
          distance: best,
          normal: this._bestNormal.clone(),
          object: null,
        }
      : null;
  }
  _addClipPlane(planeCount, nx, ny, nz) {
    if (planeCount >= this._planes.length) return planeCount;
    // Deduplicate near-identical coplanar triangle normals
    for (let k = 0; k < planeCount; k++) {
      const p = this._planes[k];
      if (p.x * nx + p.y * ny + p.z * nz > 0.992) return planeCount;
    }
    const p = this._planes[planeCount];
    p.x = nx;
    p.y = ny;
    p.z = nz;
    return planeCount + 1;
  }
  /**
   * Authentic Valve Source Engine (gamemovement.cpp TryPlayerMove) multi-plane ClipVelocity.
   * Resolves velocity ONCE against all unique active blocking planes from primalVel so
   * curved surf ramps, triangle seams, and convex V-ramp spines NEVER double-clip or kill speed!
   */
  _clipVelocityMultiPlane(vel, planeCount) {
    if (planeCount <= 0) return;
    const pv = this._primalVel.copy(vel);
    const planes = this._planes;

    // 1) Fast path: single plane
    if (planeCount === 1) {
      const p = planes[0];
      const into = pv.x * p.x + pv.y * p.y + pv.z * p.z;
      if (into < 0) {
        vel.x = pv.x - p.x * into;
        vel.y = pv.y - p.y * into;
        vel.z = pv.z - p.z * into;
      }
      return;
    }

    // 2) Try clipping primalVel against each single plane; pick highest-speed result that
    //    doesn't penetrate any other plane (handles curved concave surf ramps with ~100% speed retention!)
    let bestSpeedSq = -1;
    const cand = this._candVel;
    const best = this._bestVel;
    for (let i = 0; i < planeCount; i++) {
      const pi = planes[i];
      const into = pv.x * pi.x + pv.y * pi.y + pv.z * pi.z;
      if (into >= 0) continue;
      cand.set(pv.x - pi.x * into, pv.y - pi.y * into, pv.z - pi.z * into);
      let ok = true;
      for (let j = 0; j < planeCount; j++) {
        if (j === i) continue;
        const pj = planes[j];
        if (cand.x * pj.x + cand.y * pj.y + cand.z * pj.z < -0.025) {
          ok = false;
          break;
        }
      }
      if (ok) {
        const sq = cand.lengthSq();
        if (sq > bestSpeedSq) {
          bestSpeedSq = sq;
          best.copy(cand);
        }
      }
    }
    if (bestSpeedSq >= 0) {
      vel.copy(best);
      return;
    }

    // 3) True concave crease (2 planes intersecting): slide along cross(pi, pj) preserving full speed along crease
    const cr = this._crease;
    for (let i = 0; i < planeCount; i++) {
      const pi = planes[i];
      for (let j = i + 1; j < planeCount; j++) {
        const pj = planes[j];
        cr.set(
          pi.y * pj.z - pi.z * pj.y,
          pi.z * pj.x - pi.x * pj.z,
          pi.x * pj.y - pi.y * pj.x,
        );
        const lenSq = cr.lengthSq();
        if (lenSq < 1e-6) continue;
        cr.multiplyScalar(1 / Math.sqrt(lenSq));
        const proj = pv.x * cr.x + pv.y * cr.y + pv.z * cr.z;
        cand.set(cr.x * proj, cr.y * proj, cr.z * proj);
        let ok = true;
        for (let k = 0; k < planeCount; k++) {
          if (k === i || k === j) continue;
          const pk = planes[k];
          if (cand.x * pk.x + cand.y * pk.y + cand.z * pk.z < -0.025) {
            ok = false;
            break;
          }
        }
        if (ok) {
          const sq = cand.lengthSq();
          if (sq > bestSpeedSq) {
            bestSpeedSq = sq;
            best.copy(cand);
          }
        }
      }
    }
    if (bestSpeedSq >= 0) {
      vel.copy(best);
      return;
    }

    // 4) Wedged in a 3-plane orthogonal corner: stop
    vel.set(0, 0, 0);
  }
  resolveCapsule(pos, r, height, vel, surfSlide = false) {
    const pad = r + 0.06;
    const ids = this.query(pos.x - pad, pos.x + pad, pos.z - pad, pos.z + pad);
    const cands = this._candList;
    cands.length = 0;
    const minCapY = pos.y - 0.12;
    const maxCapY = pos.y + height + 0.12;
    for (const i of ids) {
      const ti = i / 3;
      if (!this.triValid[ti]) continue;
      if (this.triMaxY[ti] < minCapY || this.triMinY[ti] > maxCapY) continue;
      cands.push(i);
    }

    let grounded = false,
      ceiling = false,
      correctionY = 0,
      onSurfSlope = false,
      wallBlocked = false;
    let surfNx = 0,
      surfNy = 0,
      surfNz = 0;
    let planeCount = 0;
    const walkMinY = surfSlide ? 0.72 : 0.56;
    const rSq = r * r;
    const footGroundSq = (r + 0.008) * (r + 0.008);
    const segSpan = Math.max(0.01, height - 2 * r);
    const sampleCount = 4;

    for (let pass = 0; pass < 3; pass++) {
      let moved = false;
      for (let ci = 0; ci < cands.length; ci++) {
        const i = cands[ci];
        const ti = i / 3;
        const fnx = this.triNorm[ti * 3],
          fny = this.triNorm[ti * 3 + 1],
          fnz = this.triNorm[ti * 3 + 2];
        const tri = this.triAt(i);
        const isTriFloor = fny >= walkMinY;
        const isTriSurf = surfSlide && fny >= 0.10 && fny < walkMinY;
        const isTriWall = Math.abs(fny) < 0.25;
        const isTriCeil = fny <= -0.45;

        for (let s = 0; s < sampleCount; s++) {
          const frac = s / (sampleCount - 1);
          const cy = pos.y + r + segSpan * frac;
          if (cy + r < this.triMinY[ti] || cy - r > this.triMaxY[ti]) continue;

          this._center.set(pos.x, cy, pos.z);
          tri.closestPointToPoint(this._center, this._closest);
          this._normal.copy(this._center).sub(this._closest);
          const d2 = this._normal.lengthSq();
          const isFoot = s === 0;
          const isHead = s === sampleCount - 1;
          if (d2 < 1e-12) continue;
          if (d2 >= rSq) {
            if (isFoot && isTriFloor && d2 <= footGroundSq && this._normal.y > 0) {
              grounded = true;
              correctionY = Math.max(correctionY, fny);
            }
            continue;
          }

          // Signed plane distance prevents pulling through thin floors/ramps from behind
          // or snagging on invisible single-sided internal ramp/wall end-caps
          const planeDist =
            (this._center.x - tri.a.x) * fnx +
            (this._center.y - tri.a.y) * fny +
            (this._center.z - tri.a.z) * fnz;
          const minBackDist = isTriSurf || isTriWall ? -0.045 : -r * 0.55;
          if (planeDist < minBackDist) continue;

          const d = Math.sqrt(d2);
          const depth = r - d + 1e-4;
          this._normal.multiplyScalar(1 / d);

          // Ignore backface edge snags
          const align = this._normal.x * fnx + this._normal.y * fny + this._normal.z * fnz;
          if (align < -0.15) continue;

          // Voronoi / convex-edge approach test:
          // On a convex ridge (like the top spine of a V-ramp!), if you are moving AWAY from the contact point,
          // do NOT clip velocity against the opposite face you're leaving!
          const approachingContact =
            vel.x * this._normal.x + vel.y * this._normal.y + vel.z * this._normal.z < 0.05;

          if (isTriSurf) {
            const push = Math.max(0, r - planeDist) + 1e-4;
            const usePush = Math.min(depth, push > 0 && push < r * 1.15 ? push : depth);
            // Push along contact normal on convex edges, or face normal on interior hits
            if (align > 0.85) {
              pos.x += fnx * usePush;
              pos.y += fny * usePush;
              pos.z += fnz * usePush;
            } else {
              pos.x += this._normal.x * depth;
              pos.y += this._normal.y * depth;
              pos.z += this._normal.z * depth;
            }
            if (approachingContact && vel.x * fnx + vel.y * fny + vel.z * fnz < 0) {
              planeCount = this._addClipPlane(planeCount, fnx, fny, fnz);
            }
            if (isFoot || s === 1) {
              onSurfSlope = true;
              surfNx = fnx;
              surfNy = fny;
              surfNz = fnz;
            }
            moved = true;
          } else if (isTriFloor) {
            if (isFoot && this._normal.y > 0.25) {
              const lift = Math.min(depth / Math.max(0.65, fny), r * 1.1);
              pos.y += lift;
              if (vel.y < 0) vel.y = 0;
              grounded = true;
              correctionY = Math.max(correctionY, fny);
              moved = true;
            } else {
              const hx = this._normal.x,
                hz = this._normal.z,
                hl = Math.hypot(hx, hz);
              if (hl > 0.05) {
                const nx = hx / hl,
                  nz = hz / hl;
                pos.x += nx * depth;
                pos.z += nz * depth;
                if (vel.x * nx + vel.z * nz < 0) {
                  planeCount = this._addClipPlane(planeCount, nx, 0, nz);
                }
                wallBlocked = true;
                moved = true;
              }
            }
          } else if (isTriWall) {
            let nx = this._normal.x,
              nz = this._normal.z,
              hl = Math.hypot(nx, nz);
            if (hl < 0.1) {
              nx = fnx;
              nz = fnz;
              hl = Math.hypot(nx, nz);
            }
            if (hl > 1e-4) {
              nx /= hl;
              nz /= hl;
              pos.x += nx * depth;
              pos.z += nz * depth;
              if (approachingContact && vel.x * nx + vel.z * nz < 0) {
                planeCount = this._addClipPlane(planeCount, nx, 0, nz);
              }
              wallBlocked = true;
              moved = true;
            }
          } else if (isTriCeil) {
            pos.x += this._normal.x * depth;
            pos.y += this._normal.y * depth;
            pos.z += this._normal.z * depth;
            if (approachingContact) {
              planeCount = this._addClipPlane(
                planeCount,
                this._normal.x,
                this._normal.y,
                this._normal.z,
              );
            }
            if (isHead || this._normal.y < -0.45) ceiling = true;
            moved = true;
          } else {
            pos.addScaledVector(this._normal, depth);
            if (approachingContact) {
              planeCount = this._addClipPlane(
                planeCount,
                this._normal.x,
                this._normal.y,
                this._normal.z,
              );
            }
            if (this._normal.y < -0.45 && isHead) ceiling = true;
            else wallBlocked = true;
            moved = true;
          }
        }
      }
      if (!moved) break;
    }

    // Apply Source Engine multi-plane velocity clip ONCE after position resolution
    if (planeCount > 0) {
      this._clipVelocityMultiPlane(vel, planeCount);
    }

    return {
      grounded,
      ceiling,
      correctionY,
      onSurfSlope,
      wallBlocked,
      surfNormal: onSurfSlope ? { x: surfNx, y: surfNy, z: surfNz } : null,
    };
  }
  dispose() {
    this.grid.clear();
    this._ids.clear();
    this._candList.length = 0;
  }
}

export class Physics {
  constructor() {
    this.boxes = [];
    this.grid = new Map();
    this.cell = 8;
    this.candidates = new Set();
    this.triangleCollider = null;
    this.bulletCollider = null;
    this.detailCollider = null;
    this.slopes = [];
    this.liftSlopes = [];
    this.dynamicBoxes = [];
    this._tmpOrigin = new T.Vector3();
    this._downDir = new T.Vector3(0, -1, 0);
    this._stepSavedPos = new T.Vector3();
    this._stepSavedVel = new T.Vector3();
  }
  setTriangleCollider(geometry) {
    this.triangleCollider?.dispose?.();
    this.triangleCollider = geometry ? new TriangleSpatialCollider(geometry) : null;
    return this.triangleCollider;
  }
  setBulletCollider(geometry) {
    this.bulletCollider?.dispose?.();
    this.bulletCollider = geometry ? new TriangleSpatialCollider(geometry) : null;
    return this.bulletCollider;
  }
  setDetailCollider(geometry) {
    this.detailCollider?.dispose?.();
    this.detailCollider = geometry ? new TriangleSpatialCollider(geometry) : null;
    return this.detailCollider;
  }
  _rayDynamicBoxes(origin, dir, maxDist) {
    let best = null;
    for (const b of this.dynamicBoxes) {
      if (!b.enabled) continue;
      let tmin = 0;
      let tmax = maxDist;
      let hitAxis = -1;
      let hitSign = 0;
      const ox = [origin.x, origin.y, origin.z];
      const dx = [dir.x, dir.y, dir.z];
      const bmin = [b.minX, b.minY, b.minZ];
      const bmax = [b.maxX, b.maxY, b.maxZ];
      let miss = false;
      for (let ax = 0; ax < 3; ax++) {
        if (Math.abs(dx[ax]) < 1e-8) {
          if (ox[ax] < bmin[ax] || ox[ax] > bmax[ax]) {
            miss = true;
            break;
          }
        } else {
          const inv = 1 / dx[ax];
          let t1 = (bmin[ax] - ox[ax]) * inv;
          let t2 = (bmax[ax] - ox[ax]) * inv;
          let s = -1;
          if (t1 > t2) {
            const tmp = t1;
            t1 = t2;
            t2 = tmp;
            s = 1;
          }
          if (t1 > tmin) {
            tmin = t1;
            hitAxis = ax;
            hitSign = s;
          }
          if (t2 < tmax) tmax = t2;
          if (tmin > tmax) {
            miss = true;
            break;
          }
        }
      }
      if (miss || tmin <= 0 || tmin >= maxDist || hitAxis < 0) continue;
      maxDist = tmin;
      const norm = new T.Vector3(
        hitAxis === 0 ? hitSign : 0,
        hitAxis === 1 ? hitSign : 0,
        hitAxis === 2 ? hitSign : 0,
      );
      best = {
        distance: tmin,
        point: origin.clone().addScaledVector(dir, tmin),
        normal: norm,
        object: null,
      };
    }
    return best;
  }
  raycast(origin, dir, max = 200) {
    return (
      this.triangleCollider?.raycast(origin, dir, max) ||
      this.detailCollider?.raycast(origin, dir, max) ||
      null
    );
  }
  raycastBullet(origin, dir, max = 400) {
    const col = this.bulletCollider || this.triangleCollider;
    const colHit = col?.raycast(origin, dir, max) || this.detailCollider?.raycast(origin, dir, max) || null;
    const boxHit = this.dynamicBoxes.length
      ? this._rayDynamicBoxes(origin, dir, colHit ? colHit.distance : max)
      : null;
    return boxHit && (!colHit || boxHit.distance < colHit.distance) ? boxHit : colHit;
  }
  addSlope(bottom, top, width) {
    const a = bottom.clone(),
      b = top.clone(),
      h = new T.Vector3(b.x - a.x, 0, b.z - a.z),
      len = h.length();
    if (len < 0.05) return null;
    const dir = h.multiplyScalar(1 / len),
      side = new T.Vector3(-dir.z, 0, dir.x);
    const slope = { a, b, width, len, dir, side, rise: b.y - a.y };
    this.slopes.push(slope);
    return slope;
  }
  addLiftSlope(bottom, top, width) {
    const a = bottom.clone(),
      b = top.clone(),
      h = new T.Vector3(b.x - a.x, 0, b.z - a.z),
      len = h.length();
    if (len < 0.05) return null;
    const dir = h.multiplyScalar(1 / len),
      side = new T.Vector3(-dir.z, 0, dir.x);
    const slope = { a, b, width, len, dir, side, rise: b.y - a.y };
    this.liftSlopes.push(slope);
    return slope;
  }
  liftSlopeHeightAt(pos, r = 0.34) {
    let best = null;
    for (const s of this.liftSlopes) {
      const dx = pos.x - s.a.x,
        dz = pos.z - s.a.z,
        t = dx * s.dir.x + dz * s.dir.z,
        lat = Math.abs(dx * s.side.x + dz * s.side.z);
      if (t < -r || t > s.len + r || lat > s.width * 0.5 + r) continue;
      const u = Math.max(0, Math.min(1, t / s.len)),
        y = s.a.y + s.rise * u;
      if (best == null || y > best) best = y;
    }
    return best;
  }
  slopeHeightAt(pos, r = 0.34) {
    let best = null;
    for (const s of this.slopes) {
      const dx = pos.x - s.a.x,
        dz = pos.z - s.a.z,
        t = dx * s.dir.x + dz * s.dir.z,
        lat = Math.abs(dx * s.side.x + dz * s.side.z);
      if (t < -r * 0.65 || t > s.len + r * 0.65 || lat > s.width * 0.5 + r * 0.55)
        continue;
      const u = Math.max(0, Math.min(1, t / s.len)),
        y = s.a.y + s.rise * u;
      if (best == null || y > best) best = y;
    }
    return best;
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
      for (let z = Math.floor((p.z - r) / 8); z <= Math.floor((p.z + r) / 8); z++) {
        const list = this.grid.get(x + "," + z);
        if (list) for (const b of list) this.candidates.add(b);
      }
    return this.candidates;
  }
  moveTriangles(a, dt) {
    const r = a.radius || 0.34,
      height = a.height || 1.75;
    const stepMax = Math.max(0.12, r * 0.45);
    const steps = Math.max(1, Math.min(16, Math.ceil((a.vel.length() * dt) / stepMax)));
    const h = dt / steps;
    let landed = 0;
    const wasGrounded = a.grounded;
    const wantJump = !!a._wantJump;
    a.grounded = false;
    a.onSurfSlope = false;
    a.surfNormal = null;
    const walkMinY = a.surfSlide ? 0.72 : 0.56;
    const stepHeight = a.stepHeight ?? (a.surfSlide ? 0.34 : 0.46);

    for (let i = 0; i < steps; i++) {
      const vy = a.vel.y,
        previousY = a.pos.y;
      const preVx = a.vel.x,
        preVz = a.vel.z;
      const preX = a.pos.x,
        preZ = a.pos.z;

      a.pos.x += a.vel.x * h;
      a.pos.y += a.vel.y * h;
      a.pos.z += a.vel.z * h;

      let hit = this.triangleCollider.resolveCapsule(
        a.pos,
        r,
        height,
        a.vel,
        !!a.surfSlide,
      );

      if (this.dynamicBoxes.length) {
        for (let di = 0; di < this.dynamicBoxes.length; di++) {
          const b = this.dynamicBoxes[di];
          if (b.enabled === false) continue;
          const pMinX = a.pos.x - r, pMaxX = a.pos.x + r;
          const pMinY = a.pos.y, pMaxY = a.pos.y + height;
          const pMinZ = a.pos.z - r, pMaxZ = a.pos.z + r;
          if (
            pMaxX <= b.minX || pMinX >= b.maxX ||
            pMaxY <= b.minY || pMinY >= b.maxY ||
            pMaxZ <= b.minZ || pMinZ >= b.maxZ
          ) continue;
          const penNegX = pMaxX - b.minX;
          const penPosX = b.maxX - pMinX;
          const penNegZ = pMaxZ - b.minZ;
          const penPosZ = b.maxZ - pMinZ;
          const penNegY = pMaxY - b.minY;
          const penPosY = b.maxY - pMinY;
          const minXPen = Math.min(penNegX, penPosX);
          const minZPen = Math.min(penNegZ, penPosZ);
          const minYPen = Math.min(penNegY, penPosY);
          if (minXPen <= minZPen && minXPen <= minYPen) {
            if (penNegX < penPosX) { a.pos.x -= penNegX; if (a.vel.x > 0) a.vel.x = 0; }
            else { a.pos.x += penPosX; if (a.vel.x < 0) a.vel.x = 0; }
            hit.wallBlocked = true;
          } else if (minZPen <= minYPen) {
            if (penNegZ < penPosZ) { a.pos.z -= penNegZ; if (a.vel.z > 0) a.vel.z = 0; }
            else { a.pos.z += penPosZ; if (a.vel.z < 0) a.vel.z = 0; }
            hit.wallBlocked = true;
          } else {
            if (penNegY < penPosY) { a.pos.y -= penNegY; if (a.vel.y > 0) a.vel.y = 0; hit.ceiling = true; }
            else { a.pos.y += penPosY; if (a.vel.y < 0) a.vel.y = 0; hit.grounded = true; }
          }
        }
      }

      // Source-style smooth stair/curb step-up when grounded and blocked horizontally
      if (
        hit.wallBlocked &&
        !hit.onSurfSlope &&
        (wasGrounded || a.grounded) &&
        vy <= 0.5 &&
        !wantJump &&
        Math.hypot(preVx, preVz) > 0.25
      ) {
        const horizSpd = Math.hypot(preVx, preVz);
        const dirX = preVx / horizSpd,
          dirZ = preVz / horizSpd;
        this._stepSavedPos.copy(a.pos);
        this._stepSavedVel.copy(a.vel);
        a.pos.set(preX + preVx * h, previousY + stepHeight, preZ + preVz * h);
        a.vel.set(preVx, Math.max(0, vy), preVz);
        const upHit = this.triangleCollider.resolveCapsule(
          a.pos,
          r,
          height,
          a.vel,
          !!a.surfSlide,
        );
        if (!upHit.ceiling) {
          this._tmpOrigin.set(a.pos.x, a.pos.y + 0.05, a.pos.z);
          let floorCheck = this.triangleCollider.raycast(
            this._tmpOrigin,
            this._downDir,
            stepHeight + 0.12,
          );
          if (!floorCheck || floorCheck.point.y <= previousY + 0.015) {
            this._tmpOrigin.set(
              a.pos.x + dirX * (r + 0.06),
              a.pos.y + 0.05,
              a.pos.z + dirZ * (r + 0.06),
            );
            floorCheck = this.triangleCollider.raycast(
              this._tmpOrigin,
              this._downDir,
              stepHeight + 0.12,
            );
          }
          if (
            floorCheck &&
            floorCheck.normal?.y >= walkMinY &&
            floorCheck.point.y >= previousY + 0.015 &&
            floorCheck.point.y <= previousY + stepHeight + 0.02
          ) {
            const steppedDist = Math.hypot(a.pos.x - preX, a.pos.z - preZ);
            const origDist = Math.hypot(this._stepSavedPos.x - preX, this._stepSavedPos.z - preZ);
            if (steppedDist > origDist + 0.001) {
              a.pos.y = floorCheck.point.y;
              a.vel.y = 0;
              hit = { ...upHit, grounded: true, onSurfSlope: false };
            } else {
              a.pos.copy(this._stepSavedPos);
              a.vel.copy(this._stepSavedVel);
            }
          } else {
            a.pos.copy(this._stepSavedPos);
            a.vel.copy(this._stepSavedVel);
          }
        } else {
          a.pos.copy(this._stepSavedPos);
          a.vel.copy(this._stepSavedVel);
        }
      }

      if (hit.onSurfSlope) {
        a.onSurfSlope = true;
        a.surfNormal = hit.surfNormal;
      }
      if (hit.grounded && vy <= 0.25) {
        landed = Math.min(landed, vy);
        a.grounded = true;
        if (a.vel.y < 0) a.vel.y = 0;
      }
      if (hit.ceiling && a.vel.y > 0) a.vel.y = 0;

      const slopeY = this.slopeHeightAt(a.pos, r);
      if (
        slopeY != null &&
        a.vel.y <= 0.15 &&
        !wantJump &&
        previousY >= slopeY - 0.35 &&
        a.pos.y <= slopeY + (wasGrounded || a.grounded ? 0.20 : 0.04)
      ) {
        landed = Math.min(landed, vy);
        a.pos.y = slopeY;
        a.vel.y = 0;
        a.grounded = true;
      }

      // Gentle slope-down adhesion (max 0.18m drop) so descending slopes never stutters,
      // while NEVER teleporting down off ledges/bhop blocks or cancelling jumps
      if (
        !a.grounded &&
        !a.onSurfSlope &&
        wasGrounded &&
        !wantJump &&
        a.vel.y <= 0.05
      ) {
        this._tmpOrigin.set(a.pos.x, a.pos.y + 0.16, a.pos.z);
        const downHit = this.triangleCollider.raycast(
          this._tmpOrigin,
          this._downDir,
          0.34,
        );
        if (
          downHit &&
          downHit.normal?.y >= walkMinY &&
          downHit.point.y <= a.pos.y + 0.03 &&
          downHit.point.y >= a.pos.y - 0.18
        ) {
          a.pos.y = downHit.point.y;
          a.vel.y = 0;
          a.grounded = true;
        }
      }
    }
    return landed;
  }
  move(a, dt) {
    if (this.triangleCollider) return this.moveTriangles(a, dt);
    const r = a.radius || 0.34,
      height = a.height || 1.75;
    const steps = Math.max(1, Math.min(12, Math.ceil((a.vel.length() * dt) / 0.20))),
      h = dt / steps;
    const supported = a.grounded;
    const wantJump = !!a._wantJump;
    let landed = 0;
    a.grounded = false;

    for (let i = 0; i < steps; i++) {
      const previousY = a.pos.y;
      for (const axis of ["x", "z", "y"]) {
        if (axis !== "y" && Math.abs(a.vel[axis]) < 1e-9) continue;
        const dyStep = axis === "y" ? a.vel.y * h : 0;
        if (axis === "y") a.pos.y += dyStep;
        else a.pos[axis] += a.vel[axis] * h;

        const probeY = axis === "y" && Math.abs(dyStep) < 1e-6 ? 0.004 : 0;
        for (const b of this.query(a.pos, r)) {
          if (
            a.pos.x + r <= b.min.x + 1e-6 ||
            a.pos.x - r >= b.max.x - 1e-6 ||
            a.pos.z + r <= b.min.z + 1e-6 ||
            a.pos.z - r >= b.max.z - 1e-6 ||
            a.pos.y + height <= b.min.y + 1e-6 ||
            a.pos.y - probeY >= b.max.y - 1e-6
          )
            continue;
          if (axis === "y") {
            if (a.vel.y <= 0) {
              landed = Math.min(landed, a.vel.y);
              a.pos.y = b.max.y;
              a.grounded = true;
            } else {
              a.pos.y = b.min.y - height;
            }
            a.vel.y = 0;
          } else {
            const rise = b.max.y - a.pos.y;
            if ((supported || rise <= 0.24) && a.vel.y <= 1.0 && rise > 0 && rise <= 0.42) {
              const top = b.max.y;
              let clear = true;
              for (const ceiling of this.query(a.pos, r)) {
                if (ceiling === b) continue;
                if (
                  a.pos.x + r > ceiling.min.x + 1e-6 &&
                  a.pos.x - r < ceiling.max.x - 1e-6 &&
                  a.pos.z + r > ceiling.min.z + 1e-6 &&
                  a.pos.z - r < ceiling.max.z - 1e-6 &&
                  top + height > ceiling.min.y + 1e-6 &&
                  top < ceiling.max.y - 1e-6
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

      const slopeY = this.slopeHeightAt(a.pos, r);
      if (
        slopeY != null &&
        a.vel.y <= 0.15 &&
        !wantJump &&
        previousY >= slopeY - 0.35 &&
        a.pos.y <= slopeY + (supported || a.grounded ? 0.20 : 0.04)
      ) {
        landed = Math.min(landed, a.vel.y);
        a.pos.y = slopeY;
        a.vel.y = 0;
        a.grounded = true;
      }

      const liftY = this.liftSlopeHeightAt(a.pos, r);
      if (
        liftY != null &&
        !wantJump &&
        a.pos.y < liftY + 0.04 &&
        a.pos.y >= liftY - 0.65 &&
        a.vel.y <= 0.8
      ) {
        landed = Math.min(landed, a.vel.y);
        a.pos.y = liftY;
        if (a.vel.y < 0) a.vel.y = 0;
        a.grounded = true;
      }

      // Smooth box stair step-down adhesion (up to 0.38m) so walking down Skybreak stairs never bounces
      if (!a.grounded && supported && !wantJump && a.vel.y <= 0.05) {
        let bestTop = -Infinity;
        for (const b of this.query(a.pos, r)) {
          if (
            a.pos.x + r <= b.min.x + 1e-5 ||
            a.pos.x - r >= b.max.x - 1e-5 ||
            a.pos.z + r <= b.min.z + 1e-5 ||
            a.pos.z - r >= b.max.z - 1e-5
          )
            continue;
          const drop = a.pos.y - b.max.y;
          if (drop >= -0.02 && drop <= 0.39 && b.max.y > bestTop) {
            bestTop = b.max.y;
          }
        }
        if (bestTop > -Infinity) {
          a.pos.y = bestTop;
          a.vel.y = 0;
          a.grounded = true;
        }
      }

      if (!a.grounded && supported && !wantJump && a.vel.y <= 0.05 && this.detailCollider) {
        this._tmpOrigin.set(a.pos.x, a.pos.y + 0.16, a.pos.z);
        const downHit = this.detailCollider.raycast(this._tmpOrigin, this._downDir, 0.34);
        if (
          downHit &&
          downHit.normal?.y > 0.56 &&
          downHit.point.y <= a.pos.y + 0.03 &&
          downHit.point.y >= a.pos.y - 0.18
        ) {
          a.pos.y = downHit.point.y;
          a.vel.y = 0;
          a.grounded = true;
        }
      }

      if (this.detailCollider) {
        const vy = a.vel.y,
          hit = this.detailCollider.resolveCapsule(a.pos, r, height, a.vel);
        if (hit.grounded && vy <= 0.4) {
          landed = Math.min(landed, vy);
          a.grounded = true;
          if (a.vel.y < 0) a.vel.y = 0;
        }
        if (hit.ceiling && a.vel.y > 0) a.vel.y = 0;
      }
    }
    return landed;
  }

  /**
   * Resolves solid cylinder/capsule collisions between alive actors (Player <-> Bots and Bot <-> Bot),
   * including CS-style head-boosting when one actor lands on top of another's head.
   */
  resolveActorCollisions(actors) {
    if (!actors || actors.length < 2) return;
    const moved = new Set();
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i];
      if (!a?.alive || a.freeFly) continue;
      const aH = a.crouched ? 1.18 : (a.height || 1.75);
      const aR = a.radius || 0.32;
      for (let j = i + 1; j < actors.length; j++) {
        const b = actors[j];
        if (!b?.alive || b.freeFly) continue;
        const bH = b.crouched ? 1.18 : (b.height || 1.75);
        const bR = b.radius || 0.32;
        const minDist = aR + bR;
        const dx = b.pos.x - a.pos.x;
        const dz = b.pos.z - a.pos.z;
        const distSq = dx * dx + dz * dz;
        if (distSq >= minDist * minDist) continue;

        // Head-boost support: allow standing solidly on top of another CT/TR's head
        if (a.pos.y >= b.pos.y + bH - 0.32 && a.pos.y <= b.pos.y + bH + 0.08 && a.vel.y <= 0.5) {
          a.pos.y = b.pos.y + bH;
          if (a.vel.y < 0) a.vel.y = 0;
          a.grounded = true;
          continue;
        }
        if (b.pos.y >= a.pos.y + aH - 0.32 && b.pos.y <= a.pos.y + aH + 0.08 && b.vel.y <= 0.5) {
          b.pos.y = a.pos.y + aH;
          if (b.vel.y < 0) b.vel.y = 0;
          b.grounded = true;
          continue;
        }

        // Horizontal separation when bodies overlap vertically
        if (a.pos.y >= b.pos.y + bH - 0.05 || b.pos.y >= a.pos.y + aH - 0.05) continue;
        const dist = Math.sqrt(distSq);
        let nx = 1;
        let nz = 0;
        let overlap = minDist;
        if (dist > 1e-4) {
          nx = dx / dist;
          nz = dz / dist;
          overlap = minDist - dist;
        }
        const half = overlap * 0.5;
        a.pos.x -= nx * half;
        a.pos.z -= nz * half;
        b.pos.x += nx * half;
        b.pos.z += nz * half;
        moved.add(a);
        moved.add(b);

        const va = a.vel.x * nx + a.vel.z * nz;
        if (va > 0) {
          a.vel.x -= va * nx;
          a.vel.z -= va * nz;
        }
        const vb = b.vel.x * nx + b.vel.z * nz;
        if (vb < 0) {
          b.vel.x -= vb * nx;
          b.vel.z -= vb * nz;
        }
      }
    }
    if (this.triangleCollider && moved.size) {
      for (const a of moved) {
        const r = a.radius || 0.32;
        const h = a.crouched ? 1.18 : (a.height || 1.75);
        this.triangleCollider.resolveCapsule(a.pos, r, h, a.vel, !!a.surfSlide);
      }
    }
  }
}
