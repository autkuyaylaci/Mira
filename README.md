# Mira Notlar

Geliştirici **@autkuyaylaci**

Windows ve Android için çevrimdışı defter, PDF notları ve çalışma araçları. Tema menüsü sistem görünümünü izler veya beyaz, antrasit ve siyah olarak ayarlanabilir.

## Derleme
Windows PowerShell ile proje kökünde çalıştırın. Derleme araçları ve imzalama bilgileri depoya dahil edilmez.

- Windows için Microsoft.Web.WebView2 1.0.2903.40 NuGet paketini build dizinine açın. .NET Framework 4.8 ve WebView2 Runtime gerekir. windows.ps1 ile derleyin.
- Android için build dizinine JDK 17 (jdk17 ile başlayan klasör), Android 36 platformu (android-36) ve Android Build Tools 35 (android-15) koyun. android.ps1 yerel yayın anahtarını gerektirir. play.ps1 ayrıca build/bundletool.jar 1.18.3 kullanır.
- Windows testlerini Windows\Mira.exe --test ile geçici profilde çalıştırın.

## Lisans
Mira'nın özgün kaynak kodu [MIT Lisansı](LICENSE) kapsamında sunulur. Telif hakkı © 2026 @autkuyaylaci.

PDF.js ve pdf-lib kendi lisanslarına tabidir. Lisans metinleri [pdf](pdf) klasöründedir.
