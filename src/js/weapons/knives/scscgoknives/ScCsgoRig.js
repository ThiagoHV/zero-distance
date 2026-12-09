import * as T from '../../../../vendor/three.module.js';

export const INCHES_TO_METERS = 0.0254;
export const CS2_VIEWMODEL_FOV_X = 68;
// 2 * atan(tan(68° / 2) / (4 / 3)) in degrees = 53.6679°
export const CS2_VIEWMODEL_FOV_Y =
  2 * Math.atan(Math.tan((CS2_VIEWMODEL_FOV_X * Math.PI) / 360) / (4 / 3)) * (180 / Math.PI);

// Row-vector placement matrices matching Cs2Placement.cs:
// Source view space (x fwd, y left, z up) -> Three.js view space (x right, y up, z back)
export const PLACEMENT_GARAGE = new Float32Array([
  0, 0, -INCHES_TO_METERS, 0,
  -INCHES_TO_METERS, 0, 0, 0,
  0, INCHES_TO_METERS, 0, 0,
  0, 0, 0, 1,
]);

export const PLACEMENT_VIEWMODEL = new Float32Array([
  0, 0, -INCHES_TO_METERS, 0,
  -INCHES_TO_METERS, 0, 0, 0,
  0, INCHES_TO_METERS, 0, 0,
  1.5 * INCHES_TO_METERS, -1.5 * INCHES_TO_METERS, 0, 1,
]);

const TWIST_DEFS = [
  ['arm_lower_L_TWIST', 'arm_lower_L', 'hand_L', 0.5],
  ['arm_lower_L_TWIST1', 'arm_lower_L', 'hand_L', 1.0],
  ['arm_lower_R_TWIST', 'arm_lower_R', 'hand_R', 0.5],
  ['arm_lower_R_TWIST1', 'arm_lower_R', 'hand_R', 1.0],
  ['arm_upper_L_TWIST', 'arm_upper_L', 'arm_lower_L', 0.5],
  ['arm_upper_L_TWIST1', 'arm_upper_L', 'arm_lower_L', 1.0],
  ['arm_upper_R_TWIST', 'arm_upper_R', 'arm_lower_R', 0.5],
  ['arm_upper_R_TWIST1', 'arm_upper_R', 'arm_lower_R', 1.0],
];

const TWIST_BY_NAME = new Map(TWIST_DEFS.map((d) => [d[0], d]));

export function rowMatMul(a, b, out) {
  const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
  const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
  const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
  const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

  const b00 = b[0], b01 = b[1], b02 = b[2], b03 = b[3];
  const b10 = b[4], b11 = b[5], b12 = b[6], b13 = b[7];
  const b20 = b[8], b21 = b[9], b22 = b[10], b23 = b[11];
  const b30 = b[12], b31 = b[13], b32 = b[14], b33 = b[15];

  out[0] = a00 * b00 + a01 * b10 + a02 * b20 + a03 * b30;
  out[1] = a00 * b01 + a01 * b11 + a02 * b21 + a03 * b31;
  out[2] = a00 * b02 + a01 * b12 + a02 * b22 + a03 * b32;
  out[3] = a00 * b03 + a01 * b13 + a02 * b23 + a03 * b33;

  out[4] = a10 * b00 + a11 * b10 + a12 * b20 + a13 * b30;
  out[5] = a10 * b01 + a11 * b11 + a12 * b21 + a13 * b31;
  out[6] = a10 * b02 + a11 * b12 + a12 * b22 + a13 * b32;
  out[7] = a10 * b03 + a11 * b13 + a12 * b23 + a13 * b33;

  out[8] = a20 * b00 + a21 * b10 + a22 * b20 + a23 * b30;
  out[9] = a20 * b01 + a21 * b11 + a22 * b21 + a23 * b31;
  out[10] = a20 * b02 + a21 * b12 + a22 * b22 + a23 * b32;
  out[11] = a20 * b03 + a21 * b13 + a22 * b23 + a23 * b33;

  out[12] = a30 * b00 + a31 * b10 + a32 * b20 + a33 * b30;
  out[13] = a30 * b01 + a31 * b11 + a32 * b21 + a33 * b31;
  out[14] = a30 * b02 + a31 * b12 + a32 * b22 + a33 * b32;
  out[15] = a30 * b03 + a31 * b13 + a32 * b23 + a33 * b33;
  return out;
}

export function rowMatFromQuatTrans(qx, qy, qz, qw, tx, ty, tz, out) {
  const xx = qx * qx, yy = qy * qy, zz = qz * qz;
  const xy = qx * qy, wz = qw * qz, xz = qx * qz, wy = qw * qy, yz = qy * qz, wx = qw * qx;
  out[0] = 1 - 2 * (yy + zz);
  out[1] = 2 * (xy + wz);
  out[2] = 2 * (xz - wy);
  out[3] = 0;

  out[4] = 2 * (xy - wz);
  out[5] = 1 - 2 * (zz + xx);
  out[6] = 2 * (yz + wx);
  out[7] = 0;

  out[8] = 2 * (xz + wy);
  out[9] = 2 * (yz - wx);
  out[10] = 1 - 2 * (yy + xx);
  out[11] = 0;

  out[12] = tx;
  out[13] = ty;
  out[14] = tz;
  out[15] = 1;
  return out;
}

const _mThree = new T.Matrix4();
const _qA = new T.Quaternion();
const _qB = new T.Quaternion();
const _qId = new T.Quaternion(0, 0, 0, 1);
const _qTwist = new T.Quaternion();
const _vA = new T.Vector3();
const _tmpMat1 = new Float32Array(16);
const _tmpMat2 = new Float32Array(16);
const _tmpMat3 = new Float32Array(16);

function rowMatInvert(m, out) {
  // fromArray loads m as transpose(M_row); invert(transpose(M)) === transpose(invert(M))
  _mThree.fromArray(m).invert().toArray(out);
  return out;
}

function quatFromRowMat(m, outQuat) {
  _mThree.fromArray(m);
  return outQuat.setFromRotationMatrix(_mThree).normalize();
}

function sampleVec3(curve, time, fallback, out) {
  if (!curve || !Array.isArray(curve.Times) || curve.Times.length === 0) {
    return out.set(fallback[0] || 0, fallback[1] || 0, fallback[2] || 0);
  }
  const times = curve.Times;
  const values = curve.Values;
  const n = times.length;
  if (n === 1 || time <= times[0]) {
    const v = values[0];
    return out.set(v[0], v[1], v[2]);
  }
  if (time >= times[n - 1]) {
    const v = values[n - 1];
    return out.set(v[0], v[1], v[2]);
  }
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (times[mid] <= time) lo = mid;
    else hi = mid;
  }
  const span = times[hi] - times[lo];
  const f = span > 1e-6 ? (time - times[lo]) / span : 0;
  const a = values[lo], b = values[hi];
  return out.set(
    a[0] + (b[0] - a[0]) * f,
    a[1] + (b[1] - a[1]) * f,
    a[2] + (b[2] - a[2]) * f
  );
}

function sampleQuat(curve, time, fallback, out) {
  if (!curve || !Array.isArray(curve.Times) || curve.Times.length === 0) {
    return out.set(fallback[0] || 0, fallback[1] || 0, fallback[2] || 0, fallback[3] ?? 1).normalize();
  }
  const times = curve.Times;
  const values = curve.Values;
  const n = times.length;
  if (n === 1 || time <= times[0]) {
    const v = values[0];
    return out.set(v[0], v[1], v[2], v[3]).normalize();
  }
  if (time >= times[n - 1]) {
    const v = values[n - 1];
    return out.set(v[0], v[1], v[2], v[3]).normalize();
  }
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (times[mid] <= time) lo = mid;
    else hi = mid;
  }
  const span = times[hi] - times[lo];
  const f = span > 1e-6 ? (time - times[lo]) / span : 0;
  const a = values[lo], b = values[hi];
  _qA.set(a[0], a[1], a[2], a[3]).normalize();
  _qB.set(b[0], b[1], b[2], b[3]).normalize();
  return out.copy(_qA).slerp(_qB, f).normalize();
}

/**
 * Exact JavaScript port of Cs2Rig.cs + Cs2SkinnedMesh.cs.
 * Computes row-vector bone absolute matrices in Source inches and CPU-skins
 * `.cs2.skin` meshes directly into Three.js view-space meters.
 */
export class ScCsgoRig {
  constructor(animData) {
    this.animData = animData;
    const count = animData.skeleton.length;
    this.locals = Array.from({ length: count }, () => new Float32Array(16));
    this.absolutes = Array.from({ length: count }, () => new Float32Array(16));
    this.done = new Uint8Array(count);
    this.poseByName = new Map();
  }

  sampleClip(clipName, time) {
    const skel = this.animData.skeleton;
    const clip = this.animData.clips.get(clipName);
    const bonesData = clip ? clip.bones : null;
    const count = skel.length;

    for (let i = 0; i < count; i++) {
      const def = skel[i];
      const curves = bonesData ? bonesData[def.name] : null;
      if (curves) {
        sampleVec3(curves.Translation, time, def.translation, _vA);
        sampleQuat(curves.Rotation, time, def.rotation, _qA);
      } else {
        _vA.set(def.translation[0] || 0, def.translation[1] || 0, def.translation[2] || 0);
        _qA.set(def.rotation[0] || 0, def.rotation[1] || 0, def.rotation[2] || 0, def.rotation[3] ?? 1).normalize();
      }
      rowMatFromQuatTrans(_qA.x, _qA.y, _qA.z, _qA.w, _vA.x, _vA.y, _vA.z, this.locals[i]);
    }

    this.done.fill(0);
    const resolve = (idx) => {
      if (this.done[idx]) return this.absolutes[idx];
      this.done[idx] = 1;
      const parent = skel[idx].parent;
      if (parent >= 0 && parent < count && parent !== idx) {
        rowMatMul(this.locals[idx], resolve(parent), this.absolutes[idx]);
      } else {
        this.absolutes[idx].set(this.locals[idx]);
      }
      return this.absolutes[idx];
    };

    this.poseByName.clear();
    for (let i = 0; i < count; i++) {
      this.poseByName.set(skel[i].name, resolve(i));
    }
  }

  resetToRest() {
    this.sampleClip(this.animData.defaultIdleClip, 0);
  }

  /**
   * Resolves a bone's absolute matrix (including synthesized forearm/upperarm twist bones).
   */
  tryGetBoneAbsolute(jointName, skinRunner, out) {
    const direct = this.poseByName.get(jointName);
    if (direct) {
      out.set(direct);
      return true;
    }
    const twistDef = TWIST_BY_NAME.get(jointName);
    if (!twistDef || !skinRunner) return false;
    const [, parentName, inputName, weight] = twistDef;
    const parentAbs = this.poseByName.get(parentName);
    const inputAbs = this.poseByName.get(inputName);
    if (!parentAbs || !inputAbs) return false;
    const rest = skinRunner.getTwistRest(jointName, parentName);
    if (!rest) return false;

    // local = Quaternion(inputAbsolute * Invert(parentAbsolute))
    rowMatInvert(parentAbs, _tmpMat1);
    rowMatMul(inputAbs, _tmpMat1, _tmpMat2);
    quatFromRowMat(_tmpMat2, _qA);

    _qTwist.set(_qA.x, 0, 0, _qA.w);
    const len = _qTwist.length();
    if (len > 1e-6) _qTwist.normalize();
    else _qTwist.set(0, 0, 0, 1);
    if (_qTwist.w < 0) _qTwist.set(-_qTwist.x, -_qTwist.y, -_qTwist.z, -_qTwist.w);

    _qId.set(0, 0, 0, 1);
    _qB.copy(_qId).slerp(_qTwist, weight).normalize();
    rowMatFromQuatTrans(_qB.x, _qB.y, _qB.z, _qB.w, 0, 0, 0, _tmpMat1);

    // absolute = rest * Rot(slerp) * parentAbsolute
    rowMatMul(rest, _tmpMat1, _tmpMat2);
    rowMatMul(_tmpMat2, parentAbs, out);
    return true;
  }
}

/**
 * Per-mesh CPU skinner matching Cs2SkinnedMesh.cs.
 */
export class ScCsgoSkinRunner {
  constructor(skinData) {
    this.skinData = skinData;
    this.jointCount = skinData.joints.length;
    this.jointIndexByName = new Map(skinData.joints.map((n, i) => [n, i]));
    this.boneMatrices = Array.from({ length: this.jointCount }, () => new Float32Array(16));
    this.twistRestCache = new Map();
  }

  getTwistRest(twistName, parentName) {
    if (this.twistRestCache.has(twistName)) return this.twistRestCache.get(twistName);
    const idx = this.jointIndexByName.get(twistName);
    const parentIdx = this.jointIndexByName.get(parentName);
    if (idx === undefined || parentIdx === undefined) {
      this.twistRestCache.set(twistName, null);
      return null;
    }
    const rest = new Float32Array(16);
    rowMatInvert(this.skinData.inverseBinds[idx], _tmpMat3);
    rowMatMul(_tmpMat3, this.skinData.inverseBinds[parentIdx], rest);
    this.twistRestCache.set(twistName, rest);
    return rest;
  }

  skinInto(rig, placement, outPositions, outNormals) {
    const { joints, inverseBinds, vertexCount, positions, normals, skinIndices, skinWeights } = this.skinData;
    let resolved = 0;

    for (let i = 0; i < this.jointCount; i++) {
      const bm = this.boneMatrices[i];
      if (!rig.tryGetBoneAbsolute(joints[i], this, _tmpMat3)) {
        bm.fill(0);
        continue;
      }
      rowMatMul(inverseBinds[i], _tmpMat3, _tmpMat1);
      rowMatMul(_tmpMat1, placement, bm);
      resolved++;
    }

    if (resolved === 0) return false;

    const boneMats = this.boneMatrices;
    for (let v = 0; v < vertexCount; v++) {
      const p3 = v * 3;
      const b4 = v * 4;
      const px = positions[p3], py = positions[p3 + 1], pz = positions[p3 + 2];
      const nx = normals[p3], ny = normals[p3 + 1], nz = normals[p3 + 2];

      let spx = 0, spy = 0, spz = 0;
      let snx = 0, sny = 0, snz = 0;

      for (let k = 0; k < 4; k++) {
        const w = skinWeights[b4 + k];
        if (w <= 0) continue;
        const m = boneMats[skinIndices[b4 + k]];
        if (!m || m[15] === 0) continue;

        spx += w * (px * m[0] + py * m[4] + pz * m[8] + m[12]);
        spy += w * (px * m[1] + py * m[5] + pz * m[9] + m[13]);
        spz += w * (px * m[2] + py * m[6] + pz * m[10] + m[14]);

        snx += w * (nx * m[0] + ny * m[4] + nz * m[8]);
        sny += w * (nx * m[1] + ny * m[5] + nz * m[9]);
        snz += w * (nx * m[2] + ny * m[6] + nz * m[10]);
      }

      outPositions[p3] = spx;
      outPositions[p3 + 1] = spy;
      outPositions[p3 + 2] = spz;

      const nlen = Math.hypot(snx, sny, snz);
      if (nlen > 1e-6) {
        const inv = 1 / nlen;
        outNormals[p3] = snx * inv;
        outNormals[p3 + 1] = sny * inv;
        outNormals[p3 + 2] = snz * inv;
      } else {
        outNormals[p3] = 0;
        outNormals[p3 + 1] = 1;
        outNormals[p3 + 2] = 0;
      }
    }
    return true;
  }
}
