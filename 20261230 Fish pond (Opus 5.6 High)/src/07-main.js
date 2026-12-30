window.MAIN = 1; (async () => { try { buildGarden(); setupEngine(); await loadSim(); window.READY = true; } catch (e) { window.FAILED = String(e.stack || e); } })();
