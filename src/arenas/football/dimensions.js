// NFL-style field sizes in yards (NFL rulebook, Rule 1; see the builder doc table).
// Coordinates: x runs along the field (0 = midfield, goal lines at +/-50),
// z runs across (sidelines at +/- halfWidth), y is up.
const FT = 1 / 3;
const IN = 1 / 36;

export const FIELD = {
  playLength: 100,
  width: 160 * FT,                 // 53.33 yd
  endZoneDepth: 10,
  borderWidth: 6 * FT,             // white border outside sidelines and end lines
  goalLineWidth: 8 * IN,
  yardLineWidth: 4 * IN,
  yardLineEvery: 5,
  minDrawWidth: 6 * IN,            // lines may be drawn up to 6 in so they read on a phone
  hash: {
    every: 1,
    length: 2 * FT,
    width: 4 * IN,
    fromSideline: 70 * FT + 9 * IN, // 23.58 yd
    apart: 18 * FT + 6 * IN,        // 6.17 yd
  },
  sidelineTick: { length: 2 * FT, width: 4 * IN, gap: 4 * IN },
  numbers: { height: 6 * FT, width: 4 * FT, bottomFromSideline: 12, every: 10 },
  goalPost: { crossbarHeight: 10 * FT, uprightsApart: 18 * FT + 6 * IN, uprightAbove: 35 * FT, offset: 2 * FT },
};

export const halfWidth = FIELD.width / 2;
export const goalX = FIELD.playLength / 2;               // 50
export const endLineX = goalX + FIELD.endZoneDepth;      // 60
