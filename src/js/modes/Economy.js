import { WEAPONS } from "../config.js";
import { SC_UTILITY_CATALOG } from "../weapons/guns/ScCsgoGunCatalog.js";

export const ECONOMY_PRICES = Object.freeze({
  kevlar: 650,
  helmet: 350, // upgrade cost if already owning vest with 100 armor
  kevlarHelmet: 1000,
  defuseKit: 400,
});

export const LOSS_BONUS_TABLE = Object.freeze([1400, 1900, 2400, 2900, 3400]);

export const BUY_MENU_CATEGORIES = Object.freeze([
  {
    id: "equip",
    title: "EQUIPAMENTO",
    items: [
      { id: "kevlar", name: "COLETE KEVLAR", price: 650, team: "both", kind: "gear" },
      { id: "kevlarHelmet", name: "COLETE + CAPACETE", price: 1000, team: "both", kind: "gear" },
      { id: "defuseKit", name: "KIT DESARME (5s)", price: 400, team: "ct", kind: "gear" },
    ],
  },
  {
    id: "pistols",
    title: "PISTOLAS",
    ids: ["glock18", "usp_silencer", "p250", "fiveseven", "tec9", "deagle"],
  },
  {
    id: "mid",
    title: "SMGS & ESCOPETAS",
    ids: ["mac10", "mp9", "mp5sd", "ump45", "p90", "nova", "xm1014"],
  },
  {
    id: "rifles",
    title: "RIFLES & SNIPERS",
    ids: ["galilar", "famas", "ak47", "m4a1s", "m4a4", "sg556", "aug", "ssg08", "awp", "g3sg1", "scar20"],
  },
  {
    id: "grenades",
    title: "GRANADAS",
    ids: ["hegrenade", "flashbang", "smokegrenade", "molotov", "incendiary"],
  },
]);

export function defaultPistolForTeam(team) {
  return team === "ct" ? "usp_silencer" : "glock18";
}

export function canTeamBuy(itemId, team) {
  if (itemId === "defuseKit") return team === "ct";
  if (itemId === "kevlar" || itemId === "kevlarHelmet" || itemId === "helmet") return true;
  if (Object.hasOwn(WEAPONS, itemId)) {
    const t = WEAPONS[itemId].team || "both";
    return t === "both" || t === team;
  }
  if (Object.hasOwn(SC_UTILITY_CATALOG, itemId)) {
    const t = SC_UTILITY_CATALOG[itemId].team || "both";
    return t === "both" || t === team;
  }
  return false;
}

export function getItemPrice(itemId, state = {}) {
  if (itemId === "kevlar") return state.armor >= 100 ? 0 : ECONOMY_PRICES.kevlar;
  if (itemId === "kevlarHelmet") {
    if (state.armor >= 100 && state.helmet) return 0;
    if (state.armor >= 100) return ECONOMY_PRICES.helmet;
    return ECONOMY_PRICES.kevlarHelmet;
  }
  if (itemId === "defuseKit") return ECONOMY_PRICES.defuseKit;
  if (Object.hasOwn(WEAPONS, itemId)) return WEAPONS[itemId].price ?? 0;
  if (Object.hasOwn(SC_UTILITY_CATALOG, itemId)) return SC_UTILITY_CATALOG[itemId].price ?? 0;
  return 0;
}

export function countTotalGrenades(grenades = []) {
  let n = 0;
  for (const g of grenades) n += g.count || 0;
  return n;
}

export function countGrenadeType(grenades = [], id) {
  const f = grenades.find((g) => g.id === id);
  return f ? f.count : 0;
}

export function addGrenade(grenades, id) {
  const cfg = SC_UTILITY_CATALOG[id];
  if (!cfg || cfg.slot !== 4) return false;
  if (countTotalGrenades(grenades) >= 4) return false;
  const maxSame = cfg.max || 1;
  const existing = grenades.find((g) => g.id === id);
  if (existing) {
    if (existing.count >= maxSame) return false;
    existing.count++;
    return true;
  }
  grenades.push({ id, count: 1 });
  return true;
}

export function consumeGrenade(grenades, id) {
  const idx = grenades.findIndex((g) => g.id === id);
  if (idx < 0) return false;
  grenades[idx].count--;
  if (grenades[idx].count <= 0) grenades.splice(idx, 1);
  return true;
}

export function getLossBonusAmount(streak = 1) {
  const idx = Math.max(0, Math.min(LOSS_BONUS_TABLE.length - 1, streak | 0));
  return LOSS_BONUS_TABLE[idx];
}

export function awardKillMoney(killer, weaponId, isCasual = false) {
  if (!killer) return 0;
  const cap = isCasual ? 10000 : 16000;
  let award = 300;
  if (weaponId === "knife") award = 1500;
  else if (WEAPONS[weaponId]) award = WEAPONS[weaponId].killAward ?? 300;
  if (isCasual) award = Math.round(award * 0.5);
  killer.money = Math.min(cap, (killer.money || 0) + award);
  return award;
}

export function buyForBot(bot, team, roundNum, rules) {
  const isPistolRound = roundNum === 1 || (rules?.mr12 && roundNum === (rules.halfRounds || 12) + 1);
  const freeArmor = !!rules?.freeArmor;
  let money = bot.money ?? (rules?.startMoney || 800);

  if (freeArmor) {
    bot.armor = 100;
    bot.helmet = true;
    if (team === "ct") bot.hasDefuseKit = true;
  }

  // Pistol round: Kevlar or upgraded pistol / defuse kit
  if (isPistolRound) {
    bot.primary = null;
    bot.pistol = defaultPistolForTeam(team);
    if (!freeArmor && money >= 650 && Math.random() < 0.72) {
      bot.armor = 100;
      money -= 650;
    } else if (money >= 400 && team === "ct" && !bot.hasDefuseKit) {
      bot.hasDefuseKit = true;
      money -= 400;
    }
    if (money >= 300 && !bot.primary && Math.random() < 0.35) {
      bot.pistol = "p250";
      money -= 300;
    }
    bot.money = money;
    return;
  }

  // Decide eco vs buy
  const hasPrimary = !!bot.primary && WEAPONS[bot.primary]?.slot === 1;
  const canFullBuy = money >= (team === "t" ? 3700 : 4100);
  const forceBuy = money >= 2150 && !hasPrimary && Math.random() < 0.55;

  if (!freeArmor && (canFullBuy || forceBuy || hasPrimary)) {
    if (bot.armor < 100 && money >= 1000) {
      bot.armor = 100;
      bot.helmet = true;
      money -= 1000;
    } else if (bot.armor < 100 && money >= 650) {
      bot.armor = 100;
      money -= 650;
    } else if (bot.armor >= 100 && !bot.helmet && money >= 350) {
      bot.helmet = true;
      money -= 350;
    }
  }

  if (team === "ct" && !bot.hasDefuseKit && money >= 400 && (canFullBuy || Math.random() < 0.45)) {
    bot.hasDefuseKit = true;
    money -= 400;
  }

  if (!hasPrimary) {
    if (team === "t") {
      if (money >= 4750 && Math.random() < 0.16) {
        bot.primary = "awp";
        money -= 4750;
      } else if (money >= 2700) {
        bot.primary = "ak47";
        money -= 2700;
      } else if (money >= 1800 && (forceBuy || canFullBuy)) {
        bot.primary = "galilar";
        money -= 1800;
      } else if (money >= 1050 && forceBuy) {
        bot.primary = "mac10";
        money -= 1050;
      }
    } else {
      if (money >= 4750 && Math.random() < 0.16) {
        bot.primary = "awp";
        money -= 4750;
      } else if (money >= 3000 && Math.random() < 0.5) {
        bot.primary = "m4a4";
        money -= 3000;
      } else if (money >= 2900) {
        bot.primary = "m4a1s";
        money -= 2900;
      } else if (money >= 2050 && (forceBuy || canFullBuy)) {
        bot.primary = "famas";
        money -= 2050;
      } else if (money >= 1250 && forceBuy) {
        bot.primary = "mp9";
        money -= 1250;
      }
    }
  }

  if (!bot.grenades) bot.grenades = [];
  if (money >= 300 && countTotalGrenades(bot.grenades) < 2 && Math.random() < 0.65) {
    if (addGrenade(bot.grenades, "smokegrenade")) money -= 300;
  }
  if (money >= 200 && countTotalGrenades(bot.grenades) < 3 && Math.random() < 0.55) {
    if (addGrenade(bot.grenades, "flashbang")) money -= 200;
  }
  if (money >= 300 && countTotalGrenades(bot.grenades) < 3 && Math.random() < 0.45) {
    if (addGrenade(bot.grenades, "hegrenade")) money -= 300;
  }

  bot.money = money;
}
