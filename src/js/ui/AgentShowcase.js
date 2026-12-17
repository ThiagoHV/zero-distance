import * as T from "../../vendor/three.module.js";
import { createScCsgoGunViewModel } from "../weapons/guns/ScCsgoGunViewModel.js";
import { createScCsgoViewModel } from "../weapons/knives/scscgoknives/ScCsgoViewModel.js";
import { getActiveGunSkin } from "../weapons/guns/ScCsgoGunCatalog.js";
import { resolveKnifeId, getActiveKnifeSkin } from "../weapons/knives/scscgoknives/ScCsgoCatalog.js";
import { WEAPONS } from "../config.js";

/**
 * Interactive CS2 Panorama-style 3D Tactical Operator showcase
 * standing over the live 3D map backdrop and holding the player's
 * real CS2 skinned weapon or knife.
 */
export class AgentShowcase {
  constructor(game, canvas, { team = "t", pose = "gun" } = {}) {
    this.g = game;
    this.canvas = canvas;
    this.team = team === "ct" ? "ct" : "t";
    this.pose = pose === "knife" ? "knife" : "gun";
    this.disposed = false;
    this.dragging = false;
    this.lastX = 0;
    this.rotY = 0.26;
    this.velY = 0;
    this.clock = 0;
    this.heldAsset = null;
    this._loadToken = 0;

    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(32, 1, 0.05, 30);
    this.camera.position.set(0, 1.02, 3.48);
    this.camera.lookAt(0, 0.94, 0);

    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.24;

    // 3-point CS2 Panorama character lighting (warm sun key + cool sky fill + crisp rim)
    this.scene.add(new T.HemisphereLight(0xdaf0ff, 0x261f1a, 2.5));
    const key = new T.DirectionalLight(0xffe7c4, 3.8);
    key.position.set(2.4, 3.4, 2.8);
    this.scene.add(key);
    const rim = new T.DirectionalLight(0x7ac7ff, 2.9);
    rim.position.set(-2.6, 2.0, -2.5);
    this.scene.add(rim);
    const bounce = new T.DirectionalLight(0xd9b88c, 0.95);
    bounce.position.set(0.6, -1.8, 1.8);
    this.scene.add(bounce);

    this.root = new T.Group();
    this.scene.add(this.root);

    // Subtle soft ground contact shadow disc beneath boots
    const shadowGeo = new T.CircleGeometry(0.62, 32);
    const shadowCanvas = document.createElement("canvas");
    shadowCanvas.width = shadowCanvas.height = 128;
    const sCtx = shadowCanvas.getContext("2d");
    const grad = sCtx.createRadialGradient(64, 64, 4, 64, 64, 64);
    grad.addColorStop(0, "rgba(0,0,0,0.62)");
    grad.addColorStop(0.55, "rgba(0,0,0,0.24)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 128, 128);
    this.shadowTex = new T.CanvasTexture(shadowCanvas);
    this.shadowDisc = new T.Mesh(
      shadowGeo,
      new T.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false }),
    );
    this.shadowDisc.rotation.x = -Math.PI / 2;
    this.shadowDisc.position.y = 0.005;
    this.root.add(this.shadowDisc);

    this.character = new T.Group();
    this.root.add(this.character);
    this._buildOperator();
    this.loadHeldEquipment();

    this._onDown = (e) => {
      this.dragging = true;
      this.lastX = e.clientX;
      canvas.setPointerCapture?.(e.pointerId);
    };
    this._onMove = (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      this.lastX = e.clientX;
      this.rotY += dx * 0.011;
      this.velY = dx * 0.006;
    };
    this._onUp = () => { this.dragging = false; };
    canvas.addEventListener("pointerdown", this._onDown);
    window.addEventListener("pointermove", this._onMove);
    window.addEventListener("pointerup", this._onUp);

    this._tick = this._tick.bind(this);
    this._last = performance.now();
    requestAnimationFrame(this._tick);
  }

  _mat(color, roughness = 0.72, metalness = 0.14) {
    return new T.MeshStandardMaterial({ color, roughness, metalness });
  }

  _buildOperator() {
    while (this.character.children.length) {
      this.character.remove(this.character.children[0]);
    }
    const isCt = this.team === "ct";

    this.mats = {
      primary: this._mat(isCt ? 0x3b5875 : 0x8a7456, 0.72, 0.1),     // Uniform jacket/pants
      secondary: this._mat(isCt ? 0x2c4259 : 0x61503c, 0.76, 0.08),  // Pants/darker trim
      vest: this._mat(isCt ? 0x2a3542 : 0x36312b, 0.60, 0.22),       // Plate carrier / pouches
      boots: this._mat(0x1f242b, 0.52, 0.22),
      skin: this._mat(0xd4a482, 0.68, 0.04),
      gearDark: this._mat(isCt ? 0x1c232b : 0x262320, 0.45, 0.35),
      accent: this._mat(isCt ? 0x57bfff : 0xe5a246, 0.35, 0.42),
      helmet: this._mat(isCt ? 0x45586b : 0x5c5342, 0.55, 0.2),
      visor: new T.MeshStandardMaterial({
        color: isCt ? 0x38bdf8 : 0xd97706,
        roughness: 0.14,
        metalness: 0.85,
        emissive: isCt ? 0x0c4a6e : 0x78350f,
        emissiveIntensity: 0.65,
      }),
    };

    const box = (parent, x, y, z, w, h, d, mat, rx = 0, ry = 0, rz = 0) => {
      const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      parent.add(m);
      return m;
    };

    this.hips = new T.Group();
    this.hips.position.y = 0.90;
    this.character.add(this.hips);

    // Pelvis + tactical belt
    box(this.hips, 0, 0, 0, 0.34, 0.16, 0.22, this.mats.secondary);
    box(this.hips, 0, 0.04, 0, 0.36, 0.07, 0.24, this.mats.gearDark);
    box(this.hips, -0.17, 0.02, 0.06, 0.06, 0.12, 0.08, this.mats.vest); // Side utility pouch
    box(this.hips, 0.17, -0.02, 0.02, 0.06, 0.15, 0.09, this.mats.gearDark); // Holster

    // Legs in balanced CS2 ready stance (left foot slightly forward, right back)
    const buildLeg = (side, zOff, yawAng) => {
      const leg = new T.Group();
      leg.position.set(side * 0.125, -0.04, zOff);
      leg.rotation.y = yawAng;
      this.hips.add(leg);
      // Thigh + cargo pocket + knee pad
      box(leg, 0, -0.21, 0, 0.155, 0.38, 0.165, this.mats.secondary);
      box(leg, side * 0.075, -0.23, 0.01, 0.035, 0.15, 0.11, this.mats.primary);
      box(leg, 0, -0.40, 0.075, 0.13, 0.11, 0.045, this.mats.gearDark);
      // Shin + combat boot
      box(leg, 0, -0.60, -0.01, 0.135, 0.38, 0.145, this.mats.secondary);
      box(leg, 0, -0.78, 0.03, 0.14, 0.13, 0.24, this.mats.boots);
      box(leg, 0, -0.835, 0.035, 0.146, 0.035, 0.25, this.mats.gearDark);
      return leg;
    };
    this.legL = buildLeg(-1, 0.05, 0.12);
    this.legR = buildLeg(1, -0.06, -0.22);

    // Upper torso + Plate Carrier Vest + Mag Pouches
    this.torso = new T.Group();
    this.torso.position.y = 0.08;
    this.hips.add(this.torso);
    box(this.torso, 0, 0.24, 0, 0.38, 0.48, 0.22, this.mats.primary);
    box(this.torso, 0, 0.26, 0, 0.41, 0.41, 0.265, this.mats.vest);
    // Chest magazine pouches (3 crisp tactical pouches across lower vest)
    for (const px of [-0.10, 0, 0.10]) {
      box(this.torso, px, 0.14, 0.145, 0.072, 0.13, 0.045, this.mats.gearDark);
      box(this.torso, px, 0.20, 0.15, 0.065, 0.03, 0.04, this.mats.accent);
    }
    // Shoulder straps & radio antenna on left shoulder
    box(this.torso, -0.14, 0.47, 0.01, 0.09, 0.04, 0.24, this.mats.gearDark);
    box(this.torso, 0.14, 0.47, 0.01, 0.09, 0.04, 0.24, this.mats.gearDark);
    if (isCt) {
      box(this.torso, -0.15, 0.40, -0.14, 0.05, 0.14, 0.05, this.mats.gearDark);
      box(this.torso, -0.15, 0.56, -0.14, 0.015, 0.22, 0.015, this.mats.gearDark);
    } else {
      // Tactical ammo sash / scarf detail for TR
      box(this.torso, 0, 0.46, 0.02, 0.25, 0.09, 0.23, this.mats.accent, 0.1, 0, 0);
    }

    // Head, Helmet / Balaclava, Tactical Visor & Headset
    this.head = new T.Group();
    this.head.position.set(0, 0.53, 0.01);
    this.torso.add(this.head);
    box(this.head, 0, 0.02, 0, 0.12, 0.09, 0.12, isCt ? this.mats.secondary : this.mats.skin);
    box(this.head, 0, 0.15, 0, 0.21, 0.22, 0.22, isCt ? this.mats.skin : this.mats.secondary);
    if (isCt) {
      // Tactical balaclava lower face + ballistic helmet shell + glowing goggles + comms headset
      box(this.head, 0, 0.09, 0.015, 0.216, 0.11, 0.226, this.mats.secondary);
      box(this.head, 0, 0.21, -0.01, 0.245, 0.14, 0.255, this.mats.helmet);
      box(this.head, 0, 0.16, 0.115, 0.19, 0.068, 0.035, this.mats.visor);
      box(this.head, 0, 0.23, 0.12, 0.06, 0.055, 0.03, this.mats.gearDark);
      box(this.head, -0.125, 0.13, 0, 0.03, 0.09, 0.08, this.mats.accent);
      box(this.head, 0.125, 0.13, 0, 0.03, 0.09, 0.08, this.mats.accent);
    } else {
      // Phoenix / Guerilla balaclava + tactical shades + headband
      box(this.head, 0, 0.17, 0.112, 0.175, 0.055, 0.025, this.mats.visor);
      box(this.head, 0, 0.235, 0, 0.22, 0.045, 0.23, this.mats.accent);
    }

    // Arms gripping held CS2 weapon/knife
    this.armL = new T.Group();
    this.armL.position.set(-0.24, 0.41, 0);
    this.torso.add(this.armL);
    box(this.armL, 0, -0.14, 0.03, 0.12, 0.28, 0.12, this.mats.primary, -0.35, 0, 0.15);
    box(this.armL, 0.07, -0.26, 0.19, 0.105, 0.105, 0.26, this.mats.primary, 0.25, 0.55, 0);
    box(this.armL, 0.16, -0.23, 0.29, 0.085, 0.085, 0.10, this.mats.gearDark);

    this.armR = new T.Group();
    this.armR.position.set(0.24, 0.41, 0);
    this.torso.add(this.armR);
    box(this.armR, 0, -0.14, 0.02, 0.12, 0.28, 0.12, this.mats.primary, -0.38, 0, -0.12);
    box(this.armR, -0.04, -0.27, 0.15, 0.105, 0.105, 0.24, this.mats.primary, 0.2, -0.35, 0);
    box(this.armR, -0.09, -0.25, 0.25, 0.085, 0.085, 0.10, this.mats.gearDark);

    // Weapon / Knife showcase socket held cleanly in front of chest
    this.weaponSocket = new T.Group();
    this.torso.add(this.weaponSocket);
    this._syncPoseArms();
  }

  _syncPoseArms() {
    if (!this.weaponSocket) return;
    if (this.pose === "knife") {
      this.armL.rotation.set(0.18, 0.25, 0.12);
      this.armR.rotation.set(-0.35, -0.18, -0.08);
      this.weaponSocket.position.set(0.12, 0.18, 0.30);
      this.weaponSocket.rotation.set(0.18, 0.45, -0.22);
    } else {
      this.armL.rotation.set(0.05, 0.1, 0);
      this.armR.rotation.set(0, 0, 0);
      this.weaponSocket.position.set(0.03, 0.17, 0.26);
      this.weaponSocket.rotation.set(0.12, Math.PI * 0.62, -0.06);
    }
  }

  setTeam(team) {
    const next = team === "ct" ? "ct" : "t";
    if (this.team === next) return;
    this.team = next;
    this._buildOperator();
    this.loadHeldEquipment();
  }

  setPose(pose) {
    const next = pose === "knife" ? "knife" : "gun";
    if (this.pose === next) return;
    this.pose = next;
    this._syncPoseArms();
    this.loadHeldEquipment();
  }

  loadHeldEquipment() {
    const token = ++this._loadToken;
    if (this.heldAsset) {
      if (this.heldAsset.root?.parent) this.heldAsset.root.parent.remove(this.heldAsset.root);
      this.heldAsset.dispose?.();
      this.heldAsset = null;
    }

    const p = this.g.profile.data;
    const isKnife = this.pose === "knife";

    if (isKnife) {
      const kid = resolveKnifeId(p.knife || "tactical");
      const kSkin = getActiveKnifeSkin(p, kid);
      const asset = createScCsgoViewModel(kid, {
        includeArms: false,
        placement: "garage",
        finishId: kSkin,
      });
      this.heldAsset = asset;
      const mount = new T.Group();
      this.weaponSocket.add(mount);
      mount.add(asset.root);
      asset.promise.then(() => {
        if (this.disposed || token !== this._loadToken) return;
        asset.sampleIdle(0);
        const bounds = asset.getKnifeBounds?.();
        if (bounds && !bounds.isEmpty()) {
          const c = bounds.getCenter(new T.Vector3());
          const s = bounds.getSize(new T.Vector3());
          asset.root.position.sub(c);
          const max = Math.max(s.x, s.y, s.z) || 1;
          mount.scale.setScalar(0.32 / max);
        }
      }).catch(() => {});
    } else {
      const wid = WEAPONS[p.weapon] ? p.weapon : "ak47";
      const gSkin = getActiveGunSkin(p, wid);
      const asset = createScCsgoGunViewModel(wid, gSkin, {
        includeArms: false,
        placement: "garage",
      });
      this.heldAsset = asset;
      const mount = new T.Group();
      mount.rotation.y = Math.PI * 0.5;
      this.weaponSocket.add(mount);
      mount.add(asset.root);
      asset.promise.then(() => {
        if (this.disposed || token !== this._loadToken) return;
        asset.sampleIdle(0);
        const bounds = asset.getGunBounds?.();
        if (bounds && !bounds.isEmpty()) {
          const c = bounds.getCenter(new T.Vector3());
          const s = bounds.getSize(new T.Vector3());
          asset.root.position.sub(c);
          const max = Math.max(s.x, s.y, s.z) || 1;
          mount.scale.setScalar(0.76 / max);
        }
      }).catch(() => {});
    }
  }

  _tick(now) {
    if (this.disposed) return;
    requestAnimationFrame(this._tick);
    const dt = Math.min(0.05, (now - this._last) / 1000);
    this._last = now;
    this.clock += dt;

    const w = this.canvas.clientWidth || 420;
    const h = this.canvas.clientHeight || 560;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }

    if (!this.dragging) {
      this.rotY += this.velY;
      this.velY *= Math.exp(-dt * 6);
    }
    this.root.rotation.y = this.rotY + Math.sin(this.clock * 0.6) * 0.04;

    if (this.torso) {
      this.torso.position.y = 0.08 + Math.sin(this.clock * 2.1) * 0.008;
      this.head.rotation.y = -this.root.rotation.y * 0.25 + Math.sin(this.clock * 0.9) * 0.06;
    }

    if (this.heldAsset?.ready) {
      this.heldAsset.sampleIdle(dt);
    }
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.canvas.removeEventListener("pointerdown", this._onDown);
    window.removeEventListener("pointermove", this._onMove);
    window.removeEventListener("pointerup", this._onUp);
    this.heldAsset?.dispose?.();
    this.heldAsset = null;
    this.shadowTex?.dispose();
    this.renderer.dispose();
  }
}
