const A = "../../../assets/knives/v3/audio/";
const audio = (file) => new URL(A + file, import.meta.url).href;

const AUDIO = Object.freeze({
  deploy: audio("knife-deploy.ogg"),
  swing1: audio("knife-swing1.ogg"),
  swing2: audio("knife-swing2.ogg"),
  hit: audio("knife-hit.ogg"),
  stab: audio("knife-stab.ogg"),
  wall: audio("knife-wall.ogg"),
  butterflyDraw: audio("butterfly-draw.ogg"),
  butterflyLook1A: audio("butterfly-look1-a.ogg"),
  butterflyLook1B: audio("butterfly-look1-b.ogg"),
  butterflyLook2A: audio("butterfly-look2-a.ogg"),
  butterflyLook2B: audio("butterfly-look2-b.ogg"),
  butterflyLook3A: audio("butterfly-look3-a.ogg"),
  butterflyLook3B: audio("butterfly-look3-b.ogg"),
});

export const V3_ANIMATION_PLAN = Object.freeze({
  karambit: Object.freeze({
    model: "karambit",
    draws: Object.freeze(["draw_karambit", "draw_karambit", "draw_talon"]),
    inspects: Object.freeze(["lookat01_karambit", "lookat01_talon", "lookat02_talon"]),
    attackFamilies: Object.freeze(["karambit", "karambit", "talon"]),
  }),
  butterfly: Object.freeze({
    model: "butterfly",
    draws: Object.freeze(["draw_butterfly", "draw2_butterfly"]),
    inspects: Object.freeze(["lookat01_butterfly", "lookat02_butterfly", "lookat03_butterfly"]),
    attackFamilies: Object.freeze(["butterfly"]),
  }),
  tanto: Object.freeze({
    model: "tactical",
    draws: Object.freeze(["draw_tactical"]),
    inspects: Object.freeze(["lookat01_cord", "lookat02_cord"]),
    attackFamilies: Object.freeze(["cord"]),
  }),
  tactical: Object.freeze({
    model: "kukri",
    draws: Object.freeze([
      "draw_kukri", "draw_kukri", "draw2_kukri", "draw_kukri",
      "draw_kukri", "draw_kukri", "draw2_kukri", "draw2_canis",
    ]),
    inspects: Object.freeze(["lookat01_falchion", "lookat02_falchion"]),
    attackFamilies: Object.freeze(["falchion"]),
  }),
});

const NATIVE_DURATION = Object.freeze({
  draw_karambit: 1.0,
  draw_talon: 1.0,
  draw_butterfly: 1.0,
  draw2_butterfly: 1.0,
  draw_tactical: 1.0,
  draw_kukri: 1.0,
  draw2_kukri: 1.0,
  draw2_canis: 1.0,
  lookat01_karambit: 4.8667,
  lookat01_talon: 4.8667,
  lookat02_talon: 2.7,
  lookat01_butterfly: 4.1,
  lookat02_butterfly: 4.5,
  lookat03_butterfly: 4.8667,
  lookat01_cord: 6.2,
  lookat02_cord: 4.5,
  lookat01_falchion: 5.9667,
  lookat02_falchion: 5.9667,
});

const FALLBACK = Object.freeze({
  draw_talon: "draw_karambit",
  draw2_butterfly: "draw_butterfly",
  draw2_kukri: "draw_kukri",
  draw2_canis: "draw_kukri",
  lookat01_talon: "lookat01_karambit",
  lookat02_talon: "lookat01_karambit",
  lookat01_cord: "lookat01_tactical",
  lookat02_cord: "lookat01_tactical",
  lookat01_falchion: "lookat01_kukri",
  lookat02_falchion: "lookat01_kukri",
});

const planFor = (type) => V3_ANIMATION_PLAN[type] || V3_ANIMATION_PLAN.tactical;
const pick = (list, count = 0) => list[Math.abs(count) % list.length];
const assetDuration = (knife, name) => knife?.asset?.clipDuration?.(name) || 0;

export function drawDuration(type, name, knife) {
  return assetDuration(knife, name) || NATIVE_DURATION[name] || 1.0;
}

export function inspectDuration(type, name, knife) {
  return assetDuration(knife, name) || NATIVE_DURATION[name] || (type === "tanto" ? 6.2 : type === "tactical" ? 5.9667 : 4.8667);
}

export function attackDuration(_type, name, knife) {
  const exact = assetDuration(knife, name);
  if (exact) return exact;
  if (name?.includes("_falchion")) return 1.1333;
  if (name?.includes("_tactical") && name?.includes("heavy_")) return 1.1334;
  return 1.1667;
}

export function selectDraw(type, count = 0) {
  return pick(planFor(type).draws, count);
}

export function selectInspect(type, count = 0) {
  return pick(planFor(type).inspects, count);
}

export function selectAttack(type, count = 0, options = {}) {
  const plan = planFor(type);
  const family = pick(plan.attackFamilies, count);
  const heavy = options.heavy === true;
  const hit = options.hit === true;
  if (heavy) return "heavy_" + (hit ? "hit" : "miss") + "1_" + family;
  const variant = Math.abs(count) % 2 + 1;
  return "light_" + (hit ? "hit" : "miss") + variant + "_" + family;
}

function sampleWithFallback(knife, name, phase) {
  if (knife.asset?.sample?.(name, phase)) return true;
  const fallback = FALLBACK[name] || (name?.includes("_hit") ? name.replace("_hit", "_miss") : "");
  if (fallback && fallback !== name && knife.asset?.sample?.(fallback, phase)) return true;
  return false;
}

export function animateKnife(knife, name, t) {
  if (sampleWithFallback(knife, name, t)) {
    if (knife._v3AudioIntent?.name === name) {
      beginAnimationAudio(knife, name, t);
      knife._v3AudioIntent = null;
    } else if (knife._v3AudioClip !== name) {
      beginAnimationAudio(knife, name, t);
    }
  } else {
    stopAnimationAudio(knife);
    knife.asset?.sampleIdle?.();
  }
}

export function resetKnifePose(knife) {
  stopAnimationAudio(knife);
  knife._v3AudioIntent = null;
  knife._v3HitIntent = null;
  knife.asset?.sampleIdle?.();
}

export function preloadAudio(engine) {
  engine?.preloadSamples?.(Object.values(AUDIO));
}

function stopAnimationAudio(knife) {
  const engine = knife.g?.audio;
  for (const handle of knife._v3AnimationAudio || []) engine?.stopSample?.(handle, 0.025);
  knife._v3AnimationAudio = [];
  knife._v3AudioClip = "";
}

function playAnimationSample(knife, clipName, url, volume, phase = 0, delay = 0) {
  const engine = knife.g?.audio;
  if (!engine?.playSample || !knife.asset?.ready) return false;
  const clipDuration = Math.max(0.01, assetDuration(knife, clipName) || NATIVE_DURATION[clipName] || 1);
  const progress = Math.max(0, Math.min(0.999, phase));
  const sampleDuration = engine.getSampleDuration?.(url) || 0;
  const offset = sampleDuration * progress;
  const remainingAnimation = clipDuration * (1 - progress);
  const remainingAudio = sampleDuration ? sampleDuration - offset : remainingAnimation;
  const duration = Math.max(0.01, Math.min(remainingAnimation, remainingAudio));
  const handle = engine.playSample(url, volume, 0, delay, offset, duration);
  if (handle) (knife._v3AnimationAudio ||= []).push(handle);
  return !!handle;
}

function beginAnimationAudio(knife, clipName, phase) {
  if (knife._v3AudioClip === clipName) return;
  stopAnimationAudio(knife);
  knife._v3AudioClip = clipName;
  if (clipName.startsWith("draw_") || clipName.startsWith("draw2_")) {
    const url = knife.type === "butterfly" ? AUDIO.butterflyDraw : AUDIO.deploy;
    playAnimationSample(knife, clipName, url, knife.type === "butterfly" ? 0.62 : 0.5, phase);
    return;
  }
  if (clipName.startsWith("light_") || clipName.startsWith("heavy_")) {
    const url = knife.attackCount % 2 ? AUDIO.swing1 : AUDIO.swing2;
    playAnimationSample(knife, clipName, url, clipName.startsWith("heavy_") ? 0.55 : 0.46, phase);
    if (knife._v3HitIntent) {
      playAnimationSample(knife, clipName, knife._v3HitIntent === "wall" ? AUDIO.wall : knife._v3HitIntent === "stab" ? AUDIO.stab : AUDIO.hit, 0.66, phase);
      knife._v3HitIntent = null;
    }
    return;
  }
  if (knife.type !== "butterfly" || !clipName.startsWith("lookat")) return;
  const pair = clipName.includes("lookat02")
    ? [AUDIO.butterflyLook2A, AUDIO.butterflyLook2B]
    : clipName.includes("lookat03")
      ? [AUDIO.butterflyLook3A, AUDIO.butterflyLook3B]
      : [AUDIO.butterflyLook1A, AUDIO.butterflyLook1B];
  const clipDuration = Math.max(0.01, assetDuration(knife, clipName) || inspectDuration(knife.type, clipName, knife));
  const secondStart = clipDuration * 0.58;
  playAnimationSample(knife, clipName, pair[0], 0.52, phase);
  if (phase < 0.58) {
    const engine = knife.g?.audio;
    const secondDelay = Math.max(0, secondStart - clipDuration * phase);
    const handle = engine?.playSample?.(pair[1], 0.42, 0, secondDelay, 0, Math.max(0.01, clipDuration * 0.42));
    if (handle) (knife._v3AnimationAudio ||= []).push(handle);
  }
}

export function onDraw(knife, name) {
  knife._v3AudioIntent = { name, phase: 0 };
}

export function onInspect(knife, name) {
  knife._v3AudioIntent = { name, phase: 0 };
}

export function onAttack(knife, name) {
  knife._v3AudioIntent = { name, phase: 0 };
}

export function onHit(knife, name) {
  knife._v3HitIntent = name?.startsWith("heavy_") ? "stab" : "hit";
}

export function onWall(knife) {
  knife._v3HitIntent = "wall";
}
