const token = process.env.TELEGRAM_BOT_TOKEN ?? '';
const secret = process.env.TELEGRAM_WEBHOOK_SECRET ?? '';
const origin = process.argv[2] ?? '';

function validOrigin(value: string) {
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      url.origin === value.replace(/\/$/, '') &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

if (
  !/^\d+:[A-Za-z0-9_-]+$/.test(token) ||
  !/^[A-Za-z0-9_-]{32,256}$/.test(secret) ||
  !validOrigin(origin)
) {
  console.error('Set the Telegram server credentials and pass the public HTTPS API origin.');
  process.exitCode = 1;
} else {
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: `${origin.replace(/\/$/, '')}/v1/telegram/webhook`,
        secret_token: secret,
        allowed_updates: ['message'],
      }),
      signal: AbortSignal.timeout(10_000),
      redirect: 'error',
    });
    const result = (await response.json()) as { ok?: boolean };
    if (!response.ok || !result.ok) throw new Error('Rejected');
    console.log('Telegram webhook configured.');
  } catch {
    console.error(
      'Telegram webhook setup failed. Check the server credentials and HTTPS endpoint.',
    );
    process.exitCode = 1;
  }
}
