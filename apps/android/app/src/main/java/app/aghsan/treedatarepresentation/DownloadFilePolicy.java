package app.aghsan.treedatarepresentation;

import java.nio.charset.StandardCharsets;
import java.io.ByteArrayOutputStream;
import java.io.OutputStream;
import java.util.regex.Pattern;

/** Only the leaf filename and a MIME type enter the platform storage APIs. */
final class DownloadFilePolicy {
    private static final Pattern MIME = Pattern.compile("[a-zA-Z0-9!#$&^_.+-]+/[a-zA-Z0-9!#$&^_.+-]+");
    private static final int MAX_NAME_BYTES = 220; // Leave room for MediaStore's collision suffix.
    static String filename(String requested) {
        String name = requested == null ? "" : requested.replace('\\', '_').replaceAll("[/:*?\"<>|\\p{Cntrl}\\u202A-\\u202E\\u2066-\\u2069]", "_").trim();
        if (name.isEmpty() || name.equals(".") || name.equals("..")) return "aghsan-export";
        // Hidden dotfiles and FAT-incompatible trailing dots are not useful Downloads.
        // Keep all ordinary safe names exactly as supplied, including non-Latin names.
        if (name.startsWith(".")) name = "_" + name;
        while (name.endsWith(".") || name.endsWith(" ")) name = name.substring(0, name.length() - 1);
        if (name.isEmpty()) return "aghsan-export";
        if (name.getBytes(StandardCharsets.UTF_8).length <= MAX_NAME_BYTES) return name;
        int dot = name.lastIndexOf('.');
        String extension = dot > 0 && name.length() - dot <= 20 ? name.substring(dot) : "";
        String stem = extension.isEmpty() ? name : name.substring(0, dot);
        int limit = MAX_NAME_BYTES - extension.getBytes(StandardCharsets.UTF_8).length;
        StringBuilder safe = new StringBuilder();
        int bytes = 0;
        for (int i = 0; i < stem.length();) {
            int cp = stem.codePointAt(i);
            String part = new String(Character.toChars(cp));
            int length = part.getBytes(StandardCharsets.UTF_8).length;
            if (bytes + length > limit) break;
            safe.append(part);
            bytes += length;
            i += Character.charCount(cp);
        }
        return safe + extension;
    }
    static String mime(String requested) {
        String type = requested == null ? "" : requested.split(";", 2)[0].trim();
        return type.length() <= 150 && MIME.matcher(type).matches() ? type : "application/octet-stream";
    }
    /** The pending MediaStore row is invisible until the complete stream closes
     * and publication succeeds. This transaction also runs in host-side tests. */
    interface PendingDownload {
        OutputStream open() throws Exception;
        boolean publish() throws Exception;
        void discard();
    }
    static void writePending(ByteArrayOutputStream bytes, PendingDownload target) throws Exception {
        boolean published = false;
        try {
            try (OutputStream output = target.open()) {
                if (output == null) throw new IllegalStateException("download stream");
                bytes.writeTo(output);
            }
            if (!target.publish()) throw new IllegalStateException("download publish");
            published = true;
        } finally {
            if (!published) try { target.discard(); } catch (RuntimeException ignored) {}
        }
    }
    private DownloadFilePolicy() {}
}
