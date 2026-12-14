package com.sirbigsad.smalltown;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/** The app's one screen: a WebView showing the Small Town screens, with a small bridge called "Native". */
public class MainActivity extends Activity {
    static final String ORIGIN = "https://small.town";
    static final int BG = 0xFF08140F;
    static final String FILE = "town.json", BACKUP = "town.backup.json", FIRST = "town.first.json";

    private WebView web;
    /** What a tapped alert asked the app to open, until the page takes it. */
    private volatile String opened;
    private boolean resumed;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        // Android keeps the intent that started the task, extras and all. When it re-creates the
        // activity (after killing the process, or from Recents) that old alert must not open again.
        if (b == null && (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0) take(getIntent());
        getWindow().setStatusBarColor(BG);
        getWindow().setNavigationBarColor(BG);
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
        });
        web.loadUrl(ORIGIN + "/index.html");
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

    /** Leaving the app: the page saves the town when it is told it is hidden. */
    @Override protected void onPause() {
        resumed = false;
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        resumed = true;
        if (web != null) web.onResume();
        AlertReceiver.clearShown(this);
    }

    /** After the phone asks about alerts, the page shows the answer at once. */
    @Override public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        super.onRequestPermissionsResult(code, perms, res);
        if (web != null) web.evaluateJavascript("window.ST&&ST.APP&&ST.APP.redraw&&ST.APP.redraw()", null);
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
            if (cur.exists()) {
                if (bak != null) { bak.delete(); cur.renameTo(bak); } else cur.delete();
            }
            if (!tmp.renameTo(cur)) throw new IllegalStateException("could not replace the file");
            return true;
        } catch (Throwable e) {
            return false;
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

    private static String read(File f) throws Exception {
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

    private void vibrate(String kind) {
        if (web != null) {
            int c = "heavy".equals(kind) ? HapticFeedbackConstants.LONG_PRESS
                    : "click".equals(kind) ? HapticFeedbackConstants.VIRTUAL_KEY : HapticFeedbackConstants.KEYBOARD_TAP;
            // Follows the phone's own touch-vibration setting; there is no stronger fallback that would ignore it.
            web.performHapticFeedback(c, HapticFeedbackConstants.FLAG_IGNORE_VIEW_SETTING);
        }
    }
}
