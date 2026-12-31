# The radio calls, spoken by the two voices that come with Windows. sound.py runs this and puts the result through a "radio".
#   powershell -File src/voices.ps1 WORKDIR     writes WORKDIR/say-NAME.wav
param([string]$Work)
Add-Type -AssemblyName System.Speech
$crew = 'Microsoft David Desktop'; $ground = 'Microsoft Zira Desktop'
$lines = @(
  @('morning', $ground, 0, 'Dragon, Houston. Sunrise coming up.'),
  @('copy', $crew, 0, 'Copy, Houston. We are ready.'),
  @('go', $ground, 0, 'Dragon, you are go for docking.'),
  @('ten', $crew, -1, 'Ten meters.'),
  @('capture', $crew, -1, 'Contact. Soft capture.'),
  @('welcome', $ground, 0, 'Docking complete. Welcome aboard, Dragon.')
)
$fmt = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(48000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
foreach ($l in $lines) {
  $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.SelectVoice($l[1]); $s.Rate = $l[2]
  $s.SetOutputToWaveFile((Join-Path $Work "say-$($l[0]).wav"), $fmt); $s.Speak($l[3]); $s.Dispose()
}
