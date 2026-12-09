import { createScCsgoViewModel } from '../weapons/knives/scscgoknives/ScCsgoViewModel.js';
import { resolveKnifeId } from '../weapons/knives/scscgoknives/ScCsgoCatalog.js';
import * as T from '../../vendor/three.module.js';

export class Garage {
  constructor(game, canvas, knife = false) {
    this.canvas = canvas;
    this.scene = new T.Scene();
    this.scene.background = new T.Color(0x0a1722);
    this.camera = new T.PerspectiveCamera(36, 1, 0.01, 20);
    this.camera.position.set(1.7, 0.8, 1.5);
    this.camera.lookAt(0, 0, -0.3);
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.3));
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.scene.add(new T.HemisphereLight(0xdbf6ff, 0x17232d, 3));
    const key = new T.DirectionalLight(0x9cffee, 4);
    key.position.set(2, 3, 2);
    this.scene.add(key);
    const rim = new T.DirectionalLight(0xa48fff, 3);
    rim.position.set(-2, 1, -3);
    this.scene.add(rim);

    game.weapon.reset();

    if (knife) {
      const knifeId = resolveKnifeId(game.profile.data.knife);
      this.knifeAsset = createScCsgoViewModel(knifeId, { includeArms: false });
      this.model = new T.Group();
      this.model.add(this.knifeAsset.root);

      const centerKnife = () => {
        if (this.disposed) return;
        this.knifeAsset.sampleIdle();
        this.knifeAsset.root.updateMatrixWorld(true);
        const bounds = new T.Box3().setFromObject(this.knifeAsset.root);
        if (bounds.isEmpty()) return;
        const center = bounds.getCenter(new T.Vector3());
        const size = bounds.getSize(new T.Vector3());
        this.knifeAsset.root.position.sub(center);
        const max = Math.max(size.x, size.y, size.z) || 1;
        this.model.scale.setScalar(Math.min(3.5, 0.85 / max));
      };

      this.knifeAsset.promise.then(centerKnife);
      this.camera.position.set(0, 0.12, 1.75);
      this.camera.lookAt(0, 0.02, 0);
      this.renderer.toneMapping = T.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.15;

      const studio = new T.Scene();
      studio.background = new T.Color(0x444b57);
      for (const [x, y, z, w, h] of [[-2, 1, 2, 2, 4], [2, 2, 1, 1, 3], [0, 3, -2, 3, 1]]) {
        const panel = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: 0xffffff }));
        panel.position.set(x, y, z);
        panel.lookAt(0, 0, 0);
        studio.add(panel);
      }
      const pmrem = new T.PMREMGenerator(this.renderer);
      this.environment = pmrem.fromScene(studio, 0.04);
      this.scene.environment = this.environment.texture;
      pmrem.dispose();
      studio.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
    } else {
      this.model = game.weapon.rig.clone(true);
    }

    this.model.position.set(knife ? 0.24 : 0, 0, knife ? 0 : -0.2);
    this.scene.add(this.model);
    this.model.traverse((o) => {
      if (o.geometry?.type === 'ConeGeometry') o.visible = false;
    });

    this.floor = new T.Mesh(
      new T.CylinderGeometry(1.15, 1.2, 0.06, 48),
      new T.MeshStandardMaterial({ color: 0x142e3e, metalness: 0.6, roughness: 0.4 })
    );
    this.floor.position.set(0, -0.48, -0.3);
    this.scene.add(this.floor);

    this.ring = new T.Mesh(
      new T.TorusGeometry(1.08, 0.009, 6, 64),
      new T.MeshBasicMaterial({ color: 0x71dace })
    );
    this.ring.rotation.x = Math.PI / 2;
    this.ring.position.copy(this.floor.position).y += 0.04;
    this.scene.add(this.ring);

    this.angle = 0;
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
      this.knifeAsset?.sampleIdle();
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (
        canvas.width !== Math.round(w * this.renderer.getPixelRatio()) ||
        canvas.height !== Math.round(h * this.renderer.getPixelRatio())
      ) {
        this.renderer.setSize(w, h, false);
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
      }
      if (!this.drag && !game.profile.data.settings.reduceMotion) this.angle += 0.0025;
      this.model.rotation.y = this.angle;
      this.model.rotation.z = knife ? -0.85 : 0;
      this.renderer.render(this.scene, this.camera);
      this.frame = requestAnimationFrame(render);
    };
    render();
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
    this.environment?.dispose();
    this.canvas.onpointerdown =
      this.canvas.onpointerup =
      this.canvas.onpointercancel =
      this.canvas.onpointermove =
        null;
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
