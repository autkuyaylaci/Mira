using System;
using System.IO;
using System.Text;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using System.Threading;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[ComVisible(true),ClassInterface(ClassInterfaceType.AutoDual)]
public sealed class Notebook {
    readonly Peer peer=new Peer(Peer.Ask);
    public void join(string ip,string code,string json){peer.Start(ip,code,json);}
    public string progress(){return peer.Status;}
    public string incoming(){var data=peer.Received;peer.Received=null;return data;}
    public void disconnect(){peer.Cancel();}
    volatile string sharedPath="";
    string checkedText;
    public void chooseShared(){
        sharedPath="?";
        var thread=new Thread(delegate(){
            using(var pick=new OpenFileDialog()){
                pick.Title="Mira eşitleme dosyasını seç";
                pick.Filter="Mira eşitleme|*.json";
                string choice=pick.ShowDialog()==DialogResult.OK?pick.FileName:"";
                if(sharedPath=="?")sharedPath=choice;
            }
        });
        thread.SetApartmentState(ApartmentState.STA);
        thread.Start();
    }
    public string readShared(){
        var file=sharedPath;
        if(file=="?"||file=="")return file;
        if(new FileInfo(file).Length>33554432)throw new IOException();
        return checkedText=File.ReadAllText(file);
    }
    public bool writeShared(string text){
        var file=sharedPath;
        if(string.IsNullOrEmpty(checkedText)||checkedText!=File.ReadAllText(file))return false;
        string temp=file+"."+Guid.NewGuid()+".tmp";
        File.WriteAllText(temp,text);
        File.Replace(temp,file,null);
        checkedText=text;
        return true;
    }
    public void dropShared(){sharedPath="";checkedText=null;}
    internal bool CheckSharedFile(string folder){
        sharedPath=Path.Combine(folder,"Mira-Sync.json");
        const string first="{\"miraSync\":1}";
        File.WriteAllText(sharedPath,first);
        if(readShared()!=first || !writeShared("next") || readShared()!="next")return false;
        File.WriteAllText(sharedPath,"changed");
        bool safe=!writeShared("stale") && readShared()=="changed";
        dropShared();return safe;
    }
    readonly string path;
    public Notebook(string root) {
        Directory.CreateDirectory(root);
        path=Path.Combine(root,"notlar.json");
    }
    public string read() {
        return File.Exists(path) ? File.ReadAllText(path) : "";
    }
    public bool write(string json) {
        try {
            var bytes=Encoding.UTF8.GetBytes(json);
            using(var f=new FileStream(path+".tmp",FileMode.Create,FileAccess.Write,FileShare.None)){
                f.Write(bytes,0,bytes.Length);
                f.Flush(true);
            }
            if(File.Exists(path)) File.Replace(path+".tmp",path,path+".bak");
            else File.Move(path+".tmp",path);
            return true;
        } catch { return false; }
    }
}
class Mira:Form {
    readonly WebView2 web=new WebView2();
    readonly string root;
    readonly bool test;
    Mira(bool testing){
        test=testing;
        root=test ? Path.Combine(Path.GetTempPath(),"Mira-test-"+Guid.NewGuid()) :
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments),"Mira Notlar");
        Text="Mira Notlar";
        Width=1190; Height=800; MinimumSize=new System.Drawing.Size(540,460);
        StartPosition=FormStartPosition.CenterScreen;
        Icon=System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        web.Dock=DockStyle.Fill; Controls.Add(web);
        Shown+=Start;
    }
    async void Start(object sender,EventArgs args){
        try {
            var book=new Notebook(root);
            var profile=Path.Combine(test?root:Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"MiraNotlar","View");
            var env=await CoreWebView2Environment.CreateAsync(null,profile);
            await web.EnsureCoreWebView2Async(env);
            var core=web.CoreWebView2;
            core.Settings.AreDevToolsEnabled=false;
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.AreBrowserAcceleratorKeysEnabled=false;
            core.NewWindowRequested+=(s,e)=>e.Handled=true;
            const string home="https://mira.invalid/index.html";
            bool loaded=false;
            core.SetVirtualHostNameToFolderMapping("mira.invalid",Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"ui"),CoreWebView2HostResourceAccessKind.Deny);
            core.NavigationStarting+=(s,e)=>{if(loaded||e.Uri!=home)e.Cancel=true;};
            core.AddHostObjectToScript("notebook",book);
            core.NavigationCompleted+=async (s,e)=>{
                try {
                    if(loaded)return;
                    if(e.IsSuccess && await core.ExecuteScriptAsync("document.title")== "\"\"")return;
                    loaded=true;
                    if(test && await core.ExecuteScriptAsync("window.ready===true")!="true")
                        throw new Exception(e.WebErrorStatus+" "+await core.ExecuteScriptAsync("[location.href.slice(0,40),document.title,window.err]"));
                    if(await core.ExecuteScriptAsync("window.ready===true")!="true")
                        throw new Exception("Notlar okunamadı. Dosyalarınızı kontrol edin: "+root);
                    if(test){
                        if(!book.CheckSharedFile(root))throw new Exception("File sync failed");
                        await core.ExecuteScriptAsync("window.alert=m=>window.report=m;");
                        await core.ExecuteScriptAsync(File.ReadAllText(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"..","checks.js")));
                        var res="null";
                        for(int i=0;i<150 && res=="null";i++){
                            await System.Threading.Tasks.Task.Delay(100);
                            res=await core.ExecuteScriptAsync("window.report");
                        }
                        if(res!="\"passed\"" || !book.read().Contains("İstanbul") || !File.Exists(Path.Combine(root,"notlar.json.bak")))throw new Exception("Test failed: "+res);
                        Environment.Exit(0);
                    }
                } catch(Exception err){Fail(err);}
            };
            core.Navigate(home);
        } catch(Exception err){Fail(err);}
    }
    void Fail(Exception e){
        if(test){File.WriteAllText(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"test-error.txt"),e.ToString());Environment.Exit(1);}
        MessageBox.Show(e.Message,"Mira");Close();
    }
    [DllImport("user32.dll")]static extern bool SetProcessDPIAware();
    [STAThread]static void Main(string[] args){
        bool test=args.Length==1 && args[0]=="--test", first;
        using(var mutex=new Mutex(true,test?Guid.NewGuid().ToString():"Local\\MiraNotlarDesktop",out first)){
            if(!first){MessageBox.Show("Mira zaten açık.");return;}
            SetProcessDPIAware();Application.EnableVisualStyles();Application.Run(new Mira(test));
        }
    }
}
