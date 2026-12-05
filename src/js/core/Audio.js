export class AudioEngine {
  constructor(profile) {
    this.profile = profile;
    this.ctx = null;
    this.ambient = null;
    this.voices = 0;
  }
  start() {
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext();
        const c = this.ctx;
        this.bus = c.createDynamicsCompressor();
        this.bus.threshold.value = -15;
        this.bus.knee.value = 12;
        this.bus.ratio.value = 4;
        this.bus.attack.value = 0.003;
        this.bus.release.value = 0.16;
        this.bus.connect(c.destination);
        this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
        const data = this.noise.getChannelData(0);
        let brown = 0;
        for (let i = 0; i < data.length; i++) {
          brown = (brown + (Math.random() * 2 - 1) * 0.02) / 1.02;
          data[i] = brown * 3.5 + (Math.random() * 2 - 1) * 0.25;
        }
        const source = c.createBufferSource(),
          filter = c.createBiquadFilter();
        source.buffer = this.noise;
        source.loop = true;
        filter.type = "lowpass";
        filter.frequency.value = 350;
        this.ambient = c.createGain();
        this.ambient.gain.value = 0;
        source.connect(filter).connect(this.ambient).connect(this.bus);
        source.start();
      }
      this.ctx.resume().catch(() => {});
    } catch {}
  }
  environment(active) {
    if (this.ctx)
      this.ambient.gain.setTargetAtTime(
        active
          ? this.profile.data.settings.master *
              this.profile.data.settings.environment *
              0.2
          : 0,
        this.ctx.currentTime,
        0.25,
      );
  }
  layer(freq, end, duration, gain, type = "sine", delay = 0, pan = 0) {
    const c = this.ctx,
      t = c.currentTime + delay,
      o = type === "noise" ? c.createBufferSource() : c.createOscillator(),
      v = c.createGain(),
      p = c.createStereoPanner(),
      filter = c.createBiquadFilter();
    if (type === "noise") {
      o.buffer = this.noise;
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(freq, t);
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(40, end),
        t + duration,
      );
    } else {
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, end), t + duration);
    }
    p.pan.value = Math.max(-1, Math.min(1, pan));
    v.gain.setValueAtTime(0.0001, t);
    v.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.003);
    v.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    o.connect(filter).connect(v).connect(p).connect(this.bus);
    if (type === "noise") o.start(t, Math.random() * 0.3);
    else o.start(t);
    o.stop(t + duration + 0.01);
    this.voices++;
    o.onended = () => {
      o.disconnect();
      filter.disconnect();
      v.disconnect();
      p.disconnect();
      this.voices--;
    };
  }
  play(kind, volume = 1, pan = 0, weapon = "ranger") {
    if (!this.ctx || this.ctx.state !== "running" || this.voices > 80) return;
    const s = this.profile.data.settings,
      v =
        s.master *
        (kind === "shot" ? s.weapon : kind === "ui" ? s.ui : s.effectsVolume) *
        volume;
    if (v <= 0) return;
    const tone = (a, b, d, level, type = "sine", delay = 0) =>
      this.layer(a, b, d, v * level, type, delay, pan);
    if (kind === "shot") {
      const heavy = weapon === "rail" ? 1.55 : weapon === "titan" ? 1.3 : weapon === "viper" ? 0.7 : weapon === "scout" ? 0.85 : 1;
      tone(180 / heavy, 36, 0.24 * heavy, 0.55);
      tone(9200, 700, 0.2, 0.9, "noise");
      tone(3600, 200, 0.45, 0.18, "noise", 0.04);
      tone(210, 90, 0.05, 0.18, "triangle");
      return;
    }
    if (kind === "dash" || kind === "grapple") {
      tone(kind === "dash" ? 900 : 3800, 100, 0.3, 0.55, "noise");
      tone(170, 65, 0.22, 0.2, "triangle");
      return;
    }
    if (kind === "step" || kind === "land") {
      tone(
        500,
        80,
        kind === "land" ? 0.22 : 0.08,
        kind === "land" ? 0.4 : 0.12,
        "noise",
      );
      tone(80, 35, 0.1, kind === "land" ? 0.2 : 0.04);
      return;
    }
    if (kind === "bolt" || kind === "reload") {
      tone(6200, 1200, 0.045, 0.2, "noise");
      tone(800, 300, 0.06, 0.1, "square", 0.035);
      return;
    }
    if (kind === "near") {
      tone(4000, 300, 0.13, 0.3, "noise");
      return;
    }
    if (kind === "death") {
      tone(160, 28, 0.8, 0.3);
      tone(900, 70, 0.5, 0.22, "noise");
      return;
    }
    const spec = {
      hit: [540, 740, 0.06, 0.18],
      head: [1200, 1650, 0.14, 0.2],
      kill: [700, 980, 0.18, 0.18],
      respawn: [260, 780, 0.4, 0.15],
      pad: [180, 900, 0.28, 0.2],
      jump: [140, 200, 0.07, 0.08],
      hurt: [100, 45, 0.18, 0.25],
      ui: [450, 650, 0.05, 0.08],
    }[kind] || [300, 600, 0.1, 0.1];
    tone(...spec);
    if (kind === "head" || kind === "kill")
      tone(spec[0] * 1.5, spec[1] * 1.5, 0.17, 0.1, "sine", 0.06);
  }
}
