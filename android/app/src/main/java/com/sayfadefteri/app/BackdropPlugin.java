package com.sayfadefteri.app;

import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Saat ve gezinme çubuklarının arkasındaki zemini uygulamanın temasına boyar (src/themes.js). */
@CapacitorPlugin(name = "Backdrop")
public class BackdropPlugin extends Plugin {

    @PluginMethod
    public void setColor(PluginCall call) {
        final int color, top;
        try {
            color = Color.parseColor(call.getString("color", ""));
            top = Color.parseColor(call.getString("top", call.getString("color", "")));
        } catch (RuntimeException e) {
            call.reject("color");
            return;
        }
        getBridge().executeOnMainThread(() -> {
            getActivity().getWindow().getDecorView().setBackground(
                // Üst yarı saat çubuğunun, alt yarı gezinme çubuğunun arkası; geçişin kendisi sayfanın altında kalır.
                new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[] { top, top, color, color }));
            call.resolve();
        });
    }
}
