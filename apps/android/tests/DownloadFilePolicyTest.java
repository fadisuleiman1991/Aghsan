package app.aghsan.treedatarepresentation;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;

public final class DownloadFilePolicyTest {
    static void check(boolean value, String message) { if (!value) throw new AssertionError(message); }

    static class TestDownload implements DownloadFilePolicy.PendingDownload {
        final ArrayList<String> actions = new ArrayList<>();
        final ByteArrayOutputStream received = new ByteArrayOutputStream();
        boolean failWrite, failClose, failPublish, missing;
        public OutputStream open() {
            actions.add("open");
            if(missing)return null;
            return new OutputStream() {
                public void write(int value) throws IOException {
                    if(failWrite) throw new IOException("disk full");
                    received.write(value);
                }
                public void close() throws IOException {
                    actions.add("close");
                    if(failClose) throw new IOException("close");
                }
            };
        }
        public boolean publish() { actions.add("publish"); return !failPublish; }
        public void discard() { actions.add("discard"); }
    }

    public static void main(String[] args) throws Exception {
        for(String name:new String[]{"أغراض البيت.xlsx","Hausrat – 2027.docx","Plain.txt","Report.pdf","Datei (1).zip"})
            check(name.equals(DownloadFilePolicy.filename(name)), "safe name must be unchanged");
        String bad=DownloadFilePolicy.filename("../a\\b\u0000:c.pdf");
        check(!bad.contains("/")&&!bad.contains("\\")&&!bad.contains("\u0000")&&!bad.startsWith("."), "sanitize unsafe filename");
        check("aghsan-export".equals(DownloadFilePolicy.filename("..")), "reject parent path");
        check("aghsan-export".equals(DownloadFilePolicy.filename(null)), "fallback name");
        StringBuilder longName=new StringBuilder();for(int i=0;i<100;i++)longName.append("🌳");
        String shortened=DownloadFilePolicy.filename(longName+".docx");
        check(shortened.endsWith(".docx")&&shortened.getBytes(StandardCharsets.UTF_8).length<=220,"bounded filename preserves extension");
        for(String mime:new String[]{"application/pdf","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","text/yaml","image/webp"})
            check(mime.equals(DownloadFilePolicy.mime(mime)), "MIME preservation");
        check("text/plain".equals(DownloadFilePolicy.mime("text/plain;charset=utf-8")), "canonical MIME");
        check("application/octet-stream".equals(DownloadFilePolicy.mime("bad/va\nlue")), "invalid MIME fallback");

        ByteArrayOutputStream bytes=new ByteArrayOutputStream();bytes.write(new byte[]{1,2,3,4});
        TestDownload success=new TestDownload();
        DownloadFilePolicy.writePending(bytes,success);
        check(success.actions.equals(Arrays.asList("open","close","publish")),"publication follows stream closure");
        check(Arrays.equals(bytes.toByteArray(),success.received.toByteArray()),"bytes unchanged");
        TestDownload[] failures={new TestDownload(),new TestDownload(),new TestDownload(),new TestDownload()};
        failures[0].failWrite=true;failures[1].failClose=true;failures[2].failPublish=true;failures[3].missing=true;
        for(TestDownload failure:failures){
            boolean threw=false;try{DownloadFilePolicy.writePending(bytes,failure);}catch(Exception expected){threw=true;}
            check(threw&&failure.actions.get(failure.actions.size()-1).equals("discard"),"failed transfer discarded and reported");
        }
        System.out.println("PASS pending download: safe Unicode names and MIME, exact bytes, successful publish and all failed transfers discarded");
    }
}
