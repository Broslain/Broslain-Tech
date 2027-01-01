package com.broslaintech.app;

import android.os.Bundle;
import android.webkit.WebSettings;

import androidx.activity.EdgeToEdge;
import androidx.webkit.WebSettingsCompat;
import androidx.webkit.WebViewFeature;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        EdgeToEdge.enable(this);

        WebSettings webSettings = getBridge()
                .getWebView()
                .getSettings();

        // Désactiver le mode sombre forcé
        if (WebViewFeature.isFeatureSupported(WebViewFeature.FORCE_DARK)) {
            WebSettingsCompat.setForceDark(
                    webSettings,
                    WebSettingsCompat.FORCE_DARK_OFF
            );
        }

        // Désactiver l'assombrissement automatique
        if (WebViewFeature.isFeatureSupported(
                WebViewFeature.ALGORITHMIC_DARKENING
        )) {
            WebSettingsCompat.setAlgorithmicDarkeningAllowed(
                    webSettings,
                    false
            );
        }
    }
}