package app.naseh.naseh

import android.app.Activity
import android.app.AlertDialog
import android.content.ClipData
import android.content.Intent
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Bundle
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.speech.RecognizerIntent
import androidx.core.content.FileProvider
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import io.flutter.embedding.android.FlutterFragmentActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.EventChannel
import io.flutter.plugin.common.MethodChannel
import java.io.File
import java.io.ByteArrayOutputStream
import java.util.Locale

class ReceiptFileProvider : FileProvider()

class MainActivity : FlutterFragmentActivity() {
    private var pending: MethodChannel.Result? = null
    private var exportResult: MethodChannel.Result? = null
    private var exportBytes: ByteArray? = null
    private val shared = ArrayDeque<String>()
    private var events: EventChannel.EventSink? = null
    private var cameraFile: File? = null
    private var cameraUri: Uri? = null
    private val bankSmsReader = BankSmsReader(this)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // A killed process cannot resume its pending method-channel capture.
        receiptDirectory.listFiles()?.filter { it.isFile && it !in activeCameraFiles }
            ?.forEach { it.delete() }
        receiveText(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        receiveText(intent)
    }

    private fun receiveText(intent: Intent) {
        if (intent.action != Intent.ACTION_SEND || intent.type != "text/plain") return
        val text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString()?.trim()
        intent.removeExtra(Intent.EXTRA_TEXT)
        if (text.isNullOrEmpty() || text.length > 20000 || shared.size >= 10) return
        shared.addLast(text)
        events?.success(null)
    }

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        val messenger = flutterEngine.dartExecutor.binaryMessenger
        MethodChannel(messenger, "app.naseh/settings").setMethodCallHandler { call, result ->
            if (call.method != "saveExport") {
                result.notImplemented()
                return@setMethodCallHandler
            }
            val name = call.argument<String>("fileName")?.substringAfterLast('/')?.substringAfterLast('\\')
            val bytes = call.argument<ByteArray>("bytes")
            val mime = call.argument<String>("mimeType")
            if (name.isNullOrBlank() || bytes == null || mime.isNullOrBlank()) {
                result.error("invalid_file", null, null)
                return@setMethodCallHandler
            }
            if (exportResult != null || pending != null) {
                result.error("busy", null, null)
                return@setMethodCallHandler
            }
            exportResult = result
            exportBytes = bytes
            try {
                startActivityForResult(Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = mime.substringBefore(';').trim()
                    putExtra(Intent.EXTRA_TITLE, name)
                }, EXPORT)
            } catch (_: Exception) {
                exportResult = null
                exportBytes = null
                result.error("unavailable", null, null)
            }
        }
        MethodChannel(messenger, "app.naseh/telegram").setMethodCallHandler { call, result ->
            if (call.method != "open") { result.notImplemented(); return@setMethodCallHandler }
            val uri = Uri.parse(call.argument<String>("url") ?: "")
            if (uri.scheme != "https" || uri.host != "t.me" || uri.userInfo != null) {
                result.success(false); return@setMethodCallHandler
            }
            try {
                startActivity(Intent(Intent.ACTION_VIEW, uri))
                result.success(true)
            } catch (_: android.content.ActivityNotFoundException) {
                result.success(false)
            }
        }
        EventChannel(messenger, "app.naseh/capture/shared").setStreamHandler(object : EventChannel.StreamHandler {
            override fun onListen(arguments: Any?, sink: EventChannel.EventSink) {
                events = sink
                if (shared.isNotEmpty()) sink.success(null)
            }
            override fun onCancel(arguments: Any?) { events = null }
        })
        MethodChannel(messenger, "app.naseh/capture").setMethodCallHandler { call, result ->
            when (call.method) {
                "takeSharedText" -> result.success(shared.removeFirstOrNull())
                "readBankMessages" -> {
                    if (pending != null) result.error("busy", null, null)
                    else bankSmsReader.read(call.argument<String>("sender"), result)
                }
                "transcribeVoice" -> {
                    if (!begin(result)) return@setMethodCallHandler
                    val locale = call.argument<String>("locale") ?: "ar-EG"
                    AlertDialog.Builder(this)
                        .setMessage("سيتم استخدام خدمة التعرّف على الصوت في جهازك وقد تتصل بالإنترنت. المتابعة؟\nYour device's speech service may use the internet. Continue?")
                        .setNegativeButton(android.R.string.cancel) { _, _ -> finishCapture(null) }
                        .setOnCancelListener { finishCapture(null) }
                        .setPositiveButton(android.R.string.ok) { _, _ ->
                            launch(Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                                putExtra(RecognizerIntent.EXTRA_LANGUAGE, locale)
                                putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
                                putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
                            }, VOICE)
                        }.show()
                }
                "recognizeReceipt" -> {
                    if (!begin(result)) return@setMethodCallHandler
                    chooseReceiptSource()
                }
                "pickStatement" -> {
                    if (!begin(result)) return@setMethodCallHandler
                    launch(Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "*/*"
                        putExtra(Intent.EXTRA_MIME_TYPES, arrayOf(
                            "application/pdf", "text/csv", "text/comma-separated-values",
                            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                        ))
                    }, STATEMENT)
                }
                else -> result.notImplemented()
            }
        }
    }

    private fun begin(result: MethodChannel.Result): Boolean {
        if (pending != null || bankSmsReader.isBusy) { result.error("busy", null, null); return false }
        pending = result
        return true
    }

    private val receiptDirectory: File
        get() = File(cacheDir, "receipt-capture")

    private fun chooseReceiptSource() {
        val cameraAvailable = Intent(MediaStore.ACTION_IMAGE_CAPTURE).resolveActivity(packageManager) != null
        val options = if (cameraAvailable) arrayOf("التقط صورة / Take photo", "اختر صورة / Choose image")
            else arrayOf("اختر صورة / Choose image")
        AlertDialog.Builder(this)
            .setTitle("صورة الإيصال / Receipt image")
            .setItems(options) { _, choice ->
                if (cameraAvailable && choice == 0) launchReceiptCamera()
                else launch(Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "image/*"
                }, RECEIPT)
            }
            .setNegativeButton(android.R.string.cancel) { _, _ -> finishCapture(null) }
            .setOnCancelListener { finishCapture(null) }
            .show()
    }

    private fun launchReceiptCamera() {
        try {
            receiptDirectory.mkdirs()
            val file = File.createTempFile("receipt-", ".jpg", receiptDirectory)
            cameraFile = file
            activeCameraFiles.add(file)
            val uri = FileProvider.getUriForFile(this, "$packageName.receipt-files", file)
            cameraUri = uri
            launch(Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
                putExtra(MediaStore.EXTRA_OUTPUT, uri)
                clipData = ClipData.newRawUri("receipt", uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
            }, CAMERA)
        } catch (_: SecurityException) {
            fail("permission_denied")
        } catch (_: Exception) {
            fail("capture_failed")
        }
    }

    private fun releaseCameraGrant() {
        val uri = cameraUri ?: return
        cameraUri = null
        try {
            revokeUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
        } catch (_: SecurityException) {
            // The uniquely named cache file is still removed on completion.
        }
    }

    private fun discardCameraFile() {
        releaseCameraGrant()
        cameraFile?.let {
            it.delete()
            activeCameraFiles.remove(it)
        }
        cameraFile = null
    }

    private fun launch(intent: Intent, request: Int) {
        try { startActivityForResult(intent, request) }
        catch (_: SecurityException) { fail("permission_denied") }
        catch (_: android.content.ActivityNotFoundException) { fail("unavailable") }
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == EXPORT) {
            val result = exportResult ?: return
            val bytes = exportBytes
            exportResult = null
            exportBytes = null
            val uri = data?.data
            if (resultCode != Activity.RESULT_OK || uri == null || bytes == null) {
                result.success(false)
                return
            }
            Thread {
                try {
                    val stream = contentResolver.openOutputStream(uri) ?: throw java.io.IOException()
                    stream.use { it.write(bytes) }
                    runOnUiThread { result.success(true) }
                } catch (_: Exception) {
                    runOnUiThread { result.error("save_failed", null, null) }
                }
            }.start()
            return
        }
        if (requestCode !in setOf(VOICE, RECEIPT, CAMERA, STATEMENT) || pending == null) return
        if (resultCode != Activity.RESULT_OK) { finishCapture(null); return }
        if (requestCode == STATEMENT) {
            val uri = data?.data ?: run { finishCapture(null); return }
            readStatement(uri)
            return
        }
        if (requestCode == VOICE) {
            finishCapture(data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull())
            return
        }
        val uri = if (requestCode == CAMERA) {
            val output = cameraUri
            releaseCameraGrant()
            output ?: run { fail("capture_failed"); return }
        } else data?.data ?: run { finishCapture(null); return }
        recognizeReceipt(uri)
    }

    private fun readStatement(uri: Uri) {
        Thread {
            try {
                val name = contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)
                    ?.use { cursor -> if (cursor.moveToFirst()) cursor.getString(0) else null }
                val format = name?.substringAfterLast('.', "")?.uppercase(Locale.ROOT)
                if (name == null || name.length > 255 || name.any { it.isISOControl() } ||
                    format !in setOf("PDF", "XLSX", "CSV")) {
                    runOnUiThread { fail("unsupported_file") }; return@Thread
                }
                val output = ByteArrayOutputStream()
                val stream = contentResolver.openInputStream(uri) ?: throw IllegalStateException()
                stream.use {
                    val buffer = ByteArray(8192)
                    while (true) {
                        val count = it.read(buffer)
                        if (count < 0) break
                        if (output.size() + count > MAX_STATEMENT_BYTES) {
                            runOnUiThread { fail("file_too_large") }; return@Thread
                        }
                        output.write(buffer, 0, count)
                    }
                }
                val value = mapOf("name" to name, "format" to format, "bytes" to output.toByteArray())
                runOnUiThread {
                    val result = pending
                    pending = null
                    result?.success(value)
                }
            } catch (_: Exception) { runOnUiThread { fail("capture_failed") } }
        }.start()
    }

    private fun recognizeReceipt(uri: Uri) {
        // Decode only the image explicitly selected or captured by the user.
        Thread {
            try {
                val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
                contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
                if (bounds.outWidth <= 0 || bounds.outHeight <= 0 ||
                    bounds.outWidth.toLong() * bounds.outHeight > 24000000) {
                    runOnUiThread { fail("capture_failed") }
                    return@Thread
                }
                val image = InputImage.fromFilePath(this, uri)
                val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
                try {
                    recognizer.process(image)
                        .addOnSuccessListener { finishCapture(it.text) }
                        .addOnFailureListener { fail("capture_failed") }
                        .addOnCompleteListener { recognizer.close() }
                } catch (failure: Exception) {
                    recognizer.close()
                    throw failure
                }
            } catch (_: Exception) { runOnUiThread { fail("capture_failed") } }
        }.start()
    }

    private fun finishCapture(text: String?) {
        discardCameraFile()
        val result = pending
        pending = null
        result?.success(text?.take(20000))
    }

    private fun fail(code: String) {
        discardCameraFile()
        val result = pending
        pending = null
        result?.error(code, null, null)
    }

    override fun onDestroy() {
        exportResult?.error("unavailable", null, null)
        exportResult = null
        exportBytes = null
        bankSmsReader.cancel()
        fail("capture_failed")
        shared.clear()
        events = null
        super.onDestroy()
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        bankSmsReader.onPermissionResult(requestCode)
    }

    override fun onStop() {
        bankSmsReader.cancel()
        super.onStop()
    }

    companion object {
        private const val VOICE = 7201
        private const val RECEIPT = 7202
        private const val CAMERA = 7203
        private const val STATEMENT = 7205
        private const val EXPORT = 7206
        private const val MAX_STATEMENT_BYTES = 4 * 1024 * 1024
        private val activeCameraFiles = mutableSetOf<File>()
    }
}
