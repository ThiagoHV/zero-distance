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
  const fn = PREVIEWS[mapId] || PREVIEWS.skybreak;
  const svg = fn().replace(/\s+/g, " ").trim();
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  cache.set(mapId, url);
  return url;
}
