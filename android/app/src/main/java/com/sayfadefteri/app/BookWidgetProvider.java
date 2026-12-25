package com.sayfadefteri.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Ana ekran widget'ı: okunan kitap ve kaldığın sayfa. Darken kitabın renginde kapak, genişken açık kitap.
 * Alan adları src/lib/widget.js ile aynı; iPhone'daki karşılığı ios/App/BookWidget/BookWidget.swift.
 */
public class BookWidgetProvider extends AppWidgetProvider {

    private static final int WIDE = 230;   // dp

    static SharedPreferences store(Context c) {
        return c.getSharedPreferences("BookWidget", Context.MODE_PRIVATE);
    }

    static void refresh(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (int id : m.getAppWidgetIds(new ComponentName(c, BookWidgetProvider.class))) draw(c, m, id);
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) draw(c, m, id);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle options) {
        draw(c, m, id);
    }

    private static JSONObject read(Context c) {
        try {
            return new JSONObject(store(c).getString("book", ""));
        } catch (JSONException e) {
            return new JSONObject();   // uygulama hiç açılmadı
        }
    }

    private static int color(String hex, int fallback) {
        try {
            return Color.parseColor(hex);
        } catch (RuntimeException e) {
            return fallback;
        }
    }

    private static void draw(Context c, AppWidgetManager m, int id) {
        JSONObject b = read(c);
        boolean empty = b.optBoolean("empty", true);
        boolean wide = m.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH) >= WIDE;
        int bg = color(b.optString("bg"), 0xFF1E7553), ink = color(b.optString("ink"), 0xFFFFF6DE);
        String title = b.optString("title", c.getString(R.string.widget_empty)), note = b.optString("note", c.getString(R.string.widget_add));

        RemoteViews v = new RemoteViews(c.getPackageName(), wide ? R.layout.widget_wide : R.layout.widget_small);
        v.setInt(R.id.w_bg, "setColorFilter", bg);
        v.setTextViewText(R.id.w_title, title);
        v.setTextViewText(R.id.w_at, b.optString("at"));
        v.setTextViewText(R.id.w_page, b.optString("page"));
        v.setTextViewText(R.id.w_note, note);
        v.setViewVisibility(R.id.w_at, empty ? View.GONE : View.VISIBLE);
        v.setViewVisibility(R.id.w_page, empty ? View.GONE : View.VISIBLE);
        if (wide) {
            String author = b.optString("author");
            v.setTextViewText(R.id.w_author, author);
            v.setViewVisibility(R.id.w_author, author.isEmpty() ? View.GONE : View.VISIBLE);
        } else {
            double part = b.optDouble("part", -1);
            for (int t : new int[] { R.id.w_title, R.id.w_at, R.id.w_page, R.id.w_note }) v.setTextColor(t, ink);
            v.setViewVisibility(R.id.w_note, empty ? View.VISIBLE : View.GONE);
            v.setViewVisibility(R.id.w_edge, part >= 0 ? View.VISIBLE : View.GONE);
            if (part >= 0) v.setImageViewBitmap(R.id.w_edge, edge(part));
        }

        Intent open = new Intent(Intent.ACTION_VIEW, Uri.parse(b.optString("url", "com.sayfadefteri.app://kitap")), c, MainActivity.class);
        v.setOnClickPendingIntent(R.id.w_root, PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        m.updateAppWidget(id, v);
    }

    /** Kitabın yan kenarı ve kalınan yerdeki ayraç. */
    private static Bitmap edge(double part) {
        int w = 480, h = 104, pad = 12, bottom = 76;
        Bitmap bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas g = new Canvas(bmp);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setColor(0xFFFFF9EC);
        g.drawRoundRect(0, pad, w, bottom, 12, 12, p);
        p.setColor(0x2E3B1D10);
        for (int i = 1; i <= 4; i++) g.drawRect(0, pad + i * 13 - 1, w, pad + i * 13 + 2, p);
        float half = 20, x = (float) (half + (w - 2 * half) * part);
        Path r = new Path();
        r.moveTo(x - half, 0);
        r.lineTo(x + half, 0);
        r.lineTo(x + half, h);
        r.lineTo(x, h - 18);
        r.lineTo(x - half, h);
        r.close();
        p.setColor(0xFFF97316);
        g.drawPath(r, p);
        return bmp;
    }
}
