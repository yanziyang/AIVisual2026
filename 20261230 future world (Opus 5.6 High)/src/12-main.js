window.MAIN = 1; const list = () => Object.entries(SHOTS).filter(([k, s]) => !s.test).map(([k, s]) => [k, round(s.dur * FPS)]);
(async () => { try { setupRender(); window.READY = true; } catch (e) { window.FAILED = String(e.stack || e); } })();
