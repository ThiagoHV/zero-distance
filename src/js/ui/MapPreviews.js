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
  de_dust2: () => wrapSvg("#3b6ea5", "#e0c599", "#eab66c", `
    <polygon points="0,150 56,88 120,88 160,150" fill="#b8986b"/>
    <rect x="148" y="84" width="128" height="66" fill="#c7aa7d" stroke="#8f724d" stroke-width="1.5"/>
    <rect x="0" y="140" width="320" height="40" fill="#9c8056"/>
    <path d="M180,140 L180,96 A24,24 0 0,1 228,96 L228,140 Z" fill="#3a291a"/>
    <rect x="64" y="114" width="38" height="28" fill="#5b6e56" stroke="#eab66c" stroke-width="1.5"/>
    <text x="160" y="42" text-anchor="middle" fill="#ffe6b0" font-size="18" font-weight="900" font-family="sans-serif" letter-spacing="4">DE_DUST2</text>
    <circle cx="83" cy="128" r="7" fill="none" stroke="#ff5555" stroke-width="2.2"/>
  `),
  de_mirage: () => wrapSvg("#38699c", "#d9be9c", "#f0a35e", `
    <rect x="0" y="140" width="320" height="40" fill="#9e8264"/>
    <rect x="26" y="76" width="84" height="64" fill="#c7a987"/>
    <rect x="196" y="64" width="98" height="76" fill="#bfa17e"/>
    <rect x="122" y="112" width="60" height="28" fill="#6b442b" stroke="#f0a35e" stroke-width="1.5"/>
    <polygon points="116,140 132,124 148,124 148,140" fill="#8c7154"/>
    <text x="160" y="40" text-anchor="middle" fill="#ffd9ad" font-size="18" font-weight="900" font-family="sans-serif" letter-spacing="4">DE_MIRAGE</text>
    <circle cx="245" cy="106" r="7" fill="none" stroke="#ff5555" stroke-width="2.2"/>
  `),
  de_inferno: () => wrapSvg("#426b9c", "#d4b594", "#e86b4f", `
    <rect x="0" y="140" width="320" height="40" fill="#706256"/>
    <rect x="20" y="62" width="76" height="78" fill="#b88e6e"/>
    <rect x="218" y="68" width="82" height="72" fill="#ad8363"/>
    <rect x="148" y="42" width="24" height="98" fill="#9e7658"/>
    <polygon points="145,42 160,22 175,42" fill="#8f3b2b"/>
    <ellipse cx="160" cy="134" rx="28" ry="8" fill="#595048" stroke="#e86b4f" stroke-width="1.5"/>
    <text x="160" y="40" text-anchor="middle" fill="#ffd2c4" font-size="18" font-weight="900" font-family="sans-serif" letter-spacing="4">DE_INFERNO</text>
  `),
  de_nuke: () => wrapSvg("#2b567d", "#b5cad6", "#64d8ff", `
    <rect x="0" y="138" width="320" height="42" fill="#4f575e"/>
    <rect x="38" y="54" width="120" height="84" fill="#6f7d8a" stroke="#64d8ff" stroke-width="1.5"/>
    <rect x="196" y="34" width="78" height="104" rx="6" fill="#5d6a75" stroke="#ffd166" stroke-width="2"/>
    <rect x="196" y="76" width="78" height="8" fill="#ffd166" opacity="0.8"/>
    <rect x="64" y="100" width="44" height="38" fill="#2d4c66"/>
    <text x="160" y="38" text-anchor="middle" fill="#c9f0ff" font-size="18" font-weight="900" font-family="sans-serif" letter-spacing="4">DE_NUKE</text>
  `),
  de_vertigo: () => wrapSvg("#1e436b", "#9bc0de", "#ffd166", `
    <rect x="28" y="110" width="264" height="36" fill="#5b646e" stroke="#ffd166" stroke-width="1.5"/>
    <line x1="50" y1="110" x2="96" y2="34" stroke="#d99b26" stroke-width="6"/>
    <line x1="96" y1="34" x2="250" y2="48" stroke="#d99b26" stroke-width="4"/>
    <line x1="210" y1="44" x2="210" y2="108" stroke="#222" stroke-width="2"/>
    <rect x="190" y="102" width="40" height="16" fill="#d94e34"/>
    <text x="160" y="36" text-anchor="middle" fill="#fff0ba" font-size="18" font-weight="900" font-family="sans-serif" letter-spacing="4">DE_VERTIGO</text>
  `),
  de_cache: () => wrapSvg("#36546e", "#b5c2bd", "#8ee06c", `
    <rect x="0" y="138" width="320" height="42" fill="#5d635b"/>
    <rect x="34" y="68" width="110" height="70" fill="#4f594d" stroke="#8ee06c" stroke-width="1.5"/>
    <rect x="176" y="84" width="96" height="54" fill="#3b473a" stroke="#b0f092" stroke-width="1.5"/>
    <rect x="128" y="108" width="44" height="30" fill="#2d593e"/>
    <polygon points="224,96 232,110 216,110" fill="#ffd166"/>
    <text x="160" y="40" text-anchor="middle" fill="#d6ffbf" font-size="18" font-weight="900" font-family="sans-serif" letter-spacing="4">DE_CACHE</text>
  `),
  surf_kitsune: () => wrapSvg("#050712", "#161233", "#ff4fd8", `
    <line x1="0" y1="145" x2="320" y2="145" stroke="#ff3b5c" stroke-width="2" opacity="0.5"/>
    <polygon points="18,156 112,56 140,156" fill="#171429" stroke="#ff3b5c" stroke-width="3"/>
    <polygon points="180,156 208,56 302,156" fill="#171429" stroke="#00e5ff" stroke-width="3"/>
    <polygon points="94,162 160,84 226,162" fill="#1b1433" stroke="#ff4fd8" stroke-width="2.5"/>
    <rect x="132" y="34" width="56" height="36" fill="none" stroke="#39ff7a" stroke-width="2.5"/>
  `),
  surf_rookie: () => wrapSvg("#1d4575", "#9ec5e6", "#64d8ff", `
    <polygon points="10,154 96,48 134,154" fill="#2c4969" stroke="#64d8ff" stroke-width="2.5"/>
    <polygon points="186,154 224,48 310,154" fill="#26405c" stroke="#ffd166" stroke-width="2.5"/>
    <path d="M120,154 Q160,64 200,154" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.65"/>
    <circle cx="160" cy="64" r="20" fill="#64d8ff" fill-opacity="0.22" stroke="#64d8ff" stroke-width="3"/>
  `),
  surf_beginner2: () => wrapSvg("#0b1829", "#375e80", "#52f7b8", `
    <polygon points="28,158 118,52 146,158" fill="#173042" stroke="#52f7b8" stroke-width="2.5"/>
    <polygon points="174,158 202,52 292,158" fill="#173042" stroke="#5ef2df" stroke-width="2.5"/>
    <rect x="136" y="42" width="48" height="48" rx="24" fill="#52f7b8" fill-opacity="0.2" stroke="#52f7b8" stroke-width="3"/>
  `),
  surf_life_of_duck: () => wrapSvg("#2b6da8", "#d4ecf7", "#ffd166", `
    <rect x="0" y="136" width="320" height="44" fill="#2c7344"/>
    <rect x="0" y="152" width="320" height="28" fill="#1f6ca6"/>
    <polygon points="36,144 116,66 146,144" fill="#b87333" stroke="#ffd166" stroke-width="2.5"/>
    <polygon points="174,144 204,66 284,144" fill="#c9853e" stroke="#ffd166" stroke-width="2.5"/>
    <circle cx="268" cy="44" r="16" fill="#ffe680"/>
  `),
  bhop_eazy: () => wrapSvg("#0f1c2e", "#3d628c", "#5ea4ff", `
    <rect x="28" y="128" width="58" height="16" fill="#1e498a" stroke="#5ea4ff" stroke-width="2.5"/>
    <rect x="104" y="108" width="58" height="16" fill="#1a5c4a" stroke="#52f7b8" stroke-width="2.5"/>
    <rect x="180" y="88" width="58" height="16" fill="#7a3228" stroke="#ff7854" stroke-width="2.5"/>
    <rect x="242" y="68" width="52" height="16" fill="#5c4716" stroke="#ffd166" stroke-width="2.5"/>
  `),
  bhop_badges: () => wrapSvg("#0e0a21", "#402d6e", "#b88cff", `
    <rect x="26" y="132" width="52" height="14" fill="#22193d" stroke="#b88cff" stroke-width="2.5"/>
    <rect x="96" y="114" width="52" height="14" fill="#1a2c4a" stroke="#64d8ff" stroke-width="2.5"/>
    <rect x="166" y="96" width="52" height="14" fill="#3b1b47" stroke="#ff4fd8" stroke-width="2.5"/>
    <rect x="236" y="76" width="56" height="14" fill="#1b3b36" stroke="#52f7b8" stroke-width="2.5"/>
    <circle cx="160" cy="52" r="18" fill="#b88cff" fill-opacity="0.22" stroke="#b88cff" stroke-width="3"/>
  `),
  bhop_badges_mini: () => wrapSvg("#050a17", "#18335c", "#5ef2df", `
    <rect x="36" y="130" width="46" height="14" fill="#102942" stroke="#5ef2df" stroke-width="2.5"/>
    <rect x="102" y="110" width="46" height="14" fill="#102942" stroke="#00e5ff" stroke-width="2.5"/>
    <rect x="168" y="90" width="46" height="14" fill="#102942" stroke="#52f7b8" stroke-width="2.5"/>
    <rect x="234" y="70" width="46" height="14" fill="#102942" stroke="#dfff77" stroke-width="2.5"/>
  `),
  bhop_fury: () => wrapSvg("#170a14", "#5c2b3d", "#ff7854", `
    <rect x="24" y="134" width="60" height="14" fill="#3b1822" stroke="#ff7854" stroke-width="2.5"/>
    <rect x="104" y="112" width="60" height="14" fill="#4a1e26" stroke="#ffa63d" stroke-width="2.5"/>
    <rect x="184" y="90" width="60" height="14" fill="#3b1822" stroke="#ff4fd8" stroke-width="2.5"/>
    <rect x="248" y="68" width="50" height="14" fill="#4a2819" stroke="#ffd166" stroke-width="2.5"/>
  `),
  surf_beginner: () => wrapSvg("#143459", "#8ec4e8", "#64d8ff", `
    <polygon points="18,156 106,52 142,156" fill="#23496e" stroke="#64d8ff" stroke-width="2.5"/>
    <polygon points="178,156 214,52 302,156" fill="#1e3f5e" stroke="#dfff77" stroke-width="2.5"/>
    <circle cx="160" cy="68" r="18" fill="#64d8ff" fill-opacity="0.22" stroke="#ffffff" stroke-width="2.5"/>
  `),
  surf_vegetables: () => wrapSvg("#133622", "#6cc47a", "#7dff8e", `
    <polygon points="16,158 104,58 138,158" fill="#245735" stroke="#7dff8e" stroke-width="2.5"/>
    <polygon points="182,158 216,58 304,158" fill="#5e3a1f" stroke="#ffa63d" stroke-width="2.5"/>
    <circle cx="160" cy="70" r="20" fill="#ff5e7e" fill-opacity="0.25" stroke="#ffd166" stroke-width="3"/>
  `),
  surf_year3000: () => wrapSvg("#040814", "#153063", "#5ef2df", `
    <line x1="0" y1="146" x2="320" y2="146" stroke="#5ef2df" stroke-width="2" opacity="0.45"/>
    <polygon points="22,156 112,50 144,156" fill="#0d1e3d" stroke="#00e5ff" stroke-width="3"/>
    <polygon points="176,156 208,50 298,156" fill="#0d1e3d" stroke="#5ef2df" stroke-width="3"/>
    <circle cx="160" cy="62" r="22" fill="none" stroke="#dfff77" stroke-width="2.5"/>
  `),
  surf_intro: () => wrapSvg("#1d3e5e", "#a2cde6", "#a6e3ff", `
    <polygon points="24,156 118,58 148,156" fill="#2b5275" stroke="#a6e3ff" stroke-width="2.5"/>
    <polygon points="172,156 202,58 296,156" fill="#2b5275" stroke="#ffffff" stroke-width="2.5"/>
    <path d="M124,150 Q160,72 196,150" fill="none" stroke="#dfff77" stroke-width="2.5"/>
  `),
  bhop_eazy_v2: () => wrapSvg("#0d1d33", "#3a6ea5", "#66b3ff", `
    <rect x="24" y="130" width="56" height="15" fill="#1b4d8a" stroke="#66b3ff" stroke-width="2.5"/>
    <rect x="98" y="108" width="56" height="15" fill="#186655" stroke="#5ef2df" stroke-width="2.5"/>
    <rect x="172" y="86" width="56" height="15" fill="#7a421f" stroke="#ffd166" stroke-width="2.5"/>
    <rect x="240" y="64" width="56" height="15" fill="#4f276e" stroke="#ff78d4" stroke-width="2.5"/>
  `),
  bhop_crash_egypt: () => wrapSvg("#2b4b78", "#e3c38d", "#ffd166", `
    <polygon points="40,148 120,44 200,148" fill="#b88c4a" stroke="#ffd166" stroke-width="2"/>
    <polygon points="150,148 228,60 306,148" fill="#9c7238" stroke="#ffe49e" stroke-width="2"/>
    <rect x="44" y="124" width="50" height="14" fill="#6b4a22" stroke="#ffd166" stroke-width="2.5"/>
    <rect x="135" y="104" width="50" height="14" fill="#6b4a22" stroke="#ffd166" stroke-width="2.5"/>
    <rect x="224" y="84" width="50" height="14" fill="#6b4a22" stroke="#ffd166" stroke-width="2.5"/>
  `),
  bhop_fury_2: () => wrapSvg("#1a0817", "#6b2349", "#ff5ea8", `
    <rect x="24" y="134" width="58" height="14" fill="#451530" stroke="#ff5ea8" stroke-width="2.5"/>
    <rect x="102" y="112" width="58" height="14" fill="#521933" stroke="#ff8a5e" stroke-width="2.5"/>
    <rect x="180" y="90" width="58" height="14" fill="#3b1647" stroke="#b88cff" stroke-width="2.5"/>
    <rect x="246" y="68" width="52" height="14" fill="#4a1d35" stroke="#dfff77" stroke-width="2.5"/>
  `),
  bhop_grove: () => wrapSvg("#0e261c", "#4b9c74", "#63f5a4", `
    <rect x="26" y="132" width="54" height="14" fill="#1c4d38" stroke="#63f5a4" stroke-width="2.5"/>
    <rect x="98" y="112" width="54" height="14" fill="#215c42" stroke="#9cffc4" stroke-width="2.5"/>
    <rect x="170" y="92" width="54" height="14" fill="#1c4d38" stroke="#dfff77" stroke-width="2.5"/>
    <rect x="242" y="72" width="52" height="14" fill="#215c42" stroke="#64d8ff" stroke-width="2.5"/>
  `),
};

export const MAP_PREVIEW_IDS = Object.freeze(Object.keys(PREVIEWS));

export function getMapPreviewUrl(mapId) {
  if (cache.has(mapId)) return cache.get(mapId);
  const fn = PREVIEWS[mapId] || PREVIEWS.de_dust2;
  const svg = fn().replace(/\s+/g, " ").trim();
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  cache.set(mapId, url);
  return url;
}
