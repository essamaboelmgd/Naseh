package app.naseh.naseh

import android.Manifest
import android.app.Activity
import android.app.AlertDialog
import android.content.ContentResolver
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.os.CancellationSignal
import android.provider.Telephony
import io.flutter.plugin.common.MethodChannel

/** A foreground-only, one-shot inbox query after explicit consent. */
internal class BankSmsReader(private val activity: Activity) {
    private class Scan(val sender: String, val result: MethodChannel.Result) {
        val cancellation = CancellationSignal()
        var awaitingPermission = false
    }

    private var pending: Scan? = null
    private var consentDialog: AlertDialog? = null
    val isBusy: Boolean get() = pending != null

    fun read(sender: String?, result: MethodChannel.Result) {
        val address = sender?.trim()
        if (address.isNullOrEmpty() || address.length > 128 || address.any { it.isISOControl() }) {
            result.error("invalid_sender", null, null)
            return
        }
        if (isBusy) {
            result.error("busy", null, null)
            return
        }
        if (activity.isFinishing || activity.isDestroyed || !activity.hasWindowFocus()) {
            result.error("unavailable", null, null)
            return
        }
        val scan = Scan(address, result)
        pending = scan
        consentDialog = AlertDialog.Builder(activity)
            .setTitle("رسائل البنك / Bank SMS")
            .setMessage("يمنح أندرويد ناصح إذن الوصول إلى صندوق الرسائل. سيقرأ ناصح أحدث ٥٠ رسالة كحد أقصى من المرسل المحدد ($address) للمراجعة. لن يسجل أي عملية تلقائيًا.\n\nAndroid grants SMS inbox access. Naseh will read up to 50 newest messages from your selected sender ($address) for review. No transaction is recorded automatically.")
            .setPositiveButton("متابعة / Continue") { _, _ -> authorize(scan) }
            .setNegativeButton(android.R.string.cancel) { _, _ -> complete(scan, null) }
            .setOnCancelListener { complete(scan, null) }
            .show()
    }

    private fun authorize(scan: Scan) {
        consentDialog = null
        if (pending !== scan) return
        if (hasPermission()) {
            query(scan)
            return
        }
        try {
            scan.awaitingPermission = true
            activity.requestPermissions(arrayOf(Manifest.permission.READ_SMS), REQUEST_PERMISSION)
        } catch (_: SecurityException) {
            fail(scan, "permission_denied")
        }
    }

    fun onPermissionResult(requestCode: Int) {
        if (requestCode != REQUEST_PERMISSION) return
        val scan = pending ?: return
        if (!scan.awaitingPermission) return
        scan.awaitingPermission = false
        if (hasPermission()) query(scan) else fail(scan, "permission_denied")
    }

    private fun hasPermission(): Boolean =
        activity.checkSelfPermission(Manifest.permission.READ_SMS) == PackageManager.PERMISSION_GRANTED

    private fun query(scan: Scan) {
        Thread {
            try {
                val messages = readRecent(scan)
                activity.runOnUiThread { complete(scan, messages) }
            } catch (_: SecurityException) {
                activity.runOnUiThread { fail(scan, "permission_denied") }
            } catch (_: UnsupportedOperationException) {
                activity.runOnUiThread { fail(scan, "unavailable") }
            } catch (_: Exception) {
                activity.runOnUiThread { fail(scan, "capture_failed") }
            }
        }.start()
    }

    private fun readRecent(scan: Scan): List<Map<String, Any>> {
        scan.cancellation.throwIfCanceled()
        val uri = Telephony.Sms.Inbox.CONTENT_URI
        val projection = arrayOf(Telephony.Sms._ID, Telephony.Sms.ADDRESS, Telephony.Sms.BODY, Telephony.Sms.DATE)
        val selection = "${Telephony.Sms.ADDRESS} = ?"
        val order = "${Telephony.Sms.DATE} DESC, ${Telephony.Sms._ID} DESC"
        val arguments = arrayOf(scan.sender)
        val resolver = activity.contentResolver
        val cursor = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val queryArgs = Bundle().apply {
                putString(ContentResolver.QUERY_ARG_SQL_SELECTION, selection)
                putStringArray(ContentResolver.QUERY_ARG_SQL_SELECTION_ARGS, arguments)
                putString(ContentResolver.QUERY_ARG_SQL_SORT_ORDER, order)
                putInt(ContentResolver.QUERY_ARG_LIMIT, MAX_MESSAGES)
            }
            resolver.query(uri, projection, queryArgs, scan.cancellation)
        } else {
            resolver.query(uri, projection, selection, arguments, order, scan.cancellation)
        } ?: throw UnsupportedOperationException()

        return cursor.use {
            val messages = mutableListOf<Map<String, Any>>()
            val idColumn = it.getColumnIndexOrThrow(Telephony.Sms._ID)
            val senderColumn = it.getColumnIndexOrThrow(Telephony.Sms.ADDRESS)
            val bodyColumn = it.getColumnIndexOrThrow(Telephony.Sms.BODY)
            val dateColumn = it.getColumnIndexOrThrow(Telephony.Sms.DATE)
            // Some SMS providers ignore QUERY_ARG_LIMIT. Never read more rows ourselves.
            var rowsRead = 0
            while (rowsRead < MAX_MESSAGES && it.moveToNext()) {
                scan.cancellation.throwIfCanceled()
                rowsRead++
                val address = it.getString(senderColumn)
                if (address != scan.sender || it.isNull(bodyColumn) || it.isNull(dateColumn)) continue
                messages.add(mapOf(
                    "id" to it.getLong(idColumn).toString(),
                    "sender" to address,
                    "body" to it.getString(bodyColumn),
                    "receivedAt" to it.getLong(dateColumn)
                ))
            }
            messages
        }
    }

    fun cancel() {
        pending?.let { complete(it, null) }
    }

    private fun complete(scan: Scan, value: Any?) {
        if (pending !== scan) return
        clear(scan)
        scan.result.success(value)
    }

    private fun fail(scan: Scan, code: String) {
        if (pending !== scan) return
        clear(scan)
        scan.result.error(code, null, null)
    }

    private fun clear(scan: Scan) {
        pending = null
        scan.cancellation.cancel()
        consentDialog?.dismiss()
        consentDialog = null
    }

    companion object {
        private const val REQUEST_PERMISSION = 7204
        private const val MAX_MESSAGES = 50
    }
}
