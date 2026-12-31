# The radio calls, spoken by the two voices that come with Windows. sound.py runs this and puts the result through a "radio".
#   powershell -File src/voices.ps1 WORKDIR     writes WORKDIR/say-NAME.wav
param([string]$Work)
Add-Type -AssemblyName System.Speech
$pilot = 'Microsoft David Desktop'; $control = 'Microsoft Zira Desktop'
$lines = @(
  @('up', $pilot, 1, 'Two, stay on me. We are going upstairs.'),
  @('nose', $control, 2, 'Eagle flight, two bandits. On your nose.'),
  @('break', $pilot, 5, 'Missile! Break left!'),
  @('fox', $pilot, 3, 'Good tone. Fox two!'),
  @('one', $pilot, 0, 'Splash one.'),
  @('deck', $pilot, 2, 'The other one is running for the deck!'),
  @('two', $pilot, 0, 'Splash two.'),
  @('home', $pilot, -1, 'Eagle flight. Let''s go home.')
)
$fmt = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(48000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
foreach ($l in $lines) {
  $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.SelectVoice($l[1]); $s.Rate = $l[2]
  $s.SetOutputToWaveFile((Join-Path $Work "say-$($l[0]).wav"), $fmt); $s.Speak($l[3]); $s.Dispose()
}
