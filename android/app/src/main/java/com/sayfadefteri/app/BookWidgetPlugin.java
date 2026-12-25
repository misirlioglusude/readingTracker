package com.sayfadefteri.app;

import android.content.Context;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Okunan kitabı widget'ın okuyacağı yere yazar ve widget'ları yeniler (src/widget.js). */
@CapacitorPlugin(name = "BookWidget")
public class BookWidgetPlugin extends Plugin {

    @PluginMethod
    public void set(PluginCall call) {
        String json = call.getString("json");
        if (json == null) {
            call.reject("json");
            return;
        }
        Context c = getContext().getApplicationContext();
        BookWidgetProvider.store(c).edit().putString("book", json).apply();
        BookWidgetProvider.refresh(c);
        call.resolve();
    }
}
