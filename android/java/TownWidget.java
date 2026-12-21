package com.sirbigsad.smalltown;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The home-screen widget: the town's date, weather and latest headline. When the app is closed it hands over what the
 * town will look like at each moment of the next few days (the same look ahead as the alerts), and the widget shows
 * the latest one that has come due. Nothing runs in the background and nothing uses the internet.
 */
public class TownWidget extends AppWidgetProvider {
    static final String PREFS = "widget", REFRESH = "com.sirbigsad.smalltown.WIDGET";
    /** The widget wakes itself at most once an hour (S1.3-C): a moment due sooner waits for the next hour. */
    static final long HOUR = 3600000L;

    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { refresh(c, "self"); }

    @Override public void onReceive(Context c, Intent i) {
        super.onReceive(c, i);
        if (i != null && REFRESH.equals(i.getAction())) refresh(c, "self");
    }

    static int count(Context c) {
        try {
            int[] ids = AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c, TownWidget.class));
            return ids == null ? 0 : ids.length;
        } catch (Throwable t) { return 0; }
    }

    static void save(Context c, String json) {
        try { c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("data", json == null ? "" : json).apply(); } catch (Throwable ignored) { }
        refresh(c, "app");
    }

    private static PendingIntent tick(Context c) {
        return PendingIntent.getBroadcast(c, 7, new Intent(c, TownWidget.class).setAction(REFRESH), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Draw every Small Town widget from the saved moments, and wake again (without waking the phone) for the next one.
     *  why: what asked for it, written in the While closed log: "self" (its own hourly wake), "alert" or "app" (left). */
    static void refresh(Context c, String why) {
        try {
            AppWidgetManager m = AppWidgetManager.getInstance(c);
            int[] ids = m.getAppWidgetIds(new ComponentName(c, TownWidget.class));
            if (ids == null || ids.length == 0) return;
            String json = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("data", "");
            String name = "Small Town", date = "", wx = "", head = "Open Small Town once to start the widget.";
            long now = System.currentTimeMillis(), next = 0;
            JSONObject o = json != null && !json.isEmpty() ? new JSONObject(json) : null;
            if (o != null && o.optBoolean("none", false)) { date = "No town yet"; head = "Open Small Town to found a town."; o = null; }
            if (o != null) {
                name = o.optString("name", name);
                head = ""; date = "";
                JSONArray f = o.optJSONArray("frames");
                for (int n = 0; f != null && n < f.length(); n++) {
                    JSONObject x = f.getJSONObject(n);
                    long at = x.optLong("at", 0);
                    if (at > now && n > 0) { next = at; break; }
                    date = x.optString("date", date); wx = x.optString("wx", wx); head = x.optString("head", head);
                }
                if (head.isEmpty()) head = "A quiet stretch in town.";
                if (now > o.optLong("until", Long.MAX_VALUE)) wx = "Open the app to catch up.";
            }
            Intent open = new Intent(c, MainActivity.class).setAction(AlertReceiver.OPEN + ".widget").putExtra("open", "town")
                    .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            PendingIntent tap = PendingIntent.getActivity(c, 99, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
            v.setTextViewText(R.id.wname, name);
            v.setTextViewText(R.id.wdate, date);
            v.setTextViewText(R.id.wwx, wx);
            v.setTextViewText(R.id.whead, head);
            v.setOnClickPendingIntent(R.id.wroot, tap);
            m.updateAppWidget(ids, v);
            AlertReceiver.closedLog(c, "widget", -1, -1, -1, why);
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            if (am != null) {
                if (next > 0) am.set(AlarmManager.RTC, Math.max(next, now + HOUR), tick(c));
                else am.cancel(tick(c));
            }
        } catch (Throwable ignored) { }
    }
}
