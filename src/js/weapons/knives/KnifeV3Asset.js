import * as T from "../../../vendor/three.module.js";
import { GLTFLoader } from "../../../vendor/GLTFLoader.js";
import { KNIFE_SKINS, resolveKnifeSkin } from "./KnifeSkins.js";

const BASE = new URL("../../../assets/knives/v3/", import.meta.url);
const MODEL_BY_TYPE = Object.freeze({
  karambit: "karambit",
  butterfly: "butterfly",
  tanto: "tactical",
  tactical: "kukri",
});
const SECONDARY_BY_TYPE = Object.freeze({
  karambit: ["talon"],
  butterfly: [],
  tanto: ["cord"],
  tactical: ["canis", "falchion"],
});
const RARE_BY_TYPE = Object.freeze({
  karambit: [],
  butterfly: ["draw2_butterfly"],
  tanto: [],
  tactical: ["draw2_kukri", "draw2_canis"],
});

const loader = new GLTFLoader();
const textureLoader = new T.TextureLoader();
const bytesCache = new Map();
const textureCache = new Map();
const jsonCache = new Map();
const VIEW_BASIS = new T.Matrix4().makeRotationY(Math.PI);

const modelUrl = (name) => new URL("models/" + name + ".glb", BASE).href;
const textureUrl = (name, suffix = "") =>
  new URL("textures/" + name + suffix + ".png", BASE).href;
const rareUrl = (name) => new URL("rare/" + name + ".json", BASE).href;
const shortClip = (name) => String(name || "").split("/").pop();

async function bufferFor(url) {
  let pending = bytesCache.get(url);
  if (!pending) {
    pending = fetch(url).then((r) => {
      if (!r.ok) throw new Error("Falha carregando asset V3: " + url);
      return r.arrayBuffer();
    });
    bytesCache.set(url, pending);
  }
  return pending;
}
async function parseGLB(name) {
  const source = await bufferFor(modelUrl(name));
  return new Promise((resolve, reject) => loader.parse(source.slice(0), "", resolve, reject));
}
async function textureFor(url, srgb = false) {
  let pending = textureCache.get(url);
  if (!pending) {
    pending = new Promise((resolve, reject) => {
      textureLoader.load(url, (tex) => {
        tex.flipY = false;
        if (srgb) tex.colorSpace = T.SRGBColorSpace;
        tex.anisotropy = 4;
        resolve(tex);
      }, undefined, reject);
    });
    textureCache.set(url, pending);
  }
  return pending;
}
async function textureSet(modelName) {
  const [map, normalMap, orm] = await Promise.all([
    textureFor(textureUrl(modelName), true),
    textureFor(textureUrl(modelName, "_normal")),
    textureFor(textureUrl(modelName, "_orm")),
  ]);
  return { map, normalMap, orm };
}
async function jsonFor(url) {
  let pending = jsonCache.get(url);
  if (!pending) {
    pending = fetch(url).then((r) => {
      if (!r.ok) throw new Error("Falha carregando clip V3: " + url);
      return r.json();
    });
    jsonCache.set(url, pending);
  }
  return pending;
}
function tintFor(type, skinId) {
  const id = resolveKnifeSkin(type, skinId);
  const skin = KNIFE_SKINS[type]?.[id];
  if (!skin || id === "default") return new T.Color(0xffffff);
  return new T.Color(skin.colors[0]).lerp(new T.Color(0xffffff), 0.58);
}
function installMaterial(scene, textures, type, skinId, list) {
  const tint = tintFor(type, skinId);
  scene.traverse((o) => {
    if (!o.isMesh) return;
    if (o.geometry?.attributes?.uv && !o.geometry.attributes.uv1) {
      o.geometry.setAttribute("uv1", o.geometry.attributes.uv);
    }
    const material = new T.MeshStandardMaterial({
      map: textures.map,
      normalMap: textures.normalMap,
      aoMap: textures.orm,
      aoMapIntensity: 0.9,
      roughnessMap: textures.orm,
      metalnessMap: textures.orm,
      roughness: 0.82,
      metalness: 0.92,
      color: tint.clone(),
    });
    material.envMapIntensity = 1.15;
    o.material = material;
    o.castShadow = false;
    o.receiveShadow = false;
    o.frustumCulled = false;
    list.push(material);
  });
}

export function compileRareClip(doc, targetScene) {
  const clip = doc?.Clip;
  if (!clip) throw new Error("Clip V3 raro inválido.");
  const sourceRest = new Map((doc.Skeleton || []).map((b) => [b.Name, b]));
  const tracks = [];
  const qRest = new T.Quaternion(), qAnim = new T.Quaternion();
  const qDelta = new T.Quaternion(), qTarget = new T.Quaternion();

  for (const [boneName, channels] of Object.entries(clip.Bones || {})) {
    let target = targetScene.getObjectByName(boneName);
    if (!target) target = targetScene.getObjectByName("vmrig_" + boneName);
    const attachmentBasis = !!target && (boneName === "root_motion" || boneName === "wpn");
    const rest = sourceRest.get(boneName);
    if (!target || !rest) continue;

    if (channels.Rotation?.Times?.length && channels.Rotation.Values?.length) {
      qRest.fromArray(rest.Rotation).normalize();
      const inv = qRest.clone().invert();
      const values = [];
      for (const raw of channels.Rotation.Values) {
        qAnim.fromArray(raw).normalize();
        qDelta.copy(inv).multiply(qAnim);
        qTarget.copy(target.quaternion).multiply(qDelta).normalize();
        values.push(qTarget.x, qTarget.y, qTarget.z, qTarget.w);
      }
      tracks.push(new T.QuaternionKeyframeTrack(
        target.name + ".quaternion", channels.Rotation.Times, values,
      ));
    }
    if (channels.Translation?.Times?.length && channels.Translation.Values?.length) {
      const sr = rest.Translation || [0, 0, 0];
      const values = [];
      for (const raw of channels.Translation.Values) {
        const dx = raw[0] - sr[0], dy = raw[1] - sr[1], dz = raw[2] - sr[2];
        if (attachmentBasis) {
          values.push(
            target.position.x + dz * 0.0254,
            target.position.y + dx * 0.0254,
            target.position.z + dy * 0.0254,
          );
        } else {
          values.push(
            target.position.x + dx * 0.0254,
            target.position.y + dy * 0.0254,
            target.position.z + dz * 0.0254,
          );
        }
      }
      tracks.push(new T.VectorKeyframeTrack(
        target.name + ".position", channels.Translation.Times, values,
      ));
    }
  }
  if (!tracks.length) throw new Error("Clip V3 raro sem bones compatíveis: " + (clip.SourceName || "rare"));
  return new T.AnimationClip(clip.SourceName || "rare", clip.Duration || -1, tracks);
}
function disposeScene(scene) {
  if (!scene) return;
  scene.traverse((o) => {
    o.geometry?.dispose?.();
    if (o.material) for (const m of [o.material].flat()) m?.dispose?.();
  });
}
export function createKnifeV3(type = "tactical", skinId = "default") {
  if (!Object.hasOwn(MODEL_BY_TYPE, type)) type = "tactical";
  const root = new T.Group();
  root.name = "knife.v3." + type;
  root.userData.knifeType = type;
  root.userData.knifeVersion = "v3";

  const asset = {
    root, type, version: "v3", skinId: resolveKnifeSkin(type, skinId),
    ready: false, disposed: false, source: null, scene: null, mixer: null,
    currentClip: "", currentAction: null, clips: new Map(), materials: [],
    weaponBindings: [], attachment: null, modelBasis: new T.Matrix4(),
    modelMatrix: new T.Matrix4(), promise: null,
    setSkin(id) {
      this.skinId = resolveKnifeSkin(this.type, id);
      const tint = tintFor(this.type, this.skinId);
      for (const material of this.materials) material.color.copy(tint);
    },
    getClip(name) { return this.clips.get(name) || null; },
    clipDuration(name) { return this.getClip(name)?.duration || 0; },
    syncModel() {
      if (!this.source || !this.scene || !this.attachment) return;
      this.source.updateMatrixWorld(true);
      for (const { target, source } of this.weaponBindings) {
        target.position.copy(source.position);
        target.quaternion.copy(source.quaternion);
        target.scale.copy(source.scale);
      }
      this.modelMatrix.copy(VIEW_BASIS).multiply(this.attachment.matrixWorld).multiply(this.modelBasis);
      this.modelMatrix.decompose(this.scene.position, this.scene.quaternion, this.scene.scale);
      this.scene.updateMatrixWorld(true);
    },
    sample(name, phase = 0) {
      if (!this.ready || !this.mixer) return false;
      const clip = this.getClip(name);
      if (!clip) return false;
      if (this.currentClip !== name) {
        this.mixer.stopAllAction();
        this.currentAction = this.mixer.clipAction(clip);
        this.currentAction.reset();
        this.currentAction.setLoop(T.LoopOnce, 1);
        this.currentAction.clampWhenFinished = true;
        this.currentAction.play();
        this.currentClip = name;
      }
      this.currentAction.paused = true;
      this.currentAction.time = Math.max(0, Math.min(0.999999, phase)) * clip.duration;
      this.mixer.update(0);
      this.syncModel();
      return true;
    },
    sampleIdle() {
      if (!this.ready) return false;
      const stem = this.type === "tanto" ? "tactical" : MODEL_BY_TYPE[this.type];
      const names = ["idle1_" + stem, "idle2_" + stem].filter((n) => this.getClip(n));
      if (!names.length) return false;
      const durations = names.map((n) => this.clipDuration(n));
      const total = durations.reduce((a, b) => a + b, 0) || 1;
      let t = ((typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000) % total;
      let index = 0;
      while (index < names.length - 1 && t >= durations[index]) t -= durations[index++];
      return this.sample(names[index], t / Math.max(0.001, durations[index]));
    },
    dispose() {
      if (this.disposed) return;
      this.disposed = true;
      this.mixer?.stopAllAction();
      this.root.clear();
      disposeScene(this.scene);
      disposeScene(this.source);
      this.materials.length = 0;
      this.weaponBindings.length = 0;
      this.clips.clear();
    },
  };

  asset.promise = (async () => {
    const baseName = MODEL_BY_TYPE[type], secondaryNames = SECONDARY_BY_TYPE[type] || [];
    const [sourceGltf, displayGltf, secondaries, textures, rareDocs] = await Promise.all([
      parseGLB(baseName), parseGLB(baseName), Promise.all(secondaryNames.map(parseGLB)),
      textureSet(baseName), Promise.all((RARE_BY_TYPE[type] || []).map((name) => jsonFor(rareUrl(name)))),
    ]);
    if (asset.disposed) {
      disposeScene(sourceGltf.scene); disposeScene(displayGltf.scene);
      secondaries.forEach((gltf) => disposeScene(gltf.scene));
      return asset;
    }
    asset.source = sourceGltf.scene;
    asset.scene = displayGltf.scene;
    asset.scene.name = "knife.v3.scene." + type;
    asset.root.add(asset.scene);
    installMaterial(asset.scene, textures, type, asset.skinId, asset.materials);

    asset.source.updateMatrixWorld(true);
    const sourceWeapon = asset.source.getObjectByName("weapon");
    asset.attachment = asset.source.getObjectByName("vmrig_wpn");
    if (!sourceWeapon || !asset.attachment) throw new Error("Rig V3 sem attachment de faca.");
    asset.modelBasis.copy(sourceWeapon.matrixWorld).invert();

    asset.scene.traverse((target) => {
      if (!target.isBone || target.name.startsWith("vmrig_")) return;
      const source = asset.source.getObjectByName(target.name);
      if (source) asset.weaponBindings.push({ target, source });
    });

    const addClips = (animations, crossFamily = false) => {
      for (const sourceClip of animations || []) {
        const key = shortClip(sourceClip.name);
        if (!key || key === "inventory_inspect") continue;
        let clip = sourceClip;
        if (crossFamily) {
          const tracks = sourceClip.tracks.filter((track) => {
            const cut = track.name.lastIndexOf(".");
            const node = cut > 0 ? track.name.slice(0, cut) : track.name;
            return !!asset.source.getObjectByName(node);
          }).map((track) => track.clone());
          clip = new T.AnimationClip(sourceClip.name, sourceClip.duration, tracks, sourceClip.blendMode);
        }
        asset.clips.set(key, clip);
      }
    };
    addClips(sourceGltf.animations);
    for (const gltf of secondaries) addClips(gltf.animations, true);
    for (const doc of rareDocs) {
      const rare = compileRareClip(doc, asset.source);
      asset.clips.set(shortClip(rare.name), rare);
    }

    asset.mixer = new T.AnimationMixer(asset.source);
    asset.ready = true;
    asset.setSkin(asset.skinId);
    asset.sampleIdle();
    for (const gltf of secondaries) disposeScene(gltf.scene);
    return asset;
  })().catch((error) => {
    console.error("Falha carregando faca V3", type, error);
    asset.loadError = error;
    return asset;
  });
  return asset;
}
export const V3_MODEL_SOURCE = MODEL_BY_TYPE;

