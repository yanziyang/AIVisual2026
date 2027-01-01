const fps = 24;
const duration = 42;
const cuts = [0, 7, 15.5, 24, 34, 42];
const shotNames = ["The drop", "Under the canopy", "Pressure wave", "The lake", "After the gust"];
const lens = (x, z, above) => [x, height(x, z) + above, z];
const aim = (x, y, z) => [x, y, z];
const fallenAt = 5.52;

function dewState(t, strength) {
    const slide = smooth(2.74, fallenAt, t);
    const u = mix(.62, .993, slide);
    const side = mix(.15, .28, smooth(3.8, 5.4, t));
    const bladeTime = Math.min(t, fallenAt);
    const elongation = smooth(5.14, 5.53, t) * (1 - smooth(5.53, 5.63, t));
    const normal = bladeContact(hero, u, side, bladeTime, strength);
    const p = add(bladePoint(hero, u, side, bladeTime, strength), mul(normal, .0096 + .0040 * elongation));
    const elapsed = Math.max(0, t - fallenAt);
    p[0] += .056 * elapsed;
    p[1] -= 4.905 * elapsed * elapsed;
    p[2] += .068 * elapsed;
    return { p, stretch: [1 - .19 * elongation, .85 + .54 * elongation, 1 - .19 * elongation] };
}

function shotIndex(time) {
    return cuts.findLastIndex(cut => cut <= time && cut < duration);
}

function shotCamera(time, shot) {
    const u = clamp((time - cuts[shot]) / (cuts[shot + 1] - cuts[shot]));
    const ease = smooth(0, 1, u);
    const sun = unit([mix(.39, .24, smooth(15, 40, time)), mix(.153, .118, smooth(19, 42, time)), 1]);
    const warmth = .45 + .39 * smooth(18, 42, time);
    const wind = .70 + .11 * Math.sin(time * .62) + .62 * smooth(12, 23.8, time) * (1 - smooth(27.8, 34.1, time));
    let camera, target, fov, focus, aperture, exposure, gust = wind;
    if (shot === 0) {
        gust = .32 + .14 * smooth(2., 5.4, time);
        const dropPoint = dewState(Math.min(time, 5.69), gust).p;
        const bladeTip = bladePoint(hero, .91, .02, time, gust);
        const dew = blend3(dropPoint, bladeTip, smooth(5.68, 6.75, time));
        camera = [mix(-.30, -.20, ease), mix(.322, .416, ease) + height(hero[0], hero[1]),
            mix(-.31, -.24, ease)];
        target = add(dew, [mix(.056, .007, u), -.036, -.014]);
        focus = Math.hypot(...sub(dew, camera));
        fov = mix(29, 26.5, ease);
        aperture = .038;
        exposure = .94;
    } else if (shot === 1) {
        camera = lens(mix(-3.5, -1.6, u) + .55 * Math.sin(u * Math.PI),
            mix(1.1, 12.2, u), .43 + .25 * ease);
        target = lens(mix(-4.1, -2.97, u), mix(5.1, 17.4, u), .47 + .16 * ease);
        focus = mix(2.9, 4.1, ease);
        fov = 41;
        aperture = .034;
        exposure = 1.08;
    } else if (shot === 2) {
        camera = lens(mix(-17.5, -7, ease), mix(13.9, 19.2, u), mix(3.2, 5.9, ease));
        target = lens(mix(-11.9, -3.6, u), mix(20.1, 27.2, u), mix(.20, .53, u));
        focus = 13;
        fov = 43;
        aperture = .026;
        exposure = 1.08;
    } else if (shot === 3) {
        camera = lens(mix(-6.7, -1.3, u), mix(26.9, 36.2, u), mix(.69, 5.3, ease));
        target = aim(mix(5.1, 14.4, ease), mix(1.57, 2.7, ease), mix(55.4, 83, u));
        focus = mix(12, 35, ease);
        fov = mix(40, 43, ease);
        aperture = .028;
        exposure = 1.01;
    } else {
        camera = lens(mix(3.73, 4.38, ease), mix(37.6, 39.2, ease), mix(.78, .91, ease));
        target = aim(mix(4.5, 4.75, ease), mix(.96, 1.07, ease), mix(47., 48.2, ease));
        focus = mix(7.6, 5.8, ease);
        fov = mix(30, 28.8, ease);
        aperture = .034;
        exposure = .89;
    }
    return { time, camera, target, sun, warmth, gust, focus, aperture, fov, exposure, reflect: shot >= 3 };
}

function dropletInstances(time, gust) {
    if (time >= cuts[1]) return [];
    const drops = [];
    const dew = dewState(time, gust);
    if (dew.p[1] > height(dew.p[0], dew.p[2]) - .012) {
        drops.push(...dew.p, .0144, ...dew.stretch, 0);
    }
    const random = randomStream(4192);
    for (let k = 0; k < dewBlades.length; k++) {
        const blade = dewBlades[k];
        for (let i = 0; i < (k ? 8 : 6); i++) {
            const u = mix(.19, k ? .96 : .57, random());
            const side = mix(-.83, .83, random());
            const radius = mix(.0012, .0051, random() ** 2.2);
            const p = bladePoint(blade, u, side, time, gust);
            p[1] += radius * .38;
            p[2] += radius * .47;
            drops.push(...p, radius, 1, .72, .83, 0);
        }
    }
    return drops;
}

function radicalInverse(index, base) {
    let sum = 0;
    for (let f = 1 / base; index > 0; f /= base) {
        sum += f * (index % base);
        index = Math.floor(index / base);
    }
    return sum;
}

function shotSample(index, count, frame, width, height) {
    const centre = (frame + .5) / fps;
    const shot = shotIndex(centre);
    const time = centre + ((index + .5) / count - .5) * .58 / fps;
    const camera = shotCamera(time, shot);
    const forward = unit(sub(camera.target, camera.camera));
    const right = unit(cross(forward, [0, 1, 0]));
    const up = cross(right, forward);
    const fieldY = Math.tan(camera.fov * Math.PI / 360);
    const field = [fieldY * width / height, fieldY];
    const r = count > 1 ? Math.sqrt(radicalInverse(index + 1, 2)) * camera.aperture * .025 : 0;
    const a = TAU * radicalInverse(index + 1, 3);
    const lens = [r * Math.cos(a), r * Math.sin(a)];
    const pixel = count > 1 ? [radicalInverse(index + 1, 5) - .5, radicalInverse(index + 1, 7) - .5] : [0, 0];
    const offset = [lens[0] / camera.focus / field[0] + pixel[0] * 2 / width,
        lens[1] / camera.focus / field[1] + pixel[1] * 2 / height];
    const eye = add(camera.camera, add(mul(right, lens[0]), mul(up, lens[1])));
    return { ...camera, forward, right, up, field, offset, eye };
}
