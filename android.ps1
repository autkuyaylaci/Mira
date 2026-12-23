$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$jdk=(Get-ChildItem build -Directory -Filter 'jdk17*' | Select-Object -First 1).FullName
$java="$jdk\bin\java.exe"
$bt="$PSScriptRoot\build\android-15"
$jar="$PSScriptRoot\build\android-36\android.jar"
function Check-Build {if($LASTEXITCODE){throw "Build failed $LASTEXITCODE"}}
New-Item -Type Directory -Force build\assets,build\res\drawable,build\classes,build\dex | Out-Null
Copy-Item index.html,notebook.js,study.js,neon.js,audio.js,board.js,pair.js,merge.js build\assets
New-Item -Type Directory -Force build\assets\pdf | Out-Null
Copy-Item pdf\* build\assets\pdf
Copy-Item Mira.png build\res\drawable\mira.png
& "$bt\aapt2.exe" compile --dir build\res -o build\resources.zip
Check-Build
& "$bt\aapt2.exe" link --manifest AndroidManifest.xml -A build\assets -I $jar -o build\unsigned.apk build\resources.zip
Check-Build
& "$jdk\bin\javac.exe" -encoding UTF-8 --release 8 -classpath $jar -d build\classes Main.java LocalSync.java
Check-Build
& "$jdk\bin\jar.exe" cf build\app.jar -C build\classes .
Check-Build
& $java -cp "$bt\lib\d8.jar" com.android.tools.r8.D8 --lib $jar --min-api 26 --output build\dex build\app.jar
Check-Build
Push-Location build\dex
& "$bt\aapt.exe" add ..\unsigned.apk classes.dex
Check-Build
Pop-Location
& "$bt\zipalign.exe" -f 4 build\unsigned.apk build\aligned.apk
Check-Build
$dir="$env:LOCALAPPDATA\MiraNotlar\Signing"
New-Item -ItemType Directory -Force $dir | Out-Null
if(!(Test-Path "$dir\mira.p12")){throw 'Original signing key required'}else{
 $env:MIRA_SIGN=[System.Net.NetworkCredential]::new('',(Get-Content "$dir\key.txt" | ConvertTo-SecureString)).Password
}
try{
 & $java -jar "$bt\lib\apksigner.jar" sign --ks "$dir\mira.p12" --ks-pass env:MIRA_SIGN --out Mira.apk build\aligned.apk
 Check-Build
}finally{$env:MIRA_SIGN=$null}
& $java -jar "$bt\lib\apksigner.jar" verify --verbose Mira.apk
Check-Build
& "$bt\aapt.exe" dump badging Mira.apk | Select-String 'package:|sdkVersion|launchable-activity'
