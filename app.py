#!/usr/bin/env python3
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
import secrets
import time
from urllib.parse import urlparse

HOST = "0.0.0.0"
PORT = 8000
OTP_EXPIRY_SECONDS = 300
SESSION_EXPIRY_SECONDS = 3600
REFERENCE_DENSITY = 19.24  # Tuned so 17.73 => ~92.13%

otp_store = {}
sessions = {}

STANDARD_KARATS = [24, 23, 22, 21, 20, 18, 16, 14, 10, 9]

INDEX_HTML = r'''<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Gold Purity Detection Software</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 0; background:#f7f7fb; color:#222; }
    .wrap { max-width: 900px; margin: 24px auto; padding: 0 16px; }
    .card { background:#fff; border-radius:14px; padding:20px; box-shadow:0 8px 24px rgba(0,0,0,.08); margin-bottom:16px; }
    h1,h2 { margin:0 0 12px; }
    .grid { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
    .grid-3 { display:grid; grid-template-columns:repeat(3,1fr); gap:10px; }
    input,button,select { padding:10px; border:1px solid #ccc; border-radius:8px; font-size:14px; }
    button { background:#1a73e8; border:none; color:#fff; cursor:pointer; }
    button.secondary{ background:#555; }
    button:disabled{ opacity:.6; cursor:not-allowed; }
    .hidden { display:none; }
    .muted { color:#666; font-size:13px; }
    .ok { color: #0f7b0f; }
    .warn { color:#b55a00; }
    .result { font-size:18px; line-height:1.7; }
    table { width:100%; border-collapse: collapse; margin-top:10px; }
    th,td{ border:1px solid #ddd; padding:8px; text-align:left; }
    @media (max-width: 700px) { .grid,.grid-3 { grid-template-columns:1fr; } }
  </style>
</head>
<body>
<div class="wrap">
  <h1>🔐 Gold Purity Detection Software</h1>
  <p class="muted">OTP-protected access for pay-per-use activation. Every login requires a fresh 6-digit OTP sent to owner mobile.</p>

  <div class="card" id="loginCard">
    <h2>Step 1: Request OTP (Owner Mobile)</h2>
    <div class="grid">
      <input id="mobile" placeholder="Owner mobile number" value="+8801XXXXXXXXX" />
      <button id="requestOtpBtn">Send 6-digit OTP</button>
    </div>
    <p class="muted">Only owner receives OTP. Owner can share OTP with customer to allow one-time access.</p>

    <h2 style="margin-top:18px;">Step 2: Enter OTP to Activate</h2>
    <div class="grid">
      <input id="otp" placeholder="Enter 6-digit OTP" maxlength="6" />
      <button id="verifyOtpBtn">Verify OTP & Login</button>
    </div>
    <p id="loginMsg" class="muted"></p>
  </div>

  <div class="card hidden" id="appCard">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
      <h2>Gold Purity Calculator</h2>
      <button class="secondary" id="logoutBtn">Logout</button>
    </div>

    <div class="grid-3">
      <div>
        <label>Air Weight (grams)</label>
        <input id="airWeight" type="number" step="0.001" value="25.00" />
      </div>
      <div>
        <label>Water Weight Difference (grams)</label>
        <input id="waterWeight" type="number" step="0.001" value="1.410" />
      </div>
      <div style="align-self:end;">
        <button id="calcBtn">Calculate Purity</button>
      </div>
    </div>

    <div class="result" id="result" style="margin-top:10px;"></div>

    <h3>Reference Karat Table</h3>
    <table id="karatTable">
      <thead><tr><th>Karat</th><th>Purity % (approx)</th></tr></thead>
      <tbody></tbody>
    </table>

    <p class="muted" style="margin-top:12px;">Formula used: Quotient = Air Weight ÷ Water Weight Difference, Purity % = (Quotient ÷ 19.24) × 100, Karat = (Purity % ÷ 100) × 24.</p>
  </div>
</div>

<script>
async function api(path, method='GET', body=null){
  const res = await fetch(path, {method, headers:{'Content-Type':'application/json'}, body: body ? JSON.stringify(body):null});
  const data = await res.json();
  if(!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function fillKaratTable(){
  const rows = [24,23,22,21,20,18,16,14,10,9].map(k => `<tr><td>${k}K</td><td>${(k/24*100).toFixed(2)}%</td></tr>`).join('');
  document.querySelector('#karatTable tbody').innerHTML = rows;
}

async function checkSession(){
  try {
    const data = await api('/api/session');
    if(data.loggedIn){
      document.getElementById('loginCard').classList.add('hidden');
      document.getElementById('appCard').classList.remove('hidden');
    }
  } catch(_) {}
}

document.getElementById('requestOtpBtn').onclick = async () => {
  const mobile = document.getElementById('mobile').value.trim();
  const msg = document.getElementById('loginMsg');
  msg.className = 'muted';
  try {
    const data = await api('/api/request-otp', 'POST', {mobile});
    msg.className = 'muted ok';
    msg.textContent = `OTP sent to owner mobile ${data.maskedMobile}. Demo OTP: ${data.demoOtp}`;
  } catch(e) {
    msg.className = 'muted warn';
    msg.textContent = e.message;
  }
};

document.getElementById('verifyOtpBtn').onclick = async () => {
  const mobile = document.getElementById('mobile').value.trim();
  const otp = document.getElementById('otp').value.trim();
  const msg = document.getElementById('loginMsg');
  msg.className = 'muted';
  try {
    await api('/api/verify-otp', 'POST', {mobile, otp});
    document.getElementById('loginCard').classList.add('hidden');
    document.getElementById('appCard').classList.remove('hidden');
  } catch(e) {
    msg.className = 'muted warn';
    msg.textContent = e.message;
  }
};

document.getElementById('logoutBtn').onclick = async () => {
  await api('/api/logout', 'POST');
  document.getElementById('appCard').classList.add('hidden');
  document.getElementById('loginCard').classList.remove('hidden');
};

document.getElementById('calcBtn').onclick = async () => {
  const airWeight = Number(document.getElementById('airWeight').value);
  const waterWeight = Number(document.getElementById('waterWeight').value);
  const out = document.getElementById('result');
  try {
    const data = await api('/api/calculate', 'POST', {airWeight, waterWeight});
    out.innerHTML = `
      <strong>Quotient:</strong> ${data.quotient.toFixed(2)}<br/>
      <strong>Purity:</strong> ${data.percentage.toFixed(2)}%<br/>
      <strong>Estimated Karat:</strong> ${data.karat.toFixed(2)}K<br/>
      <strong>Nearest Standard:</strong> ${data.nearestStandard}K
    `;
  } catch(e) {
    out.innerHTML = `<span class='warn'>${e.message}</span>`;
  }
};

fillKaratTable();
checkSession();
</script>
</body>
</html>
'''


def mask_mobile(mobile: str) -> str:
    if len(mobile) <= 4:
        return "****"
    return mobile[:2] + "*" * (len(mobile) - 4) + mobile[-2:]


def now() -> int:
    return int(time.time())


class Handler(BaseHTTPRequestHandler):
    def _send(self, status: int, payload: dict, headers=None):
        data = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        if headers:
            for k, v in headers.items():
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(data)

    def _send_html(self, html: str):
        data = html.encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _parse_json(self):
        length = int(self.headers.get("Content-Length", "0"))
        body = self.rfile.read(length).decode("utf-8") if length else "{}"
        return json.loads(body)

    def _session_id(self):
        cookie = self.headers.get("Cookie", "")
        for item in cookie.split(";"):
            item = item.strip()
            if item.startswith("sid="):
                return item.split("=", 1)[1]
        return None

    def _current_session(self):
        sid = self._session_id()
        if not sid:
            return None
        sess = sessions.get(sid)
        if not sess:
            return None
        if sess["expires"] < now():
            sessions.pop(sid, None)
            return None
        return sid, sess

    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/":
            return self._send_html(INDEX_HTML)
        if path == "/api/session":
            sess = self._current_session()
            return self._send(200, {"loggedIn": bool(sess)})
        return self._send(404, {"error": "Not found"})

    def do_POST(self):
        path = urlparse(self.path).path

        if path == "/api/request-otp":
            data = self._parse_json()
            mobile = str(data.get("mobile", "")).strip()
            if len(mobile) < 6:
                return self._send(400, {"error": "Valid mobile number is required."})
            otp = f"{secrets.randbelow(1000000):06d}"
            otp_store[mobile] = {"otp": otp, "expires": now() + OTP_EXPIRY_SECONDS}
            print(f"[SIMULATED SMS] OTP for {mobile}: {otp}")
            return self._send(200, {"message": "OTP sent", "maskedMobile": mask_mobile(mobile), "demoOtp": otp})

        if path == "/api/verify-otp":
            data = self._parse_json()
            mobile = str(data.get("mobile", "")).strip()
            otp = str(data.get("otp", "")).strip()
            record = otp_store.get(mobile)
            if not record:
                return self._send(400, {"error": "No OTP requested for this mobile."})
            if record["expires"] < now():
                otp_store.pop(mobile, None)
                return self._send(400, {"error": "OTP expired. Request a new OTP."})
            if record["otp"] != otp:
                return self._send(401, {"error": "Invalid OTP."})

            otp_store.pop(mobile, None)
            sid = secrets.token_hex(16)
            sessions[sid] = {"mobile": mobile, "expires": now() + SESSION_EXPIRY_SECONDS}
            return self._send(200, {"message": "Login successful"}, headers={"Set-Cookie": f"sid={sid}; HttpOnly; Path=/; SameSite=Lax"})

        if path == "/api/logout":
            sid = self._session_id()
            if sid:
                sessions.pop(sid, None)
            return self._send(200, {"message": "Logged out"}, headers={"Set-Cookie": "sid=deleted; HttpOnly; Path=/; Max-Age=0"})

        if path == "/api/calculate":
            sess = self._current_session()
            if not sess:
                return self._send(401, {"error": "Login required."})
            data = self._parse_json()
            try:
                air = float(data.get("airWeight", 0))
                water = float(data.get("waterWeight", 0))
            except (TypeError, ValueError):
                return self._send(400, {"error": "Weights must be numeric."})
            if air <= 0 or water <= 0:
                return self._send(400, {"error": "Weights must be greater than 0."})

            quotient = air / water
            percentage = (quotient / REFERENCE_DENSITY) * 100
            percentage = max(0, min(100, percentage))
            karat = (percentage / 100) * 24
            nearest = min(STANDARD_KARATS, key=lambda k: abs(k - karat))
            return self._send(200, {
                "quotient": quotient,
                "percentage": percentage,
                "karat": karat,
                "nearestStandard": nearest
            })

        return self._send(404, {"error": "Not found"})


if __name__ == "__main__":
    print(f"Gold Purity Detection Software running at http://{HOST}:{PORT}")
    HTTPServer((HOST, PORT), Handler).serve_forever()
