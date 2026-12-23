package app.naseh.naseh

import android.Manifest
import android.app.Activity
import android.content.ContentResolver
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.provider.Telephony
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel

/**
 * Channel calls behind automatic bank-message recording. Reading runs only while
 * the app is open and only for senders the user registered.
 */
internal class BankSmsSync(private val activity: Activity) {
    private var permissionResult: MethodChannel.Result? = null

    fun handle(call: MethodCall, result: MethodChannel.Result) {
        when (call.method) {
            "bankSmsPermission" -> result.success(hasPermission())
            "requestBankSmsPermission" -> request(result)
            "configureBankSms" -> {
                val senders = call.argument<List<String>>("senders").orEmpty().filter(::validSender)
                BankSmsStore.configure(activity, senders, call.argument<Boolean>("enabled") == true)
                result.success(null)
            }
            "peekBankSmsQueue" -> result.success(BankSmsStore.peek(activity))
            "ackBankSmsQueue" -> {
                BankSmsStore.acknowledge(activity, call.argument<List<String>>("ids").orEmpty())
                result.success(null)
            }
            "readBankMessagesSince" -> readSince(call.argument<List<Map<String, Any>>>("senders").orEmpty(), result)
            "discoverBankSenders" -> discoverSenders(result)
            else -> result.notImplemented()
        }
    }

    private fun validSender(sender: String) =
        sender.isNotBlank() && sender.length <= 128 && sender.none { it.isISOControl() }

    private fun hasPermission(): Boolean = PERMISSIONS.all {
        activity.checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED
    }

    private fun request(result: MethodChannel.Result) {
        if (hasPermission()) {
            result.success(true)
            return
        }
        if (permissionResult != null) {
            result.error("busy", null, null)
            return
        }
        permissionResult = result
        try {
            activity.requestPermissions(PERMISSIONS, REQUEST_PERMISSION)
        } catch (_: SecurityException) {
            permissionResult = null
            result.success(false)
        }
    }

    fun onPermissionResult(requestCode: Int) {
        if (requestCode != REQUEST_PERMISSION) return
        val result = permissionResult ?: return
        permissionResult = null
        result.success(hasPermission())
    }

    private fun readSince(senders: List<Map<String, Any>>, result: MethodChannel.Result) {
        if (activity.checkSelfPermission(Manifest.permission.READ_SMS) != PackageManager.PERMISSION_GRANTED) {
            result.error("permission_denied", null, null)
            return
        }
        val wanted = senders.mapNotNull { entry ->
            val sender = entry["sender"] as? String ?: return@mapNotNull null
            val since = (entry["since"] as? Number)?.toLong() ?: return@mapNotNull null
            if (validSender(sender)) sender to since else null
        }
        Thread {
            try {
                val messages = mutableListOf<Map<String, Any>>()
                for ((sender, since) in wanted) {
                    if (messages.size >= MAX_MESSAGES) break
                    messages.addAll(query(sender, since, MAX_MESSAGES - messages.size))
                }
                activity.runOnUiThread { result.success(messages) }
            } catch (_: SecurityException) {
                activity.runOnUiThread { result.error("permission_denied", null, null) }
            } catch (_: Exception) {
                activity.runOnUiThread { result.error("capture_failed", null, null) }
            }
        }.start()
    }

    private fun query(sender: String, since: Long, limit: Int): List<Map<String, Any>> {
        val uri = Telephony.Sms.Inbox.CONTENT_URI
        val projection = arrayOf(Telephony.Sms._ID, Telephony.Sms.ADDRESS, Telephony.Sms.BODY, Telephony.Sms.DATE)
        val selection = "${Telephony.Sms.ADDRESS} = ? AND ${Telephony.Sms.DATE} >= ?"
        val arguments = arrayOf(sender, since.toString())
        val order = "${Telephony.Sms.DATE} ASC, ${Telephony.Sms._ID} ASC"
        val resolver = activity.contentResolver
        val cursor = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val queryArgs = Bundle().apply {
                putString(ContentResolver.QUERY_ARG_SQL_SELECTION, selection)
                putStringArray(ContentResolver.QUERY_ARG_SQL_SELECTION_ARGS, arguments)
                putString(ContentResolver.QUERY_ARG_SQL_SORT_ORDER, order)
                putInt(ContentResolver.QUERY_ARG_LIMIT, limit)
            }
            resolver.query(uri, projection, queryArgs, null)
        } else {
            resolver.query(uri, projection, selection, arguments, order)
        } ?: return emptyList()
        return cursor.use {
            val messages = mutableListOf<Map<String, Any>>()
            val idColumn = it.getColumnIndexOrThrow(Telephony.Sms._ID)
            val senderColumn = it.getColumnIndexOrThrow(Telephony.Sms.ADDRESS)
            val bodyColumn = it.getColumnIndexOrThrow(Telephony.Sms.BODY)
            val dateColumn = it.getColumnIndexOrThrow(Telephony.Sms.DATE)
            // Some SMS providers ignore QUERY_ARG_LIMIT. Never read more rows ourselves.
            var rowsRead = 0
            while (rowsRead < limit && it.moveToNext()) {
                rowsRead++
                val address = it.getString(senderColumn)
                if (address != sender || it.isNull(bodyColumn) || it.isNull(dateColumn)) continue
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

    private fun discoverSenders(result: MethodChannel.Result) {
        if (activity.checkSelfPermission(Manifest.permission.READ_SMS) != PackageManager.PERMISSION_GRANTED) {
            result.error("permission_denied", null, null)
            return
        }
        Thread {
            try {
                val names = mutableMapOf<String, Int>()
                val known = Regex("ADIB|CIB|NBE|BANQUE.?MISR|MISR|QNB|VF.?CASH|VODAFONE|INSTAPAY|BANK|ALEXBANK|AAIB|HSBC", RegexOption.IGNORE_CASE)
                val since = System.currentTimeMillis() - 30L * 24 * 60 * 60 * 1000
                activity.contentResolver.query(
                    Telephony.Sms.Inbox.CONTENT_URI,
                    arrayOf(Telephony.Sms.ADDRESS),
                    "${Telephony.Sms.DATE} >= ?",
                    arrayOf(since.toString()),
                    "${Telephony.Sms.DATE} DESC",
                )?.use { cursor ->
                    val column = cursor.getColumnIndexOrThrow(Telephony.Sms.ADDRESS)
                    var scanned = 0
                    while (scanned++ < 2000 && cursor.moveToNext()) {
                        val address = cursor.getString(column) ?: continue
                        if (validSender(address) && known.containsMatchIn(address)) {
                            names[address] = (names[address] ?: 0) + 1
                        }
                    }
                }
                val options = names.entries.sortedByDescending { it.value }.map {
                    mapOf("sender" to it.key, "count" to it.value)
                }
                activity.runOnUiThread { result.success(options) }
            } catch (_: Exception) {
                activity.runOnUiThread { result.error("capture_failed", null, null) }
            }
        }.start()
    }

    fun cancel() {
        permissionResult?.success(false)
        permissionResult = null
    }

    companion object {
        val METHODS = setOf(
            "bankSmsPermission",
            "requestBankSmsPermission",
            "configureBankSms",
            "peekBankSmsQueue",
            "ackBankSmsQueue",
            "readBankMessagesSince",
            "discoverBankSenders",
        )
        private const val REQUEST_PERMISSION = 7207
        private const val MAX_MESSAGES = 200
        private val PERMISSIONS = arrayOf(Manifest.permission.READ_SMS, Manifest.permission.RECEIVE_SMS)
    }
}
