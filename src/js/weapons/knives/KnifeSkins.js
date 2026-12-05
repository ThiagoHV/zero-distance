// Cosmetic catalog only: no combat values belong here.
const skin = (name, rarity, colors, pattern='brushed', grip='#20242a', accent='#89969f', roughness=.32) => ({name,rarity,colors,pattern,grip,accent,roughness});
export const KNIFE_SKINS = {
 karambit: {
  default:skin('Default','STANDARD',['#8496a5','#d4dce0']),
  crimsonFade:skin('Crimson Fade','EPIC',['#e83132','#d81972','#6527bd'],'fade'),
  obsidian:skin('Obsidian','RARE',['#171b24','#373d4c'],'brushed','#15171d','#657080',.29),
  neonSmoke:skin('Neon Smoke','LEGENDARY',['#191225','#75206e','#f037b3'],'smoke','#17141e','#d64cbd'),
  arcticEdge:skin('Arctic Edge','RARE',['#8abbd6','#e0f4fa'],'brushed','#243849','#a7dcf3')
 },
 butterfly: {
  default:skin('Default','STANDARD',['#87949e','#d1dadb'],'brushed','#273337','#96a9b0'),
  goldenLegacy:skin('Golden Legacy','LEGENDARY',['#98601e','#f3cf64','#ad7d24'],'ornament','#38442b','#d3aa59'),
  emeraldMarble:skin('Emerald Marble','EPIC',['#063f32','#23997a','#bdd49b'],'marble','#142b23','#dab16a'),
  royalViolet:skin('Royal Violet','EPIC',['#382956','#9763c8'],'marble','#201b2a','#b1a0d2'),
  blackout:skin('Blackout','RARE',['#1b2027','#46535c'],'brushed','#151a20','#69747e',.44)
 },
 tanto: {
  default:skin('Default','STANDARD',['#839399','#ccd6d9'],'brushed','#303b32','#738176'),
  caseSpectrum:skin('Case Spectrum','EPIC',['#325db2','#d8bd59','#bd5947','#7454a2'],'spectrum','#414531','#7e8876'),
  nightOps:skin('Night Ops','RARE',['#161b22','#38414b'],'brushed','#211e2b','#595b70',.48),
  desertSteel:skin('Desert Steel','RARE',['#9b9b8e','#d9d2b8'],'brushed','#746e4c','#a49a75',.42),
  prismEdge:skin('Prism Edge','LEGENDARY',['#44c8c9','#6f55c6','#ce64aa','#ebc176'],'fade','#20232c','#acb5db',.24)
 },
 tactical: {
  default:skin('Default','STANDARD',['#79858d','#bbc9cd']),
  nebula:skin('Nebula','LEGENDARY',['#191728','#622270','#ed42b8'],'smoke','#181b20','#767184'),
  militaryBlack:skin('Military Black','RARE',['#20282b','#3d4946'],'brushed','#1b2420','#536359',.62),
  crimsonEnergy:skin('Crimson Energy','EPIC',['#1b191e','#751e2a','#ef434d'],'smoke','#21191c','#a84149'),
  frost:skin('Frost','RARE',['#82b9d1','#e0edf1'],'marble','#26333e','#a6ccdb')
 }
};
export function resolveKnifeSkin(type,id='default') {
 const catalog=KNIFE_SKINS[type] || KNIFE_SKINS.tactical;
 return Object.hasOwn(catalog,id) ? id : 'default';
}
