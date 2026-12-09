package com.merikation.nexus.studio;

import android.app.Activity;
import android.os.Bundle;
import android.util.Log;
import android.webkit.WebChromeClient;
import android.webkit.WebView;

/** Test APK only. The runner serves its synthetic fixture through adb reverse. */
public final class ArchiveTestActivity extends Activity {
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        WebView view = new WebView(this);
        view.getSettings().setJavaScriptEnabled(true);
        view.getSettings().setDomStorageEnabled(true);
        view.getSettings().setAllowFileAccess(false);
        view.getSettings().setCacheMode(android.webkit.WebSettings.LOAD_NO_CACHE);
        view.setWebChromeClient(new WebChromeClient() {
            @Override public void onReceivedTitle(WebView source, String title) {
                if (title != null && title.startsWith("ARCHIVE_")) {
                    Log.i("NexusArchive", title);
                }
            }
        });
        setContentView(view);
        view.loadUrl("http://127.0.0.1:18765/test.html");
    }
}
