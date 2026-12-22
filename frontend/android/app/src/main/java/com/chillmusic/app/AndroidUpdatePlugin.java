package com.chillmusic.app;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import javax.net.ssl.HttpsURLConnection;

@CapacitorPlugin(name = "AndroidUpdate")
public class AndroidUpdatePlugin extends Plugin {
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final AtomicBoolean busy = new AtomicBoolean();
    private static final String ROOT = "https://github.com/melrowgallardo/ChillMusic/releases/download/v";

    private PackageInfo installed() throws PackageManager.NameNotFoundException {
        return getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), PackageManager.GET_SIGNATURES);
    }

    @PluginMethod
    public void info(PluginCall call) {
        try {
            PackageInfo app = installed();
            JSObject data = new JSObject();
            data.put("version", app.versionName);
            data.put("code", app.versionCode);
            data.put("sdk", Build.VERSION.SDK_INT);
            call.resolve(data);
        } catch (Exception e) {
            call.reject("Cannot read the installed version.");
        }
    }

    @Override
    protected void handleOnResume() {
        notifyListeners("resume", new JSObject());
    }

    @Override
    protected void handleOnDestroy() {
        worker.shutdownNow();
    }

    private void fetch(String source, File file, int size) throws Exception {
        URL url = new URL(source);
        for (int hop = 0; hop < 4; hop++) {
            HttpsURLConnection conn = (HttpsURLConnection) url.openConnection();
            try {
                conn.setInstanceFollowRedirects(false);
                conn.setConnectTimeout(15000);
                conn.setReadTimeout(30000);
                conn.setRequestProperty("Accept-Encoding", "identity");
                int status = conn.getResponseCode();
                if (status == 301 || status == 302 || status == 307 || status == 308) {
                    url = new URL(url, conn.getHeaderField("Location"));
                    if (!"https".equals(url.getProtocol()) || url.getUserInfo() != null ||
                        (url.getPort() != -1 && url.getPort() != 443) ||
                        !"release-assets.githubusercontent.com".equals(url.getHost())) {
                        throw new SecurityException();
                    }
                    continue;
                }
                if (status != 200 || (conn.getContentLength() >= 0 && conn.getContentLength() != size)) {
                    throw new IOException();
                }
                try (InputStream in = conn.getInputStream(); FileOutputStream out = new FileOutputStream(file)) {
                    byte[] buffer = new byte[65536];
                    int total = 0, last = -1, n;
                    while ((n = in.read(buffer)) != -1) {
                        total += n;
                        if (total > size || Thread.currentThread().isInterrupted()) throw new IOException();
                        out.write(buffer, 0, n);
                        int percent = (int) (total * 100L / size);
                        if (percent != last) {
                            JSObject data = new JSObject();
                            data.put("percent", percent);
                            notifyListeners("progress", data);
                            last = percent;
                        }
                    }
                    if (total != size) throw new IOException();
                }
                return;
            } finally {
                conn.disconnect();
            }
        }
        throw new IOException();
    }

    private boolean matches(File file, String sha, int size) throws Exception {
        if (file.length() != size) return false;
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (FileInputStream in = new FileInputStream(file)) {
            byte[] buffer = new byte[65536];
            int n;
            while ((n = in.read(buffer)) != -1) digest.update(buffer, 0, n);
        }
        StringBuilder actual = new StringBuilder();
        for (byte b : digest.digest()) actual.append(String.format("%02x", b & 255));
        return actual.toString().equals(sha);
    }

    @PluginMethod
    public void install(PluginCall call) {
        if (!busy.compareAndSet(false, true)) {
            call.reject("A download is already in progress.");
            return;
        }
        worker.execute(() -> {
            try {
                String version = call.getString("latestVersion", "");
                String url = ROOT + version + "/ChillMusic-" + version + ".apk";
                String sha = call.getString("apkSha256", "");
                int size = call.getInt("apkSize", 0);
                int code = call.getInt("latestVersionCode", 0);
                PackageInfo current = installed();
                if (!version.matches("[0-9]+[.][0-9]+[.][0-9]+") || !url.equals(call.getString("downloadUrl"))
                    || !sha.matches("[a-f0-9]{64}") || size < 1 || size > 268435456 || code <= current.versionCode) {
                    throw new SecurityException();
                }
                File file = new File(getContext().getCacheDir(), "chillmusic-update.apk");
                if (!matches(file, sha, size)) fetch(url, file, size);
                if (!matches(file, sha, size)) throw new SecurityException();
                PackageManager pm = getContext().getPackageManager();
                PackageInfo next = pm.getPackageArchiveInfo(file.getAbsolutePath(), PackageManager.GET_SIGNATURES);
                if (next == null || !current.packageName.equals(next.packageName) ||
                    !version.equals(next.versionName) || next.versionCode != code ||
                    next.applicationInfo == null || next.applicationInfo.minSdkVersion > Build.VERSION.SDK_INT ||
                    current.signatures == null || current.signatures.length == 0 ||
                    !Arrays.equals(current.signatures, next.signatures)) throw new SecurityException();
                Intent intent;
                boolean permission = Build.VERSION.SDK_INT >= 26 && !pm.canRequestPackageInstalls();
                if (permission) {
                    intent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + current.packageName));
                } else {
                    Uri uri = FileProvider.getUriForFile(getContext(), current.packageName + ".fileprovider", file);
                    intent = new Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive")
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                }
                getActivity().runOnUiThread(() -> {
                    try {
                        if (!getActivity().hasWindowFocus()) {
                            call.reject("Return to ChillMusic and tap Update Now again.");
                            return;
                        }
                        getActivity().startActivity(intent);
                        JSObject result = new JSObject();
                        result.put("permission", permission);
                        call.resolve(result);
                    } catch (Exception e) {
                        call.reject("Android could not open the installer. Check your device settings and retry.");
                    }
                });
            } catch (SecurityException e) {
                call.reject("Update verification failed. Nothing was installed.");
            } catch (Exception e) {
                call.reject("Download interrupted. Check your connection and free space, then retry.");
            } finally {
                busy.set(false);
            }
        });
    }
}
