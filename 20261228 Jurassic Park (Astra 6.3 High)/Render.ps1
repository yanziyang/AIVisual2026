#Requires -Version 7.4
param([switch]$PrepareOnly,[switch]$Preview,[switch]$Reuse)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
Set-Location -LiteralPath $PSScriptRoot
New-Item -ItemType Directory -Path work -Force | Out-Null
$env:DOTNET_CLI_HOME = "$PWD\work"
$env:DOTNET_CLI_TELEMETRY_OPTOUT = '1'
if (!$Reuse) {
    Get-ChildItem src/art -Filter *.png | ForEach-Object {
        ffmpeg -y -v error -i $_.FullName -vf "scale=1920:1080:flags=lanczos" -pix_fmt bgra -f rawvideo "work/$($_.BaseName).bin"
    }
    Add-Type -AssemblyName System.Drawing
    $mp = [Drawing.Bitmap]::new(3840,2160)
    $g = [Drawing.Graphics]::FromImage($mp)
    $g.Clear([Drawing.Color]::Black)
    $g.SmoothingMode = 'AntiAlias'
    $path = [Drawing.Drawing2D.GraphicsPath]::new()
    $font = [Drawing.FontFamily]::new('Baskerville Old Face')
    $fmt = [Drawing.StringFormat]::GenericTypographic
    foreach($c in 'CALDERA'.ToCharArray()){
        $x = if($path.PointCount){$path.GetBounds().Right+74}else{0}
        $path.AddString([string]$c,$font,0,472,[Drawing.PointF]::new($x,0),$fmt)
    }
    $b = $path.GetBounds()
    $g.TranslateTransform(1920-$b.X-$b.Width/2,1080-$b.Y-$b.Height/2)
    $g.FillPath([Drawing.Brushes]::White,$path)
    $mp.Save("$PWD/work/mask.png",[Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose()
    $mp.Dispose()
    ffmpeg -y -v error -i work/mask.png -vf "scale=1920:1080:flags=lanczos" -pix_fmt bgra -f rawvideo work/title.bin
}
if ($PrepareOnly){return}
dotnet build src -c Release --nologo -o work/bin
if ($Preview){
    dotnet work/bin/Caldera.dll test | ffmpeg -v error -y -f rawvideo -pix_fmt bgra -s 1920x1080 -i - -vf "scale=432:243,tile=4x4" -frames:v 1 -q:v 2 work/check.jpg
    return
}
& ./src/Mix.ps1
dotnet work/bin/Caldera.dll 2>work/render.log | ffmpeg -v error -y -f rawvideo -pix_fmt bgra -s 1920x1080 -framerate 24 -i - -i work/mix.wav -vf "scale=out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p" -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:v libx264 -preset veryfast -threads 4 -crf 15 -c:a aac -b:a 256k -movflags +faststart -metadata title="CALDERA" Caldera.mp4
ffprobe -v error -show_entries stream=codec_name,width,height,duration,nb_frames -of compact Caldera.mp4
ffmpeg -v error -y -i Caldera.mp4 -c:v libx264 -crf 21 -preset veryfast -threads 6 -c:a copy -movflags +faststart work/inline.mp4
python src/guide.py
