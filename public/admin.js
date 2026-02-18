const $ = (id) => document.getElementById(id);

const fmtTime = (ms) => {
  const d = new Date(ms);
  return d.toLocaleString();
};

function setMsg(el, text, kind) {
  el.style.display = text ? "block" : "none";
  el.textContent = text || "";
  el.className = `msg${kind ? ` ${kind}` : ""}`;
}

async function api(path, body) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body || {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) {
    const msg = data?.error || `Request failed (${res.status})`;
    const err = new Error(msg);
    err.data = data;
    err.status = res.status;
    throw err;
  }
  return data;
}

async function apiGet(path) {
  const res = await fetch(path);
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) {
    const msg = data?.error || `Request failed (${res.status})`;
    const err = new Error(msg);
    err.data = data;
    err.status = res.status;
    throw err;
  }
  return data;
}

async function refresh() {
  const me = await apiGet("/api/admin/me");
  $("loginState").textContent = me.loggedIn ? "Logged in" : "Logged out";
  if (!me.loggedIn) return;

  const data = await apiGet("/api/admin/stats");
  $("credits").value = data.settings.credits;
  $("density").value = data.settings.pureDensity;

  const actBody = $("actRows");
  actBody.innerHTML = "";
  for (const a of data.recentActivations) {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td style="font-family:ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace">${a.id.slice(0, 8)}…</td>
      <td>${fmtTime(a.created_at_ms)}</td>
      <td>${fmtTime(a.expires_at_ms)}</td>
      <td>${a.remaining_uses}</td>`;
    actBody.appendChild(tr);
  }

  const calcBody = $("calcRows");
  calcBody.innerHTML = "";
  for (const c of data.recentCalcs) {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${fmtTime(c.created_at_ms)}</td>
      <td>${Number(c.air_weight).toFixed(3)}</td>
      <td>${Number(c.water_loss).toFixed(3)}</td>
      <td>${Number(c.quotient).toFixed(2)}</td>
      <td>${Number(c.purity_percent).toFixed(2)}%</td>
      <td>${c.karat_label} (${Number(c.karat_exact).toFixed(2)})</td>`;
    calcBody.appendChild(tr);
  }
}

async function main() {
  setMsg($("msg"), "", "");
  setMsg($("settingsMsg"), "", "");

  $("btnReq").addEventListener("click", async () => {
    setMsg($("msg"), "", "");
    try {
      await api("/api/admin/request", {});
      setMsg($("msg"), "OTP sent to owner mobile. Enter it to login.", "ok");
    } catch (e) {
      setMsg($("msg"), e.message, "err");
    }
  });

  $("btnVerify").addEventListener("click", async () => {
    setMsg($("msg"), "", "");
    try {
      await api("/api/admin/verify", { otp: $("otp").value.trim() });
      setMsg($("msg"), "Logged in.", "ok");
      await refresh();
    } catch (e) {
      setMsg($("msg"), e.message, "err");
    }
  });

  $("btnSave").addEventListener("click", async () => {
    setMsg($("settingsMsg"), "", "");
    try {
      const credits = Number($("credits").value);
      const pureDensity = Number($("density").value);
      await api("/api/admin/settings", { credits, pureDensity });
      setMsg($("settingsMsg"), "Saved.", "ok");
      await refresh();
    } catch (e) {
      setMsg($("settingsMsg"), e.message, "err");
    }
  });

  $("btnRefresh").addEventListener("click", async () => {
    setMsg($("settingsMsg"), "", "");
    try {
      await refresh();
    } catch (e) {
      setMsg($("settingsMsg"), e.message, "err");
    }
  });

  await refresh().catch((e) => setMsg($("msg"), e.message, "err"));
}

main();

