package app.mira.notlar;
import android.app.*;
import android.os.Bundle;
import android.webkit.*;
import android.content.Intent;
import android.net.Uri;
import android.widget.Toast;
import android.util.AtomicFile;
import java.io.*;
import static java.nio.charset.StandardCharsets.UTF_8;

public class Main extends Activity {
    PermissionRequest micRequest;
    public void onRequestPermissionsResult(int code,String[] perms,int[] results){
        super.onRequestPermissionsResult(code,perms,results);
        if(code==8&&micRequest!=null){
            if(results.length>0&&results[0]==0)micRequest.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
            else micRequest.deny();
            micRequest=null;
        }
    }
    WebView view;
    ValueCallback<Uri[]> picker;
    String export;
    StringBuilder pdf;
    final LocalSync local=new LocalSync();
    volatile Uri sharedUri;
    volatile boolean choosing;
    final class Store {
        @JavascriptInterface public boolean darkMode(){
            return (getResources().getConfiguration().uiMode & 48)==32;
        }
        final AtomicFile file = new AtomicFile(new File(getFilesDir(),"notlar.json"));
        @JavascriptInterface public void share(String json){local.start(json);}
        @JavascriptInterface public String progress(){return local.status;}
        @JavascriptInterface public String incoming(){return local.receive();}
        @JavascriptInterface public void disconnect(){local.stop();}
        private String lastText;
        @JavascriptInterface public void chooseShared(){
            choosing=true;sharedUri=null;
            runOnUiThread(()->startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION),4));
        }
        String contents(Uri uri)throws IOException{
            try(InputStream in=getContentResolver().openInputStream(uri)){
                ByteArrayOutputStream buffer=new ByteArrayOutputStream();
                byte[] part=new byte[16384];int size;
                while((size=in.read(part))!=-1){
                    if(buffer.size()+size>33554432)throw new IOException();
                    buffer.write(part,0,size);
                }
                return buffer.toString("UTF-8");
            }
        }
        @JavascriptInterface public String readShared(){
            if(choosing)return "?";
            if(sharedUri==null)return "";
            try{return lastText=contents(sharedUri);}catch(Exception e){return "!";}
        }
        @JavascriptInterface public boolean writeShared(String data){
            Uri uri=sharedUri;
            try{
                if(lastText==null||!lastText.equals(contents(uri)))return false;
                try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){
                    out.write(data.getBytes(UTF_8));
                }
                lastText=data;return true;
            }catch(Exception e){return false;}
        }
        @JavascriptInterface public void dropShared(){sharedUri=null;choosing=false;lastText=null;}
        @JavascriptInterface public void pdfStart(){pdf=new StringBuilder();}
        @JavascriptInterface public void pdfPart(String part){pdf.append(part);}
        @JavascriptInterface public void pdfFinish(){
            runOnUiThread(()->startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE).setType("application/pdf")
                .putExtra(Intent.EXTRA_TITLE,"Mira-notlar.pdf"),3));
        }
        @JavascriptInterface public synchronized String read() {
            try { return new String(file.readFully(), UTF_8); }
            catch(FileNotFoundException e){return file.getBaseFile().exists()?"!":"";}
            catch(IOException e){return "!";}
        }
        @JavascriptInterface public synchronized boolean write(String data) {
            FileOutputStream out=null;
            try {
                out=file.startWrite();
                out.write(data.getBytes(UTF_8));
                file.finishWrite(out);
                return true;
            } catch(IOException e){file.failWrite(out);return false;}
        }
        @JavascriptInterface public void backup(String data){
            runOnUiThread(()->{
                export=data;
                startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("application/json")
                    .putExtra(Intent.EXTRA_TITLE,data.startsWith("{\"miraSync\":")?"Mira-Sync.json":"Mira.json"),2);
            });
        }
    }
    protected void onCreate(Bundle b){
        super.onCreate(b);
        view=new WebView(this);
        setContentView(view);
        if(android.os.Build.VERSION.SDK_INT>=33){
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,this::goBack);
        }
        view.setOnApplyWindowInsetsListener((v,i)->{
            v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),
                i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());
            return i;
        });
        WebSettings settings=view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        // Local HTTPS origin for modules. The client intercepts all requests and
        // returns empty responses for anything outside the packaged assets.
        settings.setBlockNetworkLoads(false);
        view.addJavascriptInterface(new Store(),"MiraAndroid");
        view.setWebViewClient(new WebViewClient(){
            public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
                Uri u=r.getUrl();
                if("https".equals(u.getScheme())&&"mira.invalid".equals(u.getHost())){
                    String path=u.getPath().substring(1);
                    if(path.matches("index\\.html|[a-z]+\\.js|pdf/[a-z.-]+\\.m?js")){
                        try{return new WebResourceResponse(path.endsWith(".html")?"text/html":"application/javascript","UTF-8",getAssets().open(path));}
                        catch(IOException ignored){}
                    }
                }
                return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
            }
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r){return true;}
            public void onPageFinished(WebView v,String url){
                v.evaluateJavascript("window.ready===true",value->{
                    if(!"true".equals(value))message("Notlar açılamadı. Android System WebView sürümünü kontrol et.");
                });
            }
        });
        view.setWebChromeClient(new WebChromeClient(){
            public void onPermissionRequest(PermissionRequest request){
                if(!"https://mira.invalid".equals(request.getOrigin().toString().replaceAll("/$","")) ||
                   !java.util.Arrays.asList(request.getResources()).contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)){
                    request.deny();return;
                }
                if(checkSelfPermission(android.Manifest.permission.RECORD_AUDIO)==0)
                    request.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                else{
                    micRequest=request;
                    requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO},8);
                }
            }
            public void onPermissionRequestCanceled(PermissionRequest r){if(r==micRequest)micRequest=null;}
            public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> callback,FileChooserParams params){
                if(picker!=null)picker.onReceiveValue(null);
                picker=callback;
                startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType(java.util.Arrays.asList(params.getAcceptTypes()).contains("application/pdf")?"application/pdf":"*/*"),1);
                return true;
            }
        });
        view.loadUrl("https://mira.invalid/index.html");
    }
    void message(String s){Toast.makeText(this,s,Toast.LENGTH_LONG).show();}
    protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        Uri uri=result==RESULT_OK && data!=null?data.getData():null;
        if(code==4&&choosing){sharedUri=uri;choosing=false;}
        if(code==3){
            final StringBuilder bytes=pdf;pdf=null;
            if(uri!=null&&bytes!=null)new Thread(()->{
                try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){
                    out.write(android.util.Base64.decode(bytes.toString(),android.util.Base64.DEFAULT));
                    runOnUiThread(()->message("PDF kaydedildi."));
                }catch(Exception e){runOnUiThread(()->message("PDF kaydedilemedi."));}
            }).start();
        }
        if(code==1 && picker!=null){
            picker.onReceiveValue(uri==null?null:new Uri[]{uri});picker=null;
        }
        if(code==2){
            if(uri!=null && export!=null){
                try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){
                    if(out==null)throw new IOException();
                    out.write(export.getBytes(UTF_8));
                    message("Yedek kaydedildi.");
                }catch(Exception e){message("Yedek kaydedilemedi.");}
            }
            export=null;
        }
    }
    public void onBackPressed(){goBack();}
    protected void onDestroy(){local.stop();super.onDestroy();}
    void goBack(){
        view.evaluateJavascript("(()=>{if(lab.open){lab.close();return true}if(document.querySelector('#palette[open]')){document.querySelector('#palette').close();return true}if(pairOpen()){endPair();return true}if(document.querySelector('#privacy[open]')){document.querySelector('#privacy').close();return true}if(drawing.classList.contains('full')){expandBoard(false);return true}if(cur){closeNote();return true}if(side.classList.contains('open')){side.classList.remove('open');return true}return dirty})()",
            handled->{if(!"true".equals(handled))finish();});
    }
}
