using System;
using System.IO;
using System.Text;
using System.Net;
using System.Net.Sockets;
using System.Net.Security;
using System.Security.Authentication;
using System.Security.Cryptography;
using System.Threading.Tasks;
using System.Windows.Forms;

internal sealed class Peer {
    const int Limit=32*1024*1024;
    internal volatile string Status="";
    internal string Received;
    TcpClient connection;
    int generation;
    readonly Func<string,bool> confirm;
    internal Peer(Func<string,bool> verify){confirm=verify;}
    internal static bool Ask(string identity){
        return MessageBox.Show("Tabletteki cihaz kimliği bu değerle birebir eşleşiyor mu?\n\n"+identity+
                "\n\nYalnızca aynıysa ve iki cihaz da sana aitse onayla.",
                "Mira · Bağlantı onayı",MessageBoxButtons.YesNo,MessageBoxIcon.Question,
                MessageBoxDefaultButton.Button2)==DialogResult.Yes;
    }
    internal void Cancel(){
        lock(this){
            generation++;if(connection!=null)connection.Close();
            connection=null;Status="";Received=null;
        }
    }
    static byte[] Read(Stream stream,int size){
        if(size<1||size>Limit)throw new InvalidDataException();
        var bytes=new byte[size];int pos=0;
        while(pos<size){
            int count=stream.Read(bytes,pos,size-pos);
            if(count==0)throw new EndOfStreamException();
            pos+=count;
        }
        return bytes;
    }
    static int Number(Stream stream){return IPAddress.NetworkToHostOrder(BitConverter.ToInt32(Read(stream,4),0));}
    static void Send(Stream stream,byte[] data){stream.Write(data,0,data.Length);}
    static void Number(Stream stream,int n){Send(stream,BitConverter.GetBytes(IPAddress.HostToNetworkOrder(n)));}
    internal void Start(string address,string pin,string data){
        Cancel();
        int session=generation;
        Status="Tablete bağlanılıyor…";
        Task.Run(delegate{
            string message="Bağlantı kurulamadı. Ağ, kod ve cihaz kimliğini kontrol et.",result=null;
            try{
                var ip=IPAddress.Parse(address);
                var a=ip.GetAddressBytes();
                if(a.Length!=4||!(a[0]==10||a[0]==192&&a[1]==168||a[0]==172&&a[1]>=16&&a[1]<=31))return;
                var bytes=Encoding.UTF8.GetBytes(data);
                if(bytes.Length>Limit){message="Eşitleme sınırı 32 MB.";return;}
                using(var tcp=new TcpClient()){
                    lock(this){if(session!=generation)return;connection=tcp;}
                    if(!tcp.ConnectAsync(ip,42971).Wait(8000))return;
                    tcp.SendTimeout=30000;tcp.ReceiveTimeout=30000;
                    using(var ssl=new SslStream(tcp.GetStream(),false,(sender,cert,chain,errors)=>{
                        if(cert==null)return false;
                        using(var sha=SHA256.Create()){
                            var hash=sha.ComputeHash(cert.GetRawCertData());
                            return confirm(BitConverter.ToString(hash,0,10).Replace("-",""));
                        }
                    })){
                        ssl.AuthenticateAsClient("mira.local",null,SslProtocols.Tls12,false);
                        Send(ssl,Encoding.ASCII.GetBytes(pin));
                        if(Number(ssl)!=120)return;
                        Number(ssl,bytes.Length);Send(ssl,bytes);
                        result=Encoding.UTF8.GetString(Read(ssl,Number(ssl)));
                        Number(ssl,121);ssl.Flush();message="OK";
                    }
                }
            }catch(Exception){}
            finally{lock(this){if(session==generation){Received=result;Status=message;connection=null;}}}
        });
    }
}
