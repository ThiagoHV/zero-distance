import * as T from '../../../../vendor/three.module.js';

export const INCHES_TO_METERS = 0.0254;

/**
 * Source view space (x fwd, y left, z up) -> Three.js (x right, y up, z back),
 * scaled from inches to meters.
 */
export function createSourceToThreeMatrix(scale = INCHES_TO_METERS) {
  const m = new T.Matrix4();
  // Column-major:
  // x' = -scale * y
  // y' =  scale * z
  // z' = -scale * x
  m.set(
    0, -scale, 0, 0,
    0, 0, scale, 0,
    -scale, 0, 0, 0,
    0, 0, 0, 1
  );
  return m;
}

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

const _qA = new T.Quaternion();
const _qB = new T.Quaternion();
const _qTwist = new T.Quaternion();
const _qId = new T.Quaternion();
const _vA = new T.Vector3();
const _vB = new T.Vector3();
const _mInv = new T.Matrix4();
const _mRel = new T.Matrix4();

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
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (times[mid] <= time) lo = mid;
    else hi = mid;
  }
  const span = times[hi] - times[lo];
  const f = span > 1e-6 ? (time - times[lo]) / span : 0;
  const a = values[lo];
  const b = values[hi];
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
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (times[mid] <= time) lo = mid;
    else hi = mid;
  }
  const span = times[hi] - times[lo];
  const f = span > 1e-6 ? (time - times[lo]) / span : 0;
  const a = values[lo];
  const b = values[hi];
  _qA.set(a[0], a[1], a[2], a[3]).normalize();
  _qB.set(b[0], b[1], b[2], b[3]).normalize();
  return out.copy(_qA).slerp(_qB, f).normalize();
}

/**
 * Builds a Three.js Bone hierarchy from parsed `.cs2.animation.json` skeleton
 * and drives it by sampling clips in Source inches, converted at the root.
 */
export class ScCsgoRig {
  constructor(animData) {
    this.animData = animData;
    this.root = new T.Group();
    this.root.name = 'sc_cs2_rig_root';
    this.root.matrixAutoUpdate = false;
    this.root.matrix.copy(createSourceToThreeMatrix(INCHES_TO_METERS));

    this.bones = [];
    this.boneByName = new Map();

    for (const def of animData.skeleton) {
      const bone = new T.Bone();
      bone.name = def.name;
      bone.position.set(def.translation[0], def.translation[1], def.translation[2]);
      bone.quaternion.set(def.rotation[0], def.rotation[1], def.rotation[2], def.rotation[3]);
      bone.scale.set(def.scale[0], def.scale[1], def.scale[2]);
      this.bones.push(bone);
      this.boneByName.set(def.name, bone);
    }

    for (let i = 0; i < animData.skeleton.length; i++) {
      const parentIdx = animData.skeleton[i].parent;
      if (parentIdx >= 0 && parentIdx < this.bones.length && parentIdx !== i) {
        this.bones[parentIdx].add(this.bones[i]);
      } else {
        this.root.add(this.bones[i]);
      }
    }

    this.twistBones = new Map();
    for (const [twistName, parentName, inputName, weight] of TWIST_DEFS) {
      const parentBone = this.boneByName.get(parentName);
      const inputBone = this.boneByName.get(inputName);
      if (!parentBone || !inputBone) continue;
      const twistBone = new T.Bone();
      twistBone.name = twistName;
      twistBone.matrixAutoUpdate = false;
      parentBone.add(twistBone);
      this.twistBones.set(twistName, { twistBone, parentBone, inputBone, weight, restLocal: null });
      this.boneByName.set(twistName, twistBone);
    }
  }

  /**
   * Builds a THREE.Skeleton matching a `.cs2.skin` joint list and inverseBind matrices.
   */
  createSkeletonForSkin(skinData) {
    const bones = new Array(skinData.joints.length);
    const boneInverses = new Array(skinData.joints.length);

    for (let i = 0; i < skinData.joints.length; i++) {
      const jointName = skinData.joints[i];
      let bone = this.boneByName.get(jointName);
      if (!bone) {
        bone = new T.Bone();
        bone.name = jointName + '_unbound';
        this.root.add(bone);
      }
      bones[i] = bone;

      // .cs2.skin stores row-major InverseBind; transpose for Three.js column-major.
      const inv = new T.Matrix4().fromArray(skinData.inverseBinds[i]).transpose();
      boneInverses[i] = inv;

      const twistEntry = this.twistBones.get(jointName);
      if (twistEntry && !twistEntry.restLocal) {
        const parentJointIdx = skinData.joints.indexOf(twistEntry.parentBone.name);
        if (parentJointIdx >= 0) {
          const parentInv = new T.Matrix4().fromArray(skinData.inverseBinds[parentJointIdx]).transpose();
          const twistBind = inv.clone().invert();
          twistEntry.restLocal = parentInv.clone().multiply(twistBind);
        }
      }
    }

    return new T.Skeleton(bones, boneInverses);
  }

  /**
   * Samples a clip at `time` (seconds) and updates all bones + twist bones.
   */
  sampleClip(clipName, time) {
    const clip = this.animData.clips.get(clipName);
    const skel = this.animData.skeleton;
    const bonesData = clip ? clip.bones : null;

    for (let i = 0; i < skel.length; i++) {
      const def = skel[i];
      const bone = this.bones[i];
      const curves = bonesData ? bonesData[def.name] : null;
      if (curves) {
        sampleVec3(curves.Translation, time, def.translation, _vA);
        sampleQuat(curves.Rotation, time, def.rotation, _qA);
        bone.position.copy(_vA);
        bone.quaternion.copy(_qA);
      } else {
        bone.position.set(def.translation[0], def.translation[1], def.translation[2]);
        bone.quaternion.set(def.rotation[0], def.rotation[1], def.rotation[2], def.rotation[3]);
      }
    }

    // Update local/world matrices for primary bones
    this.root.updateMatrixWorld(true);

    // Update twist bones using swing-twist split about X
    for (const entry of this.twistBones.values()) {
      const { twistBone, parentBone, inputBone, weight, restLocal } = entry;
      if (!restLocal) continue;
      _mInv.copy(parentBone.matrixWorld).invert();
      _mRel.multiplyMatrices(_mInv, inputBone.matrixWorld);
      _mRel.decompose(_vA, _qA, _vB);

      _qTwist.set(_qA.x, 0, 0, _qA.w);
      const len = _qTwist.length();
      if (len > 1e-6) _qTwist.divideScalar(len);
      else _qTwist.identity();
      if (_qTwist.w < 0) _qTwist.set(-_qTwist.x, -_qTwist.y, -_qTwist.z, -_qTwist.w);

      _qB.copy(_idQuat()).slerp(_qTwist, weight);
      _mRel.makeRotationFromQuaternion(_qB);
      twistBone.matrix.copy(restLocal).multiply(_mRel);
      twistBone.matrixWorld.multiplyMatrices(parentBone.matrixWorld, twistBone.matrix);
    }
  }

  resetToRest() {
    this.sampleClip(this.animData.defaultIdleClip, 0);
  }
}

function _idQuat() {
  return _qId.set(0, 0, 0, 1);
}
