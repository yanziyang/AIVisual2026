// Handover checks, run inside the page by tools/shot.mjs:  "_x=@run tools/seams.js SEAMS()"
// SEAMS() draws the picture just before and just after every switch of technique and compares the pixels.
// SWEEP(a, b, step) plays the zoom in equal steps and lists steps whose change stands out from their neighbours.
(() => {
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), src = document.getElementById('c'), raf = () => new Promise(r => requestAnimationFrame(r));
  const grab = (w, h) => { c.width = w; c.height = h; g.drawImage(src, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; };
  const diff = (a, b) => { let s = 0, m = 0, big = 0; for (let i = 0; i < a.length; i += 4) for (let k = 0; k < 3; k++) { const d = b[i + k] - a[i + k]; s += Math.abs(d); m += d; if (Math.abs(d) > 24) big++; } const n = a.length * .75; return [+(s / n).toFixed(2), +(m / n).toFixed(2), +(100 * big / n).toFixed(2)]; };
  const still = async L => { ZOOM.state.frame = 0; await ZOOM.at(L, 12); return grab(480, 270); };
  window.SEAMS = async () => {
    const out = {}, T = { 'control -2': -2, 'control -7': -7, 'disc to square': Math.log10(.5), 'forest off': Math.log10(.45), 'shadow off': Math.log10(.05), 'saw marks off': Math.log10(2e-3), 'fibrils begin': -6.18, 'fibrils alone': -6.42, 'wall texture off': -6.6, 'atoms begin': Math.log10(41e-9), 'atoms alone': Math.log10(22e-9), 'cloud begins': -8.98 };
    for (const k in T) out[k] = diff(await still(T[k] + 2e-6), await still(T[k] - 2e-6)).join(' / '); return out;   // mean change / brightness change (of 255) / % of values changed by more than 24
  };
  window.SWEEP = async (a, b, step) => {
    const d = [], S = ZOOM.state; await ZOOM.at(a, 12); let old = grab(160, 90); for (let L = a - step; L > b; L -= step) { S.L = L; await raf(); const n = grab(160, 90); d.push([L, ...diff(old, n)]); old = n; }
    const odd = []; for (let i = 6; i < d.length - 6; i++) { const w = d.slice(i - 6, i + 7).map(x => x[1]).sort((x, y) => x - y)[6], m = d.slice(i - 6, i + 7).map(x => x[2]).sort((x, y) => x - y)[6]; if (d[i][1] > w * 1.8 + .8 || Math.abs(d[i][2] - m) > 1.2) odd.push(`${d[i][0].toFixed(3)}: ${d[i][1]} (usual ${w}), brightness ${d[i][2]} (usual ${m})`); }
    return { steps: d.length, odd };
  };
})();
