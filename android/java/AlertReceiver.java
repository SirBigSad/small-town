package com.sirbigsad.smalltown;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Alerts for the people you follow. When the app is closed it hands over a short list of things that are about
 * to happen in town and when; each one is set as an alarm here and shown as a notification at its time.
 */
public class AlertReceiver extends BroadcastReceiver {
    static final String CHANNEL = "people", PAPER = "paper", PREFS = "alerts", ACTION = "com.sirbigsad.smalltown.ALERT",
            OPEN = "com.sirbigsad.smalltown.OPEN";
    static final int MAX = 16, TEST = 40;
    /** At most this many alarms a day may wake a sleeping phone (setAndAllowWhileIdle, inexact, no permission needed);
     *  the rest of that day's are set inexact (am.set) and come when the phone next wakes. The heaviest go first. */
    static final int IDLE_A_DAY = 6;
    static final String CLOSED = "closed.json";
    static final Object CLOSED_LOCK = new Object();

    @Override public void onReceive(Context c, Intent i) {
        String a = i == null ? null : i.getAction();
        if (a == null) return;
        if (a.equals(Intent.ACTION_BOOT_COMPLETED) || a.equals(Intent.ACTION_MY_PACKAGE_REPLACED)) {
            // Alarms don't survive a restart, so set the saved ones again.
            int n = schedule(c, c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("list", "[]"), false);
            if (n > 0) closedLog(c, "boot", n, -1, -1, null);
        } else if (a.startsWith(ACTION)) {
            show(c, i.getIntExtra("id", 0), i.getStringExtra("title"), i.getStringExtra("text"), i.getStringExtra("open"), i.getStringExtra("ch"));
            closedLog(c, "alert", -1, -1, -1, PAPER.equals(i.getStringExtra("ch")) ? PAPER : CHANNEL);
            // The widget moves on with the town as each alert arrives.
            TownWidget.refresh(c, "alert");
        }
    }

    private static PendingIntent alarm(Context c, int id, String title, String text, String open, String ch) {
        Intent i = new Intent(c, AlertReceiver.class).setAction(ACTION + "." + id)
                .putExtra("id", id).putExtra("title", title).putExtra("text", text).putExtra("open", open).putExtra("ch", ch);
        return PendingIntent.getBroadcast(c, id, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Replace every pending alert with this list: [{at: time in ms, title, text, open, ch, w}]. An empty list clears them.
     *  open says what a tap on it opens in the app; ch is "paper" for the morning paper; w is its weight (bigger first).
     *  Each day at most IDLE_A_DAY of them may wake the phone; the rest are inexact. Answers how many were set. */
    static int schedule(Context c, String json, boolean save) {
        try {
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return 0;
            for (int n = 0; n < MAX; n++) am.cancel(alarm(c, n, "", "", "", CHANNEL));
            if (save) c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("list", json == null ? "[]" : json).apply();
            JSONArray list = new JSONArray(json == null || json.isEmpty() ? "[]" : json);
            long now = System.currentTimeMillis();
            // The alarms still to come, grouped by the phone's own day.
            Map<Integer, List<Integer>> days = new HashMap<>();
            Calendar cal = Calendar.getInstance();
            for (int n = 0; n < list.length() && n < MAX; n++) {
                long at = list.getJSONObject(n).optLong("at", 0);
                if (at <= now) continue;
                cal.setTimeInMillis(at);
                int key = cal.get(Calendar.YEAR) * 1000 + cal.get(Calendar.DAY_OF_YEAR);
                List<Integer> l = days.get(key);
                if (l == null) { l = new ArrayList<>(); days.put(key, l); }
                l.add(n);
            }
            int set = 0, idle = 0, late = 0;
            for (List<Integer> l : days.values()) {
                // The heaviest of the day first; the same weight keeps the list's own order.
                List<Integer> by = new ArrayList<>(l);
                final JSONArray li = list;
                by.sort((x, y) -> {
                    long a = li.optJSONObject(x).optLong("w", 0), b = li.optJSONObject(y).optLong("w", 0);
                    return a != b ? Long.compare(b, a) : Integer.compare(x, y);
                });
                for (int k = 0; k < by.size(); k++) {
                    int n = by.get(k);
                    JSONObject o = list.getJSONObject(n);
                    PendingIntent pi = alarm(c, n, o.optString("title", "Small Town"), o.optString("text", ""), o.optString("open", "town"), o.optString("ch", CHANNEL));
                    long at = o.optLong("at", 0);
                    if (k < IDLE_A_DAY) { am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi); idle++; }
                    else { am.set(AlarmManager.RTC_WAKEUP, at, pi); late++; }
                    set++;
                }
            }
            if (save && set > 0) closedLog(c, "set", set, idle, late, null);
            return set;
        } catch (Throwable ignored) { return 0; }
    }

    /** One row of what ran while the app was closed: files/tools/closed.json, oldest first, the last 100. */
    static void closedLog(Context c, String k, int n, int idle, int late, String ch) {
        synchronized (CLOSED_LOCK) {
            try {
                File f = new File(MainActivity.toolsDir(c), CLOSED);
                JSONArray old = new JSONArray();
                if (f.exists()) try { old = new JSONArray(MainActivity.read(f)); } catch (Throwable ignored) { old = new JSONArray(); }
                JSONObject o = new JSONObject();
                o.put("at", System.currentTimeMillis());
                o.put("k", k);
                if (n >= 0) o.put("n", n);
                if (idle >= 0) o.put("idle", idle);
                if (late >= 0) o.put("late", late);
                if (ch != null) o.put("ch", ch);
                JSONArray out = new JSONArray();
                for (int i = Math.max(0, old.length() - 99); i < old.length(); i++) out.put(old.get(i));
                out.put(o);
                MainActivity.writeBytes(f, out.toString().getBytes(StandardCharsets.UTF_8));
            } catch (Throwable ignored) { }
        }
    }

    static String closedRead(Context c) {
        synchronized (CLOSED_LOCK) {
            try { File f = new File(MainActivity.toolsDir(c), CLOSED); return f.exists() ? MainActivity.read(f) : "[]"; } catch (Throwable e) { return "[]"; }
        }
    }

    /** A sample alert in ten seconds, through the same alarm path as real ones, without touching the planned list. */
    static void test(Context c) {
        try {
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, System.currentTimeMillis() + 10000,
                    alarm(c, TEST, "Small Town", "This is how an alert looks. Alerts work on this phone.", "town", CHANNEL));
        } catch (Throwable ignored) { }
    }

    static void clearShown(Context c) {
        try {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.cancelAll();
        } catch (Throwable ignored) { }
    }

    private static void show(Context c, int id, String title, String text, String what, String ch) {
        try {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null || text == null || text.isEmpty()) return;
            nm.createNotificationChannel(new NotificationChannel(CHANNEL, "People you follow", NotificationManager.IMPORTANCE_DEFAULT));
            nm.createNotificationChannel(new NotificationChannel(PAPER, "Morning paper", NotificationManager.IMPORTANCE_DEFAULT));
            // A tap opens the story the alert is about, each alert with its own tap so they don't overwrite each other.
            Intent open = new Intent(c, MainActivity.class).setAction(OPEN + "." + id).putExtra("open", what == null ? "town" : what)
                    .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            PendingIntent tap = PendingIntent.getActivity(c, 100 + id, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            Notification n = new Notification.Builder(c, PAPER.equals(ch) ? PAPER : CHANNEL)
                    .setSmallIcon(R.drawable.ic_notify)
                    .setColor(0xFF92DA6E)
                    .setContentTitle(title == null || title.isEmpty() ? "Small Town" : title)
                    .setContentText(text)
                    .setStyle(new Notification.BigTextStyle().bigText(text))
                    .setContentIntent(tap)
                    .setAutoCancel(true)
                    .build();
            nm.notify(100 + id, n);
        } catch (Throwable ignored) { }
    }
}
