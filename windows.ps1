$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
New-Item -ItemType Directory -Force Windows | Out-Null
Copy-Item build\lib\net462\Microsoft.Web.WebView2.Core.dll, build\lib\net462\Microsoft.Web.WebView2.WinForms.dll, build\runtimes\win-x64\native\WebView2Loader.dll, build\LICENSE.txt, build\NOTICE.txt Windows
New-Item -ItemType Directory -Force Windows\ui\pdf | Out-Null
Copy-Item index.html,notebook.js,study.js,neon.js,audio.js,board.js,merge.js,pair.js Windows\ui
Copy-Item pdf\* Windows\ui\pdf
& "$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /codepage:65001 /target:winexe /platform:x64 /out:Windows\Mira.exe /win32icon:Mira.ico /r:Windows\Microsoft.Web.WebView2.Core.dll /r:Windows\Microsoft.Web.WebView2.WinForms.dll Mira.cs Peer.cs
if($LASTEXITCODE){throw 'Compilation failed'}
