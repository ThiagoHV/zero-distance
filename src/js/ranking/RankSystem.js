const ranks = [
  "BRONZE",
  "SILVER",
  "GOLD",
  "PLATINUM",
  "DIAMOND",
  "MASTER",
  "ELITE",
  "APEX",
];
export function rank(mmr) {
  const tier = Math.min(7, Math.floor(mmr / 400));
  return (
    ranks[tier] +
    (tier < 5
      ? " " + ["III", "II", "I"][Math.min(2, Math.floor((mmr % 400) / 134))]
      : "")
  );
}
export function ratingChange(mmr, lobby, win, kills, deaths, margin) {
  const expected = 1 / (1 + 10 ** ((lobby - mmr) / 400));
  return Math.round(
    38 * ((win ? 1 : 0) - expected) +
      Math.max(-8, Math.min(8, (kills - deaths) * 0.65 + margin * 0.2)),
  );
}
export function competitiveDifficulty(mmr) {
  return Math.min(5, Math.floor(mmr / 520));
}
