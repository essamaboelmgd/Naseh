# Smart capture web

The layout follows W16 (Figma node 40:1940), using the existing RTL shell, tokens, cards, buttons, and icons.

## Differences from W16

- The API exposes structured candidates without original message text or suggested categories. The source panel shows available source details. Review requires an explicit category and account selection.
- CSV mapping and preview remain available. PDF and XLSX files use server extraction followed by explicit mapping and review. Scanned PDFs and images are unsupported. The sidebar shows the latest successful import’s actual filename and staged and duplicate counts for the current session.
- SMS, voice and receipt data can be entered manually and reviewed before staging. Automatic reading, scanning and Telegram connections have no web integration or settings endpoints. Their controls and messages explain availability.
- SMS entry optionally previews pasted text after explicit consent. The text stays in transient form state and is excluded from staging. Parsed fields remain editable and retain the returned external ID.
- The source views use the API source filter and server pagination.
- The desktop columns stack on narrow screens. The review controls remain visible and keyboard accessible.

## Mounting

Import `CapturePage` from `@/features/capture/CapturePage` and use `<CapturePage />` for the existing authenticated `/capture` route. The page uses the existing query provider and generated API client.

Links may include `?source=statement`, `?source=receipt`, `?source=sms` or `?source=voice`. Manual source links open the entry dialog. Statement links open the CSV import section.
