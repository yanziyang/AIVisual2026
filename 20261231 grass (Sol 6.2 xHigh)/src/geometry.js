const TAU = Math.PI * 2;
const clamp = (x, low = 0, high = 1) => Math.max(low, Math.min(high, x));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
};
const sub = (a, b) => a.map((v, i) => v - b[i]);
const add = (a, b) => a.map((v, i) => v + b[i]);
const mul = (a, k) => a.map(v => v * k);
const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => mul(a, 1 / (Math.hypot(...a) || 1));
const blend3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const shore = z => 7.5 + 2.6 * Math.sin(z * .055) + 1.4 * Math.sin(z * .119 - 1) + .027 * z;
const lakeLevel = -.29;

function randomStream(seed) {
    return () => {
        seed |= 0;
        seed = seed + 0x6d2b79f5 | 0;
        let v = Math.imul(seed ^ seed >>> 15, 1 | seed);
        v = v + Math.imul(v ^ v >>> 7, 61 | v) ^ v;
        return ((v ^ v >>> 14) >>> 0) / 4294967296;
    };
}

function height(x, z) {
    const nearBank = 1 - smooth(-1.8, 3.2, x - shore(z));
    const farBank = smooth(26, 47, x - .105 * z + 4 * Math.sin(z * .045));
    const endBank = smooth(94, 144, z);
    const hill = Math.exp(-(((x + 18) * .062) ** 2) - ((z - 22) * .04) ** 2);
    const ridge = Math.exp(-(((x + 35) * .038) ** 2) - ((z - 58) * .022) ** 2);
    const bumps = .30 * Math.sin(.113 * x + .071 * z) + .26 * Math.sin(.20 * z - .124 * x) +
        .12 * Math.sin(.53 * x + .29 * z) + .058 * Math.sin(.91 * z + .67 * x);
    return -.96 + nearBank * (1.02 + bumps + 2.7 * hill + 3.9 * ridge) +
        farBank * (1.55 + bumps + 2.3 * Math.sin(z * .035) ** 2) +
        endBank * (5 + 4 * Math.sin(x * .038) ** 2);
}

function breeze(x, z, time, gust) {
    const travel = .912 * x + .410 * z;
    const across = -.410 * x + .912 * z;
    const broad = .5 + .5 * Math.sin(.49 * travel - 2.22 * time + .68 * Math.sin(.22 * across - .48 * time));
    const slow = .5 + .5 * Math.sin(.19 * travel - .78 * time + .42 * Math.sin(.31 * across));
    const shear = Math.sin(.47 * across + .21 * travel - 1.25 * time);
    const forward = .054 + (.100 * slow + .56 * broad ** 3) * gust;
    const side = .061 * shear * (.5 + .5 * gust);
    return [.912 * forward - .410 * side, .410 * forward + .912 * side];
}

const hero = [-.16, .21, .58, .030, .54, .37, .91, .67];
const dewBlades = [
    hero, [.23, .49, .46, .020, 2.18, .52, .66, .58],
    [-.50, .20, .42, .018, 1.32, .70, .27, .53],
    [.40, .94, .57, .023, 3.21, .21, .74, .57],
    [-.68, .71, .44, .017, .42, .81, .71, .42],
    [.04, .91, .71, .014, 2.1, .13, .87, .36],
    [.72, .53, .59, .021, 2.84, .11, .83, .52],
    [-.39, .96, .53, .018, 4.88, .32, .55, .61]
];

function bladePoint(root, u, side, time, gust) {
    const [x, z, h, w, angle, seed, variety, lean] = root;
    const axis = [Math.cos(angle), Math.sin(angle)];
    const tangent = [-axis[1], axis[0]];
    const flow = breeze(x, z, time, gust);
    const flutter = Math.sin(time * (5 + seed * 4) + seed * 61 + u * 3) * .034 +
        Math.sin(time * 2.7 + 1.6 * x + 2.3 * z) * .017;
    const bend = add(add(mul(flow, .61 + .58 * variety), mul(axis, lean)), mul(tangent, flutter));
    if (root === hero && time > 5.52) {
        const rebound = time - 5.52;
        const release = .12 * Math.sin(rebound * 27) * Math.exp(-rebound * 5.4);
        bend[0] -= axis[0] * release;
        bend[1] -= axis[1] * release;
    }
    const cappedBend = mul(bend, Math.min(1, 1.02 / Math.hypot(...bend)));
    const curve = u * u * (.58 + .42 * u);
    const twist = (seed * 1.12 + .8 * u + flutter * 4) * .58;
    const along = root === hero ? unit([.96, -.18 + .22 * u + flutter * 2.]) :
        add(mul(tangent, 1 - twist), mul(axis, twist));
    const width = w * (1 - u ** 1.44) ** .78 * mix(.53, 1, smooth(0, .22, u));
    return [
        x + h * cappedBend[0] * curve + along[0] * side * width,
        height(x, z) + h * (u - .46 * dot(cappedBend, cappedBend) * u ** 3) - width * (.14 * side * side + Math.abs(side) * (.23 + .12 * Math.sin(seed * 21))),
        z + h * cappedBend[1] * curve + along[1] * side * width
    ];
}

function bladeContact(root, u, side, time, gust) {
    const a = bladePoint(root, Math.min(.999, u + .002), side, time, gust);
    const b = bladePoint(root, Math.max(0, u - .002), side, time, gust);
    const c = bladePoint(root, u, Math.min(1, side + .025), time, gust);
    const d = bladePoint(root, u, Math.max(-1, side - .025), time, gust);
    const normal = unit(cross(sub(c, d), sub(a, b)));
    return normal[1] < 0 ? mul(normal, -1) : normal;
}

function grassTiles() {
    const tiles = [];
    const random = randomStream(23115);
    for (let z0 = -12; z0 < 132; z0 += 6) {
        for (let x0 = -84; x0 < 72; x0 += 6) {
            const rich = x0 >= -24 && x0 <= 12 && z0 < 48;
            const step = rich ? .105 : z0 < 84 && x0 > -53 && x0 < 19 ? .193 : .37;
            const rows = Math.floor(6 / step);
            const plants = [];
            if (x0 === -6 && z0 === 0) plants.push(...dewBlades.flat());
            for (let iz = 0; iz < rows; iz++) {
                for (let ix = 0; ix < rows; ix++) {
                    const x = x0 + (ix + random()) * 6 / rows;
                    const z = z0 + (iz + random()) * 6 / rows;
                    const y = height(x, z);
                    if (y < -.18 || (x > 15 && z > 7 && z < 105) ||
                        (z < .72 && z > -1.8 && Math.abs(x) < .65 && random() < .93)) continue;
                    const patch = .50 + .22 * Math.sin(.72 * x + .35 * z) + .19 * Math.sin(1.19 * z - .37 * x);
                    if (random() < .14 * (1 - patch)) continue;
                    const seed = random();
                    const form = random();
                    const h = (.16 + .39 * random() ** .73 + .36 * seed ** 7) * (.75 + .48 * patch);
                    const w = (.004 + .010 * random() ** .8) * (.72 + .52 * form);
                    const angle = TAU * random();
                    const lean = .19 + .40 * random() ** 1.28;
                    plants.push(x, z, h, w, angle, seed, form, lean);
                    if (rich && patch > .38 && random() < .57) {
                        const dx = (random() - .5) * .12, dz = (random() - .5) * .12;
                        plants.push(x + dx, z + dz, h * mix(.38, .91, random()), w * .90,
                            angle + 1.9, random(), form * .82, lean + .12);
                    }
                }
            }
            if (plants.length) tiles.push({ x: x0 + 3, z: z0 + 3, plants });
        }
    }
    return tiles;
}

class Mesh {
    data = [];

    triangle(a, b, c, tone, normals) {
        const n = unit(cross(sub(b, a), sub(c, a)));
        [a, b, c].forEach((p, i) => this.data.push(...p, ...(normals?.[i] ?? n), ...tone));
    }

    quad(a, b, c, d, tone, normals) {
        this.triangle(a, b, c, tone, normals && [normals[0], normals[1], normals[2]]);
        this.triangle(a, c, d, tone, normals && [normals[0], normals[2], normals[3]]);
    }

    oval(center, scale, tone, segments = 8, rings = 5, tilt = 0) {
        const point = (i, j) => {
            const phi = Math.PI * j / rings;
            const theta = TAU * i / segments;
            const normal = [Math.cos(theta) * Math.sin(phi), Math.cos(phi), Math.sin(theta) * Math.sin(phi)];
            const rotation = ([x, y, z]) => [x * Math.cos(tilt) - y * Math.sin(tilt), x * Math.sin(tilt) + y * Math.cos(tilt), z];
            return [add(center, rotation(normal.map((v, k) => v * scale[k]))), unit(rotation(normal.map((v, k) => v / scale[k])))];
        };
        for (let j = 0; j < rings; j++) {
            for (let i = 0; i < segments; i++) {
                const corners = [point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)];
                this.quad(...corners.map(q => q[0]), tone, corners.map(q => q[1]));
            }
        }
    }
}

function groundMesh() {
    const mesh = new Mesh();
    const normal = (x, z) => unit([height(x - .22, z) - height(x + .22, z), .44, height(x, z - .22) - height(x, z + .22)]);
    const step = .9;
    for (let z = -29; z < 160; z += step) {
        for (let x = -96; x < 109; x += step) {
            const corners = [[x, z], [x, z + step], [x + step, z + step], [x + step, z]];
            mesh.quad(...corners.map(([a, b]) => [a, height(a, b), b]), [0, 0, 0, 0], corners.map(([a, b]) => normal(a, b)));
        }
    }
    return mesh;
}

function distantMesh() {
    const mesh = new Mesh();
    const shoreline = new Mesh();
    const random = randomStream(81001);
    const ridges = [
        [143, 17, [.071, .091, .083, 0], [[-57, 23, .93], [-17, 31, .68], [45, 20, .78], [92, 29, .97]]],
        [203, 29, [.10, .120, .137, 0], [[-81, 33, .89], [-24, 28, .59], [12, 11, .48], [55, 26, .72], [103, 29, .97]]],
        [278, 46, [.13, .161, .191, 0], [[-109, 34, .86], [-59, 21, .94], [-22, 31, 1], [33, 23, .55], [93, 34, .91], [151, 31, .96]]]
    ];
    const gauss = x => Math.exp(-x * x);
    for (const [centerZ, amplitude, tone, peaks] of ridges) {
        const elevation = (x, z) => {
            const silhouette = .14 + peaks.reduce((total, [position, width, h]) => {
                const d = (x - position + 3.9 * Math.sin(x * .106 + centerZ)) / width;
                return total + h * gauss(d) * (.91 + .09 * Math.sin(d * 11. + centerZ));
            }, 0);
            const shift = 10 * Math.sin(x * .032) + 3.4 * Math.sin(x * .139 + centerZ);
            const channels = .13 * Math.sin(.35 * x + .22 * z) * Math.sin(.13 * x - .18 * z) +
                .049 * Math.cos(x * .67 + z * .81);
            return -.80 + amplitude * (silhouette + channels) * gauss((z - centerZ - shift) / 25);
        };
        const step = 2.15;
        const normal = (x, z) => unit([elevation(x - .8, z) - elevation(x + .8, z), 1.6, elevation(x, z - .8) - elevation(x, z + .8)]);
        for (let z = centerZ - 44; z < centerZ + 15; z += step) {
            for (let x = -246; x < 246; x += step) {
                const points = [[x, z], [x, z + step], [x + step, z + step], [x + step, z]];
                mesh.quad(...points.map(([a, b]) => [a, elevation(a, b), b]), tone, points.map(([a, b]) => normal(a, b)));
            }
        }
    }

    function spruce(x, z, tall, width, target = mesh) {
        const base = height(x, z) - .06;
        const tiers = (target === mesh ? 7 : 5) + Math.floor(random() * 4);
        const sides = target === mesh ? 7 : 5;
        const angle = random() * TAU;
        const tint = random();
        const green = [.023 + .019 * tint, .054 + .029 * tint, .027 + .020 * tint];
        const lean = tall * (random() - .5) * .12;
        const trunk = [x + lean, base + tall, z];
        for (let j = 0; j < tiers; j++) {
            const u = j / tiers;
            const radius = width * (1 - u) ** .78 * mix(.72, 1.17, random());
            const y = base + tall * (.19 + .73 * u);
            const cx = x + lean * u;
            const cap = [cx, Math.min(trunk[1], y + tall * (.27 - .11 * u)), z];
            const skirt = [];
            for (let k = 0; k < sides * 2; k++) {
                const theta = angle + TAU * k / (sides * 2) + j * .42;
                const distance = radius * (k % 2 ? .44 : mix(.70, 1.31, random()));
                skirt.push([cx + Math.cos(theta) * distance, y - tall * mix(.009, .071, random()), z + Math.sin(theta) * distance]);
            }
            for (let k = 0; k < skirt.length; k++) {
                const a = skirt[k], b = skirt[(k + 1) % skirt.length];
                const color = [...mul(green, mix(.67, 1.18, random())), .23];
                target.triangle(cap, b, a, color);
                target.triangle([cx, y - tall * .04, z], a, b, [...mul(green, .49), 0]);
            }
        }
    }

    for (let i = 0; i < 1130; i++) {
        const x = mix(-93, 99, random()), z = mix(40, 151, random());
        const bank = x > 30 + .11 * z || z > 109 || (x < -40 && z > 54);
        if (!bank || height(x, z) < -.02) continue;
        const tall = mix(2.25, 8.7, random() ** 1.24);
        spruce(x, z, tall, tall * mix(.12, .24, random()));
    }
    for (const [x, z, h, w] of [[20.9, 109, 10.2, 1.6], [24, 110, 8.1, 1.4], [19, 113, 12.1, 2.1],
        [-40, 62, 6.4, 1.22], [-38.7, 65, 6.9, 1.25], [36, 34, 5.8, 1.36]]) {
        if (height(x, z) > 0) spruce(x, z, h, w);
    }
    for (let i = 0; i < 390; i++) {
        const z = mix(28, 123, random());
        const x = mix(32 + .105 * z, 58 + .22 * z, random());
        const thicket = .5 + .28 * Math.sin(x * .71 + z * .082) + .19 * Math.cos(z * .27 - x * .25);
        if (random() > thicket || height(x, z) < -.06) continue;
        const h = mix(1.8, 5.9, random() ** 1.32);
        spruce(x, z, h, h * mix(.14, .248, random()), shoreline);
    }
    for (let i = 0; i < 62; i++) {
        const z = mix(29, 105, random());
        const x = mix(34 + .095 * z, 42 + .12 * z, random());
        const y = height(x, z);
        if (y < -.16) continue;
        const h = mix(.47, 2.6, random() ** 1.3);
        for (let j = 0; j < 4; j++) {
            const a = random() * TAU;
            const s = h * mix(.19, .43, random());
            const r = h * mix(.06, .29, random());
            shoreline.oval([x + r * Math.cos(a), y + h * mix(.36, .76, random()), z + r * Math.sin(a)],
                [s, s * mix(1.05, 1.46, random()), s * mix(.69, 1.08, random())],
                [.044 + .033 * random(), .092 + .052 * random(), .032 + .019 * random(), .18], 6, 3, r);
        }
    }
    for (let i = 0; i < 188; i++) {
        const z = mix(9, 88, random());
        const x = shore(z) + mix(-2.1, 2.7, random());
        const y = height(x, z);
        if (Math.abs(y - lakeLevel) > .18) continue;
        const s = mix(.045, .36, random() ** 2.7);
        const tone = mix(.105, .215, random());
        shoreline.oval([x, y - .29 * s, z], [s, s * mix(.44, .84, random()), s * mix(.6, 1.48, random())],
            [tone * .88, tone * .91, tone * .84, .02], 7, 4, mix(-.5, .6, random()));
    }
    return { mesh, shoreline };
}

function plantMesh(kind) {
    const mesh = new Mesh();
    const random = randomStream(179 + kind * 13);
    const stem = [.073, .121, .035, .54];
    const center = u => [u * u * .12, u, -.055 * u * u];
    for (let i = 0; i < 8; i++) {
        for (let j = 0; j < 6; j++) {
            const ring = (v, k) => {
                const a = TAU * k / 6;
                const r = (kind === 2 ? .013 : .007) * (1 - v * .48);
                return add(center(v), [Math.cos(a) * r, 0, Math.sin(a) * r]);
            };
            mesh.quad(ring(i / 8, j), ring((i + 1) / 8, j), ring((i + 1) / 8, j + 1), ring(i / 8, j + 1), stem);
        }
    }
    for (let k = 0; k < 3; k++) {
        const a = k * 2.4 + kind, base = center(.16 + k * .15);
        const l = kind === 2 ? .46 : .26, w = kind === 0 ? .022 : .038;
        const row = (t, s) => add(base, [Math.cos(a) * l * t + Math.sin(a) * s * w * Math.sin(Math.PI * t),
            .26 * t - .14 * t * t - Math.abs(s) * .015 * Math.sin(Math.PI * t), Math.sin(a) * l * t - Math.cos(a) * s * w * Math.sin(Math.PI * t)]);
        for (let p = 0; p < 6; p++) {
            for (let s = -1; s < 1; s++) {
                mesh.quad(row(p / 6, s), row((p + 1) / 6, s), row((p + 1) / 6, s + 1), row(p / 6, s + 1),
                    [stem[0] * (s ? 1.12 : .91), stem[1] * (s ? 1.12 : .91), stem[2], .63]);
            }
        }
    }
    if (kind === 0 || kind === 2) {
        const head = kind === 2 ? [.40, .28, .109, .63] : [.34, .285, .084, .79];
        const count = kind === 2 ? 29 : 19;
        for (let i = 0; i < count; i++) {
            const u = i / (count - 1);
            const a = i * 2.39996;
            const radius = (kind === 2 ? .039 : .077) * Math.sin(Math.PI * (.16 + .84 * u)) * mix(.80, 1.22, random());
            const at = add(center(.72 + .34 * u), [Math.cos(a) * radius, .025, Math.sin(a) * radius]);
            const size = mix(.009, .014, random()) * (kind === 2 ? 1.23 : 1);
            const color = [...mul(head.slice(0, 3), mix(.68, 1.26, random())), head[3]];
            mesh.oval(at, [size, size * 2.6, size * .8], color, 5, 3, Math.cos(a) * .49);
            const tip = add(at, [Math.cos(a) * .047, .096 - .051 * u, Math.sin(a) * .047]);
            mesh.triangle(add(at, [.002, .02, 0]), add(at, [-.002, .023, .002]), tip, [.39, .28, .092, .85]);
        }
    } else {
        const crown = center(1);
        const white = [.74, .72, .59, .62];
        mesh.oval(crown, [.032, .024, .033], [.49, .24, .022, .05], 12, 6);
        for (let k = 0; k < 18; k++) {
            const angle = TAU * k / 18 + random() * .083;
            const l = mix(.083, .111, random());
            const lean = mix(-.029, .042, random());
            const row = (u, s) => {
                const r = .021 + u * l;
                const w = .013 * Math.sin(Math.PI * u ** 1.15) ** .65 * s;
                return add(crown, [Math.cos(angle) * r - Math.sin(angle) * w, .006 + u * lean + .013 * u * u + .009 * s * s * u,
                    Math.sin(angle) * r + Math.cos(angle) * w]);
            };
            const tone = [...mul(white.slice(0, 3), mix(.85, 1.11, random())), white[3]];
            for (let j = 0; j < 5; j++) {
                for (let s = -1; s < 1; s++) mesh.quad(row(j / 5, s + 1), row((j + 1) / 5, s + 1), row((j + 1) / 5, s), row(j / 5, s), tone);
            }
        }
        for (let k = 0; k < 36; k++) {
            const a = k * 2.4, r = .028 * Math.sqrt(k / 36);
            mesh.oval(add(crown, [r * Math.cos(a), .024 - .009 * (r / .028) ** 2, r * Math.sin(a)]), [.003, .004, .003],
                [mix(.40, .72, random()), mix(.16, .35, random()), .017, .18], 5, 3);
        }
    }
    return mesh;
}

function floraPositions(kind) {
    const random = randomStream(1279 + kind * 152);
    const plants = [];
    const centers = kind === 1
        ? [[-1.6, 3.8, 1.1, 17], [-4.9, 7.5, 1.7, 14], [-7.6, 13.8, 1.3, 20], [-2.7, 13.4, 2.3, 14],
            [-14, 19.8, 3.1, 36], [-9.4, 27, 2.2, 35], [3.1, 22, 1.6, 13], [2, 38, 3.4, 24]]
        : kind === 2
            ? Array.from({ length: 34 }, (_, i) => {
                const z = .8 + i * 2.6;
                return [shore(z) + .22 * Math.sin(i * 3.), z, mix(.31, .8, random()), 8 + Math.floor(random() * 16)];
            })
            : Array.from({ length: 78 }, () => [mix(-31, 8, random()), mix(-3.5, 67, random()), mix(.54, 2.4, random()), 7 + Math.floor(random() * 19)]);
    for (const [x, z, radius, count] of centers) {
        for (let i = 0; i < count; i++) {
            const a = random() * TAU, r = Math.sqrt(random()) * radius;
            const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
            if (height(px, pz) < -.24) continue;
            const scale = kind === 2 ? mix(.62, 1.11, random()) : kind === 1 ? mix(.29, .61, random()) : mix(.31, .83, random());
            plants.push(px, pz, scale, random() * TAU);
        }
    }
    if (kind === 0) {
        plants.push(-3.90, 5.35, .98, .23, -4.04, 5.56, .73, 2.97,
            -3.24, 8.39, 1.09, 1.45, -3.40, 8.52, .85, .72, -3.61, 8.47, .79, 3.75,
            -2.93, 11.49, 1.01, 4.57, -3.08, 11.62, .73, 3.27, -2.79, 11.67, .92, 1.21);
    }
    return plants;
}
