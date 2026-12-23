// On-screen text: title, build table, labels, layer cards, end card, controls. Plain HTML laid over the picture.
const el = (tag, cls, parent, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
const NS = 'http://www.w3.org/2000/svg';
class Hud {
  constructor(times) {
    this.times = times; const s = this.stage = document.getElementById('hud'); this.total = Object.values(times).reduce((a, b) => a + b.length, 0);
    this.svg = document.createElementNS(NS, 'svg'); s.appendChild(this.svg);
    this.title = el('div', 'title', s, '<h1>B-2 Spirit, from the wheels up</h1><p>A stealth bomber assembled part by part</p>');
    this.panel = el('div', 'panel', s, '<div class="ph"><b>Parts fitted</b><span class="tot">0</span></div>');
    this.rows = STAGES.map(q => { const r = el('div', 'row', this.panel, `<i style="background:${q.color}"></i><span>${q.name}</span><em>0</em><div class="tr"><div style="background:${q.color}"></div></div>`); return { id: q.id, r, n: r.querySelector('em'), bar: r.querySelector('.tr div'), T: times[q.id] || [] }; });
    this.tot = this.panel.querySelector('.tot');
    this.labels = LABELS.map(l => ({ l, e: el('div', 'lab', s, l.text), g: this.lead() }));
    this.dims = [['172 ft', new V3(0, GROUND, Z(25.9))], ['69 ft', new V3(-31.6, GROUND, Z(10.5))]].map(([t, p]) => ({ p, e: el('div', 'dim', s, t) }));
    this.cards = CARDS.map(c => ({ c, e: el('div', 'card', s, `<b style="background:${c.color}">${c.n}</b><div><strong>${c.name}</strong><span>${c.sub}</span></div>`), g: this.lead() }));
    this.end = el('div', 'end', s, '<h2>B-2 Spirit</h2><dl><dt>Wingspan</dt><dd>172 ft</dd><dt>Length</dt><dd>69 ft</dd><dt>Height</dt><dd>17 ft</dd><dt>Crew</dt><dd>2</dd><dt>Engines</dt><dd>4 × F118</dd><dt>First flight</dt><dd>17 July 1989</dd></dl><p>Dimensions: U.S. Air Force fact sheet. Interior layout is simplified and approximate.</p>');
    this.v = new V3();
  }
  lead() { const l = document.createElementNS(NS, 'line'), c = document.createElementNS(NS, 'circle'); c.setAttribute('r', 4); this.svg.append(l, c); return { l, c }; }
  setLead(g, x0, y0, x1, y1, a) { g.l.style.opacity = g.c.style.opacity = a; if (a <= 0) return; g.l.setAttribute('x1', x0); g.l.setAttribute('y1', y0); g.l.setAttribute('x2', x1); g.l.setAttribute('y2', y1); g.c.setAttribute('cx', x0); g.c.setAttribute('cy', y0); }
  // Screen position in the 1920-wide layout space
  at(p, cam) { const v = this.v.copy(p).project(cam); return [(v.x * .5 + .5) * this.W, (-v.y * .5 + .5) * this.H, v.z < 1]; }
  resize(w, h) { const k = Math.max(.42, Math.min(w / 1920, h / 1080)); this.k = k; this.W = w / k; this.H = h / k; this.stage.style.cssText = `width:${this.W}px;height:${this.H}px;transform:scale(${k})`; this.svg.setAttribute('viewBox', `0 0 ${this.W} ${this.H}`); }
  show(e, a) { a = clamp(a); if (e._a === a) return a > 0; e._a = a; e.style.opacity = a; e.style.visibility = a > 0 ? 'visible' : 'hidden'; return a > 0; }
  update(t, s, cam, plane, film) {
    const p = this.p2 ||= new V3(); this.show(this.title, film ? s.title : 1);
    if (this.show(this.panel, s.hud)) {
      let sum = 0;
      for (const r of this.rows) { let lo = 0, hi = r.T.length; while (lo < hi) { const m = lo + hi >> 1; r.T[m] <= s.uT ? lo = m + 1 : hi = m; } sum += lo; if (r.last !== lo) { r.last = lo; r.n.textContent = lo.toLocaleString('en'); r.bar.style.transform = `scaleX(${lo / r.T.length})`; r.r.className = 'row' + (lo === r.T.length ? ' done' : lo ? ' on' : ''); } }
      if (this.sum !== sum) { this.sum = sum; this.tot.textContent = sum.toLocaleString('en'); }
    }
    const right = s.hud > .3 ? this.W - 470 : this.W - 20;
    for (const { l, e, g } of this.labels) {
      let a = film ? sstep(l.a, l.a + .35, t) * (1 - sstep(l.b - .35, l.b, t)) : 0; const [x, y, ok] = a > 0 ? this.at(p.copy(l.p).applyMatrix4(plane.matrixWorld), cam) : [0, 0, false];
      if (!ok || x < 10 || x > this.W - 10 || y < 60 || y > this.H - 40) a = 0; this.show(e, a); if (a <= 0) { this.setLead(g, 0, 0, 0, 0, 0); continue; }
      const w = e._w ||= e.offsetWidth, X = clamp(x + l.dx, 20 + w / 2, (y + l.dy < 520 ? right : this.W - 20) - w / 2), Y = clamp(y + l.dy, 130, this.H - 90); e.style.transform = `translate(${X - w / 2}px,${Y - 19}px)`; this.setLead(g, x, y, X, Y, a);
    }
    const da = film ? sstep(5.4, 6, t) * (1 - sstep(8.6, 9.6, t)) : 0; for (const { p: q, e } of this.dims) if (this.show(e, da)) { const [x, y] = this.at(q, cam); e.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; }
    this.cards.forEach(({ c, e, g }, i) => {
      const a = clamp(s.cards * 1.8 - (4 - i) * .2 * (s.cards < 1 ? 1 : 0)); if (!this.show(e, a)) { this.setLead(g, 0, 0, 0, 0, 0); return; }
      p.copy(c.p); if (cam.position.x < plane.position.x === false) p.x = Math.abs(p.x); p.y += s.exp[c.layer]; const [x, y] = this.at(p.applyMatrix4(plane.matrixWorld), cam), X = this.W - 500; e.style.transform = `translate(${X}px,${y - 38}px)`; this.setLead(g, Math.min(x, X - 30), y, X, y, a);
    });
    this.show(this.end, film ? s.end : 0);
  }
}
