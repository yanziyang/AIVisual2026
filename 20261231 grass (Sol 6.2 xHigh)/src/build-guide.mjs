import { readFile, mkdir, writeFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const src = dirname(fileURLToPath(import.meta.url));
const root = dirname(src);
const work = resolve(process.env.GRASS_WORK ?? join(root, ".render"));
const ffmpeg = process.env.FFMPEG ?? "ffmpeg";
const master = join(root, "The Shape of Wind.mp4");
const template = await readFile(join(src, "guide.html"), "utf8");
const windSource = await readFile(join(src, "geometry.js"), "utf8");
await mkdir(work, { recursive: true });

function encode(args) {
    const result = spawnSync(ffmpeg, ["-v", "error", "-y", ...args], { stdio: "inherit", windowsHide: true });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error("FFmpeg failed building the offline guide");
}

const times = { COVER: 1.9, HERO: 29.2, DROP: 3.1, LOW: 10.9, WAVE: 20.8, END: 39.2 };
const data = {};
for (const [name, second] of Object.entries(times)) {
    const thumbnail = join(work, "guide-" + name.toLowerCase() + ".jpg");
    const width = name === "HERO" || name === "COVER" ? 1440 : 768;
    encode(["-ss", String(second), "-i", master, "-map", "0:v:0", "-frames:v", "1",
        "-vf", "scale=" + width + ":-2", "-q:v", "3", thumbnail]);
    data[name] = "data:image/jpeg;base64," + (await readFile(thumbnail)).toString("base64");
}

const preview = join(work, "guide-preview.mp4");
encode(["-i", master, "-map", "0:v:0", "-map", "0:a:0", "-vf", "scale=960:540:flags=lanczos",
    "-c:v", "libx264", "-preset", "medium", "-crf", "22", "-maxrate", "2800k", "-bufsize", "4200k",
    "-pix_fmt", "yuv420p", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
    "-c:a", "aac", "-b:a", "144k", "-movflags", "+faststart", preview]);
data.FILM = "data:video/mp4;base64," + (await readFile(preview)).toString("base64");
data.WIND = runInNewContext(windSource + "\nbreeze.toString()", {}, { timeout: 1000 });

const html = template.replace(/\{\{([A-Z]+)\}\}/g, (_, key) => {
    if (!Object.hasOwn(data, key)) throw new Error("Missing template value " + key);
    return data[key];
});
const guide = join(root, "The Shape of Wind - Production Notes.html");
await writeFile(guide, html);
console.log(guide);
