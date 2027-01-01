function makeRenderer(canvas, shader) {
    const gl = canvas.getContext("webgl2", {
        alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false,
        powerPreference: "high-performance"
    });
    if (!gl || !gl.getExtension("EXT_color_buffer_float")) throw new Error("WebGL 2 with float render targets is required");
    gl.getExtension("OES_texture_float_linear");
    const vertex = gl.VERTEX_SHADER, fragment = gl.FRAGMENT_SHADER;
    const world = shader["world.glsl"];
    const skySource = shader["sky.glsl"];
    const shaded = world + shader["shading.glsl"];
    const empty = gl.createVertexArray();
    const floatHeader = "precision highp float;\nprecision highp int;\n";

    function compile(type, file, include) {
        const stage = gl.createShader(type);
        gl.shaderSource(stage, "#version 300 es\n" + floatHeader + include + "\n" + shader[file]);
        gl.compileShader(stage);
        if (!gl.getShaderParameter(stage, gl.COMPILE_STATUS)) {
            throw new Error(file + ": " + gl.getShaderInfoLog(stage));
        }
        return stage;
    }

    function program(v, f, vHeader = world, fHeader = world) {
        const stages = [compile(vertex, v, vHeader), compile(fragment, f, fHeader)];
        const handle = gl.createProgram();
        for (const stage of stages) gl.attachShader(handle, stage);
        gl.linkProgram(handle);
        for (const stage of stages) gl.deleteShader(stage);
        if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
            throw new Error(f + ": " + gl.getProgramInfoLog(handle));
        }
        const uniforms = {};
        const count = gl.getProgramParameter(handle, gl.ACTIVE_UNIFORMS);
        for (let i = 0; i < count; i++) {
            const name = gl.getActiveUniform(handle, i).name;
            uniforms[name] = gl.getUniformLocation(handle, name);
        }
        return { handle, uniforms };
    }

    const sky = program("full.vert", "sky.frag", "", world + skySource);
    const soil = program("surface.vert", "land.frag", world, shaded);
    const scenery = program("surface.vert", "scenery.frag", world, shaded);
    const grass = program("grass.vert", "grass.frag", world, shaded);
    const flora = program("flora.vert", "flora.frag");
    const water = program("surface.vert", "water.frag");
    const drops = program("drops.vert", "drops.frag", world, world + skySource);
    const pollen = program("pollen.vert", "pollen.frag");
    const accumulate = program("full.vert", "accumulate.frag", "", "");
    const blur = program("full.vert", "bloom.frag", "", "");
    const dof = program("full.vert", "focus.frag", "", "");
    const finish = program("full.vert", "finish.frag", "", "");
    const shadow = program("shadow.vert", "shadow.frag", "", "");

    function arrayBuffer(data, usage = gl.STATIC_DRAW) {
        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, typeof data === "number" ? data : new Float32Array(data), usage);
        return buffer;
    }

    function attributes(buffer, widths, first, stride, divisor = 0) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        let offset = 0;
        for (const [i, size] of widths.entries()) {
            const slot = first + i;
            gl.enableVertexAttribArray(slot);
            gl.vertexAttribPointer(slot, size, gl.FLOAT, false, stride * 4, offset * 4);
            gl.vertexAttribDivisor(slot, divisor);
            offset += size;
        }
    }

    function mesh(data, widths = [3, 3, 4], instances = null, instanceWidths = [4]) {
        const vao = gl.createVertexArray();
        const stride = widths.reduce((a, b) => a + b);
        gl.bindVertexArray(vao);
        attributes(arrayBuffer(data), widths, 0, stride);
        if (instances) {
            const instanceStride = instanceWidths.reduce((a, b) => a + b);
            attributes(instances, instanceWidths, widths.length, instanceStride, 1);
        }
        return { vao, vertices: data.length / stride };
    }

    function stripMesh(segments) {
        const data = [];
        for (let k = 0; k < segments; k++) {
            for (let side = -1; side < 1; side++) {
                const a = [k / segments, side], b = [(k + 1) / segments, side];
                const c = [(k + 1) / segments, side + 1], d = [k / segments, side + 1];
                data.push(...a, ...b, ...c, ...a, ...c, ...d);
            }
        }
        return { buffer: arrayBuffer(data), vertices: data.length / 2 };
    }

    const strips = [stripMesh(9), stripMesh(5), stripMesh(2)];
    const tiles = grassTiles().map(tile => {
        const instance = arrayBuffer(tile.plants);
        const vao = strips.map(strip => {
            const handle = gl.createVertexArray();
            gl.bindVertexArray(handle);
            attributes(strip.buffer, [2], 0, 2);
            attributes(instance, [4, 4], 1, 8, 1);
            return handle;
        });
        return { x: tile.x, z: tile.z, count: tile.plants.length / 8, vao };
    });
    const terrain = mesh(groundMesh().data);
    const landscape = distantMesh();
    const distance = mesh(landscape.mesh.data);
    const shoreline = mesh(landscape.shoreline.data);
    const plants = [0, 1, 2].map(kind => {
        const positions = floraPositions(kind);
        return { ...mesh(plantMesh(kind).data, [3, 3, 4], arrayBuffer(positions)), count: positions.length / 4 };
    });
    const sea = new Mesh();
    sea.quad([-8, lakeLevel, -22], [-8, lakeLevel, 140], [96, lakeLevel, 140], [96, lakeLevel, -22], [0, 0, 0, 0]);
    const lake = mesh(sea.data);
    const sphere = new Mesh();
    sphere.oval([0, 0, 0], [1, 1, 1], [0, 0, 0, 0], 32, 18);
    const positions = [];
    for (let i = 0; i < sphere.data.length; i += 10) positions.push(...sphere.data.slice(i, i + 3));
    const dropletBuffer = arrayBuffer(8 * 4 * 96, gl.DYNAMIC_DRAW);
    const rain = mesh(positions, [3], dropletBuffer, [4, 4]);
    const particleData = [];
    const random = randomStream(72614);
    for (let i = 0; i < 2200; i++) {
        particleData.push(mix(-29, 4, random()), mix(.36, 2.1, random()) ** 1.3, mix(-16, 51, random()), random());
    }
    const pollenMesh = mesh([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1], [2], arrayBuffer(particleData));

    function shadowTarget() {
        const width = 2304, height = 1408;
        const framebuffer = gl.createFramebuffer();
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, width, height);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texture, 0);
        gl.drawBuffers([gl.NONE]);
        gl.readBuffer(gl.NONE);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("Could not allocate sunlight depth map");
        return { framebuffer, texture, width, height };
    }
    const light = shadowTarget();
    let lightMatrix;

    function renderTarget(width, height, depth = false) {
        const framebuffer = gl.createFramebuffer();
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, width, height);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
        let zBuffer;
        if (depth) {
            zBuffer = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, zBuffer);
            gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, width, height);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, zBuffer, 0);
        }
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
            throw new Error("Could not allocate HDR render target");
        }
        return { framebuffer, texture, zBuffer, width, height };
    }

    let size, picture, sum, mirror, blurH, blurV, softness;
    function resize(width, height) {
        if (size?.[0] === width && size?.[1] === height) return;
        for (const old of [picture, sum, mirror, blurH, blurV, softness]) {
            if (!old) continue;
            gl.deleteFramebuffer(old.framebuffer);
            gl.deleteTexture(old.texture);
            if (old.zBuffer) gl.deleteTexture(old.zBuffer);
        }
        canvas.width = width;
        canvas.height = height;
        size = [width, height];
        picture = renderTarget(width, height, true);
        sum = renderTarget(width, height);
        mirror = renderTarget(Math.ceil(width / 2), Math.ceil(height / 2), true);
        blurH = renderTarget(Math.ceil(width / 5), Math.ceil(height / 5));
        blurV = renderTarget(blurH.width, blurH.height);
        softness = renderTarget(Math.ceil(width / 2), Math.ceil(height / 2));
    }

    function bind(target) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, target?.framebuffer ?? null);
        gl.viewport(0, 0, target?.width ?? size[0], target?.height ?? size[1]);
    }

    function viewProjection(cam) {
        const [r, u, f] = [cam.right, cam.up, cam.forward];
        const [tx, ty, tz] = [-dot(r, cam.eye), -dot(u, cam.eye), -dot(f, cam.eye)];
        const [sx, sy] = cam.field.map(x => 1 / x);
        const [ox, oy] = cam.offset;
        const n = .045, far = 530;
        const k = (far + n) / (far - n), b = -2 * far * n / (far - n);
        const column = i => [sx * r[i] + ox * f[i], sy * u[i] + oy * f[i], k * f[i], f[i]];
        return new Float32Array([...column(0), ...column(1), ...column(2), sx * tx + ox * tz, sy * ty + oy * tz, k * tz + b, tz]);
    }

    function use(program, cam, reflected = false) {
        gl.useProgram(program.handle);
        const u = program.uniforms;
        if (!cam) return u;
        gl.uniform3fv(u.eye ?? null, cam.eye);
        gl.uniform3fv(u.sun ?? null, cam.sun);
        gl.uniform1f(u.time ?? null, cam.time);
        gl.uniform1f(u.warmth ?? null, cam.warmth);
        gl.uniform1f(u.gust ?? null, cam.gust);
        gl.uniform1i(u.reflecting ?? null, Number(reflected));
        gl.uniformMatrix4fv(u.viewProjection ?? null, false, cam.matrix);
        if (u.sunDepth) {
            sampler(u.sunDepth, light, 3);
            gl.uniformMatrix4fv(u.lightProjection, false, lightMatrix);
        }
        return u;
    }

    function sampler(uniform, tex, unit = 0) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, tex.texture);
        gl.uniform1i(uniform, unit);
    }

    function full() {
        gl.bindVertexArray(empty);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function draw(geometry, count) {
        gl.bindVertexArray(geometry.vao);
        if (count === undefined) gl.drawArrays(gl.TRIANGLES, 0, geometry.vertices);
        else gl.drawArraysInstanced(gl.TRIANGLES, 0, geometry.vertices, count);
    }

    function castShadows(sun, detail) {
        const forward = mul(sun, -1);
        const right = unit(cross(forward, [0, 1, 0]));
        const up = cross(right, forward);
        const center = [9, 6, 66];
        const planes = [mul(right, 1 / 95), mul(up, 1 / 47), mul(forward, 1 / 155)];
        lightMatrix = new Float32Array([...
            [0, 1, 2].flatMap(i => [planes[0][i], planes[1][i], planes[2][i], 0]),
            ...planes.map(plane => -dot(plane, center)), 1]);
        bind(light);
        gl.enable(gl.DEPTH_TEST);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        const u = use(shadow);
        gl.uniformMatrix4fv(u.lightProjection, false, lightMatrix);
        draw(distance);
        if (detail) draw(shoreline);
    }

    function drawGrass(cam, reflected) {
        use(grass, cam, reflected);
        for (const tile of tiles) {
            const delta = [tile.x - cam.eye[0], tile.z - cam.eye[2]];
            const d = Math.hypot(...delta);
            if (d > 91 || (reflected && d > 35)) continue;
            const along = dot(delta, [cam.forward[0], cam.forward[2]]);
            const side = Math.abs(dot(delta, [cam.right[0], cam.right[2]]));
            if (along < -6.5 || side > Math.max(0, along) * (cam.field[0] + .20) + 7.8) continue;
            const lod = d < 9 && !reflected ? 0 : d < 25 && !reflected ? 1 : 2;
            gl.bindVertexArray(tile.vao[lod]);
            gl.drawArraysInstanced(gl.TRIANGLES, 0, strips[lod].vertices, tile.count);
        }
    }

    function scene(target, cam, reflected = false) {
        bind(target);
        cam.matrix = viewProjection(cam);
        gl.disable(gl.DEPTH_TEST);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        let u = use(sky, cam, reflected);
        gl.uniform3fv(u.forward, cam.forward);
        gl.uniform3fv(u.right, cam.right);
        gl.uniform3fv(u.up, cam.up);
        gl.uniform2fv(u.fieldOfView, cam.field);
        gl.uniform2fv(u.offset, cam.offset);
        full();
        gl.enable(gl.DEPTH_TEST);
        use(soil, cam, reflected);
        draw(terrain);
        use(scenery, cam, reflected);
        draw(distance);
        if (cam.reflect) draw(shoreline);
        if (!reflected && cam.reflect) {
            u = use(water, cam);
            sampler(u.reflection, mirror);
            gl.uniform2fv(u.resolution, size);
            draw(lake);
        }
        drawGrass(cam, reflected);
        use(flora, cam, reflected);
        for (const plant of plants) draw(plant, plant.count);
        if (!reflected && cam.time < cuts[1]) {
            const instances = new Float32Array(dropletInstances(cam.time, cam.gust));
            gl.bindBuffer(gl.ARRAY_BUFFER, dropletBuffer);
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, instances);
            use(drops, cam);
            draw(rain, instances.length / 8);
        }
        if (!reflected) {
            u = use(pollen, cam);
            gl.uniform3fv(u.right, cam.right);
            gl.uniform3fv(u.up, cam.up);
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
            gl.depthMask(false);
            draw(pollenMesh, particleData.length / 4);
            gl.depthMask(true);
            gl.disable(gl.BLEND);
        }
    }

    function reflectedCamera(cam) {
        return { ...cam, eye: [cam.eye[0], 2 * lakeLevel - cam.eye[1], cam.eye[2]],
            forward: [cam.forward[0], -cam.forward[1], cam.forward[2]],
            up: [-cam.up[0], cam.up[1], -cam.up[2]], offset: [cam.offset[0], -cam.offset[1]] };
    }

    function render(frame, width, height, samples) {
        resize(width, height);
        const centre = (frame + .5) / fps;
        const planned = shotCamera(centre, shotIndex(centre));
        castShadows(planned.sun, planned.reflect);
        gl.disable(gl.DEPTH_TEST);
        bind(sum);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        let camera;
        for (let index = 0; index < samples; index++) {
            camera = shotSample(index, samples, frame, width, height);
            if (camera.reflect) scene(mirror, reflectedCamera(camera), true);
            scene(picture, camera);
            gl.disable(gl.DEPTH_TEST);
            bind(sum);
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.ONE, gl.ONE);
            const u = use(accumulate);
            sampler(u.picture, picture);
            gl.uniform1f(u.weight, 1 / samples);
            full();
            gl.disable(gl.BLEND);
        }
        bind(softness);
        let u = use(dof);
        const blurScale = height / 1080;
        sampler(u.picture, sum);
        sampler(u.depths, { texture: picture.zBuffer }, 1);
        gl.uniform2f(u.pixel, blurScale / width, blurScale / height);
        gl.uniform1f(u.sharpDistance, camera.focus);
        gl.uniform1f(u.lensScale, 540 * camera.aperture / camera.field[1]);
        full();
        bind(blurH);
        u = use(blur);
        sampler(u.picture, sum);
        gl.uniform2f(u.stepSize, 2.4 / blurH.width, 0);
        gl.uniform1i(u.brightPass, 1);
        full();
        bind(blurV);
        sampler(u.picture, blurH);
        gl.uniform2f(u.stepSize, 0, 2.4 / blurH.height);
        gl.uniform1i(u.brightPass, 0);
        full();
        bind(null);
        u = use(finish);
        sampler(u.picture, sum);
        sampler(u.bloom, blurV, 1);
        sampler(u.focus, softness, 2);
        const toward = dot(camera.sun, camera.forward);
        gl.uniform2f(u.sunScreen, .5 + .5 * dot(camera.sun, camera.right) / (toward * camera.field[0]),
            .5 + .5 * dot(camera.sun, camera.up) / (toward * camera.field[1]));
        gl.uniform1f(u.time, camera.time);
        gl.uniform1f(u.exposure, camera.exposure);
        gl.uniform1f(u.fade, (1 - smooth(40.8, 42, camera.time)) * mix(.66, 1, smooth(0, .48, camera.time)));
        full();
    }

    let pixels;
    return {
        render,
        read(width, height) {
            if (pixels?.length !== width * height * 4) pixels = new Uint8Array(width * height * 4);
            gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
            if (gl.isContextLost()) throw new Error("Graphics context lost");
            return pixels;
        },
        stats: {
            blades: tiles.reduce((total, tile) => total + tile.count, 0),
            plants: plants.map(p => p.count),
            tileCount: tiles.length,
            adapter: gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)
        }
    };
}
