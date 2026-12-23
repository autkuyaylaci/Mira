$ErrorActionPreference='Stop'
. "$PSScriptRoot\android.ps1"
$bundle="$PSScriptRoot\build\bundletool.jar"
if((Get-FileHash $bundle).Hash -ne 'A099CFA1543F55593BC2ED16A70A7C67FE54B1747BB7301F37FDFD6D91028E29'){throw "Check bundletool 1.18.3"}
$stage=Join-Path "$PSScriptRoot\build" ([guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force "$stage\manifest","$stage\dex",Play | Out-Null
& "$bt\aapt2.exe" link --proto-format --manifest AndroidManifest.xml -A build\assets -I $jar -o build\module.zip build\resources.zip
Check-Build
tar.exe -xf build\module.zip -C $stage
Check-Build
Move-Item -LiteralPath "$stage\AndroidManifest.xml" -Destination "$stage\manifest"
Copy-Item build\dex\classes.dex "$stage\dex"
& "$jdk\bin\jar.exe" cMf build\base.zip -C $stage .
Check-Build
& $java -jar $bundle build-bundle --modules=build/base.zip --output=build/unsigned.aab --overwrite
Check-Build
$env:MIRA_SIGN=[System.Net.NetworkCredential]::new('',(Get-Content "$dir\key.txt" | ConvertTo-SecureString)).Password
try{
 & "$jdk\bin\jarsigner.exe" -keystore "$dir\mira.p12" -storepass:env MIRA_SIGN -signedjar Play\Mira.aab build\unsigned.aab mira
 Check-Build
 & $java -jar $bundle validate --bundle=Play/Mira.aab
 Check-Build
 & "$jdk\bin\jarsigner.exe" -verify Play\Mira.aab
 Check-Build
 & $java -jar $bundle build-apks --bundle=Play/Mira.aab --output=build/test.apks --mode=universal --overwrite
 Check-Build
}finally{$env:MIRA_SIGN=$null}
tar.exe -xf build\test.apks -C build universal.apk
Check-Build
& "$bt\aapt.exe" dump badging build\universal.apk | Select-String 'package:|sdkVersion|launchable-activity|uses-permission'
Check-Build
$env:MIRA_SIGN=[System.Net.NetworkCredential]::new('',(Get-Content "$dir\key.txt" | ConvertTo-SecureString)).Password
try{
 & $java -jar "$bt\lib\apksigner.jar" sign --ks "$dir\mira.p12" --ks-pass env:MIRA_SIGN --out Play\Mira-1.4.1.apk build\universal.apk
 Check-Build
}finally{$env:MIRA_SIGN=$null}
& $java -jar "$bt\lib\apksigner.jar" verify --verbose Play\Mira-1.4.1.apk
Check-Build
