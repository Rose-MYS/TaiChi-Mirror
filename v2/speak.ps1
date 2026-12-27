param([string]$Folder)
$ErrorActionPreference='Stop'
$voice=New-Object -ComObject SAPI.SpVoice
$chosen=$voice.GetVoices() | Where-Object { $_.GetAttribute('Language') -match '(^|;)804(;|$)' } | Select-Object -First 1
if (-not $chosen) {throw "No Simplified Chinese SAPI voice"}
$voice.Voice=$chosen
$voice.Rate=-1
$phrases=Get-Content -Encoding utf8 -Raw -LiteralPath (Join-Path $Folder 'phrases.json') | ConvertFrom-Json
foreach($phrase in $phrases){
    $path=Join-Path $Folder $phrase.file
    if(Test-Path -LiteralPath $path){continue}
    $stream=New-Object -ComObject SAPI.SpFileStream
    $stream.Format.Type=22
    $stream.Open($path,3,$false)
    try {
        $voice.AudioOutputStream=$stream
        $null=$voice.Speak([string]$phrase.text,0)
    } finally { $stream.Close() }
}
Write-Output $chosen.GetDescription()
