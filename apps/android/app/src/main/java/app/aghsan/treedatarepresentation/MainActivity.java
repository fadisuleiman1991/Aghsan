package app.aghsan.treedatarepresentation;

import android.app.Activity;
import android.app.DownloadManager;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Message;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import android.view.View;
import android.view.WindowInsets;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.regex.Pattern;

public final class MainActivity extends Activity {
    static final String SITE = "https://quiet-branch-demo-fs26.fadi-suleiman-de.chatgpt.site/";
    static final String HOST = "quiet-branch-demo-fs26.fadi-suleiman-de.chatgpt.site";
    static final Pattern SHARE_TREE_URL = Pattern.compile(Pattern.quote(SITE + "?tree=") + "[a-zA-Z0-9_-]{1,128}");
    static final Pattern GUIDE_LANGUAGE = Pattern.compile("AR|DE|EN");
    static final int PICK_FILE = 41, SAVE_FILE = 42, MAX_EXPORT = 32 * 1024 * 1024;
    WebView web;
    WebView printWeb;
    FrameLayout root;
    LinearLayout offline;
    ValueCallback<Uri[]> chooser;
    volatile String token = "";
    volatile boolean trusted = false;
    String hooks;
    File pendingExport;
    String exportName, exportMime;
    ByteArrayOutputStream exportBytes;
    long exportExpected;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(14,21,29));
        root.setOnApplyWindowInsetsListener((view,insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets edges = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(edges.left,edges.top,edges.right,edges.bottom);
            } else view.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
            return insets;
        });
        web = new WebView(this);
        configure(web);
        root.addView(web,new FrameLayout.LayoutParams(-1,-1));
        offline = new LinearLayout(this);
        offline.setOrientation(LinearLayout.VERTICAL);
        offline.setGravity(android.view.Gravity.CENTER);
        offline.setPadding(32,32,32,32);
        offline.setBackgroundColor(Color.rgb(14,21,29));
        TextView error = new TextView(this); error.setText(R.string.network_error); error.setTextColor(Color.WHITE); error.setTextSize(18);
        Button retry = new Button(this); retry.setText(R.string.retry); retry.setOnClickListener(v -> {offline.setVisibility(View.GONE);web.loadUrl(SITE);});
        offline.addView(error);offline.addView(retry);offline.setVisibility(View.GONE);
        root.addView(offline,new FrameLayout.LayoutParams(-1,-1));
        setContentView(root);
        try (InputStream input=getAssets().open("native-hooks.js")) {ByteArrayOutputStream bytes=new ByteArrayOutputStream();byte[] buffer=new byte[8192];int count;while((count=input.read(buffer))!=-1)bytes.write(buffer,0,count);hooks=new String(bytes.toByteArray(),StandardCharsets.UTF_8);}
        catch(Exception e) {finish();return;}
        web.addJavascriptInterface(new FilesBridge(),"NativeFiles");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request) {
                if (!request.isForMainFrame()) return false;
                if (isSite(request.getUrl().toString())) return false;
                external(request.getUrl());return true;
            }
            @Override public void onPageStarted(WebView view,String url,android.graphics.Bitmap icon) {trusted=isSite(url);token=UUID.randomUUID().toString();}
            @Override public void onPageFinished(WebView view,String url) {if(isSite(url)){trusted=true;offline.setVisibility(View.GONE);view.evaluateJavascript(hooks.replace("TOKEN_PLACEHOLDER",JSONObject.quote(token)),null);CookieManager.getInstance().flush();}}
            @Override public void onReceivedError(WebView view,WebResourceRequest request,WebResourceError error) {if(request.isForMainFrame()){trusted=false;offline.setVisibility(View.VISIBLE);}}
        });
        web.setWebChromeClient(new Chrome());
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0,() -> goBack());
        if (state==null || web.restoreState(state)==null) web.loadUrl(SITE);
    }
    static boolean isSite(String value) {
        if(value==null) return false;
        Uri uri=Uri.parse(value);
        return "https".equals(uri.getScheme()) && HOST.equals(uri.getHost()) && (uri.getPort()==-1 || uri.getPort()==443) && uri.getUserInfo()==null;
    }
    void configure(WebView view) {
        WebSettings settings=view.getSettings();
        settings.setJavaScriptEnabled(true);settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);settings.setAllowContentAccess(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSafeBrowsingEnabled(true);
        settings.setSupportMultipleWindows(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(true);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(view,false);
        view.setBackgroundColor(Color.rgb(14,21,29));
    }
    void external(Uri uri) {
        String scheme=uri.getScheme();
        if(!"https".equals(scheme) && !"mailto".equals(scheme)) return;
        try {startActivity(new Intent(Intent.ACTION_VIEW,uri).addCategory(Intent.CATEGORY_BROWSABLE));}catch(Exception ignored){}
    }
    final class Chrome extends WebChromeClient {
        @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params) {
            if(!trusted){callback.onReceiveValue(null);return true;}
            if(chooser!=null)chooser.onReceiveValue(null);chooser=callback;
            Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
            String[] types=params.getAcceptTypes();
            if(types.length>0 && !types[0].isEmpty()) intent.putExtra(Intent.EXTRA_MIME_TYPES,types);
            intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
            try{startActivityForResult(intent,PICK_FILE);}catch(Exception e){chooser.onReceiveValue(null);chooser=null;}
            return true;
        }
        @Override public boolean onCreateWindow(WebView view,boolean dialog,boolean gesture,Message result) {
            if(!trusted) return false;
            WebView child=new WebView(MainActivity.this);
            child.setWebViewClient(new WebViewClient(){
                @Override public void onPageStarted(WebView popup,String url,android.graphics.Bitmap icon){
                    if(!"about:blank".equals(url)) {if(isSite(url))web.loadUrl(url);else external(Uri.parse(url));popup.destroy();}
                }
            });
            ((WebView.WebViewTransport)result.obj).setWebView(child);result.sendToTarget();return true;
        }
    }

    boolean authentic(String supplied){return trusted && !token.isEmpty() && token.equals(supplied);}
    final class FilesBridge {
        @JavascriptInterface public boolean supportsDirectGuideDownload(String supplied) {
            return authentic(supplied) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q;
        }

        @JavascriptInterface public boolean downloadGuide(String supplied, String language) {
            if (!supportsDirectGuideDownload(supplied) || language == null
                || !GUIDE_LANGUAGE.matcher(language).matches()) return false;
            String name = "Aghsan-User-Guide-" + language;
            try {
                DownloadManager manager = getSystemService(DownloadManager.class);
                if (manager == null) return false;
                DownloadManager.Request request = new DownloadManager.Request(
                    Uri.parse(SITE + "guides/" + name + ".pdf"));
                request.setTitle(name + ".pdf");
                request.setMimeType("application/pdf");
                request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                // Don't replace a previous edition already saved in Downloads.
                request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS,
                    name + "-" + System.currentTimeMillis() + ".pdf");
                manager.enqueue(request);
                return true;
            } catch (RuntimeException error) {
                return false;
            }
        }

        @JavascriptInterface public void closeApp(String supplied) {
            if (!authentic(supplied)) return;
            runOnUiThread(() -> { if (authentic(supplied)) MainActivity.this.finish(); });
        }

        @JavascriptInterface public boolean shareTree(String supplied, String url) {
            if (!authentic(supplied) || url == null || url.length() > SITE.length() + 134
                || !SHARE_TREE_URL.matcher(url).matches()) return false;
            runOnUiThread(() -> {
                if (!authentic(supplied)) return;
                Intent send = new Intent(Intent.ACTION_SEND)
                    .setType("text/plain").putExtra(Intent.EXTRA_TEXT, url);
                try { startActivity(Intent.createChooser(send, null)); }
                catch (android.content.ActivityNotFoundException ignored) {}
            });
            return true;
        }

        @JavascriptInterface public synchronized boolean begin(String supplied,String name,String mime,long size) {
            if(!authentic(supplied)||size<0||size>MAX_EXPORT||pendingExport!=null||exportBytes!=null) return false;
            exportName=name.replaceAll("[\\\\/\\p{Cntrl}]","_");if(exportName.length()>180)exportName=exportName.substring(0,180);
            exportMime=mime==null||mime.trim().isEmpty()?"application/octet-stream":mime;
            exportExpected=size;exportBytes=new ByteArrayOutputStream((int)Math.min(size,262144));return true;
        }
        @JavascriptInterface public synchronized boolean chunk(String supplied,String encoded) {
            if(!authentic(supplied)||exportBytes==null||encoded.length()>50000) return false;
            try {byte[] bytes=android.util.Base64.decode(encoded,android.util.Base64.DEFAULT);if(exportBytes.size()+bytes.length>exportExpected)return false;exportBytes.write(bytes);return true;}catch(Exception e){return false;}
        }
        @JavascriptInterface public synchronized void finish(String supplied) {
            if(!authentic(supplied)||exportBytes==null)return;
            try {
                if(exportBytes.size()!=exportExpected)throw new IllegalStateException();
                File file=File.createTempFile("aghsan-export-",".tmp",getCacheDir());
                try(FileOutputStream stream=new FileOutputStream(file)){exportBytes.writeTo(stream);}
                pendingExport=file;exportBytes=null;
                runOnUiThread(() -> {try{startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(exportMime).putExtra(Intent.EXTRA_TITLE,exportName),SAVE_FILE);}catch(Exception e){clearExport();toast(R.string.export_error);}});
            }catch(Exception e){exportBytes=null;runOnUiThread(() -> toast(R.string.export_error));}
        }
        @JavascriptInterface public synchronized void failed(String supplied) {if(authentic(supplied)){exportBytes=null;runOnUiThread(() -> toast(R.string.export_error));}}
        @JavascriptInterface public void printHtml(String supplied,String html) {
            if(!authentic(supplied)||html==null||html.length()>8*1024*1024)return;
            runOnUiThread(() -> {
                releasePrint();printWeb=new WebView(MainActivity.this);
                printWeb.getSettings().setJavaScriptEnabled(false);printWeb.getSettings().setAllowFileAccess(false);
                printWeb.getSettings().setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
                root.addView(printWeb,new FrameLayout.LayoutParams(1,1));
                printWeb.setWebViewClient(new WebViewClient(){@Override public void onPageFinished(WebView view,String url){MainActivity.this.print(view);}});
                printWeb.loadDataWithBaseURL(SITE,html,"text/html","UTF-8",null);
            });
        }
        @JavascriptInterface public void print(String supplied) {if(authentic(supplied))runOnUiThread(() -> MainActivity.this.print(web));}
    }
    void print(WebView view) {
        if(view==null)return;
        android.print.PrintDocumentAdapter delegate=view.createPrintDocumentAdapter("Aghsan");
        android.print.PrintDocumentAdapter adapter=new android.print.PrintDocumentAdapter(){
            @Override public void onStart(){delegate.onStart();}
            @Override public void onLayout(PrintAttributes oldAttributes,PrintAttributes newAttributes,android.os.CancellationSignal cancellation,LayoutResultCallback callback,Bundle extras){delegate.onLayout(oldAttributes,newAttributes,cancellation,callback,extras);}
            @Override public void onWrite(android.print.PageRange[] pages,android.os.ParcelFileDescriptor destination,android.os.CancellationSignal cancellation,WriteResultCallback callback){delegate.onWrite(pages,destination,cancellation,callback);}
            @Override public void onFinish(){delegate.onFinish();if(view==printWeb)releasePrint();}
        };
        ((PrintManager)getSystemService(PRINT_SERVICE)).print("Aghsan",adapter,new PrintAttributes.Builder().build());
    }
    void releasePrint(){if(printWeb!=null){root.removeView(printWeb);printWeb.destroy();printWeb=null;}}
    void clearExport(){if(pendingExport!=null)pendingExport.delete();pendingExport=null;exportBytes=null;}
    void toast(int text){Toast.makeText(this,text,Toast.LENGTH_LONG).show();}
    @Override protected void onActivityResult(int request,int result,Intent data) {
        super.onActivityResult(request,result,data);
        if(request==PICK_FILE && chooser!=null){chooser.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,data));chooser=null;}
        if(request==SAVE_FILE && pendingExport!=null){
            if(result==RESULT_OK && data!=null && data.getData()!=null){
                try(InputStream input=new java.io.FileInputStream(pendingExport);OutputStream output=getContentResolver().openOutputStream(data.getData())){if(output==null)throw new IllegalStateException();byte[] buffer=new byte[8192];int count;while((count=input.read(buffer))!=-1)output.write(buffer,0,count);toast(R.string.saved);}catch(Exception e){toast(R.string.export_error);}
            }clearExport();
        }
    }
    void goBack() {
        web.evaluateJavascript("(function(){const d=document.activeElement?.closest('dialog[open]') || Array.from(document.querySelectorAll('dialog[open]')).pop();if(d){d.close();return true;}return false;})()", handled -> {
            if ("true".equals(handled)) return;
            if (web.canGoBack()) web.goBack();
            else web.evaluateJavascript("window.aghsanRequestClose?.() || false", opened -> {
                // Older/offline pages have no web prompt; do not throw away loaded edits.
                if (!"true".equals(opened) && offline.getVisibility() == View.VISIBLE) finish();
            });
        });
    }
    // API 33+ uses the registered OnBackInvokedDispatcher above; legacy devices use this callback.
    @android.annotation.SuppressLint("GestureBackNavigation")
    @Override public void onBackPressed(){goBack();}
    @Override protected void onSaveInstanceState(Bundle state){web.saveState(state);super.onSaveInstanceState(state);}
    @Override protected void onDestroy(){trusted=false;token="";if(chooser!=null)chooser.onReceiveValue(null);clearExport();releasePrint();web.removeJavascriptInterface("NativeFiles");web.destroy();super.onDestroy();}
}
