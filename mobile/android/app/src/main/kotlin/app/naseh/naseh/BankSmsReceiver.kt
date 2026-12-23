package app.naseh.naseh

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony

/** Keeps messages from registered bank senders until the app next syncs them. */
class BankSmsReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
        val parts = try {
            Telephony.Sms.Intents.getMessagesFromIntent(intent)
        } catch (_: Exception) {
            null
        } ?: return
        parts.filterNotNull().groupBy { it.originatingAddress.orEmpty() }.forEach { (address, group) ->
            if (address.isEmpty() || !BankSmsStore.accepts(context, address)) return@forEach
            val body = group.joinToString("") { it.messageBody.orEmpty() }
            if (body.isBlank()) return@forEach
            BankSmsStore.enqueue(context, address, body, group.minOf { it.timestampMillis })
        }
    }
}
