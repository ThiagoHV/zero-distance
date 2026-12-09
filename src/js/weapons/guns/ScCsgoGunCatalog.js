const AUDIO_BASE = 'assets/guns/scscgoknives/Audio';

/**
 * Maps ZERO DISTANCE's 6 primary weapon slots to authentic CS2 3D scoped rifles,
 * finishes (mapped onto existing profile skin keys: mint, ember, frost, carbon),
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
    finishes: {
      mint: { name: 'Tactical Blue', prefix: 'ssg08_hd', tint: 0xffffff, swatch: '#6d8ca8' },
      ember: { name: 'Dragonfire', prefix: 'ssg08_hd__cu_ssg08_dragonfire_scope', tint: 0xffffff, swatch: '#ff6e30' },
      frost: { name: 'Arctic Wolf', prefix: 'ssg08_hd', tint: 0xcbe8ff, swatch: '#8fd7ff' },
      carbon: { name: 'Shadow Scout', prefix: 'ssg08_hd', tint: 0x767f8c, swatch: '#2e3642' },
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
    finishes: {
      mint: { name: 'Safari Olive', prefix: 'awp_hd', tint: 0xffffff, swatch: '#5f7356' },
      ember: { name: 'Dragon Lore', prefix: 'awp_hd__cu_medieval_dragon_awp', tint: 0xffffff, swatch: '#e5b24c' },
      frost: { name: 'Gungnir', prefix: 'awp_hd__gs_awp_gungnir', tint: 0xffffff, swatch: '#4bb3ff' },
      carbon: { name: 'Lightning Strike', prefix: 'awp_hd__am_lightning_awp', tint: 0xffffff, swatch: '#9c59ff' },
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
    finishes: {
      mint: { name: 'Special Ops', prefix: 'g3sg1_hd__so_green', tint: 0xffffff, swatch: '#5b8764' },
      ember: { name: 'Sandstorm', prefix: 'g3sg1_hd', tint: 0xf4c497, swatch: '#d48652' },
      frost: { name: 'Polar Recon', prefix: 'g3sg1_hd', tint: 0xc4e2ff, swatch: '#8abce6' },
      carbon: { name: ' Matte', prefix: 'g3sg1_hd', tint: 0xffffff, swatch: '#3d4552' },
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
    finishes: {
      mint: { name: 'Commando', prefix: 'sg556_hd', tint: 0xffffff, swatch: '#647973' },
      ember: { name: 'Caution!', prefix: 'sg556_hd__cu_sg553_caution', tint: 0xffffff, swatch: '#f5b82e' },
      frost: { name: 'Cryo Alloy', prefix: 'sg556_hd', tint: 0xc2e6ff, swatch: '#7cc7eb' },
      carbon: { name: 'Blackout', prefix: 'sg556_hd', tint: 0x767d88, swatch: '#29303b' },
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
    finishes: {
      mint: { name: 'Steyr Tactical', prefix: 'aug_hd', tint: 0xffffff, swatch: '#6c807a' },
      ember: { name: 'Akihabara', prefix: 'aug_hd__cu_anime_aug', tint: 0xffffff, swatch: '#ff6f9c' },
      frost: { name: 'Zero Kelvin', prefix: 'aug_hd', tint: 0xc4e8ff, swatch: '#84d2f7' },
      carbon: { name: 'Obsidian Bullpup', prefix: 'aug_hd', tint: 0x7a8090, swatch: '#363d4d' },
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
    finishes: {
      mint: { name: 'Cyrex Redline', prefix: 'scar20_hd__cu_scar20_intervention', tint: 0xffffff, swatch: '#e84848' },
      ember: { name: 'FN Tan Mk20', prefix: 'scar20_hd', tint: 0xffffff, swatch: '#cfa46b' },
      frost: { name: 'Cobalt Core', prefix: 'scar20_hd__cu_scar20_intervention', tint: 0xaadfff, swatch: '#5cb8ff' },
      carbon: { name: 'Dark Matter', prefix: 'scar20_hd', tint: 0x747b86, swatch: '#2b313a' },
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

export function getGunConfig(weaponId) {
  return SC_GUN_CATALOG[weaponId] || SC_GUN_CATALOG.ranger;
}

export function getGunFinish(weaponId, skinId = 'mint') {
  const gun = getGunConfig(weaponId);
  return gun.finishes[skinId] || gun.finishes.mint;
}
