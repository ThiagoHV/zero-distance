export const MAPS = Object.freeze({
  skybreak: Object.freeze({
    id: "skybreak",
    index: "01",
    name: "SKYBREAK",
    subtitle: "CÂNION INDUSTRIAL",
    description: "Verticalidade, pontes quebradas e rotas de grapple sobre o vazio.",
    tags: ["VERTICAL", "VOID", "GRAPPLE"],
    fog: 0xa2b8b8,
    skyTop: 0x294e78,
    skyBottom: 0xd3c9ae,
    sun: 0xffd8a5,
  }),
  breakwater: Object.freeze({
    id: "breakwater",
    index: "02",
    name: "BREAKWATER",
    subtitle: "PORTO DE MARÉ",
    description: "Três rotas conectadas, rooftops, contêineres e atalhos de jump pad sobre o oceano.",
    tags: ["FAST FLOW", "JUMP PADS", "OCEAN"],
    fog: 0x7893a0,
    skyTop: 0x173d61,
    skyBottom: 0xc5b99c,
    sun: 0xffcf9a,
  }),
});

export const MAP_IDS = Object.freeze(Object.keys(MAPS));
export const MAP_VOTE_MODES = Object.freeze([
  "casual",
  "deathmatch",
  "duel",
  "competitive",
]);

export const BOT_VOTER_NAMES = Object.freeze([
  "KITE",
  "VANTA",
  "ECHO",
  "FLINT",
  "NOVA",
  "ROOK",
  "SABLE",
  "AXIS",
  "IRIS",
  "GHOST",
  "EMBER",
  "ORBIT",
  "JOLT",
  "VALE",
  "RIFT",
  "DUNE",
  "FABLE",
  "ONYX",
  "TRACE",
  "LUMEN",
]);

export const resolveMapId = (value) =>
  Object.hasOwn(MAPS, value) ? value : "skybreak";

export const usesMapVote = (mode) => MAP_VOTE_MODES.includes(mode);
