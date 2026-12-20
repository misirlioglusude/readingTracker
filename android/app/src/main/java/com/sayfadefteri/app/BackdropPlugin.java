package com.sayfadefteri.app;

import android.graphics.Color;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Saat ve gezinme çubuklarının arkasındaki zemini uygulamanın temasına boyar (src/themes.js). */
@CapacitorPlugin(name = "Backdrop")
public class BackdropPlugin extends Plugin {

    @PluginMethod
    public void setColor(PluginCall call) {
        final int color;
        try {
            color = Color.parseColor(call.getString("color", ""));
        } catch (RuntimeException e) {
            call.reject("color");
            return;
        }
        getBridge().executeOnMainThread(() -> {
            getActivity().getWindow().getDecorView().setBackgroundColor(color);
            call.resolve();
        });
    }
}
