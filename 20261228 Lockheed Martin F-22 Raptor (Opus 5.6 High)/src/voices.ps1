# The radio calls, spoken by the two voices that come with Windows. sound.py runs this and puts the result through a "radio".
#   powershell -File src/voices.ps1 WORKDIR     writes WORKDIR/say-NAME.wav
param([string]$Work)
Add-Type -AssemblyName System.Speech
$pilot = 'Microsoft David Desktop'; $control = 'Microsoft Zira Desktop'
$lines = @(
  @('nose', $control, 2, 'Raptor One. Single bandit, on your nose.'),
  @('contact', $pilot, 2, 'Raptor One. Contact.'),
  @('six', $pilot, 4, 'He is on my six!'),
  @('fox', $pilot, 3, 'Fox three!'),
  @('splash', $pilot, 0, 'Splash one.'),
  @('home', $control, 1, 'Good kill, Raptor One. Come on home.')
)
$fmt = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(48000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
foreach ($l in $lines) {
  $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.SelectVoice($l[1]); $s.Rate = $l[2]
  $s.SetOutputToWaveFile((Join-Path $Work "say-$($l[0]).wav"), $fmt); $s.Speak($l[3]); $s.Dispose()
}
