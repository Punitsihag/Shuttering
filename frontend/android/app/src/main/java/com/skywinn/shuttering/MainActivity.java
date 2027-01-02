package com.skywinn.shuttering;

import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import androidx.core.content.FileProvider;
import com.getcapacitor.BridgeActivity;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

public class MainActivity extends BridgeActivity {

    private WebView printWebView;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Brand Skywinn navy status bar
        try {
            getWindow().setStatusBarColor(Color.parseColor("#01276B"));
        } catch (Exception ignored) {
            // ignore on devices that restrict status bar styling
        }

        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            webView.addJavascriptInterface(new AndroidDownloadBridge(), "AndroidDownload");

            // Open direct HTTP(S) download URLs (e.g. APK updates, external PDFs) via Android system handler
            webView.setDownloadListener((url, userAgent, contentDisposition, mimetype, contentLength) -> {
                if (url == null || url.startsWith("blob:") || url.startsWith("data:")) {
                    return;
                }
                try {
                    Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(intent);
                } catch (Exception ignored) {
                    // ignore if no handler available
                }
            });
        }
    }

    @Override
    public void onDestroy() {
        if (printWebView != null) {
            try {
                printWebView.destroy();
            } catch (Exception ignored) {
                // ignore
            }
            printWebView = null;
        }
        super.onDestroy();
    }

    private static String sanitizeFileName(String raw) {
        String name = (raw == null || raw.trim().isEmpty()) ? "SKYWINN-file" : raw.trim();
        name = name.replaceAll("[\\\\/:*?\"<>|]+", "_");
        if (name.length() > 140) {
            int dot = name.lastIndexOf('.');
            String ext = (dot > 0 && dot >= name.length() - 10) ? name.substring(dot) : "";
            name = name.substring(0, 130) + ext;
        }
        return name;
    }

    public class AndroidDownloadBridge {

        @JavascriptInterface
        public boolean saveBase64File(String base64Data, String filename, String mimeType) {
            try {
                if (base64Data == null || base64Data.isEmpty()) return false;
                String cleanBase64 = base64Data;
                int commaIdx = cleanBase64.indexOf(',');
                if (commaIdx >= 0 && cleanBase64.startsWith("data:")) {
                    cleanBase64 = cleanBase64.substring(commaIdx + 1);
                }
                byte[] bytes = Base64.decode(cleanBase64, Base64.DEFAULT);
                String safeName = sanitizeFileName(filename);
                String safeMime = (mimeType == null || mimeType.trim().isEmpty())
                        ? "application/octet-stream"
                        : mimeType.trim();

                boolean savedToDownloads = false;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    try {
                        ContentValues values = new ContentValues();
                        values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                        values.put(MediaStore.Downloads.MIME_TYPE, safeMime);
                        values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/SKYWINN");
                        Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                        if (uri != null) {
                            try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                                if (out != null) {
                                    out.write(bytes);
                                    out.flush();
                                    savedToDownloads = true;
                                }
                            }
                        }
                    } catch (Exception ignored) {
                        // Fall through to cache FileProvider share/open
                    }
                }

                // Write a copy to app cache for reliable instant open/share on all Android versions
                File cacheDir = new File(getCacheDir(), "exports");
                if (!cacheDir.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    cacheDir.mkdirs();
                }
                File outFile = new File(cacheDir, safeName);
                try (FileOutputStream fos = new FileOutputStream(outFile)) {
                    fos.write(bytes);
                    fos.flush();
                }

                final boolean finalSaved = savedToDownloads;
                final Uri shareUri = FileProvider.getUriForFile(
                        MainActivity.this,
                        getPackageName() + ".fileprovider",
                        outFile
                );

                runOnUiThread(() -> {
                    Toast.makeText(
                            MainActivity.this,
                            finalSaved ? ("Saved to Downloads/SKYWINN/" + safeName) : ("Ready: " + safeName),
                            Toast.LENGTH_LONG
                    ).show();
                    try {
                        Intent viewIntent = new Intent(Intent.ACTION_VIEW);
                        viewIntent.setDataAndType(shareUri, safeMime);
                        viewIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(Intent.createChooser(viewIntent, "Open " + safeName));
                    } catch (Exception e) {
                        try {
                            Intent shareIntent = new Intent(Intent.ACTION_SEND);
                            shareIntent.setType(safeMime);
                            shareIntent.putExtra(Intent.EXTRA_STREAM, shareUri);
                            shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                            startActivity(Intent.createChooser(shareIntent, "Share " + safeName));
                        } catch (Exception ignored) {
                            // Toast already notified user
                        }
                    }
                });
                return true;
            } catch (Exception e) {
                runOnUiThread(() -> Toast.makeText(
                        MainActivity.this,
                        "Download failed. Please try again.",
                        Toast.LENGTH_SHORT
                ).show());
                return false;
            }
        }

        @JavascriptInterface
        public boolean printHtml(String html, String jobName) {
            if (html == null || html.isEmpty()) return false;
            final String safeTitle = sanitizeFileName(jobName == null || jobName.isEmpty() ? "SKYWINN-Document" : jobName);
            runOnUiThread(() -> {
                try {
                    if (printWebView != null) {
                        try {
                            printWebView.destroy();
                        } catch (Exception ignored) {
                            // ignore
                        }
                    }
                    WebView wv = new WebView(MainActivity.this);
                    WebSettings settings = wv.getSettings();
                    settings.setJavaScriptEnabled(false);
                    settings.setLoadWithOverviewMode(true);
                    settings.setUseWideViewPort(true);
                    wv.setWebViewClient(new WebViewClient() {
                        @Override
                        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                            return false;
                        }

                        @Override
                        public void onPageFinished(WebView view, String url) {
                            try {
                                PrintManager printManager = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                                if (printManager != null) {
                                    PrintDocumentAdapter adapter = view.createPrintDocumentAdapter(safeTitle);
                                    printManager.print(safeTitle, adapter, new PrintAttributes.Builder().build());
                                }
                            } catch (Exception e) {
                                Toast.makeText(MainActivity.this, "Could not open PDF printer.", Toast.LENGTH_SHORT).show();
                            }
                        }
                    });
                    printWebView = wv;
                    wv.loadDataWithBaseURL("https://shuttering-cyan.vercel.app/", html, "text/html", "UTF-8", null);
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "PDF export failed.", Toast.LENGTH_SHORT).show();
                }
            });
            return true;
        }
    }
}
