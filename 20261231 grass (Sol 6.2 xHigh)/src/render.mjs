import { createServer } from "node:http";
import { createWriteStream, existsSync } from "node:fs";
import { mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const src = dirname(fileURLToPath(import.meta.url));
const root = dirname(src);
const work = resolve(process.env.GRASS_WORK ?? join(root, ".render"));
const fps = 24;
const frames = 1008;
const block = 48;
const ffmpeg = process.env.FFMPEG ?? "ffmpeg";
const [mode, ...args] = process.argv.slice(2);
const final = join(root, "The Shape of Wind.mp4");
const soundtrack = join(src, "Soundtrack.m4a");
const pad = index => String(index).padStart(4, "0");
const segment = index => join(work, "parts", "frame-" + pad(index) + ".mp4");
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

if (!["stills", "film", "finish"].includes(mode)) {
    console.error("node src/render.mjs stills [comma-separated times] | film [start-frame end-frame] | finish");
    process.exit(1);
}
await mkdir(join(work, "parts"), { recursive: true });

function encoder(parameters, input = false) {
    const child = spawn(ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", ...parameters],
        { stdio: [input ? "pipe" : "ignore", "ignore", "inherit"], windowsHide: true });
    const done = new Promise((resolve, reject) => {
        child.once("error", reject);
        child.once("exit", (code, signal) => code === 0 ? resolve() : reject(new Error("FFmpeg failed (" + (signal ?? code) + ")")));
    });
    done.catch(() => {});
    return { child, done };
}

if (mode === "finish") {
    if (!existsSync(soundtrack)) throw new Error("Missing " + soundtrack);
    const parts = [];
    for (let k = 0; k < frames; k += block) {
        const file = segment(k);
        if (!existsSync(file)) throw new Error("Missing video segment " + k);
        parts.push("file 'parts/frame-" + pad(k) + ".mp4'");
    }
    const concat = join(work, "film.ffconcat");
    await writeFile(concat, "ffconcat version 1.0\n" + parts.join("\n") + "\n");
    const temporary = join(work, "finished.mp4");
    await encoder(["-f", "concat", "-safe", "1", "-i", concat, "-i", soundtrack,
        "-map", "0:v:0", "-map", "1:a:0", "-c", "copy", "-t", String(frames / fps),
        "-bsf:v", "h264_metadata=video_full_range_flag=0:colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1",
        "-color_range", "tv", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
        "-metadata", "title=The Shape of Wind", "-movflags", "+faststart", temporary]).done;
    await rename(temporary, final);
    console.log(final);
    process.exit(0);
}

const resolution = mode === "film" ? [1920, 1080] : (process.env.GRASS_SIZE ?? "960x540").split("x").map(Number);
const samples = Number(process.env.GRASS_SAMPLES ?? (mode === "film" ? 96 : 8));
const macroSamples = Number(process.env.GRASS_MACRO_SAMPLES ?? (mode === "film" ? 144 : samples));
const [width, height] = resolution;
if (resolution.length !== 2 || !resolution.every(n => Number.isInteger(n) && n > 0) ||
    ![samples, macroSamples].every(n => Number.isInteger(n) && n > 0)) throw new Error("Invalid render settings");
const ffInput = ["-f", "rawvideo", "-pix_fmt", "rgba", "-video_size", width + "x" + height, "-framerate", String(fps), "-i", "-"];
const shaderDir = join(src, "shaders");
const shaderFiles = await readdir(shaderDir);
const shaders = Object.fromEntries(await Promise.all(shaderFiles.map(async file => [file, await readFile(join(shaderDir, file), "utf8")])));
const script = (await Promise.all(["geometry.js", "sequence.js", "renderer.js"].map(file => readFile(join(src, file), "utf8")))).join("\n");
const html = `<!doctype html><meta charset="utf-8"><title>Offline film renderer</title>
<canvas id="canvas"></canvas><script>
${script}
try {
    const renderer = makeRenderer(document.getElementById("canvas"), ${JSON.stringify(shaders)});
    window.stats = renderer.stats;
    window.renderFrame = async (frame, width, height, samples) => {
        renderer.render(frame, width, height, samples);
        const bytes = renderer.read(width, height);
        const result = await fetch("/frame", {method:"POST", body:bytes});
        if (!result.ok) throw new Error("Frame transfer failed: " + await result.text());
        return frame;
    };
} catch (e) { window.failure = e.stack; }
</script>`;

let sink;
const server = createServer(async (req, res) => {
    if (req.method === "GET" && req.url === "/") {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(html);
    } else if (req.method === "POST" && req.url === "/frame" && sink) {
        try {
            let received = 0;
            for await (const bytes of req) {
                received += bytes.length;
                if (!sink.write(bytes)) await once(sink, "drain");
            }
            if (received !== width * height * 4) throw new Error("Incomplete frame");
            res.end("OK");
        } catch (error) {
            res.writeHead(500);
            res.end(error.message);
        }
    } else {
        res.writeHead(404);
        res.end();
    }
});
server.listen(0, "127.0.0.1");
await once(server, "listening");

const browser = process.env.GRASS_BROWSER ?? ["C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "/usr/bin/google-chrome",
    "/usr/bin/chromium"].find(existsSync);
if (!browser) throw new Error("Set GRASS_BROWSER to a Chromium executable");
const profile = join(work, process.env.GRASS_PROFILE ?? "browser");
const activePort = join(profile, "DevToolsActivePort");
await rm(activePort, { force: true });
const browserLog = createWriteStream(join(work, "browser.log"), { flags: "a" });
const chrome = spawn(browser, ["--headless=new", "--remote-debugging-port=0", "--remote-debugging-address=127.0.0.1", "--user-data-dir=" + profile,
    "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-renderer-backgrounding",
    "--disable-background-timer-throttling", "--disable-gpu-watchdog", "--disable-crashpad-for-testing",
    "--use-angle=" + (process.env.GRASS_ANGLE ?? (process.platform === "win32" ? "vulkan" : "gl")),
    "about:blank"], { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
chrome.stderr.pipe(browserLog);
chrome.on("error", error => console.error(error.message));

let socket, nextId = 1;
const replies = new Map();
const send = (method, params = {}) => new Promise((resolve, reject) => {
    if (socket.readyState !== WebSocket.OPEN) return reject(new Error("Browser closed"));
    const id = nextId++;
    replies.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
});
const evaluate = async expression => {
    const { exceptionDetails, result } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
};

async function bindBrowser() {
    for (let i = 0; i < 240; i++) {
        if (chrome.exitCode !== null) throw new Error("Chromium exited. See browser.log");
        if (existsSync(activePort)) break;
        await wait(75);
    }
    const [port] = (await readFile(activePort, "utf8")).split(/\r?\n/);
    const tabs = await (await fetch("http://127.0.0.1:" + port + "/json/list")).json();
    socket = new WebSocket(tabs.find(tab => tab.type === "page").webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
        socket.addEventListener("open", resolve, { once: true });
        socket.addEventListener("error", reject, { once: true });
    });
    socket.addEventListener("message", ({ data }) => {
        const message = JSON.parse(data);
        const pending = replies.get(message.id);
        if (!pending) return;
        replies.delete(message.id);
        if (message.error) pending.reject(new Error(message.error.message));
        else pending.resolve(message.result);
    });
    socket.addEventListener("close", () => {
        for (const pending of replies.values()) pending.reject(new Error("Chromium disconnected"));
        replies.clear();
    });
    await send("Page.navigate", { url: "http://127.0.0.1:" + server.address().port });
    for (let i = 0; i < 300; i++) {
        const state = await evaluate("window.failure || window.stats || null").catch(() => null);
        if (typeof state === "string") throw new Error(state);
        if (state) {
            console.log(JSON.stringify(state));
            return;
        }
        await wait(150);
    }
    throw new Error("Renderer did not start");
}

async function encodeFrames(first, count, path, outputOptions, fixedSamples) {
    const file = encoder([...ffInput, ...outputOptions, path], true);
    sink = file.child.stdin;
    sink.on("error", () => {});
    try {
        for (let frame = first; frame < first + count; frame++) {
            const n = fixedSamples ?? (frame < 168 ? macroSamples : samples);
            await Promise.race([evaluate(`renderFrame(${frame},${width},${height},${n})`), file.done]);
        }
        sink.end();
        await file.done;
    } finally {
        sink?.end();
        sink = null;
    }
}

try {
    await bindBrowser();
    if (mode === "stills") {
        for (const second of (args[0] ?? "1.9,4.8,9.7,18.4,29.2,37.8").split(",").map(Number)) {
            const frame = Math.floor(second * fps);
            if (!Number.isInteger(frame) || frame < 0 || frame >= frames) throw new Error("Still time outside the film");
            const file = join(work, "still-" + pad(frame) + ".jpg");
            await encodeFrames(frame, 1, file, ["-vf", "vflip", "-frames:v", "1", "-q:v", "2"], samples);
            console.log(file);
        }
    } else {
        const first = args[0] === undefined ? 0 : Number(args[0]);
        const end = args[1] === undefined ? frames : Number(args[1]);
        if (!Number.isInteger(first) || !Number.isInteger(end) || first % block ||
            first < 0 || end > frames || first >= end || end % block) throw new Error("Frame limits must be multiples of 48 within 0 to 1008");
        const quality = process.env.GRASS_CRF ?? "15";
        for (let k = first; k < end; k += block) {
            const file = segment(k);
            if (existsSync(file)) continue;
            const partial = file.replace(".mp4", ".partial.mp4");
            const start = performance.now();
            await encodeFrames(k, block, partial, ["-an", "-vf", "vflip,scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p",
                "-c:v", "libx264", "-preset", "veryfast", "-crf", quality, "-threads", "4", "-profile:v", "high",
                "-x264-params", "aq-mode=3:deblock=-1,-1", "-g", String(block), "-color_primaries", "bt709",
                "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv"]);
            await rename(partial, file);
            console.log(`${k}–${k + block - 1}  ${((performance.now() - start) / 1000 / block).toFixed(2)} s/frame`);
        }
    }
} catch (error) {
    console.error(error);
    process.exitCode = 1;
} finally {
    if (socket?.readyState === WebSocket.OPEN) {
        await Promise.race([send("Browser.close").catch(() => {}), wait(1200)]);
        socket.close();
    }
    if (chrome.exitCode === null) chrome.kill();
    server.closeAllConnections();
    server.close();
}
