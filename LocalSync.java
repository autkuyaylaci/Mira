package app.mira.notlar;

import java.net.*;
import javax.net.ssl.*;
import java.io.*;
import java.security.*;
import java.security.spec.ECGenParameterSpec;
import android.security.keystore.*;
import java.util.*;
import static java.nio.charset.StandardCharsets.UTF_8;

/** Short-lived, foreground, single-peer pairing. Never starts at app launch. */
final class LocalSync {
    volatile String status="";
    private String pending;
    private volatile int generation;
    private ServerSocket listener;
    private Socket client;
    private static final int LIMIT=32*1024*1024;
    synchronized String receive(){String result=pending;pending=null;return result;}
    synchronized void stop(){
        generation++;
        try{if(listener!=null)listener.close();}catch(IOException ignored){}
        try{if(client!=null)client.close();}catch(IOException ignored){}
        status="";pending=null;
    }
    synchronized void start(String json){
        stop();
        status="Bağlantı hazırlanıyor…";
        int token=generation;
        new Thread(()->serve(json,token)).start();
    }
    static InetAddress address()throws Exception{
        InetAddress fallback=null;
        for(NetworkInterface nic: Collections.list(NetworkInterface.getNetworkInterfaces())){
            if(!nic.isUp()||nic.isLoopback()||nic.isVirtual())continue;
            for(InetAddress ip:Collections.list(nic.getInetAddresses())){
                if(!(ip instanceof Inet4Address)||!ip.isSiteLocalAddress())continue;
                if(nic.getName().startsWith("wlan"))return ip;
                if(fallback==null)fallback=ip;
            }
        }
        if(fallback!=null)return fallback;
        throw new IOException();
    }
    void serve(String json,int token){
        String result="Bağlantı kurulamadı. Wi-Fi ağını kontrol et.";
        try {
            byte[] outgoing=json.getBytes(UTF_8);
            if(outgoing.length>LIMIT){result="Eşitleme sınırı 32 MB.";return;}
            InetAddress ip=address();
            String alias="MiraLocalPair";
            KeyStore ks=KeyStore.getInstance("AndroidKeyStore");
            ks.load(null);
            if(!ks.containsAlias(alias)){
                KeyPairGenerator generator=KeyPairGenerator.getInstance("EC","AndroidKeyStore");
                generator.initialize(new KeyGenParameterSpec.Builder(alias,KeyProperties.PURPOSE_SIGN|KeyProperties.PURPOSE_VERIFY)
                    .setAlgorithmParameterSpec(new ECGenParameterSpec("secp256r1"))
                    .setDigests(KeyProperties.DIGEST_SHA256,KeyProperties.DIGEST_SHA384,KeyProperties.DIGEST_SHA512).build());
                generator.generateKeyPair();
            }
            KeyManagerFactory km=KeyManagerFactory.getInstance(KeyManagerFactory.getDefaultAlgorithm());
            km.init(ks,null);
            SSLContext context=SSLContext.getInstance("TLS");
            context.init(km.getKeyManagers(),null,null);
            String pin=String.format(Locale.ROOT,"%08d",new SecureRandom().nextInt(100000000));
            StringBuilder identity=new StringBuilder();
            byte[] digest=MessageDigest.getInstance("SHA-256").digest(ks.getCertificate(alias).getEncoded());
            for(int i=0;i<10;i++)identity.append(String.format(Locale.ROOT,"%02X",digest[i]));
            try(SSLServerSocket socket=(SSLServerSocket)context.getServerSocketFactory().createServerSocket(42971,2,ip)){
                socket.setEnabledProtocols(new String[]{"TLSv1.2"});
                synchronized(this){
                    if(generation!=token)return;
                    listener=socket;
                    status="Windows’ta bu adres ve kodu gir.\nAdres   "+ip.getHostAddress()+"\nKod   "+pin+
                        "\nCihaz kimliği\n"+identity+"\nBu pencereyi açık tut. Süre 3 dakika.";
                }
                long until=System.currentTimeMillis()+180000;
                result="Bağlantı süresi doldu veya kod hatalı. Tekrar dene.";
                for(int i=0;i<4&&generation==token;i++){
                    long remaining=until-System.currentTimeMillis();if(remaining<=0)return;
                    socket.setSoTimeout((int)remaining);
                    try(SSLSocket peer=(SSLSocket)socket.accept()){
                        if(!peer.getInetAddress().isSiteLocalAddress())continue;
                        synchronized(this){if(generation!=token)return;client=peer;}
                        peer.setSoTimeout(45000);peer.startHandshake();
                        DataInputStream input=new DataInputStream(peer.getInputStream());
                        DataOutputStream output=new DataOutputStream(new BufferedOutputStream(peer.getOutputStream()));
                        byte[] code=new byte[8];input.readFully(code);
                        if(!MessageDigest.isEqual(code,pin.getBytes(UTF_8)))continue;
                        output.writeInt(120);output.flush();
                        int count=input.readInt();
                        if(count<=0||count>LIMIT)continue;
                        byte[] bytes=new byte[count];input.readFully(bytes);
                        output.writeInt(outgoing.length);output.write(outgoing);output.flush();
                        if(input.readInt()!=121)return;
                        synchronized(this){
                            if(generation==token){pending=new String(bytes,UTF_8);result="OK";}
                        }
                        return;
                    }catch(SocketTimeoutException timeout){return;}
                    catch(IOException ignored){if(generation!=token)return;}
                }
            }
        }catch(Exception ignored){}
        finally{synchronized(this){if(generation==token)status=result;}}
    }
}
