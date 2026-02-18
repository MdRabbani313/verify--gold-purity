require("dotenv").config();

const crypto = require("crypto");
const path = require("path");
const express = require("express");
const cookieParser = require("cookie-parser");
const rateLimit = require("express-rate-limit");
const { v4: uuidv4 } = require("uuid");

const {
  initDb,
  getSetting,
  setSetting,
  getNumericSetting,
  cleanupExpired,
  nowMs,
} = require("./db");
const { sendSms } = require("./sms");

const PORT = Number(process.env.PORT || 3007);
const ADMIN_PHONE = String(process.env.ADMIN_PHONE || "").trim();
const SMS_PROVIDER = String(process.env.SMS_PROVIDER || "console").trim();
const DEV_RETURN_OTP = String(process.env.DEV_RETURN_OTP || "").trim() === "true";

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "64kb" }));
app.use(cookieParser());

app.use((err, req, res, next) => {
  if (err && err.type === "entity.parse.failed") {
    return jsonError(res, 400, "Invalid JSON");
  }
  return next(err);
});

const dbPath = path.join(__dirname, "..", "data.sqlite");
const db = initDb(dbPath);

setInterval(() => cleanupExpired(db), 60_000).unref();

function jsonError(res, status, message, extra) {
  return res.status(status).json({ ok: false, error: message, ...extra });
}

function getClientIp(req) {
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff.length > 0) return xff.split(",")[0].trim();
  return req.ip;
}

function makeOtp(length) {
  const digits = [];
  for (let i = 0; i < length; i += 1) {
    digits.push(String(crypto.randomInt(0, 10)));
  }
  return digits.join("");
}

function hashOtp(otp, salt) {
  return crypto
    .createHash("sha256")
    .update(`${salt}:${otp}`, "utf8")
    .digest("hex");
}

function requireAdminConfigured(req, res, next) {
  const adminPhone = ADMIN_PHONE || getSetting(db, "admin_phone");
  if (!adminPhone) return jsonError(res, 400, "Admin phone is not configured");
  req.adminPhone = adminPhone;
  next();
}

const otpRequestLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
});

const otpVerifyLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
});

function setCookie(res, name, value, maxAgeSeconds) {
  res.cookie(name, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: false, // set true behind HTTPS
    maxAge: maxAgeSeconds * 1000,
    path: "/",
  });
}

function getPureDensity() {
  return getNumericSetting(db, "pure_density", 19.24);
}

function nearestKaratLabel(karatExact) {
  const standards = [24, 23, 22, 21, 20, 19, 18, 16, 14, 12, 10, 9, 8];
  const k = Math.max(0, Math.min(24, karatExact));
  let best = standards[0];
  let bestDist = Math.abs(standards[0] - k);
  for (const s of standards) {
    const d = Math.abs(s - k);
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return `${best}K`;
}

function computeResult({ airWeight, waterLoss }) {
  const quotient = airWeight / waterLoss;
  const pureDensity = getPureDensity();
  const purityPercent = (quotient / pureDensity) * 100;
  const purityClamped = Math.max(0, Math.min(100, purityPercent));
  const karatExact = (purityClamped / 100) * 24;
  const karatLabel = nearestKaratLabel(karatExact);

  return {
    airWeight,
    waterLoss,
    quotient,
    pureDensity,
    purityPercent: purityClamped,
    karatExact,
    karatLabel,
  };
}

function readActivationSession(req) {
  const sid =
    req.cookies.activation_session ||
    (typeof req.body?.activationSessionId === "string"
      ? req.body.activationSessionId
      : null) ||
    (typeof req.headers["x-activation-session"] === "string"
      ? req.headers["x-activation-session"]
      : null);
  if (!sid) return null;
  const row = db
    .prepare("SELECT * FROM activation_sessions WHERE id = ?")
    .get(sid);
  if (!row) return null;
  if (row.expires_at_ms < nowMs()) return null;
  if (row.remaining_uses <= 0) return null;
  return row;
}

function readAdminSession(req) {
  const sid = req.cookies.admin_session;
  if (!sid) return null;
  const row = db
    .prepare("SELECT * FROM admin_sessions WHERE id = ?")
    .get(sid);
  if (!row) return null;
  if (row.expires_at_ms < nowMs()) return null;
  return row;
}

app.use("/api", (req, res, next) => {
  cleanupExpired(db);
  next();
});

app.get("/api/public/config", (req, res) => {
  const adminPhone = ADMIN_PHONE || getSetting(db, "admin_phone");
  const adminConfigured = Boolean(adminPhone);
  return res.json({
    ok: true,
    adminConfigured,
    pureDensity: getPureDensity(),
    credits: getNumericSetting(db, "credits", 0),
    otpTtlSeconds: getNumericSetting(db, "otp_ttl_seconds", 300),
    activationTtlSeconds: getNumericSetting(db, "activation_ttl_seconds", 900),
  });
});

app.post("/api/setup", otpVerifyLimiter, (req, res) => {
  const existing = getSetting(db, "admin_phone");
  if (existing || ADMIN_PHONE) {
    return jsonError(res, 403, "Setup is already completed");
  }
  const phone = String(req.body?.phone || "").trim();
  const pureDensity = Number(req.body?.pureDensity || 19.24);
  if (!phone) return jsonError(res, 400, "Phone is required");
  if (!Number.isFinite(pureDensity) || pureDensity <= 0) {
    return jsonError(res, 400, "Invalid pure density");
  }
  setSetting(db, "admin_phone", phone);
  setSetting(db, "pure_density", String(pureDensity));
  return res.json({ ok: true });
});

// Activation OTP (customer flow)
app.post(
  "/api/activation/request",
  otpRequestLimiter,
  requireAdminConfigured,
  async (req, res) => {
    const otpLength = getNumericSetting(db, "otp_length", 6);
    const ttlSeconds = getNumericSetting(db, "otp_ttl_seconds", 300);

    const credits = getNumericSetting(db, "credits", 0);
    if (credits <= 0) {
      return jsonError(res, 402, "No credits available. Please recharge.");
    }

    const otp = makeOtp(otpLength);
    const salt = crypto.randomBytes(16).toString("hex");
    const hash = hashOtp(otp, salt);
    const id = uuidv4();
    const ip = getClientIp(req);
    const createdAt = nowMs();
    const expiresAt = createdAt + ttlSeconds * 1000;

    db.prepare(
      `
        INSERT INTO otp_requests
          (id, purpose, phone, code_salt, code_hash, expires_at_ms, created_at_ms, requester_ip)
        VALUES
          (?, 'activation', ?, ?, ?, ?, ?, ?)
      `,
    ).run(id, req.adminPhone, salt, hash, expiresAt, createdAt, ip);

    const msg = `Gold Purity OTP: ${otp} (valid ${ttlSeconds / 60} min)`;
    await sendSms({
      provider: SMS_PROVIDER,
      to: req.adminPhone,
      body: msg,
      twilioConfig: {
        accountSid: process.env.TWILIO_ACCOUNT_SID,
        authToken: process.env.TWILIO_AUTH_TOKEN,
        from: process.env.TWILIO_FROM,
      },
    });

    return res.json({
      ok: true,
      message: "OTP sent to owner mobile",
      ...(DEV_RETURN_OTP ? { devOtp: otp } : {}),
    });
  },
);

app.post(
  "/api/activation/verify",
  otpVerifyLimiter,
  requireAdminConfigured,
  (req, res) => {
    const otp = String(req.body?.otp || "").trim();
    if (!/^\d{4,8}$/.test(otp)) return jsonError(res, 400, "Invalid OTP format");

    const credits = getNumericSetting(db, "credits", 0);
    if (credits <= 0) {
      return jsonError(res, 402, "No credits available. Please recharge.");
    }

    const row = db
      .prepare(
        `
          SELECT *
          FROM otp_requests
          WHERE purpose = 'activation'
            AND phone = ?
            AND consumed_at_ms IS NULL
            AND expires_at_ms >= ?
          ORDER BY created_at_ms DESC
          LIMIT 1
        `,
      )
      .get(req.adminPhone, nowMs());

    if (!row) return jsonError(res, 400, "OTP expired or not requested");
    const expected = row.code_hash;
    const actual = hashOtp(otp, row.code_salt);
    if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(actual))) {
      return jsonError(res, 401, "Incorrect OTP");
    }

    const activationTtlSeconds = getNumericSetting(
      db,
      "activation_ttl_seconds",
      900,
    );
    const sessionId = uuidv4();
    const createdAt = nowMs();
    const expiresAt = createdAt + activationTtlSeconds * 1000;

    const tx = db.transaction(() => {
      db.prepare("UPDATE otp_requests SET consumed_at_ms = ? WHERE id = ?").run(
        nowMs(),
        row.id,
      );
      db.prepare(
        `
          INSERT INTO activation_sessions (id, created_at_ms, expires_at_ms, remaining_uses, linked_otp_id)
          VALUES (?, ?, ?, 1, ?)
        `,
      ).run(sessionId, createdAt, expiresAt, row.id);

      setSetting(db, "credits", String(credits - 1));
    });
    tx();

    setCookie(res, "activation_session", sessionId, activationTtlSeconds);
    return res.json({
      ok: true,
      activationValidSeconds: activationTtlSeconds,
      ...(DEV_RETURN_OTP ? { activationSessionId: sessionId } : {}),
    });
  },
);

app.post("/api/calc", (req, res) => {
  const session = readActivationSession(req);
  if (!session) return jsonError(res, 403, "Activation required (enter OTP)");

  const airWeight = Number(req.body?.airWeight);
  const waterLoss = Number(req.body?.waterLoss);
  if (!Number.isFinite(airWeight) || airWeight <= 0) {
    return jsonError(res, 400, "Invalid air weight");
  }
  if (!Number.isFinite(waterLoss) || waterLoss <= 0) {
    return jsonError(res, 400, "Invalid water weight/loss");
  }

  const result = computeResult({ airWeight, waterLoss });
  const eventId = uuidv4();

  const tx = db.transaction(() => {
    db.prepare(
      `
        INSERT INTO calc_events
          (id, created_at_ms, activation_session_id, air_weight, water_loss, quotient, purity_percent, karat_exact, karat_label)
        VALUES
          (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
    ).run(
      eventId,
      nowMs(),
      session.id,
      result.airWeight,
      result.waterLoss,
      result.quotient,
      result.purityPercent,
      result.karatExact,
      result.karatLabel,
    );

    db.prepare(
      "UPDATE activation_sessions SET remaining_uses = remaining_uses - 1 WHERE id = ?",
    ).run(session.id);
  });
  tx();

  return res.json({ ok: true, result });
});

// Admin login via OTP (owner-only)
app.post(
  "/api/admin/request",
  otpRequestLimiter,
  requireAdminConfigured,
  async (req, res) => {
    const otpLength = getNumericSetting(db, "otp_length", 6);
    const ttlSeconds = getNumericSetting(db, "otp_ttl_seconds", 300);

    const otp = makeOtp(otpLength);
    const salt = crypto.randomBytes(16).toString("hex");
    const hash = hashOtp(otp, salt);
    const id = uuidv4();
    const ip = getClientIp(req);
    const createdAt = nowMs();
    const expiresAt = createdAt + ttlSeconds * 1000;

    db.prepare(
      `
        INSERT INTO otp_requests
          (id, purpose, phone, code_salt, code_hash, expires_at_ms, created_at_ms, requester_ip)
        VALUES
          (?, 'admin_login', ?, ?, ?, ?, ?, ?)
      `,
    ).run(id, req.adminPhone, salt, hash, expiresAt, createdAt, ip);

    const msg = `Admin Login OTP: ${otp} (valid ${ttlSeconds / 60} min)`;
    await sendSms({
      provider: SMS_PROVIDER,
      to: req.adminPhone,
      body: msg,
      twilioConfig: {
        accountSid: process.env.TWILIO_ACCOUNT_SID,
        authToken: process.env.TWILIO_AUTH_TOKEN,
        from: process.env.TWILIO_FROM,
      },
    });

    return res.json({ ok: true, ...(DEV_RETURN_OTP ? { devOtp: otp } : {}) });
  },
);

app.post(
  "/api/admin/verify",
  otpVerifyLimiter,
  requireAdminConfigured,
  (req, res) => {
    const otp = String(req.body?.otp || "").trim();
    if (!/^\d{4,8}$/.test(otp)) return jsonError(res, 400, "Invalid OTP format");

    const row = db
      .prepare(
        `
          SELECT *
          FROM otp_requests
          WHERE purpose = 'admin_login'
            AND phone = ?
            AND consumed_at_ms IS NULL
            AND expires_at_ms >= ?
          ORDER BY created_at_ms DESC
          LIMIT 1
        `,
      )
      .get(req.adminPhone, nowMs());

    if (!row) return jsonError(res, 400, "OTP expired or not requested");
    const expected = row.code_hash;
    const actual = hashOtp(otp, row.code_salt);
    if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(actual))) {
      return jsonError(res, 401, "Incorrect OTP");
    }

    const ttlSeconds = getNumericSetting(db, "admin_session_ttl_seconds", 43200);
    const sessionId = uuidv4();
    const createdAt = nowMs();
    const expiresAt = createdAt + ttlSeconds * 1000;

    const tx = db.transaction(() => {
      db.prepare("UPDATE otp_requests SET consumed_at_ms = ? WHERE id = ?").run(
        nowMs(),
        row.id,
      );
      db.prepare(
        "INSERT INTO admin_sessions (id, created_at_ms, expires_at_ms) VALUES (?, ?, ?)",
      ).run(sessionId, createdAt, expiresAt);
    });
    tx();

    setCookie(res, "admin_session", sessionId, ttlSeconds);
    return res.json({ ok: true });
  },
);

app.get("/api/admin/me", (req, res) => {
  const s = readAdminSession(req);
  if (!s) return res.json({ ok: true, loggedIn: false });
  return res.json({ ok: true, loggedIn: true });
});

app.get("/api/admin/stats", (req, res) => {
  const s = readAdminSession(req);
  if (!s) return jsonError(res, 401, "Not logged in");

  const credits = getNumericSetting(db, "credits", 0);
  const pureDensity = getPureDensity();

  const recentActivations = db
    .prepare(
      `
        SELECT id, created_at_ms, expires_at_ms, remaining_uses
        FROM activation_sessions
        ORDER BY created_at_ms DESC
        LIMIT 25
      `,
    )
    .all();

  const recentCalcs = db
    .prepare(
      `
        SELECT id, created_at_ms, air_weight, water_loss, quotient, purity_percent, karat_exact, karat_label
        FROM calc_events
        ORDER BY created_at_ms DESC
        LIMIT 25
      `,
    )
    .all();

  return res.json({
    ok: true,
    settings: { credits, pureDensity },
    recentActivations,
    recentCalcs,
  });
});

app.post("/api/admin/settings", (req, res) => {
  const s = readAdminSession(req);
  if (!s) return jsonError(res, 401, "Not logged in");

  const credits = Number(req.body?.credits);
  const pureDensity = Number(req.body?.pureDensity);

  if (!Number.isFinite(credits) || credits < 0 || credits > 1_000_000) {
    return jsonError(res, 400, "Invalid credits");
  }
  if (!Number.isFinite(pureDensity) || pureDensity <= 0 || pureDensity > 30) {
    return jsonError(res, 400, "Invalid pure density");
  }

  setSetting(db, "credits", String(Math.floor(credits)));
  setSetting(db, "pure_density", String(pureDensity));

  return res.json({ ok: true });
});

app.use(express.static(path.join(__dirname, "..", "public")));

app.get("/health", (req, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Gold Purity app running on http://localhost:${PORT}`);
});

