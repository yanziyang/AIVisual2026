// Tank geometry and run parameters. Lengths in metres, times in seconds, all at laboratory scale (1 : 50 of the prototype town).
// Tank coordinates: x along the tank (0 = paddle at rest), y across it (0 = window side, WY = front glass), elevation above the tank floor.
const LX = 18, WY = 6, GRAV = 9.81, RHO = 1000;
const SCALE = 50;                       // geometric scale of the model
const XWALL = 10.36, WALL_T = .09;      // seawall centre line and thickness
const TOWN0 = .80;                      // ground elevation just behind the seawall
const XSTRETCH = 5;                     // the grid is compressed between the paddle and this x
const MACRO = 1 / 120;                  // rigid bodies, tracers and readbacks advance once per MACRO of simulated time
const LAG = 3;                          // bodies read the flow computed exactly LAG macro steps earlier (fixed, so runs repeat)
const HOLD = 5;                         // seconds of still water on the wall clock before the paddle moves
const HOLD_STEPS = 60;                  // macro steps simulated during the hold, whatever the simulation speed
const GRIDS = { coarse: { nx: 432, ny: 144, sub: 3, label: 'Light' }, standard: { nx: 576, ny: 192, sub: 3, label: 'Standard' }, fine: { nx: 720, ny: 240, sub: 4, label: 'Fine' }, ultra: { nx: 1152, ny: 384, sub: 8, label: 'Very fine' } };
const DEFAULTS = { amp: .26, depth: .66, wall: .14, strength: 1, grid: 'standard' };
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// Small deterministic generator (mulberry32). Nothing in the program calls Math.random.
const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
