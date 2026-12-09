/**
 * Manages clip selection and playback timing for a single ScCsgoKnives animation set.
 */
export class ScCsgoAnimationController {
  constructor(animData) {
    this.animData = animData;
    this.draws = this._collectAliases(['deploy', 'deploy2']);
    this.idles = this._collectAliases(['idle', 'idle2']);
    this.inspects = this._collectAliases(['inspect', 'inspect2', 'inspect3']);
    this.lightMiss = this._collectAliases(['slash1', 'slash2']);
    this.lightHit = this._collectAliases(['slashHit1', 'slashHit2']);
    this.heavyMiss = this._collectAliases(['stab']);
    this.heavyHit = this._collectAliases(['stabHit']);
    this.idleTime = 0;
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

  /**
   * Samples a clip at normalized phase [0..1], or loops idle when `phase` is null.
   */
  sample(rig, clipName, phase, dt = 0, reducedMotion = false) {
    if (!rig) return;
    if (reducedMotion) {
      const idleClip = this.selectIdle(0);
      rig.sampleClip(idleClip, 0);
      return;
    }
    if (clipName && phase !== null && phase !== undefined) {
      const dur = this.getDuration(clipName);
      const t = Math.max(0, Math.min(1, phase)) * dur;
      rig.sampleClip(clipName, t);
      return;
    }
    const idleClip = this.selectIdle(0);
    const dur = this.getDuration(idleClip);
    this.idleTime = (this.idleTime + dt) % Math.max(0.001, dur);
    rig.sampleClip(idleClip, this.idleTime);
  }
}
