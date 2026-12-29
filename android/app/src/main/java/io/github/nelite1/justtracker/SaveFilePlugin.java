package io.github.nelite1.justtracker;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Logger;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.OutputStream;

/**
 * Saves a file where the person chooses: on the phone or in a cloud drive. A page inside an app can't download, so
 * frontend/src/lib/saveFile.js asks for it here. It needs no permission, as Android shows its own save screen.
 */
@CapacitorPlugin(name = "SaveFile")
public class SaveFilePlugin extends Plugin {

    /**
     * Takes { name, type, data } with data as base64, and gives back { place }: the address of the new file, for
     * `replace`. Without one the person backed out.
     */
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
            call.resolve(new JSObject());
            return;
        }
        getBridge()
            .execute(() -> {
                try {
                    write(call, place);
                    keepAccess(place);
                    call.resolve(new JSObject().put("place", place.toString()));
                } catch (IOException | IllegalArgumentException | SecurityException error) {
                    call.reject("The file could not be written", error);
                }
            });
    }

    /** Takes { place, data } and writes over that file. Gives back { replaced }: false when it isn't there any more. */
    @PluginMethod
    public void replace(PluginCall call) {
        if (call.getString("place") == null || call.getString("data") == null) {
            call.reject("Replacing needs a place and data");
            return;
        }
        try {
            write(call, Uri.parse(call.getString("place")));
            call.resolve(new JSObject().put("replaced", true));
        } catch (FileNotFoundException | SecurityException error) {
            // Deleted, moved, or Android took the access back: the person is asked for a place again.
            call.resolve(new JSObject().put("replaced", false));
        } catch (IOException | IllegalArgumentException error) {
            call.reject("The file could not be written", error);
        }
    }

    /** So the same file can be written again after a restart. Not every app that offers a place allows it. */
    private void keepAccess(Uri place) {
        try {
            getContext()
                .getContentResolver()
                .takePersistableUriPermission(place, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        } catch (SecurityException error) {
            Logger.debug("Saving will ask for a place again after a restart");
        }
    }

    private void write(PluginCall call, Uri place) throws IOException {
        // Decoded first: if that fails, the older file is still untouched.
        byte[] data = Base64.decode(call.getString("data"), Base64.DEFAULT);
        // "wt": when an older file is replaced by a shorter one, nothing of it may stay at the end.
        try (OutputStream file = getContext().getContentResolver().openOutputStream(place, "wt")) {
            if (file == null) throw new IOException("The place can't be opened");
            file.write(data);
        }
    }
}
