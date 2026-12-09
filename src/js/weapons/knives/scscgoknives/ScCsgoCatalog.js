/**
 * Official catalog of all 22 knives from ScCsgoKnives (`knives.json`).
 * Display names and gameplay specs for ZERO DISTANCE.
 */
export const SC_KNIFE_LIST = [
  { id: 'karambit', name: 'KARAMBIT', displayName: 'Karambit', damage: 65, interval: 0.42, range: 2.25, color: 0xf1aa72 },
  { id: 'm9', name: 'M9 BAYONET', displayName: 'M9 Bayonet', damage: 75, interval: 0.58, range: 2.50, color: 0x98cad0 },
  { id: 'butterfly', name: 'BUTTERFLY KNIFE', displayName: 'Butterfly Knife', damage: 55, interval: 0.33, range: 2.15, color: 0xb8a3ff },
  { id: 'bayonet', name: 'BAYONET', displayName: 'Bayonet', damage: 72, interval: 0.55, range: 2.48, color: 0x98cad0 },
  { id: 'bowie', name: 'BOWIE KNIFE', displayName: 'Bowie Knife', damage: 80, interval: 0.62, range: 2.55, color: 0xd0b090 },
  { id: 'canis', name: 'SURVIVAL KNIFE', displayName: 'Survival Knife', damage: 70, interval: 0.52, range: 2.40, color: 0xa9e999 },
  { id: 'cord', name: 'PARACORD KNIFE', displayName: 'Paracord Knife', damage: 68, interval: 0.50, range: 2.38, color: 0x98cad0 },
  { id: 'css', name: 'CLASSIC KNIFE', displayName: 'Classic Knife', damage: 70, interval: 0.52, range: 2.42, color: 0x98cad0 },
  { id: 'default_ct', name: 'CT DEFAULT KNIFE', displayName: 'CT Default Knife', damage: 65, interval: 0.48, range: 2.30, color: 0x72d6d0 },
  { id: 'default_t', name: 'T DEFAULT KNIFE', displayName: 'T Default Knife', damage: 65, interval: 0.48, range: 2.30, color: 0xf1aa72 },
  { id: 'falchion', name: 'FALCHION KNIFE', displayName: 'Falchion Knife', damage: 68, interval: 0.50, range: 2.35, color: 0x98cad0 },
  { id: 'flip', name: 'FLIP KNIFE', displayName: 'Flip Knife', damage: 65, interval: 0.45, range: 2.30, color: 0xa8ed78 },
  { id: 'gut', name: 'GUT KNIFE', displayName: 'Gut Knife', damage: 72, interval: 0.54, range: 2.35, color: 0xd09898 },
  { id: 'kukri', name: 'KUKRI KNIFE', displayName: 'Kukri Knife', damage: 78, interval: 0.60, range: 2.50, color: 0xf1aa72 },
  { id: 'navaja', name: 'NAVAJA KNIFE', displayName: 'Navaja Knife', damage: 60, interval: 0.40, range: 2.20, color: 0xb8a3ff },
  { id: 'outdoor', name: 'NOMAD KNIFE', displayName: 'Nomad Knife', damage: 68, interval: 0.50, range: 2.38, color: 0xa9e999 },
  { id: 'push', name: 'SHADOW DAGGERS', displayName: 'Shadow Daggers', damage: 60, interval: 0.38, range: 2.15, color: 0xb8a3ff },
  { id: 'skeleton', name: 'SKELETON KNIFE', displayName: 'Skeleton Knife', damage: 64, interval: 0.44, range: 2.28, color: 0x98cad0 },
  { id: 'stiletto', name: 'STILETTO KNIFE', displayName: 'Stiletto Knife', damage: 62, interval: 0.42, range: 2.28, color: 0xffa46c },
  { id: 'tactical', name: 'HUNTSMAN KNIFE', displayName: 'Huntsman Knife', damage: 70, interval: 0.55, range: 2.45, color: 0x98cad0 },
  { id: 'talon', name: 'TALON KNIFE', displayName: 'Talon Knife', damage: 66, interval: 0.43, range: 2.26, color: 0xf1aa72 },
  { id: 'ursus', name: 'URSUS KNIFE', displayName: 'Ursus Knife', damage: 70, interval: 0.52, range: 2.40, color: 0x98cad0 },
];

export const SC_KNIVES = Object.fromEntries(
  SC_KNIFE_LIST.map((k) => [k.id, k])
);

export const SC_KNIFE_IDS = SC_KNIFE_LIST.map((k) => k.id);

export function resolveKnifeId(id) {
  if (typeof id !== 'string') return 'tactical';
  if (Object.hasOwn(SC_KNIVES, id)) return id;
  if (id === 'tanto') return 'tactical';
  return 'tactical';
}
