/**
 * Generates crisp, lightweight 16:9 scenic reference previews (CSP-safe SVG data URIs)
 * for every map in ZERO DISTANCE so the HUB map selector displays distinct artwork.
 */

const cache = new Map();

function wrapSvg(skyTop, skyBot, accent, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" width="320" height="180">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${skyTop}"/>
        <stop offset="100%" stop-color="${skyBot}"/>
      </linearGradient>
      <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="52%" stop-color="#050b12" stop-opacity="0"/>
        <stop offset="100%" stop-color="#050b12" stop-opacity="0.72"/>
      </linearGradient>
    </defs>
    <rect width="320" height="180" fill="url(#sky)"/>
    ${body}
    <rect width="320" height="180" fill="url(#fade)"/>
    <rect x="0" y="177" width="320" height="3" fill="${accent}" opacity="0.85"/>
  </svg>`;
}

const PREVIEWS = {
  skybreak: () => wrapSvg("#0b2236", "#316e73", "#5ef2df", `
    <circle cx="160" cy="48" r="40" fill="none" stroke="#5ef2df" stroke-width="2.5" opacity="0.65"/>
    <ellipse cx="160" cy="48" rx="74" ry="16" fill="none" stroke="#f0be77" stroke-width="2" transform="rotate(-12 160 48)" opacity="0.75"/>
    <rect x="36" y="76" width="22" height="104" fill="#132b38"/>
    <rect x="68" y="54" width="28" height="126" fill="#183545"/>
    <rect x="228" y="60" width="26" height="120" fill="#15303f"/>
    <rect x="262" y="84" width="24" height="96" fill="#112733"/>
    <rect x="134" y="86" width="52" height="94" fill="#1e4254" stroke="#5ef2df" stroke-width="1"/>
    <rect x="96" y="124" width="128" height="8" fill="#2d5566"/>
    <line x1="72" y1="54" x2="72" y2="2" stroke="#5ef2df" stroke-width="2" opacity="0.5"/>
    <line x1="241" y1="60" x2="241" y2="4" stroke="#5ef2df" stroke-width="2" opacity="0.5"/>
  `),
  breakwater: () => wrapSvg("#142a47", "#7ca2c4", "#74d4ff", `
    <polygon points="-10,145 45,58 100,145" fill="#2b4259"/>
    <polygon points="31,80 45,58 59,80 51,76 45,83 39,76" fill="#eef6ff"/>
    <polygon points="75,145 148,40 220,145" fill="#24384d"/>
    <polygon points="124,74 148,40 172,74 160,68 148,79 136,68" fill="#eef6ff"/>
    <polygon points="185,145 256,52 330,145" fill="#2b4259"/>
    <polygon points="234,81 256,52 278,81 266,75 256,84 246,75" fill="#eef6ff"/>
    <rect x="0" y="138" width="320" height="42" fill="#2c3e4f"/>
    <rect x="78" y="116" width="54" height="28" fill="#3b5063" stroke="#74d4ff" stroke-width="1"/>
    <rect x="182" y="112" width="60" height="32" fill="#324659" stroke="#74d4ff" stroke-width="1"/>
    <polygon points="30,152 38,118 46,152" fill="#9ce3ff" opacity="0.85"/>
    <polygon points="274,154 284,114 294,154" fill="#9ce3ff" opacity="0.85"/>
    <circle cx="95" cy="44" r="1.6" fill="#fff"/><circle cx="195" cy="36" r="1.4" fill="#fff"/>
    <circle cx="242" cy="88" r="1.5" fill="#fff"/><circle cx="62" cy="92" r="1.5" fill="#fff"/>
  `),
  facility: () => wrapSvg("#091f1c", "#185249", "#52f7b8", `
    <path d="M24,180 A136,125 0 0,1 296,180" fill="none" stroke="#224542" stroke-width="5"/>
    <rect x="38" y="54" width="34" height="96" rx="6" fill="#2af0a8" fill-opacity="0.28" stroke="#52f7b8" stroke-width="2"/>
    <rect x="248" y="54" width="34" height="96" rx="6" fill="#2af0a8" fill-opacity="0.28" stroke="#52f7b8" stroke-width="2"/>
    <ellipse cx="55" cy="96" rx="18" ry="4" fill="none" stroke="#9effdb" stroke-width="2"/>
    <ellipse cx="265" cy="108" rx="18" ry="4" fill="none" stroke="#9effdb" stroke-width="2"/>
    <rect x="92" y="40" width="136" height="10" fill="#1a292e"/>
    <rect x="106" y="48" width="108" height="3" fill="#52f7b8"/>
    <rect x="0" y="144" width="320" height="36" fill="#233338"/>
    <rect x="118" y="72" width="84" height="34" fill="#071a16" stroke="#52f7b8" stroke-width="1.5"/>
    <rect x="128" y="84" width="64" height="5" fill="#52f7b8" opacity="0.8"/>
    <rect x="128" y="94" width="44" height="3" fill="#9effdb" opacity="0.6"/>
  `),
  highlands: () => wrapSvg("#3b5273", "#e6ba75", "#ffca63", `
    <circle cx="160" cy="52" r="22" fill="#ffe699" opacity="0.9"/>
    <circle cx="160" cy="52" r="34" fill="none" stroke="#ffca63" stroke-width="2" stroke-dasharray="10 6"/>
    <polygon points="62,150 96,104 224,104 258,150" fill="#8f734a"/>
    <polygon points="94,104 118,74 202,74 226,104" fill="#a88859"/>
    <rect x="136" y="54" width="48" height="20" fill="#6b5636"/>
    <rect x="24" y="78" width="14" height="76" fill="#9c825a"/>
    <polygon points="22,74 31,60 40,74" fill="#ff9922"/>
    <rect x="282" y="78" width="14" height="76" fill="#9c825a"/>
    <polygon points="280,74 289,60 298,74" fill="#ff9922"/>
    <rect x="0" y="148" width="320" height="32" fill="#78613f"/>
  `),
  warehouse: () => wrapSvg("#182536", "#8c7261", "#ff944d", `
    <rect x="0" y="138" width="320" height="42" fill="#163245"/>
    <rect x="44" y="122" width="232" height="24" fill="#2c333b"/>
    <path d="M52,126 L52,32 L144,32" fill="none" stroke="#d9862b" stroke-width="5"/>
    <path d="M268,126 L268,40 L176,40" fill="none" stroke="#d9862b" stroke-width="5"/>
    <rect x="64" y="102" width="42" height="20" fill="#8f3929" stroke="#e08b58" stroke-width="1"/>
    <rect x="64" y="82" width="42" height="20" fill="#264b6e" stroke="#7ab3eb" stroke-width="1"/>
    <rect x="114" y="102" width="46" height="20" fill="#c77e28"/>
    <rect x="172" y="98" width="52" height="24" fill="#2c6358"/>
    <rect x="228" y="104" width="36" height="18" fill="#8f3929"/>
    <circle cx="144" cy="32" r="3" fill="#ff944d"/><circle cx="176" cy="40" r="3" fill="#ff944d"/>
  `),
  ruins: () => wrapSvg("#364d6b", "#e0be8f", "#f4c86a", `
    <rect x="0" y="142" width="320" height="38" fill="#3a393f"/>
    <path d="M20,142 L20,66 L300,66 L300,142" fill="none" stroke="#c2b299" stroke-width="6"/>
    ${[34, 72, 110, 148, 186, 224, 262].map(x => `
      <rect x="${x}" y="68" width="12" height="74" fill="#bdb099"/>
      <rect x="${x - 2}" y="64" width="16" height="6" fill="#e6b85c"/>
      <rect x="${x + 22}" y="76" width="8" height="34" fill="#991f28"/>
    `).join("")}
    <polygon points="10,72 16,52 22,72" fill="#ff8822"/>
    <polygon points="298,72 304,52 310,72" fill="#ff8822"/>
  `),
  wasteland: () => wrapSvg("#475c73", "#d99f6b", "#f08c4b", `
    <polygon points="0,142 36,68 92,68 124,142" fill="#7d4f37"/>
    <polygon points="196,142 232,60 296,60 320,142" fill="#6e442f"/>
    <rect x="0" y="136" width="320" height="44" fill="#8f7254"/>
    <line x1="156" y1="142" x2="156" y2="54" stroke="#5e3e2d" stroke-width="4"/>
    <path d="M156,54 L132,34 M156,54 L182,42 M156,54 L154,84" stroke="#a68972" stroke-width="3"/>
    <line x1="256" y1="140" x2="256" y2="78" stroke="#5e3e2d" stroke-width="3"/>
    <path d="M256,78 L238,62 M256,78 L274,70 M256,78 L254,100" stroke="#a68972" stroke-width="2.5"/>
    <rect x="44" y="114" width="66" height="24" fill="#5e3e2e"/>
  `),
  meridian: () => wrapSvg("#030712", "#142c54", "#64d8ff", `
    <circle cx="48" cy="36" r="1.2" fill="#fff"/><circle cx="110" cy="24" r="1.5" fill="#fff"/>
    <circle cx="268" cy="32" r="1.2" fill="#fff"/><circle cx="290" cy="72" r="1.4" fill="#fff"/>
    <circle cx="236" cy="64" r="34" fill="#1d4f8a"/>
    <ellipse cx="236" cy="64" rx="58" ry="13" fill="none" stroke="#73ccff" stroke-width="3" transform="rotate(-18 236 64)" opacity="0.72"/>
    <ellipse cx="144" cy="112" rx="110" ry="26" fill="none" stroke="#64d8ff" stroke-width="3" opacity="0.65"/>
    <rect x="74" y="112" width="144" height="16" fill="#293b54" stroke="#64d8ff" stroke-width="1.5"/>
    <rect x="116" y="88" width="60" height="24" fill="#1c2a3d"/>
    <polygon points="36,96 46,86 58,94 48,108" fill="#5c687a"/>
    <polygon points="282,126 294,118 304,132 288,138" fill="#5c687a"/>
  `),
  spire: () => wrapSvg("#050817", "#1e2759", "#8b7dff", `
    <rect x="16" y="42" width="28" height="138" fill="#0d1324"/><rect x="16" y="64" width="28" height="3" fill="#73ccff"/>
    <rect x="54" y="24" width="34" height="156" fill="#121a33"/><rect x="54" y="48" width="34" height="3" fill="#ff4fd8"/>
    <rect x="230" y="30" width="32" height="150" fill="#121a33"/><rect x="230" y="58" width="32" height="3" fill="#8b7dff"/>
    <rect x="272" y="52" width="30" height="128" fill="#0d1324"/><rect x="272" y="78" width="30" height="3" fill="#73ccff"/>
    <rect x="108" y="68" width="104" height="112" fill="#192342" stroke="#8b7dff" stroke-width="1.5"/>
    <rect x="122" y="44" width="76" height="22" fill="#090b1f" stroke="#73ccff" stroke-width="1.5"/>
    <rect x="132" y="52" width="56" height="6" fill="#8b7dff"/>
    <rect x="64" y="96" width="14" height="4" rx="2" fill="#ff4fd8"/>
    <rect x="238" y="88" width="16" height="4" rx="2" fill="#73ccff"/>
  `),
  foundry: () => wrapSvg("#0d0404", "#5e1f12", "#ff6b3d", `
    <rect x="0" y="138" width="320" height="42" fill="#ff5a1f"/>
    <ellipse cx="160" cy="156" rx="130" ry="10" fill="#ff9e3d" opacity="0.6"/>
    <polygon points="10,144 42,58 76,144" fill="#1c1414"/>
    <polygon points="244,144 278,52 312,144" fill="#1c1414"/>
    <rect x="86" y="92" width="148" height="14" fill="#3b2f2d" stroke="#ff7b29" stroke-width="1.2"/>
    <rect x="124" y="64" width="72" height="28" fill="#2b2220"/>
    <polygon points="108,88 114,68 120,88" fill="#ff7b29"/>
    <polygon points="200,88 206,68 212,88" fill="#ff7b29"/>
    <circle cx="94" cy="48" r="2" fill="#ffaa44"/><circle cx="148" cy="34" r="2.2" fill="#ffaa44"/>
    <circle cx="218" cy="46" r="1.8" fill="#ffaa44"/>
  `),
  outpost: () => wrapSvg("#324c5e", "#b8bfa6", "#a8e06c", `
    <polygon points="0,142 74,76 150,142" fill="#3b4738"/>
    <polygon points="145,142 232,68 320,142" fill="#323d30"/>
    ${[24, 52, 82, 236, 266, 294].map(x => `
      <polygon points="${x},142 ${x + 12},102 ${x + 24},142" fill="#244028"/>
    `).join("")}
    <rect x="0" y="136" width="320" height="44" fill="#5e6154"/>
    <rect x="108" y="106" width="104" height="32" fill="#4f5747" stroke="#a8e06c" stroke-width="1"/>
    <line x1="92" y1="136" x2="92" y2="76" stroke="#394959" stroke-width="4"/>
    <circle cx="92" cy="72" r="8" fill="#a8e06c" opacity="0.8"/>
  `),
  badlands: () => wrapSvg("#414c69", "#df9166", "#ff7854", `
    <polygon points="12,144 38,70 86,70 112,144" fill="#8f422b"/>
    <polygon points="208,144 234,64 286,64 312,144" fill="#8f422b"/>
    <path d="M88,144 A72,62 0 0,1 232,144" fill="none" stroke="#a64e33" stroke-width="16"/>
    <rect x="0" y="138" width="320" height="42" fill="#945d42"/>
    <rect x="44" y="114" width="5" height="24" rx="2" fill="#3f6b3a"/>
    <rect x="272" y="110" width="5" height="28" rx="2" fill="#3f6b3a"/>
    <circle cx="160" cy="86" r="18" fill="#ffc278" opacity="0.85"/>
  `),
  surf_nebula: () => wrapSvg("#091124", "#1b2848", "#64d8ff", `
    <rect x="0" y="130" width="320" height="50" fill="#181921"/>
    ${[0, 40, 80, 120, 160, 200, 240, 280].map((x, i) => `
      <rect x="${x}" y="130" width="20" height="25" fill="${i % 2 ? '#121318' : '#d8d6df'}"/>
      <rect x="${x + 20}" y="155" width="20" height="25" fill="${i % 2 ? '#121318' : '#d8d6df'}"/>
    `).join("")}
    <polygon points="24,132 108,42 134,132" fill="#a81c1c" stroke="#ff6659" stroke-width="2"/>
    <polygon points="186,132 212,42 296,132" fill="#143fa3" stroke="#5ea4ff" stroke-width="2"/>
    <circle cx="160" cy="82" r="22" fill="#64d8ff" fill-opacity="0.25" stroke="#64d8ff" stroke-width="4"/>
    <text x="14" y="28" fill="#64d8ff" font-family="Arial" font-weight="bold" font-size="13">16 BIOMAS · TELEPORTES</text>
  `),
  bhop_hyperion: () => wrapSvg("#100b24", "#3b276e", "#ffd166", `
    <circle cx="44" cy="30" r="1.5" fill="#fff"/><circle cx="272" cy="34" r="1.5" fill="#fff"/>
    <rect x="34" y="128" width="64" height="14" fill="#1d2b44" stroke="#5ef2df" stroke-width="2.5"/>
    <rect x="116" y="110" width="60" height="14" fill="#2c1d4d" stroke="#ff4fd8" stroke-width="2.5"/>
    <rect x="196" y="92" width="56" height="14" fill="#17382e" stroke="#52f7b8" stroke-width="2.5"/>
    <rect x="128" y="68" width="68" height="12" fill="#3b2c12" stroke="#ffd166" stroke-width="2.5"/>
    <circle cx="162" cy="48" r="18" fill="#ffd166" fill-opacity="0.25" stroke="#ffd166" stroke-width="3.5"/>
    <text x="14" y="28" fill="#ffd166" font-family="Arial" font-weight="bold" font-size="13">16 BIOMAS · ROTAS DUPLAS</text>
  `),
  surf_mesa_chill: () => wrapSvg("#3b4d70", "#e69c6e", "#ffa63d", `
    <polygon points="0,150 42,60 94,150" fill="#8f422b"/>
    <polygon points="226,150 278,60 320,150" fill="#8f422b"/>
    <path d="M58,150 A102,78 0 0,1 262,150" fill="none" stroke="#a64e33" stroke-width="14"/>
    <polygon points="50,158 124,78 152,158" fill="#c46b29" stroke="#ffa63d" stroke-width="2"/>
    <polygon points="168,158 196,78 270,158" fill="#1f4d7a" stroke="#64d8ff" stroke-width="2"/>
    <circle cx="160" cy="48" r="16" fill="#ffd488"/>
  `),
  bhop_forest_chill: () => wrapSvg("#2b6ba3", "#cfe8d5", "#82e874", `
    <polygon points="-10,145 55,48 135,145" fill="#3a6b35"/>
    <polygon points="185,145 265,44 330,145" fill="#325e2e"/>
    <rect x="0" y="132" width="320" height="48" fill="#1e5c8a"/>
    <path d="M96,132 A64,54 0 0,1 224,132" fill="none" stroke="#556066" stroke-width="18"/>
    <rect x="116" y="114" width="88" height="14" fill="#c86d28" stroke="#ffa63d" stroke-width="2"/>
    <rect x="128" y="94" width="64" height="11" fill="#b55e20" stroke="#82e874" stroke-width="2"/>
    <rect x="138" y="76" width="44" height="9" fill="#c86d28" stroke="#82e874" stroke-width="1.5"/>
  `),
};

export const MAP_PREVIEW_IDS = Object.freeze(Object.keys(PREVIEWS));

export function getMapPreviewUrl(mapId) {
  if (cache.has(mapId)) return cache.get(mapId);
  const fn = PREVIEWS[mapId] || PREVIEWS.skybreak;
  const svg = fn().replace(/\s+/g, " ").trim();
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  cache.set(mapId, url);
  return url;
}
