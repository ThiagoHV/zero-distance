import * as T from "../../vendor/three.module.js";
import { createScCsgoGunViewModel } from "../weapons/guns/ScCsgoGunViewModel.js";
import { createScCsgoViewModel } from "../weapons/knives/scscgoknives/ScCsgoViewModel.js";
import { getActiveGunSkin } from "../weapons/guns/ScCsgoGunCatalog.js";
import { resolveKnifeId, getActiveKnifeSkin } from "../weapons/knives/scscgoknives/ScCsgoCatalog.js";
import { WEAPONS } from "../config.js";
import { buildCsOperator } from "../ai/CsOperatorMesh.js";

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
    this.rotY = 0.22;
    this.velY = 0;
    this.clock = 0;
    this.heldAsset = null;
    this._loadToken = 0;

    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(31, 1, 0.05, 30);
    this.camera.position.set(0, 0.96, 3.45);
    this.camera.lookAt(0, 0.90, 0);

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

  _buildOperator() {
    while (this.character.children.length) {
      this.character.remove(this.character.children[0]);
    }
    const rig = buildCsOperator({
      team: this.team,
      facingNegZ: false,
      castShadow: false,
      onGlbAttached: () => this._syncPoseArms(),
    });
    this.op = rig;
    this.hips = rig.hips;
    this.torso = rig.torso;
    this.head = rig.head;
    this.legL = rig.legL;
    this.legR = rig.legR;
    this.armL = rig.armL;
    this.armR = rig.armR;
    this.elbowL = rig.elbowL;
    this.elbowR = rig.elbowR;
    this.weaponSocket = rig.weaponSocket;
    this.character.add(rig.root);

    // CS2 Panorama grounded tactical stance (left leg planted forward, right braced back)
    this.legL.position.z = 0.055;
    this.legL.rotation.set(-0.12, 0.14, 0);
    this.legR.position.z = -0.055;
    this.legR.rotation.set(0.14, -0.22, 0);
    this._syncPoseArms();
  }

  _isPistolWeapon(wid) {
    const slot = WEAPONS[wid]?.slot;
    return slot === 2;
  }

  _syncPoseArms() {
    if (!this.weaponSocket) return;
    const p = this.g.profile.data;
    const isPistol = this.pose === "gun" && this._isPistolWeapon(p.weapon);
    if (this.pose === "knife") {
      this.armL.rotation.set(0.16, 0.15, 0.12);
      this.elbowL.rotation.set(-0.35, 0.15, 0);
      this.armR.rotation.set(-0.42, -0.20, -0.14);
      this.elbowR.rotation.set(-1.05, -0.28, 0);
      this.weaponSocket.position.set(0.14, 0.19, 0.27);
      this.weaponSocket.rotation.set(0.15, 0.45, -0.22);
    } else if (isPistol) {
      // Tactical low-ready pistol grip cleanly in right glove
      this.armL.rotation.set(-0.18, 0.22, 0.16);
      this.elbowL.rotation.set(-0.65, 0.24, 0);
      this.armR.rotation.set(-0.55, -0.16, -0.12);
      this.elbowR.rotation.set(-0.98, -0.16, 0);
      this.weaponSocket.position.set(-0.16, 0.11, 0.24);
      this.weaponSocket.rotation.set(0.16, 0.18, 0.04);
    } else {
      // CS2 Main Menu low-ready diagonal rifle grip (stock on viewer's left, barrel pointing down-right)
      this.armL.rotation.set(-0.30, 0.15, 0.20);
      this.elbowL.rotation.set(-0.55, 0.20, 0);
      this.armR.rotation.set(-0.10, -0.20, -0.22);
      this.elbowR.rotation.set(-1.05, -0.20, 0);
      this.weaponSocket.position.set(-0.14, 0.12, 0.18);
      this.weaponSocket.rotation.set(0.08, -0.18, -0.36);
    }
    this._baseWeaponY = this.weaponSocket.position.y;
    if (this.op?.hasGlb) {
      // CS2 Panorama grounded stance + weapon-matched hands (matching Foto 2)
      this.op.setGlbBoneDelta("legUL", -0.04, 0.10, 0.06);
      this.op.setGlbBoneDelta("legUR", 0.06, -0.10, -0.04);
      this.op.setGlbBoneDelta("legLL", 0.06, 0, 0);
      this.op.setGlbBoneDelta("legLR", 0.04, 0, 0);
      this.op.setGlbBoneDelta("spine1", 0.02, 0.06, 0);
      this.op.setGlbBoneDelta("head", -0.02, -0.52, 0);
      this.op.setGlbGrip?.(0.55);
      if (this.pose === "knife") {
        this.op.setGlbBoneDelta("armUR", -0.30, -0.10, 0.55);
        this.op.setGlbBoneDelta("armLR", -0.95, 0.15, 0.10);
        this.op.setGlbBoneDelta("armUL", 0.10, 0.10, -0.75);
        this.op.setGlbBoneDelta("armLL", -0.35, -0.10, 0);
      } else if (isPistol) {
        this.op.setGlbBoneDelta("armUR", -0.25, -0.05, 0.48);
        this.op.setGlbBoneDelta("armLR", -0.95, 0.12, 0.05);
        this.op.setGlbBoneDelta("armUL", -0.15, 0.10, -0.70);
        this.op.setGlbBoneDelta("armLL", -0.55, -0.20, 0);
      } else {
        this.op.setGlbBoneDelta("armUR", -0.15, -0.10, 0.40);
        this.op.setGlbBoneDelta("armLR", -0.92, 0.20, 0.05);
        this.op.setGlbBoneDelta("armUL", -0.32, 0.05, -0.62);
        this.op.setGlbBoneDelta("armLL", -0.78, -0.25, 0.0);
      }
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
      const isPistol = this._isPistolWeapon(wid);
      const isSniper = wid === "awp" || wid === "ssg08" || wid === "g3sg1" || wid === "scar20";
      const targetLen = isPistol ? 0.34 : isSniper ? 1.04 : 0.80;
      const mount = new T.Group();
      if (!isPistol) mount.rotation.y = -Math.PI * 0.5;
      else mount.rotation.y = 0;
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
          mount.scale.setScalar(targetLen / max);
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
    this.root.rotation.y = this.rotY + Math.sin(this.clock * 0.55) * 0.035;

    if (this.torso) {
      const breath = Math.sin(this.clock * 1.65);
      const look = Math.sin(this.clock * 0.72);
      this.torso.position.y = 0.04 + breath * 0.005;
      this.head.rotation.y = -this.root.rotation.y * 0.25 + look * 0.05;
      if (this.weaponSocket && typeof this._baseWeaponY === "number") {
        this.weaponSocket.position.y = this._baseWeaponY + breath * 0.004;
      }
      if (this.op?.hasGlb) {
        this.op.setGlbBoneDelta("spine1", 0.02 + breath * 0.018, 0.06, 0);
        this.op.setGlbBoneDelta("head", -0.02 + Math.sin(this.clock * 1.1) * 0.022, -0.52 + look * 0.06, 0);
      }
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
