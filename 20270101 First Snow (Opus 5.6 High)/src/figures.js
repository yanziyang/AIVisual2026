// Pictures for "How it was made.html". Loaded by src/figures.mjs, not part of the live page.
window.fig = async (w, h, n, s = {}, o = {}) => { const keep = JSON.parse(JSON.stringify(S)); Object.assign(S, s); gl.canvas.width = w; gl.canvas.height = h; await still(w, h, n, o); const u = gl.canvas.toDataURL('image/jpeg', .9); Object.assign(S, keep); return u; };
