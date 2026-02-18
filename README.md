# Gold Purity Detection (OTP Controlled)

This is a small online calculator to estimate gold purity using hydrostatic weighing inputs, protected by an owner-controlled OTP flow:

- A customer can only calculate after entering a **6-digit OTP**.
- That OTP is **sent to the owner's mobile** (so the owner must share it).
- Each OTP unlocks **one calculation** (pay-per-use friendly).

## Formula (matches your example)

Inputs:
- **Air weight** \(W\_air\)
- **Water weight** \(W\_loss\) = weight loss in water (your sample uses this)

Quotient / Density estimate:
\[
Q = \frac{W\_{air}}{W\_{loss}}
\]

Purity percent (configurable pure-gold density constant):
\[
Purity\% = \frac{Q}{19.24} \times 100
\]

## Run locally

From `gold-purity-app/`:

1) Install dependencies:

```bash
npm install
```

2) Create `.env` (copy from `.env.example`) and set your phone number:

```bash
copy .env.example .env
```

3) Start:

```bash
npm run dev
```

Open `http://localhost:3007`.

## SMS sending

Default is `SMS_PROVIDER=console` which prints the OTP in the server log.

To send real SMS using Twilio:
- Set `SMS_PROVIDER=twilio`
- Fill `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`

## Admin

Open `http://localhost:3007/admin.html` to:
- login with OTP
- set credits / density constant
- view recent activations and calculations

