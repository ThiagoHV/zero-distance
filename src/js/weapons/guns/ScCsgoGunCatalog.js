const AUDIO_BASE = 'assets/guns/scscgoknives/Audio';

/**
 * Maps ZERO DISTANCE's 6 primary weapon slots to authentic CS2 3D scoped rifles,
 * verified official CS2 PBR finishes (no fake tinted duplicates),
 * and original CS2 firing/bolt/reload/zoom sound samples.
 */
export const SC_GUN_CATALOG = Object.freeze({
  scout: {
    id: 'scout',
    cs2Asset: 'ssg08',
    displayName: 'SSG 08 // SCOUT',
    shortModel: 'SSG 08',
    role: 'BOLT-ACTION LEVE',
    description: 'Fuzil leve de ferrolho rápido. Mobilidade extrema para flancos aéreos e quick-scopes.',
    defaultFinish: 'default',
    finishes: {
      default: { id: 'default', name: 'Padrão CS2', prefix: 'ssg08_hd', swatch: '#6d8ca8' },
      dragonfire: { id: 'dragonfire', name: 'Dragonfire', prefix: 'ssg08_hd__cu_ssg08_dragonfire_scope', swatch: '#ff6e30' },
    },
    sounds: {
      fire: [`${AUDIO_BASE}/ssg08_fire_1.ogg`],
      boltBack: `${AUDIO_BASE}/ssg08_boltback.ogg`,
      boltFwd: `${AUDIO_BASE}/ssg08_boltforward.ogg`,
      clipOut: `${AUDIO_BASE}/ssg08_clipout.ogg`,
      clipIn: `${AUDIO_BASE}/ssg08_clipin.ogg`,
      draw: `${AUDIO_BASE}/ssg08_draw.ogg`,
      zoomIn: `${AUDIO_BASE}/ssg08_zoom.ogg`,
      zoomOut: `${AUDIO_BASE}/ssg08_zoom_out.ogg`,
    },
  },
  ranger: {
    id: 'ranger',
    cs2Asset: 'awp',
    displayName: 'AWP // RANGER',
    shortModel: 'AWP',
    role: 'SNIPER MAGNUM',
    description: 'O ícone absoluto do FPS tático. Um disparo limpo no peito ou cabeça elimina instantaneamente.',
    defaultFinish: 'default',
    finishes: {
      default: { id: 'default', name: 'Padrão CS2', prefix: 'awp_hd', swatch: '#5f7356' },
      dragon_lore: { id: 'dragon_lore', name: 'Dragon Lore', prefix: 'awp_hd__cu_medieval_dragon_awp', swatch: '#e5b24c' },
      gungnir: { id: 'gungnir', name: 'Gungnir', prefix: 'awp_hd__gs_awp_gungnir', swatch: '#4bb3ff' },
      lightning_strike: { id: 'lightning_strike', name: 'Lightning Strike', prefix: 'awp_hd__am_lightning_awp', swatch: '#9c59ff' },
    },
    sounds: {
      fire: [`${AUDIO_BASE}/awp_fire_1.ogg`, `${AUDIO_BASE}/awp_fire_2.ogg`],
      boltBack: `${AUDIO_BASE}/awp_boltback.ogg`,
      boltFwd: `${AUDIO_BASE}/awp_boltforward.ogg`,
      clipOut: `${AUDIO_BASE}/awp_clipout.ogg`,
      clipIn: `${AUDIO_BASE}/awp_clipin.ogg`,
      draw: `${AUDIO_BASE}/awp_draw.ogg`,
      zoomIn: `${AUDIO_BASE}/awp_zoom.ogg`,
      zoomOut: `${AUDIO_BASE}/awp_zoom_out.ogg`,
    },
  },
  titan: {
    id: 'titan',
    cs2Asset: 'g3sg1',
    displayName: 'G3SG1 // TITAN',
    shortModel: 'G3SG1',
    role: 'SNIPER PESADA',
    description: 'Plataforma pesada de alto impacto. Dano brutal capaz de punir qualquer exposição.',
    defaultFinish: 'default',
    finishes: {
      default: { id: 'default', name: 'Padrão CS2', prefix: 'g3sg1_hd', swatch: '#4c545e' },
      special_ops: { id: 'special_ops', name: 'Special Ops', prefix: 'g3sg1_hd__so_green', swatch: '#5b8764' },
    },
    sounds: {
      fire: [`${AUDIO_BASE}/g3sg1_fire_1.ogg`, `${AUDIO_BASE}/g3sg1_fire_2.ogg`, `${AUDIO_BASE}/g3sg1_fire_3.ogg`],
      boltBack: `${AUDIO_BASE}/g3sg1_slideback.ogg`,
      boltFwd: `${AUDIO_BASE}/g3sg1_slideforward.ogg`,
      clipOut: `${AUDIO_BASE}/g3sg1_clipout.ogg`,
      clipIn: `${AUDIO_BASE}/g3sg1_clipin.ogg`,
      draw: `${AUDIO_BASE}/g3sg1_draw.ogg`,
      zoomIn: `${AUDIO_BASE}/g3sg1_zoom.ogg`,
      zoomOut: `${AUDIO_BASE}/g3sg1_zoom_out.ogg`,
    },
  },
  viper: {
    id: 'viper',
    cs2Asset: 'sg556',
    displayName: 'SG 553 // VIPER',
    shortModel: 'SG 553',
    role: 'RIFLE DE ESCOPO RÁPIDO',
    description: 'Cadência agressiva com luneta tática. Ideal para duelos em movimento contínuo.',
    defaultFinish: 'default',
    finishes: {
      default: { id: 'default', name: 'Padrão CS2', prefix: 'sg556_hd', swatch: '#647973' },
      caution: { id: 'caution', name: 'Caution!', prefix: 'sg556_hd__cu_sg553_caution', swatch: '#f5b82e' },
    },
    sounds: {
      fire: [`${AUDIO_BASE}/sg556_fire_1.ogg`, `${AUDIO_BASE}/sg556_fire_2.ogg`, `${AUDIO_BASE}/sg556_fire_3.ogg`],
      boltBack: `${AUDIO_BASE}/sg556_boltback.ogg`,
      boltFwd: `${AUDIO_BASE}/sg556_boltforward.ogg`,
      clipOut: `${AUDIO_BASE}/sg556_clipout.ogg`,
      clipIn: `${AUDIO_BASE}/sg556_clipin.ogg`,
      draw: `${AUDIO_BASE}/sg556_draw.ogg`,
      zoomIn: `${AUDIO_BASE}/sg556_zoom.ogg`,
      zoomOut: `${AUDIO_BASE}/sg556_zoom_out.ogg`,
    },
  },
  spectre: {
    id: 'spectre',
    cs2Asset: 'aug',
    displayName: 'AUG // SPECTRE',
    shortModel: 'AUG',
    role: 'BULLPUP DE PRECISÃO',
    description: 'Dispersão quase nula mesmo em velocidade. Controle cirúrgico em média e longa distância.',
    defaultFinish: 'default',
    finishes: {
      default: { id: 'default', name: 'Padrão CS2', prefix: 'aug_hd', swatch: '#6c807a' },
      akihabara: { id: 'akihabara', name: 'Akihabara Accept', prefix: 'aug_hd__cu_anime_aug', swatch: '#ff6f9c' },
    },
    sounds: {
      fire: [`${AUDIO_BASE}/aug_fire_1.ogg`, `${AUDIO_BASE}/aug_fire_2.ogg`, `${AUDIO_BASE}/aug_fire_3.ogg`],
      boltBack: `${AUDIO_BASE}/aug_boltpull.ogg`,
      boltFwd: `${AUDIO_BASE}/aug_boltrelease.ogg`,
      clipOut: `${AUDIO_BASE}/aug_clipout.ogg`,
      clipIn: `${AUDIO_BASE}/aug_clipin.ogg`,
      draw: `${AUDIO_BASE}/aug_draw.ogg`,
      zoomIn: `${AUDIO_BASE}/aug_zoom.ogg`,
      zoomOut: `${AUDIO_BASE}/aug_zoom_out.ogg`,
    },
  },
  rail: {
    id: 'rail',
    cs2Asset: 'scar20',
    displayName: 'SCAR-20 // RAIL',
    shortModel: 'SCAR-20',
    role: 'CANHÃO ANTIMATERIAL',
    description: 'Força máxima do arsenal: dois disparos devastadores de 190 de dano com zoom profundo.',
    defaultFinish: 'default',
    finishes: {
      default: { id: 'default', name: 'Padrão CS2', prefix: 'scar20_hd', swatch: '#cfa46b' },
      cyrex: { id: 'cyrex', name: 'Cyrex', prefix: 'scar20_hd__cu_scar20_intervention', swatch: '#e84848' },
    },
    sounds: {
      fire: [`${AUDIO_BASE}/scar20_fire_1.ogg`, `${AUDIO_BASE}/scar20_fire_2.ogg`, `${AUDIO_BASE}/scar20_fire_3.ogg`],
      boltBack: `${AUDIO_BASE}/scar20_boltback.ogg`,
      boltFwd: `${AUDIO_BASE}/scar20_boltforward.ogg`,
      clipOut: `${AUDIO_BASE}/scar20_clipout.ogg`,
      clipIn: `${AUDIO_BASE}/scar20_clipin.ogg`,
      draw: `${AUDIO_BASE}/scar20_draw.ogg`,
      zoomIn: `${AUDIO_BASE}/scar20_zoom.ogg`,
      zoomOut: `${AUDIO_BASE}/scar20_zoom_out.ogg`,
    },
  },
});

const LEGACY_GUN_SKIN_MAP = Object.freeze({
  scout: { mint: 'default', ember: 'dragonfire', frost: 'default', carbon: 'default' },
  ranger: { mint: 'default', ember: 'dragon_lore', frost: 'gungnir', carbon: 'lightning_strike' },
  titan: { mint: 'special_ops', ember: 'default', frost: 'default', carbon: 'default' },
  viper: { mint: 'default', ember: 'caution', frost: 'default', carbon: 'default' },
  spectre: { mint: 'default', ember: 'akihabara', frost: 'default', carbon: 'default' },
  rail: { mint: 'cyrex', ember: 'default', frost: 'cyrex', carbon: 'default' },
});

export function getGunConfig(weaponId) {
  return SC_GUN_CATALOG[weaponId] || SC_GUN_CATALOG.ranger;
}

export function resolveGunFinishId(weaponId, skinId) {
  const gun = getGunConfig(weaponId);
  if (typeof skinId === 'string' && Object.hasOwn(gun.finishes, skinId)) return skinId;
  const legacy = LEGACY_GUN_SKIN_MAP[gun.id]?.[skinId];
  if (legacy && Object.hasOwn(gun.finishes, legacy)) return legacy;
  return gun.defaultFinish || 'default';
}

export function getGunFinish(weaponId, skinId = 'default') {
  const gun = getGunConfig(weaponId);
  const resolved = resolveGunFinishId(weaponId, skinId);
  return gun.finishes[resolved] || gun.finishes.default;
}

export function getActiveGunSkin(profileData, weaponId = profileData?.weapon) {
  const wid = weaponId || 'ranger';
  const stored = profileData?.gunSkins?.[wid] ?? profileData?.skin;
  return resolveGunFinishId(wid, stored);
}
