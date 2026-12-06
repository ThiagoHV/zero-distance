import { addTraversal } from "./Traversal.js";
import * as T from "../../vendor/three.module.js";
import { dressArena, animateArena } from "./ArtDirection.js";
import { Physics } from "../core/Physics.js";
import { MAPS, resolveMapId } from "./MapCatalog.js";
import { buildOpenFireMap, animateOpenFireMap, OPENFIRE_MAP_IDS } from "./OpenFireMaps.js";
import { buildIonfallMap, animateIonfallMap, IONFALL_MAP_IDS } from "./IonfallMaps.js";
export class Skybreak {
  constructor(scene, mapId = "skybreak") {
    this.scene = scene;
    this.id = resolveMapId(mapId);
    this.meta = MAPS[this.id];
    this.root = new T.Group();
    scene.add(this.root);
    this.physics = new Physics();
    this.surfaces = [];
    this.pads = [];
    this.nodes = [];
    this.spawns = [];
    this.decor = [];
    this.sharedGeo = new T.BoxGeometry(1, 1, 1);
    this.materials = new Map();
    this.ray = new T.Raycaster();
    this.tmp = new T.Vector3();
    this.hits = [];
    this.waterZones = [];
    this.voidStartY = -2.5;
    this.voidSeconds = 4;
    this.aiBounds = { x: 52, z: 52 };
    this.spawnYaw = -0.6;
    this.courseYaw = -Math.PI / 2;
    this.ready = Promise.resolve(this);
    const exactMap = OPENFIRE_MAP_IDS.includes(this.id) || IONFALL_MAP_IDS.includes(this.id);
    if (OPENFIRE_MAP_IDS.includes(this.id)) {
      buildOpenFireMap(this, this.id);
    } else if (IONFALL_MAP_IDS.includes(this.id)) {
      buildIonfallMap(this, this.id);
    } else {
      this.build();
      addTravers¶»§q«^