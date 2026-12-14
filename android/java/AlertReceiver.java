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

/**
 * Alerts for the people you follow. When the app is closed it hands over a short list of things that are about
 * to happen in town and when; each one is set as an alarm here and shown as a notification at its time.
 */
public class AlertReceiver extends BroadcastReceiver {
    static final String CHANNEL = "people", PREFS = "alerts", ACTION = "com.sirbigsad.smalltown.ALERT";
    static final int MAX = 12, TEST = 40;

    @Override public void onReceive(Context c, Intent i) {
        String a = i == null ? null : i.getAction();
        if (a == null) return;
        if (a.equals(Intent.ACTION_BOOT_COMPLETED) || a.equals(Intent.ACTION_MY_PACKAGE_REPLACED)) {
            // Alarms don't survive a restart, so set the saved ones again.
            schedule(c, c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("list", "[]"), false);
        } else if (a.startsWith(ACTION)) {
            show(c, i.getIntExtra("id", 0), i.getStringExtra("title"), i.getStringExtra("text"));
        }
    }

    private static PendingIntent alarm(Context c, int id, String title, String text) {
        Intent i = new Intent(c, AlertReceiver.class).setAction(ACTION + "." + id)
                .putExtra("id", id).putExtra("title", title).putExtra("text", text);
        return PendingIntent.getBroadcast(c, id, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Replace every pending alert with this list: [{at: time in ms, title, text}]. An empty list clears them. */
    static void schedule(Context c, String json, boolean save) {
        try {
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            for (int n = 0; n < MAX; n++) am.cancel(alarm(c, n, "", ""));
            if (save) c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("list", json == null ? "[]" : json).apply();
            JSONArray list = new JSONArray(json == null || json.isEmpty() ? "[]" : json);
            long now = System.currentTimeMillis();
            for (int n = 0; n < list.length() && n < MAX; n++) {
                JSONObject o = list.getJSONObject(n);
                long at = o.optLong("at", 0);
                if (at <= now) continue;
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, alarm(c, n, o.optString("title", "Small Town"), o.optString("text", "")));
            }
        } catch (Throwable ignored) { }
    }

    /** A sample alert in ten seconds, through the same alarm path as real ones, without touching the planned list. */
    static void test(Context c) {
        try {
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, System.currentTimeMillis() + 10000,
                    alarm(c, TEST, "Small Town", "This is how an alert looks. Alerts work on this phone."));
        } catch (Throwable ignored) { }
    }

    static void clearShown(Context c) {
        try {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.cancelAll();
        } catch (Throwable ignored) { }
    }

    private static void show(Context c, int id, String title, String text) {
        try {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null || text == null || text.isEmpty()) return;
            nm.createNotificationChannel(new NotificationChannel(CHANNEL, "People you follow", NotificationManager.IMPORTANCE_DEFAULT));
            Intent open = new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            PendingIntent tap = PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            Notification n = new Notification.Builder(c, CHANNEL)
                    .setSmallIcon(R.drawable.ic_notify)
                    .setColor(0xFFFF5A5F)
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
