package app.naseh.naseh

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.OpenableColumns
import io.flutter.embedding.android.FlutterFragmentActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.EventChannel
import io.flutter.plugin.common.MethodChannel
import java.io.ByteArrayOutputStream
import java.util.Locale

class MainActivity : FlutterFragmentActivity() {
    private var pending: MethodChannel.Result? = null
    private var exportResult: MethodChannel.Result? = null
    private var exportBytes: ByteArray? = null
    private val shared = ArrayDeque<String>()
    private var events: EventChannel.EventSink? = null
    private val bankSmsReader = BankSmsReader(this)
    private val bankSmsSync = BankSmsSync(this)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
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
        MethodChannel(messenger, "app.naseh/links").setMethodCallHandler { call, result ->
            if (call.method != "open") { result.notImplemented(); return@setMethodCallHandler }
            val uri = Uri.parse(call.argument<String>("url") ?: "")
            if (uri.scheme != "https" && uri.scheme != "http") {
                result.success(false); return@setMethodCallHandler
            }
            try {
                startActivity(Intent(Intent.ACTION_VIEW, uri))
                result.success(true)
            } catch (_: android.content.ActivityNotFoundException) {
                result.success(false)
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
                "openAppSettings" -> try {
                    startActivity(Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName")))
                    result.success(true)
                } catch (_: android.content.ActivityNotFoundException) {
                    result.success(false)
                }
                in BankSmsSync.METHODS -> bankSmsSync.handle(call, result)
                "readBankMessages" -> {
                    if (pending != null) result.error("busy", null, null)
                    else bankSmsReader.read(call.argument<String>("sender"), result)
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
        if (requestCode != STATEMENT || pending == null) return
        if (resultCode != Activity.RESULT_OK) { finishCapture(null); return }
        val uri = data?.data ?: run { finishCapture(null); return }
        readStatement(uri)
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

    private fun finishCapture(text: String?) {
        val result = pending
        pending = null
        result?.success(text?.take(20000))
    }

    private fun fail(code: String) {
        val result = pending
        pending = null
        result?.error(code, null, null)
    }

    override fun onDestroy() {
        exportResult?.error("unavailable", null, null)
        exportResult = null
        exportBytes = null
        bankSmsReader.cancel()
        bankSmsSync.cancel()
        fail("capture_failed")
        shared.clear()
        events = null
        super.onDestroy()
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        bankSmsReader.onPermissionResult(requestCode)
        bankSmsSync.onPermissionResult(requestCode)
    }

    override fun onStop() {
        bankSmsReader.cancel()
        super.onStop()
    }

    companion object {
        private const val STATEMENT = 7205
        private const val EXPORT = 7206
        private const val MAX_STATEMENT_BYTES = 4 * 1024 * 1024
    }
}
