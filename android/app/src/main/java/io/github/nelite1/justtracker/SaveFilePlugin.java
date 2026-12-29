package io.github.nelite1.justtracker;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;

/**
 * Saves a file where the person chooses: on the phone or in a cloud drive. A page inside an app can't download, so
 * frontend/src/lib/saveFile.js asks for it here. It needs no permission, as Android shows its own save screen.
 */
@CapacitorPlugin(name = "SaveFile")
public class SaveFilePlugin extends Plugin {

    /** Takes { name, type, data } with data as base64, and gives back { saved }: false when the person backed out. */
    @PluginMethod
    public void save(PluginCall call) {
        if (call.getString("name") == null || call.getString("data") == null) {
            call.reject("A file needs a name and data");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(call.getString("type", "application/octet-stream"))
            .putExtra(Intent.EXTRA_TITLE, call.getString("name"));
        startActivityForResult(call, intent, "placeChosen");
    }

    @ActivityCallback
    private void placeChosen(PluginCall call, ActivityResult result) {
        // Android may have closed the app meanwhile. Then nobody waits for an answer.
        if (call == null) return;
        Uri place = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || place == null) {
            call.resolve(new JSObject().put("saved", false));
            return;
        }
        getBridge().execute(() -> write(call, place));
    }

    private void write(PluginCall call, Uri place) {
        // "wt": when an older file is replaced by a shorter one, nothing of it may stay at the end.
        try (OutputStream file = getContext().getContentResolver().openOutputStream(place, "wt")) {
            if (file == null) throw new IOException("The place can't be opened");
            file.write(Base64.decode(call.getString("data"), Base64.DEFAULT));
        } catch (IOException | IllegalArgumentException | SecurityException error) {
            call.reject("The file could not be written", error);
            return;
        }
        call.resolve(new JSObject().put("saved", true));
    }
}
