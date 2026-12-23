// Crows startled off the roofs. Their flight is simulated once at load, then each frame draws flat 2D silhouettes on a canvas.
import { gust } from './wind.mjs';
export function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const SUB = 4, RATE = 60 * SUB;

// groups: { n, size:[min,max] wingspan px, launch:[from,to] s, perch:()=>[x,y], goal:[x,y], spread, speed (wingspans per second) }
export function flock(groups, seconds, seed = 5) {
  const r = rng(seed), birds = [];
  for (const g of groups) for (let i = 0; i < g.n; i++) {
    const s = g.size[0] + (g.size[1] - g.size[0]) * r() ** 1.6, [x, y] = g.perch(r);
    birds.push({ g, s, x, y, vx: 0, vy: 0, t0: g.launch[0] + (g.launch[1] - g.launch[0]) * r() ** 1.3, ph: r() * 6.28, hz: 4.1 + r() * 1.3, turn: r() < .5 ? -1 : 1, a: r() * 6.28, k: .8 + r() * .4, ox: (r() - .5) * g.spread, oy: (r() - .5) * g.spread * .5, face: r() < .7 ? -1 : 1, glide: 0, track: [] });
  }
  for (let i = 0; i <= seconds * RATE + SUB; i++) {
    const t = i / RATE, w = gust(t);
    for (const b of birds) {
      const u = t - b.t0, sp = b.g.speed * b.s * b.k;
      if (u > 0 || b.g.flying) {
        const early = b.g.flying ? 0 : Math.exp(-u * 1.5), gx = b.g.goal[0] + b.ox + Math.sin(t * .5 + b.a) * b.g.spread * .3, gy = b.g.goal[1] + b.oy + Math.cos(t * .43 + b.a) * b.g.spread * .18;
        let dx = gx - b.x, dy = gy - b.y; const L = Math.hypot(dx, dy) + 1, near = Math.min(1, L / (b.g.spread * .6 + 1));
        // climb hard at first, then head for the flock's circling point; the wind keeps pushing to the right
        let tx = dx / L * near - dy / L * b.turn * (1.15 - near) + Math.sin(t * 1.9 + b.a * 3) * .35 + w * .28, ty = dy / L * near + dx / L * b.turn * (1.15 - near) * .5 + Math.cos(t * 2.3 + b.a * 5) * .22 - early * 1.5;
        for (const o of birds) if (o !== b && o.g === b.g) { const ex = b.x - o.x, ey = b.y - o.y, q = ex * ex + ey * ey, R = b.s * 1.7; if (q < R * R && q > .01) { tx += ex / q * R * .55; ty += ey / q * R * .55; } }
        const M = Math.hypot(tx, ty) + 1e-6, v = sp * (.55 + .45 * (1 - early)), lag = 1.7 / RATE;
        b.vx += (tx / M * v - b.vx) * lag * (1 + early * 3); b.vy += (ty / M * v * .8 - b.vy) * lag * (1 + early * 4); b.x += b.vx / RATE; b.y += b.vy / RATE;
        const rest = Math.max(0, Math.sin(t * .9 + b.a * 7) - .55) * 2 * (1 - early); b.glide += (Math.min(1, rest) - b.glide) * .02; b.ph += 6.2832 * b.hz * (1 + early * .5) * (1 - .85 * b.glide) / RATE;
      }
      b.track.push(b.x, b.y, b.vx, b.vy, b.ph, b.glide, u > 0 || b.g.flying ? Math.min(1, Math.max(b.g.flying ? 1 : 0, u * 5)) : 0);
    }
  }
  return birds;
}

function wing(c, side, flap, fold, sx, cy) {
  // one wing as a flat shape: sx foreshortens it sideways, flap lifts or drops the tip
  const L = .5 * sx * (1 - fold * .25), up = -(flap > 0 ? flap * .40 : flap * .20), k = side;
  const root = [0, 0], elbow = [k * L * .42, up * .42 - .035], tip = [k * L, up];
  c.moveTo(root[0] - .02, -.045);
  c.quadraticCurveTo(elbow[0], elbow[1] - .07, tip[0], tip[1]);
  for (let i = 1; i <= 4; i++) { const f = 1 - i * .085, y = up * f * f * .98 + .035 + i * .026 * cy; c.lineTo(k * L * (f + .03), y - .012); c.lineTo(k * L * (f + .005), y + .022 * cy); } // finger feathers
  c.quadraticCurveTo(elbow[0] * .9, elbow[1] + .17 * cy, 0, .075);
  c.closePath();
}
export function draw(c, birds, frame) {
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, 1920, 1080); c.globalCompositeOperation = 'lighter'; c.fillStyle = `rgba(255,255,255,${1 / SUB})`;
  for (let j = 0; j < SUB; j++) for (const b of birds) {
    const i = (frame * SUB + j) * 7, T = b.track, x = T[i], y = T[i + 1], vx = T[i + 2], vy = T[i + 3], ph = T[i + 4], gl = T[i + 5], air = T[i + 6], s = b.s;
    if (x < -90 || x > 2010 || y < -90 || y > 1100) continue;
    c.setTransform(s, 0, 0, s, x, y); c.beginPath();
    if (air < .5) { const f = b.face; c.ellipse(0, -.10, .075, .13, f * .5, 0, 6.3); c.moveTo(f * .13, -.23); c.arc(f * .075, -.23, .055, 0, 6.3); c.moveTo(f * .12, -.25); c.lineTo(f * .19, -.215); c.lineTo(f * .11, -.2); c.moveTo(-f * .04, -.05); c.lineTo(-f * .2, .08); c.lineTo(-f * .12, .1); c.fill(); continue; }
    const v = Math.hypot(vx, vy) + 1e-3, across = Math.min(1, Math.abs(vx) / v), d = vx < 0 ? -1 : 1, flap = Math.sin(ph) * (1 - gl) + .22 * gl + .12, fold = Math.max(0, -Math.cos(ph)) * (1 - gl);
    const tilt = Math.max(-.6, Math.min(.6, vy / v)) * .8, sx = 1 - .42 * across;
    c.rotate(d * tilt);
    const lb = .10 + .13 * across;                                   // body length seen from the side or from behind
    c.ellipse(0, .01, lb, .052, 0, 0, 6.3); c.moveTo(d * (lb + .055), -.012); c.arc(d * (lb * .95), -.012, .05, 0, 6.3); c.moveTo(d * (lb + .02), -.035); c.lineTo(d * (lb + .11), .004); c.lineTo(d * (lb + .02), .02);
    c.moveTo(-d * lb * .6, -.03); c.lineTo(-d * (lb + .17 * across + .02), -.035); c.lineTo(-d * (lb + .19 * across + .02), .055); c.lineTo(-d * lb * .6, .05); c.fill();
    c.beginPath(); wing(c, 1, flap * (d > 0 ? .92 : 1), fold, sx, .8 + .5 * across); c.fill(); c.beginPath(); wing(c, -1, flap * (d > 0 ? 1 : .92), fold, sx, .8 + .5 * across); c.fill();
  }
}
