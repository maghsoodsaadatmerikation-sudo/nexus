package com.merikation.nexus.studio;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Opens the published Studio from the test APK using Android's browser routing. */
public final class TestStudioActivity extends Activity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        showBrowserHelp();
        if (savedInstanceState == null) {
            openStudio();
        }
    }

    private void openStudio() {
        Intent browser = new Intent(Intent.ACTION_VIEW, Uri.parse(getString(R.string.studio_url)));
        browser.addCategory(Intent.CATEGORY_BROWSABLE);
        try {
            startActivity(browser);
            finish();
        } catch (ActivityNotFoundException | SecurityException unavailable) {
            // Keep the address visible and retryable when Android cannot open a browser.
        }
    }

    private void showBrowserHelp() {
        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        int inset = Math.round(32 * getResources().getDisplayMetrics().density);
        content.setPadding(inset, inset * 2, inset, inset);

        TextView message = new TextView(this);
        message.setText(R.string.test_browser_help);
        content.addView(message);

        TextView address = new TextView(this);
        address.setText(R.string.studio_url);
        address.setTextIsSelectable(true);
        content.addView(address);

        Button retry = new Button(this);
        retry.setText(R.string.test_browser_retry);
        retry.setOnClickListener(view -> openStudio());
        content.addView(retry);
        setContentView(content);
    }
}
