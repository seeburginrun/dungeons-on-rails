// The light outside, by this device's own clock and the season. Used to tint outdoor maps when the Dungeon Master turns it on.
// shortcut: assumes the latitude of Britain, or of Sydney when the clocks change the other way round; ask for a place if families far north or south use it.
const NIGHT = [12, 18, 52, 0.46], DUSK = [96, 52, 112, 0.32], GOLD = [255, 140, 60, 0.2], DAY = [255, 220, 170, 0];
/** When the sun comes up and goes down, in hours on the clock. */
export function sunTimes(date) {
  const off = (month) => -new Date(date.getFullYear(), month, 1).getTimezoneOffset(), south = off(0) > off(6), summer = -date.getTimezoneOffset() > Math.min(off(0), off(6)) ? 1 : 0;
  const day = (date - new Date(date.getFullYear(), 0, 0)) / 864e5, tilt = -0.409 * Math.cos((2 * Math.PI * (day + 10)) / 365), half = (12 / Math.PI) * Math.acos(-Math.tan(south ? -0.59 : 0.92) * Math.tan(tilt));
  return { up: 12 + summer - half, down: 12 + summer + half };
}
/** The colour over the map now, as [red, green, blue, how strong]. Strong at night, and nothing in the middle of the day. */
export function skyTint(date) {
  const h = date.getHours() + date.getMinutes() / 60, { up, down } = sunTimes(date);
  const keys = [[up - 1.2, NIGHT], [up - 0.4, DUSK], [up + 0.4, GOLD], [up + 1.8, DAY], [down - 1.8, DAY], [down - 0.4, GOLD], [down + 0.4, DUSK], [down + 1.2, NIGHT]];
  if (h <= keys[0][0] || h >= keys.at(-1)[0]) return NIGHT;
  const i = keys.findIndex(([at]) => at > h), [a, from] = keys[i - 1], [b, to] = keys[i], k = (h - a) / (b - a);
  return from.map((v, n) => v + (to[n] - v) * k);
}
