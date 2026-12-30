param([string]$entry="film")
node_modules\.bin\esbuild.cmd "$entry.mjs" --bundle --platform=node --external:webgpu --format=esm --outfile=run.mjs
if ($LASTEXITCODE) {exit 1}
node --max-old-space-size=6000 run.mjs @args
