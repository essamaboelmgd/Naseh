package app.naseh.naseh

import android.content.Context
import java.text.Normalizer
import java.util.Locale
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.UUID

/**
 * Registered bank senders (set by Dart) and a small queue of their messages that
 * arrived while the app was closed. The queue lives in app-private storage and is
 * emptied on the next sync.
 */
internal object BankSmsStore {
    private const val PREFS = "naseh.bank_sms"
    private const val SENDERS = "senders"
    private const val ENABLED = "enabled"
    private const val QUEUE_FILE = "bank_sms_queue.json"
    const val MAX_QUEUE = 200

    fun normalize(sender: String): String =
        Normalizer.normalize(sender, Normalizer.Form.NFKC).lowercase(Locale.ROOT).replace(Regex("\\s+"), "")

    private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    @Synchronized
    fun configure(context: Context, senders: List<String>, enabled: Boolean) {
        val editor = prefs(context).edit()
            .putStringSet(SENDERS, senders.map(::normalize).toSet())
            .putBoolean(ENABLED, enabled)
        editor.apply()
        if (!enabled) queueFile(context).delete()
    }

    fun accepts(context: Context, address: String): Boolean {
        val prefs = prefs(context)
        if (!prefs.getBoolean(ENABLED, false)) return false
        return prefs.getStringSet(SENDERS, emptySet())?.contains(normalize(address)) == true
    }

    @Synchronized
    fun enqueue(context: Context, sender: String, body: String, receivedAt: Long) {
        val queue = readQueue(context)
        queue.put(JSONObject().put("id", "queued-${UUID.randomUUID()}").put("sender", sender).put("body", body).put("receivedAt", receivedAt))
        val kept = JSONArray()
        for (index in maxOf(0, queue.length() - MAX_QUEUE) until queue.length()) kept.put(queue.get(index))
        queueFile(context).writeText(kept.toString())
    }

    @Synchronized
    fun peek(context: Context): List<Map<String, Any>> {
        val queue = readQueue(context)
        return (0 until queue.length()).map { index ->
            val item = queue.getJSONObject(index)
            mapOf(
                "id" to item.getString("id"),
                "sender" to item.getString("sender"),
                "body" to item.getString("body"),
                "receivedAt" to item.getLong("receivedAt"),
            )
        }
    }

    @Synchronized
    fun acknowledge(context: Context, ids: List<String>) {
        val queue = readQueue(context)
        val kept = JSONArray()
        for (index in 0 until queue.length()) {
            val item = queue.getJSONObject(index)
            if (item.getString("id") !in ids) kept.put(item)
        }
        if (kept.length() == 0) queueFile(context).delete()
        else queueFile(context).writeText(kept.toString())
    }

    private fun queueFile(context: Context) = File(context.noBackupFilesDir, QUEUE_FILE)

    private fun readQueue(context: Context): JSONArray {
        val file = queueFile(context)
        return if (file.exists()) JSONArray(file.readText()) else JSONArray()
    }
}
