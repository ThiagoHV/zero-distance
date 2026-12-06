import { normalizeOptions, seededRandom, isCourse, isTargets } from "../systems/Rules.js";
import { Flow } from "../systems/Flow.js";
import { Replay } from "../systems/Replay.js";
import * as T from "../../vendor/three.module.js";
import { CONFIG, WEAPONS } from "../config.js";
import { Input } from "./Input.js";
import { AudioEngine } from "./Audio.js";
import { Skybreak } from "../world/Skybreak.js";
import { Player } from "../player/Player.js";
import { Sniper } from "../weapons/Sniper.js";
import { Bot } from "../ai/Bot.js";
import { Effects } from "../effects/Effects.js";
import { MatchManager } from "../modes/MatchManager.js";
export class Game {
  constructor(profile) {
    this.profile = profile;
    this.random = Math.random;
    this.canvas = document.querySelector("#view");
    this.scene = new T.Scene();
    this.scene.background = new T.Color(0xa2b8b8);
    this.scene.fog = new T.Fog(0xa2b8b8, 45, 180);
    this.camera = new T.PerspectiveCamera(
      90,
      innerWidth / innerHeight,
      0.08,
      260,
    );
    this.scene.add(this.camera);
    this.renderer = new T.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      powerPreference: "high-performance",
    });
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.renderer.setSize(innerWidth, innerHeight);
    this.hemi = new T.HemisphereLight(0xd9ecff, 0x293645, 2.2);
    this.scene.add(this.hemi);
    this.sun = new T.DirectionalLight(0xffd8a5, 2.8);
    this.sun.position¶»§q«^