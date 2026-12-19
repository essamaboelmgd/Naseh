# Transaction drafts in the browser

Open Transactions, then Transaction drafts. A new transaction can be saved with
**Save as draft** in the recording dialog. Open a draft, review its fields and
confirm to send it. There is no background submission. Retries reuse the
original mutation ID and unchanged transaction. A conflict requires checking
the server history before discarding the local draft.

Drafts use AES-GCM with a fresh IV and a non-exportable WebCrypto key stored in
IndexedDB. The authenticated user ID and mutation ID are bound to the
ciphertext. Logout and account deletion remove the browser vaults and keys.
Only metadata needed to locate drafts and track attempts is stored in clear
text. The browser must support secure contexts, WebCrypto and IndexedDB.
There is no plaintext fallback.

This protects against casual inspection of stored records. Code running on the
same origin can access the key and decrypt drafts. A compromised browser,
device or origin remains able to expose them. Browser storage can also be
evicted or cleared by the user.

Offline editing requires an already signed-in, open app with accounts and
categories loaded. A fresh offline reload cannot restore the authenticated
session or fetch those lists. Once online, sign in again to access retained
drafts. If storage is unavailable during logout, the app retries the purge
before the next draft operation when browser storage permits it.
