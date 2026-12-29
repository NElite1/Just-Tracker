package io.github.nelite1.justtracker;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

/** The one screen of the app: the web app from the frontend folder, shown full screen. */
public class MainActivity extends BridgeActivity {

    // An open dialog closes first, the same way Escape closes it on a computer.
    private static final String CLOSE_DIALOG = """
        (() => {
          const dialog = [...document.querySelectorAll('dialog[open]')].pop()
          dialog?.dispatchEvent(new Event('cancel', { cancelable: true }))
          return Boolean(dialog)
        })()
        """;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(SaveFilePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        getOnBackPressedDispatcher()
            .addCallback(
                this,
                new OnBackPressedCallback(true) {
                    @Override
                    public void handleOnBackPressed() {
                        goBack();
                    }
                }
            );
    }

    private void goBack() {
        if (bridge == null) {
            finish();
            return;
        }
        bridge.getWebView().evaluateJavascript(CLOSE_DIALOG, (closed) -> {
            if ("true".equals(closed)) return;
            if (bridge.getWebView().canGoBack()) bridge.getWebView().goBack();
            else moveTaskToBack(true);
        });
    }
}
