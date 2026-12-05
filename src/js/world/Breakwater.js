import * as T from "../../vendor/three.module.js";

const C = {
  concrete: 0x3d5660,
  dark: 0x18313e,
  steel: 0x607982,
  cyan: 0x72ded8,
  orange: 0xe8935d,
  sand: 0x8f8370,
  blue: 0x315f78,
  red: 0x8a4d46,
  yellow: 0xa08a4a,
};

function ground(w, x, z, width, depth, color = C.concrete, y = 0) {
  w.box(x, y - 0.5, z, width, 1, depth, color);
  return w.node(x, y + 0.03, z, "PATROL");
}

function stairs(w, startX, startZ, dx, dz, steps, rise, width, depth, color = C.steel) {
  for (let i = 0; i < steps; i++) {
    const y = ((i + 1) * rise) / 2;
    const x = startX + dx * i;
    const z = startZ + dz * i;
    w.box(x, y, z, width, (i + 1) * rise, depth, color);
    if (i % 2 === 0 || i === steps - 1)
      w.node(x, (i + 1) * rise + 0.03, z, "HIGH_GROUND");
  }
}

function label(w, text, sub, x, y, z, rotation = 0, width = 6) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 150;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#102a36";
  ctx.fillRect(0, 0, 512, 150);
  ctx.fillStyle = "#71ded8";
  ctx.fillRect(0, 0, 8, 150);
  ctx.font = "900 52px Arial";
  ctx.fillStyle = "#e7eee8";
  ctx.fillText(text, 28, 66);
  ctx.font = "18px Arial";
  ctx.fillStyle = "#a5bac0";
  ctx.fillText(sub, 30, 111);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  const mesh = new T.Mesh(
    new T.PlaneGeometry(width, (width * 150) / 512),
    new T.MeshBasicMaterial({ map: texture, transparent: true }),
  );
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotation;
  w.root.add(mesh);
  w.detailTextures.push(texture);
}

function addWater(w) {
  const uniforms = {
    uTime: { value: 0 },
    uDeep: { value: new T.Color(0x153b55) },
    uLight: { value: new T.Color(0x4a8997) },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: true,
    side: T.DoubleSide,
    vertexShader: `
      uniform float uTime;
      varying float vWave;
      void main(){
        vec3 p=position;
        float wave=sin(p.x*.045+uTime*1.15)*.22+cos(p.y*.06-uTime*.9)*.14;
        p.z+=wave;
        vWave=wave;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uDeep;
      uniform vec3 uLight;
      varying float vWave;
      void main(){
        float t=clamp(vWave*1.4+.48,0.0,1.0);
        gl_FragColor=vec4(mix(uDeep,uLight,t),.92);
        #include <colorspace_fragment>
      }
    `,
  });
  const make = (width, depth, x, z) => {
    const mesh = new T.Mesh(new T.PlaneGeometry(width, depth, 24, 24), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, -4.8, z);
    mesh.receiveShadow = false;
    mesh.frustumCulled = true;
    w.root.add(mesh);
    return mesh;
  };
  w.waterMaterial = material;
  w.waterMeshes = [
    make(280, 420, 185, 0),
    make(520, 280, 0, 185),
  ];
  w.waterZones = [
    { minX: 46, maxX: 10000, minZ: -10000, maxZ: 10000, level: -4.25 },
    { minX: -10000, maxX: 10000, minZ: 43, maxZ: 10000, level: -4.25 },
  ];
}

function addPadVisuals(w) {
  const ringGeo = new T.TorusGeometry(1.25, 0.055, 5, 28);
  const ringMat = new T.MeshBasicMaterial({ color: C.cyan });
  const arrowMat = new T.MeshBasicMaterial({ color: 0xffc271 });
  for (const pad of w.pads) {
    const ring = new T.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pad.x, pad.y + 0.22, pad.z);
    w.root.add(ring);
    const arrow = new T.Mesh(new T.ConeGeometry(0.28, 0.7, 4), arrowMat);
    arrow.position.set(pad.x, pad.y + 0.85, pad.z);
    const horizontal = Math.hypot(pad.velocity.x, pad.velocity.z);
    if (horizontal > 0.1) {
      arrow.rotation.z = Math.atan2(horizontal, pad.velocity.y);
      arrow.rotation.y = Math.atan2(pad.velocity.x, pad.velocity.z);
    }
    w.root.add(arrow);
    w.animated.push({ mesh: ring, type: "pad", base: pad.y + 0.22, offset: pad.x + pad.z });
    w.animated.push({ mesh: arrow, type: "arrow", base: pad.y + 0.85, offset: pad.z });
  }
}

function addSkyline(w) {
  const geo = new T.BoxGeometry(1, 1, 1);
  const mat = new T.MeshLambertMaterial({ color: 0x294a58 });
  const city = new T.InstancedMesh(geo, mat, 36);
  const d = new T.Object3D();
  for (let i = 0; i < 36; i++) {
    const angle = Math.PI * 0.75 + (i / 35) * Math.PI * 1.15;
    const r = 88 + (i % 4) * 9;
    d.position.set(Math.sin(angle) * r, 5 + (i % 5) * 1.5, Math.cos(angle) * r);
    d.scale.set(4 + (i % 3) * 2, 10 + (i % 6) * 3, 5 + (i % 4));
    d.rotation.y = angle + 0.2;
    d.updateMatrix();
    city.setMatrixAt(i, d.matrix);
  }
  city.userData.maxCount = 36;
  w.root.add(city);
  w.decor.push(city);
}

function createCheckpointRings(w) {
  const mat = new T.MeshBasicMaterial({ color: 0x8ceadb });
  w.rings = w.checkpoints.map((c) => {
    const ring = new T.Mesh(new T.TorusGeometry(1.3, 0.09, 6, 24), mat);
    ring.position.copy(c.p);
    ring.visible = false;
    w.root.add(ring);
    return ring;
  });
}

export function buildBreakwater(w) {
  w.animated = [];
  w.detailTextures = [];
  w.detailGroup = new T.Group();
  w.root.add(w.detailGroup);
  w.aiBounds = { x: 46, z: 43 };
  w.spawnYaw = Math.PI * 0.35;
  w.courseYaw = -Math.PI / 2;
  w.voidStartY = -2.5;
  w.voidSeconds = 4;

  addWater(w);

  // Five connected land masses: compact enough for speed, open enough for sniper lanes.
  ground(w, 0, 0, 28, 44, 0x465f66);
  ground(w, -28, -3, 28, 32, 0x394f59);
  ground(w, 30, 4, 32, 32, 0x435a61);
  ground(w, 2, 34, 50, 14, 0x566765);
  ground(w, 0, -34, 34, 16, 0x334c58);
  ground(w, -15, 0, 8, 11, 0x455f67);
  ground(w, 15, 4, 8, 12, 0x455f67);
  ground(w, 2, 24, 12, 10, 0x50666a);
  ground(w, 0, -25, 12, 8, 0x3d5962);

  // WEST / warehouse: interior cover below, roof route above, two clean exits.
  // Hollow warehouse shell: playable interior + roof, with two lateral exits.
  w.box(-40.6, 3.3, -4, 0.8, 6.6, 18, 0x263e49);
  w.box(-21.4, 3.3, -11.75, 0.8, 6.6, 2.5, 0x263e49);
  w.box(-21.4, 3.3, -3.5, 0.8, 6.6, 8.0, 0x263e49);
  w.box(-21.4, 3.3, 4.25, 0.8, 6.6, 1.5, 0x263e49);
  w.box(-31, 3.3, -12.6, 20, 6.6, 0.8, 0x263e49);
  w.box(-36.5, 3.3, 4.6, 8.5, 6.6, 0.8, 0x263e49);
  w.box(-25.0, 3.3, 4.6, 6.0, 6.6, 0.8, 0x263e49);
  w.box(-31, 6.68, -4, 20.6, 0.35, 18.6, 0x536d73);
  w.platform(-31, 7.05, -4, 18, 16, 0x415f68);
  for (const z of [-9, 2]) {
    w.node(-23.0, 0.05, z, "FLANK");
    w.node(-18.4, 0.05, z, "FLANK");
  }
  for (const [x, z, ww, dd] of [
    [-34, -9, 4, 3],
    [-27, 1, 5, 4],
    [-36, 5, 3, 5],
  ]) {
    w.box(x, 1.05, z, ww, 2.1, dd, 0x6d6156);
    w.node(x + 2.8, 0.05, z, "COVER");
  }
  stairs(w, -18.6, 8.8, -0.7, -0.45, 14, 0.5, 4.2, 1.2, 0x48656f);

  // CENTER / drydock: open duel space with a raised catwalk and broken low cover.
  for (const z of [-13, -4, 7, 15]) {
    w.box(-9.8, 1.3, z, 3.6, 2.6, 2.2, 0x304956);
    w.box(9.8, 1.3, z + 2, 3.6, 2.6, 2.2, 0x304956);
    w.node(-6.5, 0.05, z, "COVER");
    w.node(6.5, 0.05, z + 2, "COVER");
  }
  w.platform(0, 8.1, -3, 17, 6, 0x385966);
  for (const x of [-7.5, 7.5]) w.box(x, 4, -3, 0.7, 8, 0.7, 0x1e3b4a);
  w.box(0, 11.8, -3, 0.8, 7.5, 0.8, 0x2a4855);
  w.box(0, 14.9, -3, 11, 0.4, 0.8, 0x5f7474);
  w.node(0, 15.2, -3, "GRAPPLE");
  stairs(w, 7.2, 12, -0.15, -0.78, 16, 0.5, 3.2, 1.1, 0x3f5f69);

  // EAST / container yard: fast weaving lane with stacked high ground.
  const containers = [
    [23, -5, C.blue, 1], [31, -7, C.red, 2], [39, -3, C.yellow, 1],
    [24, 5, C.red, 2], [34, 4, C.blue, 1], [41, 10, C.yellow, 2],
    [25, 14, C.yellow, 1], [34, 15, C.red, 1],
  ];
  for (const [x, z, color, levels] of containers) {
    for (let l = 0; l < levels; l++)
      w.box(x, 1.35 + l * 2.7, z, 6.3, 2.6, 2.8, color);
    w.node(x, levels * 2.7 + 0.08, z, levels > 1 ? "HIGH_GROUND" : "COVER");
  }
  w.platform(30, 7.1, 10, 12, 5, 0x355767);
  stairs(w, 20, 16, 0.72, -0.34, 14, 0.5, 3.3, 1.2, 0x47636b);

  // NORTH / long sightline and rooftop flank.
  w.platform(0, 6.8, -34, 18, 12, 0x385765);
  w.box(-8.8, 3.4, -34, 0.65, 6.8, 12, 0x203b49);
  w.box(8.8, 3.4, -34, 0.65, 6.8, 12, 0x203b49);
  stairs(w, -10.5, -26.5, 0.62, -0.48, 14, 0.49, 3.1, 1.0, 0x45636c);
  for (const x of [-6, 0, 6]) w.box(x, 7.45, -34, 2.1, 1.3, 2.1, 0x223e4d);

  // SOUTH / seawall: deliberately exposed, extremely fast rotation route.
  for (const x of [-18, -8, 8, 18]) {
    w.box(x, 1.1, 34, 3, 2.2, 2.4, 0x324b55);
    w.node(x, 0.05, 34, "COVER");
  }
  w.box(0, 0.35, 40.2, 46, 0.7, 0.8, 0x78918b);

  // Crane and grapple geometry connect center/east without turning the map into flat corridors.
  w.box(12, 7.5, -17, 0.75, 15, 0.75, 0x274653);
  w.box(12, 14.7, -10, 0.75, 0.75, 14, 0x4b6970);
  w.box(12, 12.2, -3.8, 3.4, 0.45, 3.4, 0x355963);
  w.node(12, 12.5, -4, "GRAPPLE");
  w.node(12, 14.9, -14, "GRAPPLE");

  // Purpose-built jump pads. Each one rotates the player into a useful route instead of just going straight up.
  w.box(0, 0.13, 10, 2.8, 0.26, 2.8, 0x72ded8);
  w.pad(0, 0, 10, 0, 23, -9, "DRYDOCK CATWALK");
  w.box(-39, 0.13, 11.5, 2.8, 0.26, 2.8, 0x72ded8);
  w.pad(-39, 0, 11.5, 3, 22.5, -7.5, "WAREHOUSE ROOF");
  w.box(39, 0.13, 15, 2.8, 0.26, 2.8, 0x72ded8);
  w.pad(39, 0, 15, -8.5, 22.5, -4.5, "CONTAINER OVERPASS");
  w.box(22, 0.13, 38, 2.8, 0.26, 2.8, 0x72ded8);
  w.pad(22, 0, 38, -10.5, 22, -12.5, "SEAWALL RETURN");

  // Spawn ring: every spawn has at least two exits and nearby cover.
  for (const [x, z] of [
    [-40, -12], [-41, 10], [-22, 11], [-10, -39], [10, -39],
    [42, -10], [43, 16], [24, 20], [-18, 36], [17, 36],
  ]) {
    w.spawns.push(new T.Vector3(x, 0.06, z));
    w.node(x, 0.06, z, "FLANK");
  }

  w.regions = [
    ["DRYDOCK MID", 0, 0.1, 4],
    ["WAREHOUSE", -31, 0.1, -3],
    ["WAREHOUSE ROOF", -31, 7.2, -4],
    ["CONTAINER YARD", 31, 0.1, 5],
    ["NORTH ROOFTOP", 0, 7.0, -34],
    ["SEAWALL", 2, 0.1, 34],
    ["CRANE CATWALK", 0, 8.25, -3],
  ];

  w.trainingSpawn = new T.Vector3(-8, 0.08, 32);
  w.trainingYaw = -Math.PI;
  w.trainingTargets = [
    new T.Vector3(-12, 0.08, 8),
    new T.Vector3(-4, 0.08, 2),
    new T.Vector3(5, 0.08, -7),
    new T.Vector3(12, 0.08, -18),
    new T.Vector3(28, 0.08, 4),
    new T.Vector3(-30, 7.12, -4),
    new T.Vector3(4, 6.86, -34),
  ];

  w.courseSpawn = new T.Vector3(-22, 0.08, 36);
  w.checkpoints = [
    { p: new T.Vector3(-12, 1, 36), label: "SPRINT / SEAWALL", action: "sprint" },
    { p: new T.Vector3(-4, 1, 25), label: "PULO / DOCK", action: "jump" },
    { p: new T.Vector3(-5, 1, 16), label: "DASH / MID", action: "dash" },
    { p: new T.Vector3(12, 12.5, -4), label: "GRAPPLE / CRANE", action: "grapple" },
    { p: new T.Vector3(30, 7.4, 10), label: "GLIDE / YARD", action: "glide" },
    { p: new T.Vector3(10, 1, 35), label: "COMBO / CHEGADA", action: "combo" },
  ];
  createCheckpointRings(w);

  // Additional patrol graph anchors keep bots moving around the three lanes instead of camping spawn points.
  for (const [x, y, z, tag] of [
    [-14, 0.05, 0, "FLANK"], [-7, 0.05, -18, "PATROL"], [7, 0.05, -18, "PATROL"],
    [14, 0.05, 4, "FLANK"], [18, 0.05, 22, "PATROL"], [-15, 0.05, 22, "PATROL"],
    [-28, 0.05, -15, "COVER"], [28, 0.05, -13, "COVER"], [0, 0.05, 18, "COVER"],
    [-39, 0.05, -8, "FLANK"], [-36, 0.05, -1, "PATROL"], [13, 0.05, -27, "FLANK"],
  ]) w.node(x, y, z, tag);

  // Hazard stripes communicate the fast south rotation and pad zones without adding collision.
  const stripeMat = w.material(0xd3b867);
  const stripes = new T.InstancedMesh(w.sharedGeo, stripeMat, 36);
  const dummy = new T.Object3D();
  for (let i = 0; i < 36; i++) {
    dummy.position.set(-20 + i * 1.15, 0.04, 39.4);
    dummy.scale.set(0.42, 0.025, 0.65);
    dummy.rotation.y = -0.55;
    dummy.updateMatrix();
    stripes.setMatrixAt(i, dummy.matrix);
  }
  stripes.userData.maxCount = 36;
  w.root.add(stripes);
  w.stripes = stripes;

  addPadVisuals(w);
  addSkyline(w);
  label(w, "BREAKWATER", "02 / PORT AUTHORITY", 0, 4.4, 22.03, Math.PI, 7);
  label(w, "FAST LINE", "JUMP PAD / ROOF ROTATION", 20.01, 3.2, 4, Math.PI / 2, 5);
  label(w, "MIND THE TIDE", "OCEAN EDGE / NO RETURN", 24, 2.2, 40.62, Math.PI, 5.4);

  const beacon = new T.Mesh(
    new T.CylinderGeometry(0.2, 0.35, 4.5, 8),
    new T.MeshLambertMaterial({ color: 0xf4b16d, emissive: 0x6b2a12, emissiveIntensity: 0.35 }),
  );
  beacon.position.set(-44, 2.25, -33);
  w.root.add(beacon);
  const beaconRing = new T.Mesh(
    new T.TorusGeometry(1.3, 0.05, 6, 32),
    new T.MeshBasicMaterial({ color: 0xffb367, transparent: true, opacity: 0.7 }),
  );
  beaconRing.position.set(-44, 4.6, -33);
  beaconRing.rotation.x = Math.PI / 2;
  w.root.add(beaconRing);
  w.animated.push({ mesh: beaconRing, type: "beacon", base: 4.6, offset: 0 });
}

export function animateBreakwater(w, time, settings) {
  if (w.waterMaterial) w.waterMaterial.uniforms.uTime.value = time;
  for (const a of w.animated) {
    if (a.type === "pad") {
      a.mesh.rotation.z = time * 0.72;
      a.mesh.position.y = a.base;
    } else if (a.type === "arrow") {
      a.mesh.position.y = a.base + Math.sin(time * 2.2 + a.offset) * 0.13;
    } else if (a.type === "beacon") {
      a.mesh.rotation.z = time * 0.55;
      a.mesh.material.opacity = settings.reduceFlashes ? 0.35 : 0.55 + Math.sin(time * 2) * 0.18;
    }
  }
  if (w.detailGroup) w.detailGroup.visible = settings.effects;
}
