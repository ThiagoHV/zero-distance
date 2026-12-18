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

function tryBuyWeapon(bot, weaponId, money, slot) {
  const spec = WEAPONS[weaponId];
  if (!spec || money < spec.price) return money;
  if (slot === 1) bot.primary = weaponId;
  else bot.pistol = weaponId;
  return money - spec.price;
}

function pickFromAffordable(candidates, money) {
  const affordable = candidates.filter((id) => WEAPONS[id] && money >= WEAPONS[id].price);
  if (!affordable.length) return null;
  return affordable[Math.floor(Math.random() * affordable.length)];
}

export function buyForBot(bot, team, roundNum, rules, teammates = []) {
  const isPistolRound = roundNum === 1 || (rules?.mr12 && roundNum === (rules.halfRounds || 12) + 1);
  const freeArmor = !!rules?.freeArmor;
  let money = bot.money ?? (rules?.startMoney || 800);
  const persona = bot.persona || "entry";
  const personality = bot.personality || "MOBILE";

  if (freeArmor) {
    bot.armor = 100;
    bot.helmet = true;
    if (team === "ct") bot.hasDefuseKit = true;
  }

  // Pistol round: varied individual setups (kevlar, upgraded pistol, kit, or utility)
  if (isPistolRound) {
    bot.primary = null;
    bot.pistol = defaultPistolForTeam(team);
    const roll = Math.random();
    if (persona === "support" && team === "ct" && !bot.hasDefuseKit && money >= 400) {
      bot.hasDefuseKit = true;
      money -= 400;
      if (money >= 300) {
        bot.grenades = bot.grenades || [];
        if (addGrenade(bot.grenades, "smokegrenade")) money -= 300;
      }
    } else if ((persona === "lurker" || personality === "SHARPSHOOTER") && money >= 700 && roll < 0.35) {
      money = tryBuyWeapon(bot, "deagle", money, 2);
    } else if ((persona === "entry" || personality === "AGGRESSIVE") && money >= 500 && roll < 0.45) {
      money = tryBuyWeapon(bot, team === "t" ? "tec9" : "fiveseven", money, 2);
      if (money >= 200) {
        bot.grenades = bot.grenades || [];
        if (addGrenade(bot.grenades, "flashbang")) money -= 200;
      }
    } else if (!freeArmor && money >= 650 && roll < 0.78) {
      bot.armor = 100;
      money -= 650;
    } else if (money >= 300) {
      money = tryBuyWeapon(bot, "p250", money, 2);
      if (money >= 200) {
        bot.grenades = bot.grenades || [];
        if (addGrenade(bot.grenades, "flashbang")) money -= 200;
      }
    }
    bot.money = money;
    return;
  }

  // Decide eco vs force vs full buy per individual bot
  const hasPrimary = !!bot.primary && WEAPONS[bot.primary]?.slot === 1;
  const canFullBuy = money >= (team === "t" ? 3700 : 4100);
  const forceBuy = money >= 1850 && !hasPrimary && Math.random() < 0.62;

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

  if (team === "ct" && !bot.hasDefuseKit && money >= 400 && (persona === "support" || persona === "anchor" || canFullBuy || Math.random() < 0.45)) {
    bot.hasDefuseKit = true;
    money -= 400;
  }

  if (!hasPrimary) {
    const awpCount = teammates.filter((t) => t !== bot && t.primary === "awp").length;
    const ssgCount = teammates.filter((t) => t !== bot && t.primary === "ssg08").length;
    const wantsSniper = personality === "SHARPSHOOTER" || persona === "anchor" || bot.index % 5 === 4;

    if (wantsSniper && awpCount < 1 && money >= 4750 && Math.random() < 0.78) {
      money = tryBuyWeapon(bot, "awp", money, 1);
    } else if (wantsSniper && ssgCount < 1 && !canFullBuy && (forceBuy || money >= 1700) && Math.random() < 0.65) {
      money = tryBuyWeapon(bot, "ssg08", money, 1);
    } else if (canFullBuy) {
      let pool;
      if (team === "t") {
        if (persona === "entry" || personality === "AGGRESSIVE") pool = ["ak47", "ak47", "p90", "xm1014"];
        else if (persona === "lurker" || personality === "FLANKER") pool = ["ak47", "sg556", "sg556", "mac10"];
        else if (persona === "support" || personality === "CAUTIOUS") pool = ["ak47", "sg556", "galilar"];
        else pool = ["ak47", "ak47", "sg556", "p90"];
      } else {
        if (persona === "entry" || personality === "AGGRESSIVE") pool = ["m4a4", "m4a4", "p90", "xm1014"];
        else if (persona === "lurker" || personality === "FLANKER") pool = ["m4a1s", "m4a1s", "mp5sd", "aug"];
        else if (persona === "support" || personality === "CAUTIOUS") pool = ["m4a1s", "aug", "aug", "m4a4"];
        else pool = ["m4a4", "m4a1s", "aug", "famas"];
      }
      const chosen = pickFromAffordable(pool, money);
      if (chosen) money = tryBuyWeapon(bot, chosen, money, 1);
    } else if (forceBuy) {
      let pool;
      if (team === "t") {
        pool = persona === "entry"
          ? ["mac10", "p90", "nova", "galilar"]
          : persona === "lurker"
            ? ["ump45", "mac10", "ssg08", "galilar"]
            : ["galilar", "ump45", "mac10", "nova"];
      } else {
        pool = persona === "entry"
          ? ["mp9", "p90", "nova", "famas"]
          : persona === "lurker"
            ? ["mp5sd", "ump45", "ssg08", "famas"]
            : ["famas", "mp9", "ump45", "nova"];
      }
      const chosen = pickFromAffordable(pool, money);
      if (chosen) money = tryBuyWeapon(bot, chosen, money, 1);
    } else if (money >= 1900 && Math.random() < 0.45) {
      // Eco round hero pistol (Deagle / Tec-9 / Five-SeveN / P250)
      const ecoPool = team === "t" ? ["deagle", "tec9", "p250"] : ["deagle", "fiveseven", "p250"];
      const chosen = pickFromAffordable(ecoPool, money);
      if (chosen) money = tryBuyWeapon(bot, chosen, money, 2);
    }
  }

  // Sidearm upgrade if rich
  if (money >= 4200 && bot.pistol === defaultPistolForTeam(team) && Math.random() < 0.35) {
    const pistolPick = pickFromAffordable(team === "t" ? ["deagle", "tec9", "p250"] : ["deagle", "fiveseven", "p250"], money);
    if (pistolPick) money = tryBuyWeapon(bot, pistolPick, money, 2);
  }

  if (!bot.grenades) bot.grenades = [];
  const mollyId = team === "t" ? "molotov" : "incendiary";
  if (money >= 300 && countTotalGrenades(bot.grenades) < 2 && Math.random() < (persona === "support" ? 0.85 : 0.6)) {
    if (addGrenade(bot.grenades, "smokegrenade")) money -= 300;
  }
  if (money >= 200 && countTotalGrenades(bot.grenades) < 3 && Math.random() < (persona === "entry" ? 0.8 : 0.55)) {
    if (addGrenade(bot.grenades, "flashbang")) money -= 200;
  }
  if (money >= (SC_UTILITY_CATALOG[mollyId]?.price || 600) && countTotalGrenades(bot.grenades) < 3 && Math.random() < 0.42) {
    if (addGrenade(bot.grenades, mollyId)) money -= (SC_UTILITY_CATALOG[mollyId]?.price || 600);
  }
  if (money >= 300 && countTotalGrenades(bot.grenades) < 4 && Math.random() < 0.45) {
    if (addGrenade(bot.grenades, "hegrenade")) money -= 300;
  }

  bot.money = money;
}
