import { createScCsgoViewModel } from '../weapons/knives/scscgoknives/ScCsgoViewModel.js';
import { resolveKnifeId, getActiveKnifeSkin } from '../weapons/knives/scscgoknives/ScCsgoCatalog.js';
import { createScCsgoGunViewModel } from '../weapons/guns/ScCsgoGunViewModel.js';
import { getActiveGunSkin } from '../weapons/guns/ScCsgoGunCatalog.js';
import * as T from '../../vendor/three.module.js';

export class Garage {
  constructor(game, canvas, knife = false) {
    this.canvas = canvas;
    this.scene = new T.Scene();
    this.scene.background = new T.Color(0x071019);
    this.camera = new T.PerspectiveCamera(34, 1, 0.01, 20);
    this.camera.position.set(0, 0.14, 1.85);
    this.camera.lookAt(0, 0.02, 0);

    this.renderer = new T.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setClearColor(0x071019, 1);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.4));
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.22;

    this.scene.add(new T.HemisphereLight(0xdbf6ff, 0x111c26, 3.1));
    const key = new T.DirectionalLight(0xa8fff0, 4.2);
    key.position.set(2.2, 3.2, 2.4);
    this.scene.add(key);
    const rim = new T.DirectionalLight(0x8ea8ff, 3.2);
    rim.position.set(-2.4, 1.4, -3.0);
    this.scene.add(rim);
    const under = new T.DirectionalLight(0xffcb8a, 1.1);
    under.position.set(0, -2, 1.5);
    this.scene.add(under);

    game.weapon.reset();

    this.model = new T.Group();
    this.tiltGroup = new T.Group();
    this.model.add(this.tiltGroup);

    if (knife) {
      const knifeId = resolveKnifeId(game.profile.data.knife);
      const knifeSkin = getActiveKnifeSkin(game.profile.data, knifeId);
      this.knifeAsset = createScCsgoViewModel(knifeId, {
        includeArms: false,
        placement: 'garage',
        finishId: knifeSkin,
      });
      this.tiltGroup.rotation.z = -0.22;
      this.tiltGroup.add(this.knifeAsset.root);

      this.knifeAsset.promise.then(() => {
        if (this.disposed) return;
        this.knifeAsset.sampleIdle(0);
        const bounds = this.knifeAsset.getKnifeBounds();
        if (bounds.isEmpty()) return;
        const center = bounds.getCenter(new T.Vector3());
        const size = bounds.getSize(new T.Vector3());
        this.knifeAsset.root.position.sub(center);
        const max = Math.max(size.x, size.y, size.z) || 1;
        this.tiltGroup.scale.setScalar(Math.min(3.4, 0.96 / max));
      });
    } else {
      const weaponId = game.profile.data.weapon;
      const skinId = getActiveGunSkin(game.profile.data, weaponId);
      this.gunAsset = createScCsgoGunViewModel(weaponId, skinId, {
        includeArms: false,
        placement: 'garage',
      });
      // Rotate CS2 view-space rifle (-Z barrel) so barrel points cleanly across X on the showcase pedestal
      this.gunPivot = new T.Group();
      this.gunPivot.rotation.y = Math.PI * 0.5;
      this.gunPivot.rotation.z = 0.07;
      this.gunPivot.add(this.gunAsset.root);
      this.tiltGroup.add(this.gunPivot);

      this.gunAsset.promise.then(() => {
        if (this.disposed) return;
        this.gunAsset.sampleIdle(0);
        const bounds = this.gunAsset.getGunBounds();
        if (bounds.isEmpty()) return;
        const center = bounds.getCenter(new T.Vector3());
        const size = bounds.getSize(new T.Vector3());
        this.gunAsset.root.position.sub(center);
        const max = Math.max(size.x, size.y, size.z) || 1;
        this.tiltGroup.scale.setScalar(Math.min(2.6, 1.38 / max));
      });
    }

    this.model.position.set(0.14, 0.04, 0);
    this.scene.add(this.model);

    this.floor = new T.Mesh(
      new T.CylinderGeometry(1.18, 1.24, 0.06, 56),
      new T.MeshStandardMaterial({ color: 0x0e2230, metalness: 0.72, roughness: 0.34 })
    );
    this.floor.position.set(0.12, -0.47, -0.22);
    this.scene.add(this.floor);

    this.ring = new T.Mesh(
      new T.TorusGeometry(1.10, 0.008, 6, 72),
      new T.MeshBasicMaterial({ color: 0x6ef3df })
    );
    this.ring.rotation.x = Math.PI / 2;
    this.ring.position.copy(this.floor.position).y += 0.038;
    this.scene.add(this.ring);

    this.angle = knife ? 0 : -0.25;
    this.drag = false;
    canvas.onpointerdown = (e) => {
      this.drag = true;
      this.lastX = e.clientX;
      canvas.setPointerCapture(e.pointerId);
    };
    canvas.onpointerup = canvas.onpointercancel = () => (this.drag = false);
    canvas.onpointermove = (e) => {
      if (this.drag) {
        this.angle += (e.clientX - this.lastX) * 0.012;
        this.lastX = e.clientX;
      }
    };

    const render = () => {
      if (!canvas.isConnected) {
        this.dispose();
        return;
      }
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (
        canvas.width !== Math.round(w * this.renderer.getPixelRatio()) ||
        canvas.height !== Math.round(h * this.renderer.getPixelRatio())
      ) {
        this.renderer.setSize(w, h, false);
        this.camera.aspect = w / Math.max(1, h);
        this.camera.updateProjectionMatrix();
      }
      if (!this.drag && !game.profile.data.settings.reduceMotion) this.angle += 0.0038;
      this.model.rotation.y = this.angle;
      this.renderer.render(this.scene, this.camera);
      this.frame = requestAnimationFrame(render);
    };
    render();
  }

  setGunSkin(skinId) {
    this.gunAsset?.setFinish(skinId);
  }

  setKnifeSkin(finishId) {
    this.knifeAsset?.setFinish(finishId);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.floor.geometry.dispose();
    this.floor.material.dispose();
    this.ring.geometry.dispose();
    this.ring.material.dispose();
    this.knifeAsset?.dispose();
    this.gunAsset?.dispose();
    this.canvas.onpointerdown =
      this.canvas.onpointerup =
      this.canvas.onpointercancel =
      this.canvas.onpointermove =
        null;
    this.renderer.dispose();
  }
}
