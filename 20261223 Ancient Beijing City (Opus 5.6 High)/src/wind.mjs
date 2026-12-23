// One gust curve drives everything: snow, robe, smoke and the sound of the wind. t in seconds, result about 0.35 to 1.25.
export function gust(t) {
  const bump = (c, w, a) => a * Math.exp(-(((t - c) / w) ** 2));
  return .52 + .07 * Math.sin(t * 1.13 + .6) + .05 * Math.sin(t * 2.41 + 2.1) + bump(1.5, .75, .42) + bump(4.7, 1.0, .66) + bump(8.1, .8, .5) - bump(3.0, .6, .14) - bump(6.5, .7, .2);
}
// Distance the wind has travelled by time t (integral of gust), so that moving things never jump when the wind changes.
const STEP = 1 / 240, table = [0]; for (let i = 0; i < 240 * 40; i++) table.push(table[i] + gust(-20 + (i + .5) * STEP) * STEP);
export function travel(t) { const x = (t + 20) / STEP, i = Math.max(0, Math.min(table.length - 2, Math.floor(x))); return table[i] + (table[i + 1] - table[i]) * (x - i) - table[20 * 240]; }
