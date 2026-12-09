import { SC_AUDIO } from './ScCsgoKnifeLoader.js';

function mapSoundEventToSample(eventName) {
  if (!eventName || eventName.startsWith('WPN_')) return null;
  const lower = eventName.toLowerCase();
  if (lower.includes('butterflyknife.draw')) return { url: SC_AUDIO.butterflyDraw, vol: 0.72 };
  if (lower.includes('butterflyknife.look') || lower.includes('butterflyknife.t.spins') || lower.includes('butterflyknife.n.')) {
    return { url: SC_AUDIO.butterflyInspect, vol: 0.58 };
  }
  if (lower.includes('.draw') || lower.includes('.deploy')) {
    return { url: SC_AUDIO.deploy, vol: 0.65 };
  }
  if (lower.includes('swish.heavy')) return { url: SC_AUDIO.slash, vol: 0.85 };
  if (lower.includes('swish')) return { url: SC_AUDIO.slash, vol: 0.62 };
  if (lower.includes('catch') || lower.includes('turn')) return { url: SC_AUDIO.move2, vol: 0.52 };
  if (lower.includes('gloves') || lower.includes('movement')) return { url: SC_AUDIO.move1, vol: 0.42 };
  if (lower.includes('gear')) return { url: SC_AUDIO.move3, vol: 0.45 };
  return null;
}

/**
 * Manages clip selection, timing, and synchronized CS2 sound events for a knife rig.
 */
export class ScCsgoAnimationController {
  constructor(animData, knifeId = '') {
    this.animData = animData;
    this.knifeId = knifeId;
    this.draws = this._collectAliases(['deploy', 'deploy2']);
    this.idles = this._collectAliases(['idle', 'idle2']);
    this.inspects = this._collectAliases(['inspect', 'inspect2', 'inspect3']);
    this.lightMiss = this._collectAliases(['slash1', 'slash2']);
    this.lightHit = this._collectAliases(['slashHit1', 'slashHit2']);
    this.heavyMiss = this._collectAliases(['stab']);
    this.heavyHit = this._collectAliases(['stabHit']);
    this.idleTime = 0;

    this.activeEventClip = null;
    this.firedEventIndices = new Set();
    this.activeHandles = [];
  }

  _collectAliases(aliases) {
    const out = [];
    for (const alias of aliases) {
      const list = this.animData.clipsByAlias.get(alias);
      if (list) out.push(...list);
    }
    return out;
  }

  selectDraw(index = 0) {
    if (!this.draws.length) return this.animData.defaultIdleClip;
    return this.draws[index % this.draws.length];
  }

  selectIdle(index = 0) {
    if (!this.idles.length) return this.animData.defaultIdleClip;
    return this.idles[index % this.idles.length];
  }

  selectInspect(index = 0) {
    if (!this.inspects.length) return this.selectIdle(0);
    return this.inspects[index % this.inspects.length];
  }

  selectAttack(index = 0, { heavy = false, hit = false } = {}) {
    const pool = heavy
      ? (hit && this.heavyHit.length ? this.heavyHit : this.heavyMiss)
      : (hit && this.lightHit.length ? this.lightHit : this.lightMiss);
    if (!pool.length) return this.selectIdle(0);
    return pool[index % pool.length];
  }

  getDuration(clipName) {
    return this.animData.clips.get(clipName)?.duration ?? 1.0;
  }

  beginAction(clipName, audioEngine) {
    this.stopAudio(audioEngine);
    this.activeEventClip = clipName;
    this.firedEventIndices.clear();
  }

  stopAudio(audioEngine) {
    if (audioEngine?.stopSample && this.activeHandles.length) {
      for (const h of this.activeHandles) audioEngine.stopSample(h, 0.04);
    }
    this.activeHandles.length = 0;
    this.activeEventClip = null;
    this.firedEventIndices.clear();
  }

  _triggerClipEvents(clip, time, audioEngine) {
    if (!audioEngine?.playSample || !clip?.events?.length) return;
    if (this.activeEventClip !== clip.name) {
      this.activeEventClip = clip.name;
      this.firedEventIndices.clear();
    }
    for (let i = 0; i < clip.events.length; i++) {
      if (this.firedEventIndices.has(i)) continue;
      const ev = clip.events[i];
      const at = Number.isFinite(ev.At) ? ev.At : 0;
      if (time >= at) {
        this.firedEventIndices.add(i);
        const mapped = mapSoundEventToSample(ev.Name);
        if (mapped) {
          const handle = audioEngine.playSample(mapped.url, mapped.vol);
          if (handle) this.activeHandles.push(handle);
        }
      }
    }
  }

  /**
   * Samples a clip at normalized phase [0..1], or loops idle when `phase` is null.
   */
  sample(rig, clipName, phase, dt = 0, reducedMotion = false, audioEngine = null) {
    if (!rig) return;
    if (reducedMotion) {
      const idleClip = this.selectIdle(0);
      rig.sampleClip(idleClip, 0);
      return;
    }
    if (clipName && phase !== null && phase !== undefined) {
      const clip = this.animData.clips.get(clipName);
      const dur = clip?.duration ?? 1.0;
      const t = Math.max(0, Math.min(1, phase)) * dur;
      rig.sampleClip(clipName, t);
      this._triggerClipEvents(clip, t, audioEngine);
      return;
    }
    if (this.activeEventClip !== null) {
      this.activeEventClip = null;
      this.firedEventIndices.clear();
    }
    const idleClip = this.selectIdle(0);
    const dur = this.getDuration(idleClip);
    this.idleTime = (this.idleTime + dt) % Math.max(0.001, dur);
    rig.sampleClip(idleClip, this.idleTime);
  }
}
