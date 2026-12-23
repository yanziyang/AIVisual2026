// Scale bar, ruler, captions and controls. Nothing here decides the scale: it is read from the camera of the drawn frame.
const UNITS = [[1, 'm'], [1e-2, 'cm'], [1e-3, 'mm'], [1e-6, 'µm'], [1e-9, 'nm'], [1e-12, 'pm']];
const num = x => { const s = x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(x % 1 > .05 ? 1 : 0) : x.toPrecision(2); return s.includes('.') ? s.replace(/\.?0+$/, '') : s; };
function sizeText(m) { for (const [u, n] of UNITS) if (m >= u * .9999) return num(m / u) + ' ' + n; return num(m / 1e-12) + ' pm'; }
// the longest round length (1, 2 or 5 times a power of ten) that fits
function barFor(mpp, maxPx) { const m = mpp * maxPx, p = 10 ** Math.floor(Math.log10(m)), k = m / p, v = (k >= 5 ? 5 : k >= 2 ? 2 : 1) * p; return { metres: v, px: v / mpp, text: sizeText(v) }; }
const STOPS = [
  [2.48, 'Redwood forest', 'Coast redwoods, the tallest trees on Earth. Old ones stand 60 to 100 m high.'],
  [1.25, 'A fallen trunk', 'One giant has come down and been sawn through. Its bark is 18 cm thick.'],
  [.25, 'The sawn end', '2.9 m of wood across. A strip has been planed smooth to count the rings.'],
  [-1.15, 'Growth rings', 'Pale spring wood, then dark summer wood: one ring is one year, here about 1 mm.'],
  [-2.75, 'Wood cells', 'Tracheids, the dead hollow tubes that carried water up the tree. About 55 µm wide.'],
  [-4.15, 'Shared walls', 'Round pits in the side walls let water pass from tube to tube.'],
  [-4.88, 'One cell wall', 'Built in layers. The thick one, S2, carries the load of the tree.'],
  [-6.35, 'Cellulose bundles', 'The S2 layer from the end: bundles about 28 nm wide, in a filler of lignin and other sugars.'],
  [-7.55, 'Microfibrils', 'Each rod is 24 cellulose chains packed as a crystal, about 3 nm thick.'],
  [-8.35, 'Cellulose chains', 'One chain is shown brighter: glucose rings joined end to end, each 0.52 nm long.'],
  [-9.0, 'A carbon atom', 'Carbon grey, oxygen red, hydrogen white. The bond between two carbons is 0.15 nm long.'],
];
const UI = (() => {
  const $ = id => document.getElementById(id), bar = $('bar'), barT = $('barT'), wide = $('wide'), name = $('name'), text = $('text'), note = $('note'), knob = $('knob'), track = $('track'), ticks = $('ticks');
  const pos = L => (L_START - L) / (L_START - L_END) * 100; let shown = -1, last = null;
  for (let e = 2; e >= -9; e--) { const d = document.createElement('i'); d.style.left = pos(e) + '%'; const u = { 2: '100 m', 0: '1 m', '-2': '1 cm', '-3': '1 mm', '-6': '1 µm', '-9': '1 nm' }[e]; if (u) { d.className = 'big'; d.innerHTML = `<b>${u}</b>`; } ticks.append(d); }
  return { pos, track,
    frame(cam, w, h, L) {
      const mpp = metresPerPixel(cam, h), b = barFor(mpp, Math.min(320, w * .42)); last = { ...b, mpp, width: mpp * w };
      bar.style.width = b.px.toFixed(2) + 'px'; if (barT.textContent !== b.text) barT.textContent = b.text; const far = smooth(.75, 1.05, L), t = 'picture ' + sizeText(mpp * w) + ' wide' + (far > .5 ? ', true at the ring mark' : '');
      const k = h / 2 / TAN, z = -V.dot(cam.dir, cam.f); $('mark').style.opacity = far * .9; if (far) $('mark').style.transform = `translate(${w / 2 - V.dot(cam.dir, cam.r) / z * k}px,${h / 2 + V.dot(cam.dir, cam.u) / z * k}px)`; if (wide.textContent !== t) wide.textContent = t;
      knob.style.left = pos(L) + '%'; $('done').style.width = pos(L) + '%'; track.setAttribute('aria-valuetext', b.text);
      let i = 0; while (i < STOPS.length - 1 && L <= STOPS[i + 1][0]) i++;
      if (i !== shown) { shown = i; const c = $('cap'); c.classList.remove('in'); void c.offsetWidth; name.textContent = STOPS[i][1]; text.textContent = STOPS[i][2]; c.classList.add('in'); }
      note.classList.toggle('on', L < -6.35);
    },
    get last() { return last; }, play(on, dir) { $('play').innerHTML = on ? '<svg viewBox="0 0 24 24"><path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg>'; $('play').title = on ? 'Pause (Space)' : 'Play (Space)'; $('play').setAttribute('aria-label', on ? 'Pause' : 'Play'); $('rev').classList.toggle('on', dir < 0); $('rev').setAttribute('aria-pressed', dir < 0); },
    speed(s) { $('spd').textContent = s + '×'; }, fps(t) { $('fps').textContent = t; } };
})();
