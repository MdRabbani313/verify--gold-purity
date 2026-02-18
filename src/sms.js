function normalizePhone(phone) {
  const p = String(phone || "").trim();
  return p;
}

async function sendSms({ provider, to, body, twilioConfig }) {
  const normalizedTo = normalizePhone(to);
  if (!normalizedTo) throw new Error("Missing destination phone number");

  if (provider === "twilio") {
    const { accountSid, authToken, from } = twilioConfig || {};
    if (!accountSid || !authToken || !from) {
      throw new Error("Twilio is not configured (missing SID/auth/from)");
    }
    // Lazy-require so devs without Twilio still run fine.
    // eslint-disable-next-line global-require
    const twilio = require("twilio");
    const client = twilio(accountSid, authToken);
    await client.messages.create({ from, to: normalizedTo, body });
    return;
  }

  // Default: console logger (safe dev mode)
  // Intentionally prints OTP so you can test without SMS provider.
  // In production, set SMS_PROVIDER=twilio (or swap provider implementation).
  // eslint-disable-next-line no-console
  console.log(`[SMS:console] to=${normalizedTo} body=${body}`);
}

module.exports = { sendSms, normalizePhone };

