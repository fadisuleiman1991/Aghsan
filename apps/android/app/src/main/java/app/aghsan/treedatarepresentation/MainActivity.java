package app.aghsan.treedatarepresentation;

import android.app.Activity;
import android.app.DownloadManager;
import android.content.Intent;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.ContentResolver;
import android.database.Cursor;
import android.provider.OpenableColumns;
import android.provider.MediaStore;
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
import org.json.JSONArray;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.RandomAccessFile;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.LinkedHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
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
    String pendingSharedText;
    static final int MAX_SHARED_FILES = 8, MAX_SHARED_BYTES = 32 * 1024 * 1024, SHARE_CHUNK = 32768;
    final ExecutorService shareReader = Executors.newSingleThreadExecutor();
    final LinkedHashMap<String, SharedFile> sharedFiles = new LinkedHashMap<>();
    volatile boolean shareDestroyed;
    int pendingShareJobs;
    int sharedBytes;
    static final class SharedFile {
        final String id, name, mime;
        final File file;
        final int size;
        boolean announced;
        SharedFile(String id,String name,String mime,File file,int size){
            this.id=id;this.name=name;this.mime=mime;this.file=file;this.size=size;
        }
        JSONObject metadata() throws org.json.JSONException {
            return new JSONObject().put("id",id).put("name",name).put("mime",mime).put("size",size);
        }
    }
    boolean webReady;
    File pendingExport;
    String exportName, exportMime, exportToken;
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
            @Override public void onPageStarted(WebView view,String url,android.graphics.Bitmap icon) {webReady=false;trusted=isSite(url);token=UUID.randomUUID().toString();synchronized(sharedFiles){for(SharedFile file:sharedFiles.values())file.announced=false;}}
            @Override public void onPageFinished(WebView view,String url) {if(isSite(url)){trusted=true;offline.setVisibility(View.GONE);view.evaluateJavascript(hooks.replace("TOKEN_PLACEHOLDER",JSONObject.quote(token)),null);CookieManager.getInstance().flush();webReady=true;deliverSharedContent();}}
            @Override public void onReceivedError(WebView view,WebResourceRequest request,WebResourceError error) {if(request.isForMainFrame()){trusted=false;offline.setVisibility(View.VISIBLE);}}
        });
        web.setWebChromeClient(new Chrome());
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0,() -> goBack());
        if (state==null || web.restoreState(state)==null) web.loadUrl(SITE);
        // The private cache can survive a killed process; never retain old intake indefinitely.
        shareReader.execute(()->{File[] stale=getCacheDir().listFiles((dir,name)->name.startsWith("aghsan-share-")&&name.endsWith(".tmp"));
            if(stale!=null)for(File file:stale)if(file.lastModified()<System.currentTimeMillis()-24L*60*60*1000)file.delete();});
        captureSharedContent(getIntent());
        deliverSharedContent();
    }
    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        captureSharedContent(intent);
        deliverSharedContent();
    }
    void captureSharedContent(Intent intent) {
        if(intent==null || (!Intent.ACTION_SEND.equals(intent.getAction())&&!Intent.ACTION_SEND_MULTIPLE.equals(intent.getAction()))) return;
        try {
            CharSequence shared=intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
            if(shared!=null && shared.length()>0){
                String text=shared.toString();
                if(text.length()>70000 || (pendingSharedText!=null&&pendingSharedText.length()+1+text.length()>70000)) toast(R.string.share_error);
                else pendingSharedText=pendingSharedText==null?text:pendingSharedText+"\n"+text;
            }
            // Only read content:// URIs supplied by this explicit Share action.
            // No provider-wide storage access or persistable grants are requested.
            LinkedHashSet<Uri> uris=new LinkedHashSet<>();
            ClipData clips=intent.getClipData();
            if(clips!=null)for(int i=0;i<clips.getItemCount()&&i<=MAX_SHARED_FILES;i++){
                Uri uri=clips.getItemAt(i).getUri();if(uri!=null)uris.add(uri);
            }
            if(Intent.ACTION_SEND_MULTIPLE.equals(intent.getAction())){
                ArrayList<Uri> streams=intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
                if(streams!=null)for(Uri uri:streams){if(uri!=null)uris.add(uri);if(uris.size()>MAX_SHARED_FILES)break;}
            }else{
                Uri stream=intent.getParcelableExtra(Intent.EXTRA_STREAM);if(stream!=null)uris.add(stream);
            }
            if((clips!=null&&clips.getItemCount()>MAX_SHARED_FILES)||uris.size()>MAX_SHARED_FILES){toast(R.string.share_error);return;}
            if(!uris.isEmpty()){
                // Reject the whole file set rather than silently accepting a subset.
                if(uris.stream().anyMatch(uri->!"content".equals(uri.getScheme()))){toast(R.string.share_error);return;}
                ArrayList<Uri> selected=new ArrayList<>(uris);
                synchronized(sharedFiles){if(shareDestroyed||pendingShareJobs>=MAX_SHARED_FILES){toast(R.string.share_error);return;}pendingShareJobs++;}
                shareReader.execute(()->{try{stageSharedFiles(selected);}finally{synchronized(sharedFiles){pendingShareJobs--;}}});
            }
        }catch(RuntimeException error){toast(R.string.share_error);}
        finally {
            // Prevent the same Intent being consumed again after recreation.
            intent.removeExtra(Intent.EXTRA_TEXT);intent.removeExtra(Intent.EXTRA_STREAM);intent.setClipData(null);
        }
    }
    void stageSharedFiles(ArrayList<Uri> selected) {
        ArrayList<SharedFile> staged=new ArrayList<>();
        int bytes=0;
        try{
            synchronized(sharedFiles){if(shareDestroyed||sharedFiles.size()+selected.size()>MAX_SHARED_FILES)throw new IllegalStateException();}
            for(Uri uri:selected){
                String name=null,mime=getContentResolver().getType(uri);
                try(Cursor cursor=getContentResolver().query(uri,new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE},null,null,null)){
                    if(cursor!=null&&cursor.moveToFirst()){
                        int nameCol=cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME),sizeCol=cursor.getColumnIndex(OpenableColumns.SIZE);
                        if(nameCol>=0)name=cursor.getString(nameCol);
                        if(sizeCol>=0&&!cursor.isNull(sizeCol)&&cursor.getLong(sizeCol)>MAX_SHARED_BYTES)throw new IllegalArgumentException();
                    }
                }
                if(name==null||name.trim().isEmpty())name="shared-file";
                name=java.text.Normalizer.normalize(name,java.text.Normalizer.Form.NFC).replaceAll("[\\\\/\\p{Cntrl}]","_").trim();
                if(name.length()>180)name=name.substring(0,180);
                if(mime==null||!mime.matches("[a-zA-Z0-9!#$&^_.+-]{1,48}/[a-zA-Z0-9!#$&^_.+-]{1,48}"))mime="application/octet-stream";
                File file=File.createTempFile("aghsan-share-",".tmp",getCacheDir());
                int size=0;
                try(InputStream input=getContentResolver().openInputStream(uri);OutputStream output=new FileOutputStream(file)){
                    if(input==null)throw new IllegalArgumentException();
                    byte[] buffer=new byte[SHARE_CHUNK];int count;
                    while((count=input.read(buffer))!=-1){
                        synchronized(sharedFiles){if(shareDestroyed||sharedBytes+bytes+size+count>MAX_SHARED_BYTES)throw new IllegalArgumentException();}
                        if(count>0){output.write(buffer,0,count);size+=count;}
                    }
                    if(size==0)throw new IllegalArgumentException();
                }catch(Exception e){file.delete();throw e;}
                staged.add(new SharedFile(UUID.randomUUID().toString(),name,mime,file,size));bytes+=size;
            }
            synchronized(sharedFiles){
                if(shareDestroyed||sharedFiles.size()+staged.size()>MAX_SHARED_FILES||sharedBytes+bytes>MAX_SHARED_BYTES)throw new IllegalStateException();
                for(SharedFile file:staged)sharedFiles.put(file.id,file);
                sharedBytes+=bytes;
            }
            runOnUiThread(this::deliverSharedContent);
        }catch(Exception error){for(SharedFile file:staged)file.file.delete();runOnUiThread(()->{if(!shareDestroyed)toast(R.string.share_error);});}
    }
    void deliverSharedContent() {
        if(!webReady || !trusted || web==null || !isSite(web.getUrl())) return;
        if(pendingSharedText!=null){
            String payload=pendingSharedText;pendingSharedText=null;
            web.evaluateJavascript("(function(){window.__aghsanIncomingLinks=(typeof window.__aghsanIncomingLinks==='string'?window.__aghsanIncomingLinks+'\\n':'')+"+
                JSONObject.quote(payload)+";window.dispatchEvent(new Event('aghsan:incoming-links'));})()",null);
        }
        JSONArray data=new JSONArray();
        synchronized(sharedFiles){
            for(SharedFile file:sharedFiles.values())if(!file.announced)try{data.put(file.metadata());file.announced=true;}catch(org.json.JSONException ignored){}
        }
        if(data.length()>0)web.evaluateJavascript("(function(){window.__aghsanIncomingFiles=(Array.isArray(window.__aghsanIncomingFiles)?window.__aghsanIncomingFiles:[]).concat("+
            data.toString()+");window.dispatchEvent(new Event('aghsan:incoming-files'));})()",null);
    }
    void releaseShared(String id){
        synchronized(sharedFiles){SharedFile file=sharedFiles.remove(id);if(file!=null){sharedBytes-=file.size;file.file.delete();}}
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
        @JavascriptInterface public String readSharedChunk(String supplied,String id,int offset){
            if(!authentic(supplied)||id==null||offset<0)return null;
            synchronized(sharedFiles){
                SharedFile file=sharedFiles.get(id);if(file==null||offset>=file.size)return null;
                try(RandomAccessFile input=new RandomAccessFile(file.file,"r")){
                    byte[] bytes=new byte[Math.min(SHARE_CHUNK,file.size-offset)];input.seek(offset);input.readFully(bytes);
                    return android.util.Base64.encodeToString(bytes,android.util.Base64.NO_WRAP);
                }catch(Exception error){return null;}
            }
        }
        @JavascriptInterface public void releaseSharedFile(String supplied,String id){
            if(authentic(supplied)&&id!=null)releaseShared(id);
        }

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
            if(!authentic(supplied)) return false;
            // A navigation invalidates the old in-progress transport, not a document
            // picker that the user already opened for a complete file.
            if(exportBytes!=null && !supplied.equals(exportToken)){exportBytes=null;exportToken=null;}
            if(size<0||size>MAX_EXPORT||pendingExport!=null||exportBytes!=null){
                runOnUiThread(() -> toast(R.string.export_error));return false;
            }
            exportName=DownloadFilePolicy.filename(name);
            exportMime=DownloadFilePolicy.mime(mime);
            exportToken=supplied;
            exportExpected=size;exportBytes=new ByteArrayOutputStream((int)Math.min(size,262144));return true;
        }
        @JavascriptInterface public synchronized boolean chunk(String supplied,String encoded) {
            if(!authentic(supplied)||!supplied.equals(exportToken)||exportBytes==null||encoded==null||encoded.length()>50000) return false;
            try {byte[] bytes=android.util.Base64.decode(encoded,android.util.Base64.DEFAULT);if(exportBytes.size()+bytes.length>exportExpected)return false;exportBytes.write(bytes);return true;}catch(Exception e){return false;}
        }
        @JavascriptInterface public synchronized void finish(String supplied) {
            if(!authentic(supplied)||!supplied.equals(exportToken)||exportBytes==null)return;
            ByteArrayOutputStream bytes=exportBytes;
            File file=null;
            try {
                if(bytes.size()!=exportExpected)throw new IllegalStateException();
                if(Build.VERSION.SDK_INT>=Build.VERSION_CODES.Q){
                    // JS interfaces are called on WebView's background bridge thread.
                    // Publish only after all bytes were successfully written.
                    saveDownload(bytes,exportName,exportMime);
                    runOnUiThread(() -> toast(R.string.saved_downloads));
                }else{
                    file=File.createTempFile("aghsan-export-",".tmp",getCacheDir());
                    try(FileOutputStream stream=new FileOutputStream(file)){bytes.writeTo(stream);}
                    pendingExport=file;file=null;
                    runOnUiThread(() -> {try{startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(exportMime).putExtra(Intent.EXTRA_TITLE,exportName),SAVE_FILE);}catch(Exception e){clearExport();toast(R.string.export_error);}});
                }
            }catch(Exception e){
                if(file!=null)file.delete();
                runOnUiThread(() -> toast(R.string.export_error));
            }finally{exportBytes=null;exportToken=null;}
        }
        @JavascriptInterface public synchronized void failed(String supplied) {
            if(authentic(supplied)){
                if(supplied.equals(exportToken)){exportBytes=null;exportToken=null;}
                runOnUiThread(() -> toast(R.string.export_error));
            }
        }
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
    /** Android 10+ scoped storage. Inserting a new Downloads row lets the
     * media provider select a collision-safe name rather than overwriting a file. */
    @android.annotation.TargetApi(Build.VERSION_CODES.Q)
    void saveDownload(ByteArrayOutputStream bytes,String name,String mime) throws Exception {
        ContentResolver resolver=getContentResolver();
        ContentValues values=new ContentValues();
        values.put(MediaStore.Downloads.DISPLAY_NAME,name);
        values.put(MediaStore.Downloads.MIME_TYPE,mime);
        values.put(MediaStore.Downloads.RELATIVE_PATH,Environment.DIRECTORY_DOWNLOADS+"/");
        values.put(MediaStore.Downloads.IS_PENDING,1);
        Uri uri=resolver.insert(MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY),values);
        if(uri==null)throw new IllegalStateException("download insert");
        DownloadFilePolicy.writePending(bytes,new DownloadFilePolicy.PendingDownload(){
            public OutputStream open() throws Exception {return resolver.openOutputStream(uri,"w");}
            public boolean publish(){
                ContentValues complete=new ContentValues();
                complete.put(MediaStore.Downloads.IS_PENDING,0);
                return resolver.update(uri,complete,null,null)==1;
            }
            public void discard(){resolver.delete(uri,null,null);}
        });
    }
    void clearExport(){if(pendingExport!=null)pendingExport.delete();pendingExport=null;exportBytes=null;exportToken=null;}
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
    @Override protected void onDestroy(){trusted=false;token="";if(chooser!=null)chooser.onReceiveValue(null);synchronized(sharedFiles){shareDestroyed=true;for(SharedFile f:sharedFiles.values())f.file.delete();sharedFiles.clear();sharedBytes=0;}shareReader.shutdownNow();clearExport();releasePrint();web.removeJavascriptInterface("NativeFiles");web.destroy();super.onDestroy();}
}
