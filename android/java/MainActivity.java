package com.sirbigsad.smalltown;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.BatteryManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.DocumentsContract;
import android.provider.Settings;
import android.content.pm.PackageInfo;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.zip.GZIPInputStream;
import java.util.zip.CRC32;
import java.util.zip.GZIPOutputStream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

/** The app's one screen: a WebView showing the Small Town screens, with a small bridge called "Native". */
public class MainActivity extends Activity {
    static final String ORIGIN = "https://small.town";
    static final int BG = 0xFF050B08;
    static final String FILE = "town.json", BACKUP = "town.backup.json", FIRST = "town.first.json";
    static final int SAVE_FILE = 31, OPEN_FILE = 32;

    private WebView web;
    /** What a tapped alert asked the app to open, until the page takes it. */
    private volatile String opened;
    private boolean resumed;
    /** A town on its way to a file the player picked, and one read from a file, until the page takes it.
     *  The outgoing town is also kept in the cache folder, as Android may close the app while the picker is open. */
    private volatile String outgoing, incoming;
    static final String OUTGOING = "outgoing.json";
    /** Whether the page has loaded, and what to tell it once it has (after Android re-created the app behind the picker). */
    private boolean ready;
    private final ArrayList<String> later = new ArrayList<>();

    // ---------- the tester's tools (stage S0.5): the Java side of the crash diary ----------
    static final String DIARY_JAVA = "diary-java.json";
    static final Object DIARY_LOCK = new Object();
    private static boolean crashCatcher;
    /** The page was closed by the phone (for memory, or it crashed): rebuilt when the app is in front again. */
    private boolean rebuildLater;
    private final ArrayList<Long> rebuilds = new ArrayList<>();
    /** The freeze watchdog: a ping to the page every 2 s while the app is open; no answer for 5 s is a freeze. */
    private final Handler dog = new Handler(Looper.getMainLooper());
    private int pingN;
    private long pingSent;
    private boolean pingOpen, frozeLogged;
    /** The app went out of sight (onStop) and has not come back yet. */
    private boolean stopped;
    private String frozeLabel = "";
    /** A long job the page announced (toolBusy): its own time limit, and a stall inside it is "slow", not a freeze. */
    private volatile String busyLabel = "";
    private volatile long busyUntil, busyMax;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        catchCrashes();
        // Android keeps the intent that started the task, extras and all. When it re-creates the
        // activity (after killing the process, or from Recents) that old alert must not open again.
        if (b == null && (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0) take(getIntent());
        getWindow().setStatusBarColor(BG);
        getWindow().setNavigationBarColor(BG);
        makeWeb();
    }

    /** The WebView and everything it needs (settings, the Native bridge, the clients), used at the start and to rebuild
     *  it after the phone closed the page. */
    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private void makeWeb() {
        ready = false;
        // A ping sent to a page that is gone never gets its answer: forget it, so the new page isn't counted as frozen.
        pingOpen = false;
        frozeLogged = false;
        pingN++;
        web = new WebView(this);
        web.setBackgroundColor(BG);
        web.setVerticalScrollBarEnabled(false);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Bridge(), "Native");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (u.toString().startsWith(ORIGIN)) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
                return true;
            }

            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return serve(r.getUrl());
            }

            @Override public void onPageFinished(WebView v, String url) {
                if (v != web) return;
                ready = true;
                for (String call : later) tell(call);
                later.clear();
            }

            /** The page was closed by the phone, for memory or because it crashed. The app never quits for it: it notes
             *  it in the diary, throws the dead view away and builds a new one, which opens the town from its last save. */
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                boolean crashed = d != null && d.didCrash();
                javaLog(MainActivity.this, "renderer", crashed ? "crashed" : "closed for memory", null, true);
                if (v == web) { web = null; ready = false; }
                try { ViewGroup p = (ViewGroup) v.getParent(); if (p != null) p.removeView(v); } catch (Throwable ignored) { }
                try { v.destroy(); } catch (Throwable ignored) { }
                // Rebuilt in the background it could be killed again in a loop: it waits until the app is in front.
                if (resumed) rebuild(); else rebuildLater = true;
                return true;
            }
        });
        web.loadUrl(ORIGIN + "/index.html");
    }

    /** At most three new pages in a minute; after that a plain message instead of a fourth. */
    private void rebuild() {
        rebuildLater = false;
        if (web != null) return;
        long now = System.currentTimeMillis();
        while (!rebuilds.isEmpty() && now - rebuilds.get(0) > 60000) rebuilds.remove(0);
        if (rebuilds.size() >= 3) {
            TextView t = new TextView(this);
            t.setText("Small Town had to stop. Open it again in a minute.");
            t.setTextColor(0xFFE6F2EA);
            t.setBackgroundColor(BG);
            t.setTextSize(18);
            t.setGravity(Gravity.CENTER);
            t.setPadding(64, 64, 64, 64);
            setContentView(t);
            return;
        }
        rebuilds.add(now);
        makeWeb();
    }

    /** A crash in Java is written down (files/tools/diary-java.json) before the app closes as Android expects. */
    private void catchCrashes() {
        if (crashCatcher) return;
        crashCatcher = true;
        final Context app = getApplicationContext();
        final Thread.UncaughtExceptionHandler old = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler((th, e) -> {
            try { javaLog(app, "java", String.valueOf(e), e, true); } catch (Throwable ignored) { }
            if (old != null) old.uncaughtException(th, e);
            else System.exit(2);
        });
    }

    static File toolsDir(Context c) {
        File d = new File(c.getFilesDir(), "tools");
        if (!d.exists()) d.mkdirs();
        return d;
    }

    /** One entry in the Java side of the crash diary: newest first, at most 30. The page merges it into its own. */
    static void javaLog(Context c, String where, String msg, Throwable t, boolean crash) {
        synchronized (DIARY_LOCK) {
            try {
                File f = new File(toolsDir(c), DIARY_JAVA);
                JSONArray old = new JSONArray();
                if (f.exists()) try { old = new JSONArray(read(f)); } catch (Throwable ignored) { old = new JSONArray(); }
                JSONObject o = new JSONObject();
                String m = msg == null ? "" : msg;
                o.put("at", System.currentTimeMillis());
                o.put("src", "java");
                o.put("where", where);
                o.put("msg", m.length() > 300 ? m.substring(0, 300) : m);
                o.put("stack", stackOf(t));
                o.put("crash", crash ? 1 : 0);
                JSONArray out = new JSONArray();
                out.put(o);
                for (int i = 0; i < old.length() && out.length() < 30; i++) out.put(old.get(i));
                writeBytes(f, out.toString().getBytes(StandardCharsets.UTF_8));
            } catch (Throwable ignored) { }
        }
    }

    /** The newest freeze in the Java diary still waiting for its answer now has it: "answered after N s", not a crash. */
    static void javaAnswered(Context c, long secs) {
        synchronized (DIARY_LOCK) {
            try {
                File f = new File(toolsDir(c), DIARY_JAVA);
                if (!f.exists()) return;
                JSONArray l = new JSONArray(read(f));
                for (int i = 0; i < l.length(); i++) {
                    JSONObject o = l.optJSONObject(i);
                    if (o == null || !o.optString("msg", "").startsWith("no answer")) continue;
                    o.put("msg", "answered after " + secs + " s");
                    o.put("crash", 0);
                    writeBytes(f, l.toString().getBytes(StandardCharsets.UTF_8));
                    return;
                }
            } catch (Throwable ignored) { }
        }
    }

    /** The first 6 lines of a crash: what it was, then where. */
    static String stackOf(Throwable t) {
        if (t == null) return "";
        StringBuilder b = new StringBuilder(String.valueOf(t));
        StackTraceElement[] st = t.getStackTrace();
        for (int i = 0; st != null && i < st.length && i < 5; i++) b.append("\n  at ").append(st[i]);
        return b.toString();
    }

    /** Write through a temporary file, so a write cut short never leaves half a file. */
    static boolean writeBytes(File cur, byte[] data) {
        try {
            File tmp = new File(cur.getParentFile(), cur.getName() + ".tmp");
            try (FileOutputStream out = new FileOutputStream(tmp)) { out.write(data); out.getFD().sync(); }
            if (!tmp.renameTo(cur)) { cur.delete(); if (!tmp.renameTo(cur)) return false; }
            return true;
        } catch (Throwable e) {
            return false;
        }
    }

    /** The watchdog, every 2 s while the app is in front. */
    private final Runnable watch = new Runnable() {
        @Override public void run() {
            if (!resumed) return;
            long now = System.currentTimeMillis();
            if (web != null && ready) {
                if (pingOpen) {
                    boolean busy = busyUntil > pingSent;
                    long limit = busy ? Math.max(5000, busyMax) : 5000;
                    if (!frozeLogged && now - pingSent > limit) {
                        frozeLogged = true;
                        frozeLabel = busy ? busyLabel : "";
                        javaLog(MainActivity.this, frozeLabel.isEmpty() ? "freeze" : "slow: " + frozeLabel, "no answer for " + (limit / 1000) + " s", null, false);
                    }
                } else {
                    final int n = ++pingN;
                    pingOpen = true;
                    pingSent = now;
                    frozeLogged = false;
                    web.evaluateJavascript("window.ST&&ST.APP&&ST.APP.TOOLS&&ST.APP.TOOLS.ping(" + n + ")", v -> answered(n));
                }
            }
            dog.postDelayed(this, 2000);
        }
    };

    /** The page answered a ping. A late answer after a freeze tells the page how long it was stuck. */
    private void answered(int n) {
        if (n != pingN || !pingOpen) return;
        long secs = (System.currentTimeMillis() - pingSent) / 1000;
        pingOpen = false;
        // Written down here first, so a freeze that came back is never taken for a crash, even if the page can't say so.
        if (frozeLogged) javaAnswered(MainActivity.this, secs);
        if (frozeLogged && web != null) web.evaluateJavascript("window.ST&&ST.APP&&ST.APP.TOOLS&&ST.APP.TOOLS.froze(" + secs + "," + JSONObject.quote(frozeLabel) + ")", null);
        frozeLogged = false;
    }

    /** A tapped alert while the app is already running. If it is on screen, the page opens the story at once;
     *  otherwise it does so when it comes back and has caught up. */
    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        take(i);
        if (resumed && web != null) web.evaluateJavascript("window.ST&&ST.APP&&ST.APP.opened&&ST.APP.opened()", null);
    }

    private void take(Intent i) {
        if (i != null && i.hasExtra("open")) { opened = i.getStringExtra("open"); i.removeExtra("open"); }
    }

    /** The watchdog stops while the app is paused, so nothing runs while it is closed. A freeze already written down
     *  keeps waiting for its answer, so a page that comes back while the app is away is not taken for a crash. */
    @Override protected void onPause() {
        resumed = false;
        dog.removeCallbacks(watch);
        if (!frozeLogged) pingOpen = false;
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        resumed = true;
        if (rebuildLater) rebuild();
        if (web != null) web.onResume();
        AlertReceiver.clearShown(this);
        dog.removeCallbacks(watch);
        dog.postDelayed(watch, 2000);
    }

    /** Leaving the app: the page saves the town. Whether the page hears that it is hidden depends on the WebView, so it
     *  is told here too (leaving is safe to run twice). Only when the app is really out of sight (onStop), not for the
     *  share sheet or a question from the phone that sits on top of it (onPause only). */
    @Override protected void onStop() {
        stopped = true;
        if (web != null) web.evaluateJavascript("window.ST&&ST.APP&&ST.APP.leaving&&ST.APP.leaving()", null);
        super.onStop();
    }

    /** Back in sight after onStop: the page catches up. Not on the first start, which the page handles itself. */
    @Override protected void onStart() {
        super.onStart();
        if (stopped && web != null) web.evaluateJavascript("window.ST&&ST.APP&&ST.APP.back&&ST.APP.back()", null);
        stopped = false;
    }

    /** After the phone asks about alerts, the page shows the answer at once. */
    @Override public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        super.onRequestPermissionsResult(code, perms, res);
        if (web != null) web.evaluateJavascript("window.ST&&ST.APP&&ST.APP.redraw&&ST.APP.redraw()", null);
    }

    /** The phone's file picker has answered: write the town to the file picked, or read the town from it. */
    @Override protected void onActivityResult(int code, int res, Intent data) {
        super.onActivityResult(code, res, data);
        if (code != SAVE_FILE && code != OPEN_FILE) return;
        final Uri u = res == RESULT_OK && data != null ? data.getData() : null;
        if (code == SAVE_FILE) {
            final String kept = outgoing;
            outgoing = null;
            final File cache = new File(getCacheDir(), OUTGOING);
            if (u == null) { cache.delete(); tell("fileDone('cancel')"); return; }
            new Thread(() -> {
                // After Android closed the app behind the picker, the town comes from the cache folder.
                String s = kept;
                if (s == null) s = readOk(cache);
                cache.delete();
                boolean ok = false;
                if (s != null) {
                    try (OutputStream out = getContentResolver().openOutputStream(u, "wt")) {
                        if (out != null) { out.write(s.getBytes(StandardCharsets.UTF_8)); out.flush(); ok = true; }
                    } catch (Throwable ignored) { }
                }
                // The picker has already made the file: don't leave an empty or half-written one behind.
                if (!ok) try { DocumentsContract.deleteDocument(getContentResolver(), u); } catch (Throwable ignored) { }
                final boolean done = ok;
                runOnUiThread(() -> tell(done ? "fileDone('saved')" : "fileDone('fail')"));
            }).start();
        } else {
            if (u == null) { tell("fileDone('cancel')"); return; }
            new Thread(() -> {
                String s = null;
                try (InputStream in = getContentResolver().openInputStream(u); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                    if (in != null) {
                        byte[] buf = new byte[65536];
                        int n, total = 0;
                        while ((n = in.read(buf)) > 0) { total += n; if (total > 64 * 1024 * 1024) throw new IllegalStateException("too big"); out.write(buf, 0, n); }
                        s = new String(out.toByteArray(), StandardCharsets.UTF_8).trim();
                    }
                } catch (Throwable ignored) { s = null; }
                // Kept until the page takes it, which may be a moment later if Android re-created the app behind the picker.
                final boolean got = s != null && !s.isEmpty();
                incoming = got ? s : null;
                runOnUiThread(() -> tell(got ? "fileIn()" : "fileDone('fail')"));
            }).start();
        }
    }

    /** Tell the page something, once it has loaded. */
    private void tell(String call) {
        if (!ready) { later.add(call); return; }
        String f = call.substring(0, call.indexOf('('));
        if (web != null) web.evaluateJavascript("window.ST&&ST.APP&&ST.APP." + f + "&&ST.APP." + call, null);
    }

    /** A kept file (restore points, kept towns and their list), or null for a name that isn't allowed. */
    private File keepFile(String name) {
        if (name == null || !name.matches("[A-Za-z0-9_-]{1,64}")) return null;
        File d = new File(getFilesDir(), "keep");
        if (!d.exists()) d.mkdirs();
        return new File(d, name + ".json");
    }

    /** A file of the tester's tools, or null for a name that isn't allowed. */
    private File toolFile(String name, boolean gz) {
        if (name == null || !name.matches("[a-z0-9-]{1,80}")) return null;
        return new File(toolsDir(this), name + (gz ? ".gz" : ".json"));
    }

    /** Back closes whatever is open in the page first; from the Town screen it leaves the app. */
    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        if (web == null) { finish(); return; }
        web.evaluateJavascript("window.ST&&ST.back?ST.back():'false'", v -> {
            if (v == null || !v.contains("true")) moveTaskToBack(true);
        });
    }

    // ---------- the app's own files, served to the WebView ----------

    private WebResourceResponse serve(Uri u) {
        if (!u.toString().startsWith(ORIGIN)) return null;
        String path = u.getPath() == null ? "/" : u.getPath();
        try {
            String name = path.equals("/") ? "index.html" : path.substring(1);
            if (name.contains("..")) throw new IllegalArgumentException("bad path");
            InputStream in = getAssets().open(name);
            String mime = name.endsWith(".js") ? "text/javascript" : name.endsWith(".css") ? "text/css"
                    : name.endsWith(".html") ? "text/html" : name.endsWith(".ttf") ? "font/ttf" : "application/octet-stream";
            return new WebResourceResponse(mime, "utf-8", in);
        } catch (Exception e) {
            WebResourceResponse res = new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
            res.setStatusCodeAndReasonPhrase(404, "Not found");
            return res;
        }
    }

    /** Write through a temporary file; the old file becomes the backup when one is given. */
    private boolean write(File cur, File bak, String json) {
        try {
            File tmp = new File(cur.getParentFile(), cur.getName() + ".tmp");
            try (FileOutputStream out = new FileOutputStream(tmp)) {
                out.write(json.getBytes(StandardCharsets.UTF_8));
                out.getFD().sync();
            }
            if (bak != null && cur.exists()) { bak.delete(); cur.renameTo(bak); }
            // Renaming over the old file replaces it in one step, so there is never a moment with no file at all.
            if (!tmp.renameTo(cur)) {
                cur.delete();
                if (!tmp.renameTo(cur)) throw new IllegalStateException("could not replace the file");
            }
            return true;
        } catch (Throwable e) {
            return false;
        }
    }

    /** One entry of the bottle: deflated, or stored as it is (for files that are gzipped already). */
    private static void zipBytes(ZipOutputStream z, String name, byte[] b, boolean deflate) throws Exception {
        ZipEntry e = new ZipEntry(name);
        if (!deflate) {
            CRC32 c = new CRC32();
            c.update(b);
            e.setMethod(ZipEntry.STORED);
            e.setSize(b.length);
            e.setCompressedSize(b.length);
            e.setCrc(c.getValue());
        }
        z.putNextEntry(e);
        z.write(b);
        z.closeEntry();
    }

    private static byte[] readBytes(File f) throws Exception {
        try (FileInputStream in = new FileInputStream(f); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[65536];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return out.toByteArray();
        }
    }

    /** A saved file that looks whole, or null. */
    private static String readOk(File f) {
        try {
            if (f.exists() && f.length() > 100) {
                String s = read(f);
                if (s.startsWith("{") && s.endsWith("}")) return s;
            }
        } catch (Throwable ignored) { }
        return null;
    }

    static String read(File f) throws Exception {
        try (FileInputStream in = new FileInputStream(f); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[65536];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    // ---------- the bridge the page calls ----------

    class Bridge {
        /** Save the whole town. Written to a new file first, so a save cut short never ruins the last good one.
         *  Answers "ok" or "fail", so the page can say when the phone would not take the save. */
        @JavascriptInterface public synchronized String save(String json) {
            File dir = getFilesDir(), cur = new File(dir, FILE), bak = new File(dir, BACKUP);
            if (json == null || json.isEmpty()) { cur.delete(); bak.delete(); return "ok"; }
            return write(cur, bak, json) ? "ok" : "fail";
        }

        /** The saved town, or the one before it if the newest can't be read, or nothing. */
        @JavascriptInterface public synchronized String load() {
            for (String name : new String[]{FILE, BACKUP}) {
                String s = readOk(new File(getFilesDir(), name));
                if (s != null) return s;
            }
            return "";
        }

        /** Only the copy before the newest save, for when the newest one reads fine but won't open. */
        @JavascriptInterface public synchronized String loadBackup() {
            String s = readOk(new File(getFilesDir(), BACKUP));
            return s == null ? "" : s;
        }

        /** A town that couldn't be opened is moved aside, not deleted, before a new town is saved over it. */
        @JavascriptInterface public synchronized void stash() {
            File dir = getFilesDir();
            for (String[] p : new String[][]{{FILE, "town.old.json"}, {BACKUP, "town.old.backup.json"}}) {
                File f = new File(dir, p[0]);
                if (f.exists()) { File to = new File(dir, p[1]); to.delete(); f.renameTo(to); }
            }
        }

        /** The newest save won't open but the one before it did: keep the newest aside so later saves don't push it out. */
        @JavascriptInterface public synchronized void stashNewest() {
            File dir = getFilesDir(), f = new File(dir, FILE), to = new File(dir, "town.old.json");
            if (f.exists()) { to.delete(); f.renameTo(to); }
        }

        /** The town as it was on the day you arrived, kept so Rewind gives back exactly the same town. */
        @JavascriptInterface public synchronized String saveFirst(String json) {
            File f = new File(getFilesDir(), FIRST);
            if (json == null || json.isEmpty()) { f.delete(); return "ok"; }
            return write(f, null, json) ? "ok" : "fail";
        }

        @JavascriptInterface public synchronized String loadFirst() {
            String s = readOk(new File(getFilesDir(), FIRST));
            return s == null ? "" : s;
        }

        /** Restore points and kept towns: whole towns kept beside the one being played, each in its own file. */
        @JavascriptInterface public synchronized String keepPut(String name, String json) {
            File f = keepFile(name);
            if (f == null) return "fail";
            if (json == null || json.isEmpty()) { f.delete(); return "ok"; }
            return write(f, null, json) ? "ok" : "fail";
        }

        @JavascriptInterface public synchronized String keepGet(String name) {
            File f = keepFile(name);
            try {
                if (f != null && f.exists()) {
                    String s = read(f);
                    if (s.startsWith("{") && s.endsWith("}")) return s;
                }
            } catch (Throwable ignored) { }
            return "";
        }

        @JavascriptInterface public synchronized void keepDel(String name) {
            File f = keepFile(name);
            if (f != null) f.delete();
        }

        /** The names of everything kept, as a JSON list. */
        @JavascriptInterface public synchronized String keepList() {
            File[] fs = new File(getFilesDir(), "keep").listFiles();
            StringBuilder b = new StringBuilder("[");
            if (fs != null) for (File f : fs) {
                String n = f.getName();
                if (!n.endsWith(".json")) continue;
                if (b.length() > 1) b.append(',');
                b.append('"').append(n, 0, n.length() - 5).append('"');
            }
            return b.append(']').toString();
        }

        /** Save the town to a file the player picks with the phone's own file picker. Answers through ST.APP.fileDone. */
        @JavascriptInterface public void saveFile(String title, String json) {
            outgoing = json;
            File cache = new File(getCacheDir(), OUTGOING);
            if (json == null || !write(cache, null, json)) cache.delete();
            runOnUiThread(() -> {
                try {
                    Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.setType("application/json");
                    i.putExtra(Intent.EXTRA_TITLE, title);
                    startActivityForResult(i, SAVE_FILE);
                } catch (Exception e) { outgoing = null; new File(getCacheDir(), OUTGOING).delete(); tell("fileDone('none')"); }
            });
        }

        /** Pick a file to open a town from. Answers through ST.APP.fileIn, which then calls takeFile. */
        @JavascriptInterface public void openFile() {
            runOnUiThread(() -> {
                try {
                    Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.setType("*/*");
                    startActivityForResult(i, OPEN_FILE);
                } catch (Exception e) { tell("fileDone('none')"); }
            });
        }

        /** The town read from the picked file, once. */
        @JavascriptInterface public String takeFile() { String s = incoming; incoming = null; return s == null ? "" : s; }

        /** Alerts to show while the app is closed: [{at, title, text}]. An empty list clears them. */
        @JavascriptInterface public void schedule(String json) { AlertReceiver.schedule(MainActivity.this, json, true); }

        @JavascriptInterface public String notifAllowed() {
            if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return "false";
            // Notifications can also be turned off in the phone's settings, for the whole app or just the alerts channel.
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return "true";
            if (!nm.areNotificationsEnabled()) return "false";
            if (Build.VERSION.SDK_INT >= 26) {
                NotificationChannel ch = nm.getNotificationChannel(AlertReceiver.CHANNEL);
                if (ch != null && ch.getImportance() == NotificationManager.IMPORTANCE_NONE) return "false";
            }
            return "true";
        }

        @JavascriptInterface public void askNotif() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 22);
                }
            });
        }

        /** The phone's own notification settings for this app, for when alerts are blocked there. */
        @JavascriptInterface public void openNotifSettings() {
            runOnUiThread(() -> {
                try {
                    Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
                    startActivity(i);
                } catch (Exception e) {
                    try { startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); } catch (Exception ignored) { }
                }
            });
        }

        /** The phone's own text size, so the app can follow it. */
        @JavascriptInterface public String fontScale() { return String.valueOf(getResources().getConfiguration().fontScale); }

        /** Keep the screen on while a town is being founded or caught up. */
        @JavascriptInterface public void keepAwake(String on) {
            runOnUiThread(() -> {
                if ("true".equals(on)) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }

        @JavascriptInterface public void testAlert() { AlertReceiver.test(MainActivity.this); }

        /** What a tapped alert asked to open ("e:event:day", "p:person", "paper", "town"), once; or nothing. */
        @JavascriptInterface public String takeOpen() { String o = opened; opened = null; return o == null ? "" : o; }

        /** The home-screen widget's moments: {name, until, frames: [{at, date, wx, head}]}. Empty: no town. */
        @JavascriptInterface public void widget(String json) { TownWidget.save(MainActivity.this, json); }

        @JavascriptInterface public String widgetCount() { return String.valueOf(TownWidget.count(MainActivity.this)); }

        @JavascriptInterface public void haptic(String kind) { runOnUiThread(() -> vibrate(kind)); }

        @JavascriptInterface public void share(String text) {
            runOnUiThread(() -> {
                try {
                    Intent i = new Intent(Intent.ACTION_SEND);
                    i.setType("text/plain");
                    i.putExtra(Intent.EXTRA_TEXT, text);
                    startActivity(Intent.createChooser(i, "Share"));
                } catch (Exception ignored) { }
            });
        }

        // ---------- the tester's tools (stage S0.5) ----------
        /** A file in files/tools/ (gzipped when gz is "1"). Names are a-z, 0-9 and "-" only. Answers "ok" or "fail". */
        @JavascriptInterface public synchronized String toolPut(String name, String text, String gz) {
            boolean z = "1".equals(gz);
            File f = toolFile(name, z), other = toolFile(name, !z);
            if (f == null) return "fail";
            if (text == null || text.isEmpty()) { f.delete(); other.delete(); return "ok"; }
            try {
                byte[] b = text.getBytes(StandardCharsets.UTF_8);
                if (z) {
                    ByteArrayOutputStream bo = new ByteArrayOutputStream();
                    try (GZIPOutputStream g = new GZIPOutputStream(bo)) { g.write(b); }
                    b = bo.toByteArray();
                }
                if (!writeBytes(f, b)) return "fail";
                other.delete();
                return "ok";
            } catch (Throwable e) {
                return "fail";
            }
        }

        @JavascriptInterface public synchronized String toolGet(String name) {
            try {
                File j = toolFile(name, false), z = toolFile(name, true);
                if (j != null && j.exists()) return read(j);
                if (z != null && z.exists()) {
                    try (InputStream in = new GZIPInputStream(new FileInputStream(z)); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                        byte[] buf = new byte[65536];
                        int n;
                        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                        return new String(out.toByteArray(), StandardCharsets.UTF_8);
                    }
                }
            } catch (Throwable ignored) { }
            return "";
        }

        @JavascriptInterface public synchronized void toolDel(String name) {
            File j = toolFile(name, false), z = toolFile(name, true);
            if (j != null) j.delete();
            if (z != null) z.delete();
        }

        /** The names of the tool files, as a JSON list. */
        @JavascriptInterface public synchronized String toolList() {
            File[] fs = toolsDir(MainActivity.this).listFiles();
            JSONArray a = new JSONArray();
            if (fs != null) for (File f : fs) {
                String n = f.getName();
                if (n.endsWith(".json")) a.put(n.substring(0, n.length() - 5));
                else if (n.endsWith(".gz")) a.put(n.substring(0, n.length() - 3));
            }
            return a.toString();
        }

        /** What ran while the app was closed (files/tools/closed.json, the last 100, oldest first): alerts set and shown,
         *  the morning paper, the widget updated. Read by Settings, Testing, While closed. */
        @JavascriptInterface public String closedLog() { return AlertReceiver.closedRead(MainActivity.this); }

        /** The Java side of the crash diary, for the page to merge in; then cleared. */
        @JavascriptInterface public String diaryJava() {
            synchronized (DIARY_LOCK) {
                try { File f = new File(toolsDir(MainActivity.this), DIARY_JAVA); return f.exists() ? read(f) : ""; } catch (Throwable e) { return ""; }
            }
        }

        @JavascriptInterface public void diaryClear() {
            synchronized (DIARY_LOCK) { new File(toolsDir(MainActivity.this), DIARY_JAVA).delete(); }
        }

        /** A known long job starts (label) for at most maxMs, or ends (an empty label). */
        @JavascriptInterface public void toolBusy(String label, double maxMs) {
            String l = label == null ? "" : label;
            busyLabel = l;
            busyMax = (long) Math.max(0, maxMs);
            busyUntil = l.isEmpty() ? 0 : System.currentTimeMillis() + busyMax;
        }

        /** The phone, for the tester's notes: {model, maker, android, sdk, webview}. */
        @JavascriptInterface public String device() {
            try {
                JSONObject o = new JSONObject();
                o.put("model", Build.MODEL);
                o.put("maker", Build.MANUFACTURER);
                o.put("android", Build.VERSION.RELEASE);
                o.put("sdk", Build.VERSION.SDK_INT);
                PackageInfo w = WebView.getCurrentWebViewPackage();
                o.put("webview", w == null ? "" : w.packageName + " " + w.versionName);
                return o.toString();
            } catch (Throwable e) {
                return "";
            }
        }

        /** The town in a bottle (S0.5, Y81): a zip in cache/bottle/ with header.json (the small header from the page),
         *  town.json and first.json from the files folder, and the flags' town copies and the start copies (flagm-*.gz,
         *  seg-*.gz) stored as the gzip files they already are; then the share sheet, through BottleProvider.
         *  Answers "ok", "nofirst" (the two together over 40 MB: sent without the first day), "nofirstcopy" (this town
         *  has no copy of its first day, as for a town opened from a file) or "fail". */
        @JavascriptInterface public String shareBottle(String header) {
            try {
                JSONObject h = new JSONObject(header);
                JSONObject t = h.optJSONObject("town");
                String town = t == null ? "town" : t.optString("name", "town").toLowerCase().replaceAll("[^a-z0-9]+", "-").replaceAll("^-+|-+$", "");
                if (town.isEmpty()) town = "town";
                if (town.length() > 30) town = town.substring(0, 30);
                String build = h.optString("build", "0").replaceAll("[^A-Za-z0-9]", "");
                File dir = new File(getCacheDir(), BottleProvider.DIR);
                if (!dir.exists()) dir.mkdirs();
                File[] old = dir.listFiles();
                if (old != null) for (File f : old) f.delete();
                File cur = new File(getFilesDir(), FILE), first = new File(getFilesDir(), FIRST);
                boolean withFirst = first.exists() && first.length() + cur.length() < 40L * 1024 * 1024;
                File out = new File(dir, "smalltown-" + town + "-b" + (build.isEmpty() ? "0" : build) + ".zip");
                try (ZipOutputStream z = new ZipOutputStream(new FileOutputStream(out))) {
                    zipBytes(z, "header.json", header.getBytes(StandardCharsets.UTF_8), true);
                    if (cur.exists()) zipBytes(z, "town.json", readBytes(cur), true);
                    if (withFirst) zipBytes(z, "first.json", readBytes(first), true);
                    File[] tools = toolsDir(MainActivity.this).listFiles();
                    if (tools != null) for (File f : tools) {
                        String n = f.getName();
                        if ((n.startsWith("flagm-") || n.startsWith("seg-")) && n.endsWith(".gz")) zipBytes(z, "tools/" + n, readBytes(f), false);
                    }
                }
                final Uri u = BottleProvider.uri(out.getName());
                runOnUiThread(() -> {
                    try {
                        Intent i = new Intent(Intent.ACTION_SEND);
                        i.setType("application/zip");
                        i.putExtra(Intent.EXTRA_STREAM, u);
                        i.putExtra(Intent.EXTRA_SUBJECT, "Small Town: a town to check");
                        i.setClipData(ClipData.newRawUri("", u));
                        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        startActivity(Intent.createChooser(i, "Send this town"));
                    } catch (Exception ignored) { }
                });
                return withFirst ? "ok" : first.exists() ? "nofirst" : "nofirstcopy";
            } catch (Throwable e) {
                return "fail";
            }
        }

        /** "1" while the phone is charging. */
        @JavascriptInterface public String charging() {
            try {
                BatteryManager bm = (BatteryManager) getSystemService(Context.BATTERY_SERVICE);
                return bm != null && bm.isCharging() ? "1" : "0";
            } catch (Throwable e) {
                return "0";
            }
        }

        /** Match the system bars to the month's colors. */
        @JavascriptInterface public void bars(String hex) {
            runOnUiThread(() -> {
                try {
                    int c = Color.parseColor(hex);
                    getWindow().setStatusBarColor(c);
                    getWindow().setNavigationBarColor(c);
                    if (web != null) web.setBackgroundColor(c);
                } catch (Exception ignored) { }
            });
        }
    }

    // One short, named feel per kind (stage 1 haptics). Unknown kinds act as "tick".
    private void vibrate(String kind) {
        if (web == null) return;
        final int sdk = Build.VERSION.SDK_INT;
        int c;
        switch (kind == null ? "tick" : kind) {
            case "seg":
                c = sdk >= 34 ? HapticFeedbackConstants.SEGMENT_FREQUENT_TICK : HapticFeedbackConstants.CLOCK_TICK;
                break;
            case "click":
                c = HapticFeedbackConstants.CONTEXT_CLICK;
                break;
            case "confirm":
                c = sdk >= 30 ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.LONG_PRESS;
                break;
            case "reject":
                c = sdk >= 30 ? HapticFeedbackConstants.REJECT : HapticFeedbackConstants.LONG_PRESS;
                break;
            case "heavy":
                c = HapticFeedbackConstants.LONG_PRESS;
                break;
            case "lift":
                c = sdk >= 30 ? HapticFeedbackConstants.GESTURE_START : HapticFeedbackConstants.CLOCK_TICK;
                break;
            case "whoosh":
                c = sdk >= 30 ? HapticFeedbackConstants.GESTURE_END : HapticFeedbackConstants.CONTEXT_CLICK;
                break;
            case "tick":
            default:
                c = sdk >= 34 ? HapticFeedbackConstants.CLOCK_TICK : HapticFeedbackConstants.KEYBOARD_TAP;
                break;
        }
        // Follows the phone's own touch-vibration setting; there is no stronger fallback that would ignore it.
        web.performHapticFeedback(c, HapticFeedbackConstants.FLAG_IGNORE_VIEW_SETTING);
    }
}
