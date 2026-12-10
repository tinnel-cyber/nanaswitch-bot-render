package com.nanasore.pos;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.MediaRecorder;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import android.util.DisplayMetrics;
import android.view.WindowManager;

import androidx.activity.result.ActivityResult;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;

@CapacitorPlugin(name = "NanaScreenRecorder")
public class NanaScreenRecorderPlugin extends Plugin {
    private MediaProjectionManager projectionManager;
    private MediaProjection mediaProjection;
    private VirtualDisplay virtualDisplay;
    private MediaRecorder mediaRecorder;
    private File outputFile;
    private long startedAtMs = 0L;
    private boolean includeMic = true;
    private String quality = "720p";

    @PluginMethod
    public void isSupported(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("supported", Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP);
        call.resolve(ret);
    }

    @PluginMethod
    public void startRecording(PluginCall call) {
        this.quality = call.getString("quality", "720p");
        this.includeMic = call.getBoolean("includeMic", true);

        if (includeMic && ContextCompat.checkSelfPermission(getContext(), Manifest.permission.RECORD_AUDIO)
                != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(getActivity(), new String[]{Manifest.permission.RECORD_AUDIO}, 9402);
        }

        projectionManager = (MediaProjectionManager) getContext().getSystemService(Context.MEDIA_PROJECTION_SERVICE);
        if (projectionManager == null) {
            call.reject("MediaProjectionManager indisponible sur cet appareil.");
            return;
        }

        Intent serviceIntent = new Intent(getContext(), NanaScreenRecorderService.class);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            getContext().startForegroundService(serviceIntent);
        } else {
            getContext().startService(serviceIntent);
        }

        Intent captureIntent = projectionManager.createScreenCaptureIntent();
        startActivityForResult(call, captureIntent, "handleScreenCaptureResult");
    }

    @ActivityCallback
    private void handleScreenCaptureResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            stopForegroundService();
            call.reject("Enregistrement d'écran annulé par l'utilisateur.");
            return;
        }

        try {
            mediaProjection = projectionManager.getMediaProjection(result.getResultCode(), result.getData());
            DisplayMetrics metrics = new DisplayMetrics();
            WindowManager wm = (WindowManager) getContext().getSystemService(Context.WINDOW_SERVICE);
            if (wm != null) {
                wm.getDefaultDisplay().getRealMetrics(metrics);
            }

            int width = "1080p".equals(quality) ? 1080 : 720;
            int height = "1080p".equals(quality) ? 1920 : 1280;
            if (metrics.widthPixels > metrics.heightPixels) {
                int tmp = width;
                width = height;
                height = tmp;
            }
            int density = metrics.densityDpi > 0 ? metrics.densityDpi : 320;

            outputFile = new File(getContext().getCacheDir(), "nana_screen_" + System.currentTimeMillis() + ".mp4");
            mediaRecorder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
                    ? new MediaRecorder(getContext())
                    : new MediaRecorder();

            boolean hasMicPerm = includeMic && ContextCompat.checkSelfPermission(getContext(), Manifest.permission.RECORD_AUDIO)
                    == PackageManager.PERMISSION_GRANTED;

            if (hasMicPerm) {
                mediaRecorder.setAudioSource(MediaRecorder.AudioSource.MIC);
            }
            mediaRecorder.setVideoSource(MediaRecorder.VideoSource.SURFACE);
            mediaRecorder.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
            mediaRecorder.setOutputFile(outputFile.getAbsolutePath());
            mediaRecorder.setVideoSize(width, height);
            mediaRecorder.setVideoEncoder(MediaRecorder.VideoEncoder.H264);
            if (hasMicPerm) {
                mediaRecorder.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
                mediaRecorder.setAudioEncodingBitRate(128000);
                mediaRecorder.setAudioSamplingRate(44100);
            }
            mediaRecorder.setVideoEncodingBitRate("1080p".equals(quality) ? 5000000 : 3000000);
            mediaRecorder.setVideoFrameRate(30);
            mediaRecorder.prepare();

            virtualDisplay = mediaProjection.createVirtualDisplay(
                    "NanaScreenRecorder",
                    width,
                    height,
                    density,
                    DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
                    mediaRecorder.getSurface(),
                    null,
                    null
            );

            mediaRecorder.start();
            startedAtMs = System.currentTimeMillis();

            JSObject ret = new JSObject();
            ret.put("started", true);
            call.resolve(ret);
        } catch (Exception e) {
            cleanupRecorder();
            stopForegroundService();
            call.reject("Impossible de démarrer l'enregistreur natif : " + e.getMessage());
        }
    }

    @PluginMethod
    public void stopRecording(PluginCall call) {
        try {
            if (mediaRecorder != null) {
                try {
                    mediaRecorder.stop();
                } catch (Exception ignored) {}
            }
            double durationSec = startedAtMs > 0 ? Math.max(0.5, (System.currentTimeMillis() - startedAtMs) / 1000.0) : 0;
            cleanupRecorder();
            stopForegroundService();

            if (outputFile == null || !outputFile.exists()) {
                call.reject("Fichier vidéo introuvable.");
                return;
            }

            JSObject ret = new JSObject();
            ret.put("filePath", outputFile.getAbsolutePath());
            ret.put("mimeType", "video/mp4");
            ret.put("durationSec", Math.round(durationSec * 10.0) / 10.0);
            call.resolve(ret);
        } catch (Exception e) {
            cleanupRecorder();
            stopForegroundService();
            call.reject("Erreur lors de l'arrêt : " + e.getMessage());
        }
    }

    private void cleanupRecorder() {
        if (virtualDisplay != null) {
            virtualDisplay.release();
            virtualDisplay = null;
        }
        if (mediaRecorder != null) {
            try {
                mediaRecorder.reset();
                mediaRecorder.release();
            } catch (Exception ignored) {}
            mediaRecorder = null;
        }
        if (mediaProjection != null) {
            mediaProjection.stop();
            mediaProjection = null;
        }
    }

    private void stopForegroundService() {
        Intent serviceIntent = new Intent(getContext(), NanaScreenRecorderService.class);
        getContext().stopService(serviceIntent);
    }
}
