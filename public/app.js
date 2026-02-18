const $ = (id) => document.getElementById(id);

const fmt = (n, digits = 2) => {
  const x = Number(n);
  if (!Number.isFinite(x)) return "—";
  return x.toFixed(digits);
};

const refRows = [
  { k: "24K", p: 99.9, note: "Pure gold (trade reference)" },
  { k: "23K", p: 95.8, note: "High purity (reference)" },
  { k: "22K", p: 91.6, note: "Common jewelry standard" },
  { k: "21K", p: 87.5, note: "Common standard" },
  { k: "20K", p: 83.3, note: "Reference" },
  { k: "18K", p: 75.0, note: "Common jewelry standard" },
  { k: "16K", p: 66.7, note: "Reference" },
  { k: "14K", p: 58.5, note: "Common jewelry standard" },
  { k: "12K", p: 50.0, note: "Reference" },
  { k: "10K", p: 41.7, note: "Reference" },
  { k: "9K", p: 37.5, note: "Common in some markets" },
  { k: "8K", p: 33.3, note: "Reference" },
];

const i18n = {
  en: {
    title: "Gold Purity Verification",
    subtitle: "Owner-controlled OTP • One-time activation per calculation",
    admin: "Admin",
    step1: "Step 1: Activation OTP (Customer Use)",
    step1sub:
      "Customer requests an OTP. The OTP goes to the owner mobile. Owner gives OTP to the customer to unlock exactly one calculation.",
    step2: "Step 2: Enter Weights",
    step2sub:
      "Enter air weight and water weight loss (your sample uses water loss value).",
    requestOtp: "Request OTP (Send to owner)",
    enterOtp: "Enter OTP given by owner",
    verifyOtp: "Verify OTP",
    air: "1st Air weight (g)",
    water: "2nd Water weight / loss (g)",
    waterHelp:
      "If you measure “weight in water” differently, tell me—this formula expects the loss value.",
    calc: "Calculate Purity",
    fillSample: "Fill sample values",
    table: "Standard Gold Purity Reference",
    tableSub:
      "Common karat labels and typical purity percentages used in trade (reference only).",
    thK: "Karat",
    thPct: "Purity % (typical)",
    thNote: "Note",
    footer:
      "This is a calculation tool. For legal certification / hallmarking, follow local BIS (India) or your country standards. Hollow jewelry, stones, and air gaps can affect density-based results.",
    setupNote:
      "Owner phone is not configured yet. Please do one-time setup below (owner only).",
    ownerPhone: "Owner mobile number",
    ownerPhoneHelp: "Use international format (example: +91…)",
    pureDensity: "Pure gold density constant",
    pureDensityHelp: "Default 19.24 to match your sample result.",
    setupSave: "Save Setup",
    locked: "Locked",
    unlocked: "Unlocked (1 use)",
  },
  hi: {
    title: "सोने की शुद्धता जाँच",
    subtitle: "Owner OTP नियंत्रण • हर OTP पर 1 ही कैलकुलेशन",
    admin: "एडमिन",
    step1: "स्टेप 1: एक्टिवेशन OTP (कस्टमर उपयोग)",
    step1sub:
      "कस्टमर OTP रिक्वेस्ट करता है। OTP मालिक के मोबाइल पर आता है। मालिक OTP कस्टमर को देता है, तब 1 कैलकुलेशन अनलॉक होता है।",
    step2: "स्टेप 2: वज़न डालें",
    step2sub: "एयर वज़न और पानी में वज़न लॉस डालें।",
    requestOtp: "OTP भेजें (मालिक के मोबाइल पर)",
    enterOtp: "मालिक द्वारा दिया OTP डालें",
    verifyOtp: "OTP वेरिफाई करें",
    air: "1st एयर वज़न (g)",
    water: "2nd पानी में वज़न / लॉस (g)",
    waterHelp:
      "अगर आपका “वॉटर वेट” अलग तरीके से होता है, बताइए—यह फॉर्मूला लॉस वैल्यू लेता है।",
    calc: "शुद्धता निकालें",
    fillSample: "सैंपल भरें",
    table: "स्टैण्डर्ड रेफरेंस (कैरट/प्रतिशत)",
    tableSub: "ट्रेड में इस्तेमाल होने वाले सामान्य रेफरेंस (केवल जानकारी के लिए)।",
    thK: "कैरट",
    thPct: "शुद्धता % (टिपिकल)",
    thNote: "नोट",
    footer:
      "यह केवल कैलकुलेशन टूल है। कानूनी प्रमाणन / हॉलमार्क के लिए BIS (भारत) या लोकल स्टैण्डर्ड फॉलो करें। खोखले गहने/स्टोन/एयर गैप से रिज़ल्ट बदल सकता है।",
    setupNote:
      "Owner mobile अभी सेट नहीं है। एक बार सेटअप करें (केवल मालिक)।",
    ownerPhone: "Owner मोबाइल नंबर",
    ownerPhoneHelp: "इंटरनेशनल फॉर्मेट (जैसे +91…)",
    pureDensity: "Pure density constant",
    pureDensityHelp: "डिफ़ॉल्ट 19.24 (आपके सैंपल से मैच करने के लिए)।",
    setupSave: "सेटअप सेव करें",
    locked: "Locked",
    unlocked: "Unlocked (1 use)",
  },
  bn: {
    title: "সোনার বিশুদ্ধতা যাচাই",
    subtitle: "Owner OTP নিয়ন্ত্রণ • প্রতি OTP-তে ১ বার গণনা",
    admin: "অ্যাডমিন",
    step1: "ধাপ ১: অ্যাক্টিভেশন OTP (কাস্টমার ব্যবহার)",
    step1sub:
      "কাস্টমার OTP রিকোয়েস্ট করে। OTP মালিকের মোবাইলে যায়। মালিক OTP কাস্টমারকে দিলে ১ বার ক্যালকুলেশন আনলক হয়।",
    step2: "ধাপ ২: ওজন দিন",
    step2sub:
      "এয়ার ওজন এবং পানিতে ওজন লস (আপনার স্যাম্পলে লস ভ্যালু ব্যবহার হয়েছে)।",
    requestOtp: "OTP পাঠান (মালিকের মোবাইলে)",
    enterOtp: "মালিকের দেওয়া OTP লিখুন",
    verifyOtp: "OTP যাচাই",
    air: "1st এয়ার ওজন (g)",
    water: "2nd পানিতে ওজন / লস (g)",
    waterHelp:
      "আপনি যদি “water weight” অন্যভাবে মাপেন, বলুন—এই ফর্মুলা লস ভ্যালু চায়।",
    calc: "বিশুদ্ধতা হিসাব করুন",
    fillSample: "স্যাম্পল বসান",
    table: "স্ট্যান্ডার্ড রেফারেন্স (ক্যারেট/শতাংশ)",
    tableSub: "ট্রেডে ব্যবহৃত সাধারণ রেফারেন্স (শুধু তথ্যের জন্য)।",
    thK: "ক্যারেট",
    thPct: "বিশুদ্ধতা % (টিপিক্যাল)",
    thNote: "নোট",
    footer:
      "এটি একটি হিসাবের টুল। আইনগত সার্টিফিকেশন/হলমার্কের জন্য BIS (India) বা স্থানীয় স্ট্যান্ডার্ড অনুসরণ করুন। ফাঁপা গয়না/পাথর/এয়ার গ্যাপ ফলাফলে প্রভাব ফেলতে পারে।",
    setupNote:
      "Owner mobile এখনও কনফিগার করা হয়নি। একবার সেটআপ করুন (শুধু মালিক)।",
    ownerPhone: "Owner মোবাইল নম্বর",
    ownerPhoneHelp: "ইন্টারন্যাশনাল ফরম্যাট (যেমন +91…)",
    pureDensity: "Pure density constant",
    pureDensityHelp: "ডিফল্ট 19.24 (আপনার স্যাম্পল মেলানোর জন্য)।",
    setupSave: "সেটআপ সেভ করুন",
    locked: "Locked",
    unlocked: "Unlocked (1 use)",
  },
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

function renderRefTable() {
  const tbody = $("refTable");
  tbody.innerHTML = "";
  for (const r of refRows) {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td><strong>${r.k}</strong></td><td>${fmt(r.p, 1)}%</td><td>${r.note}</td>`;
    tbody.appendChild(tr);
  }
}

function applyLang(lang) {
  const t = i18n[lang] || i18n.en;
  $("t_title").textContent = t.title;
  $("t_subtitle").textContent = t.subtitle;
  $("t_admin").textContent = t.admin;
  $("t_step1").textContent = t.step1;
  $("t_step1_sub").textContent = t.step1sub;
  $("t_step2").textContent = t.step2;
  $("t_step2_sub").textContent = t.step2sub;
  $("btnRequestOtp").textContent = t.requestOtp;
  $("t_enter_otp_lbl").textContent = t.enterOtp;
  $("btnVerifyOtp").textContent = t.verifyOtp;
  $("t_air_lbl").textContent = t.air;
  $("t_water_lbl").textContent = t.water;
  $("t_water_help").textContent = t.waterHelp;
  $("btnCalc").textContent = t.calc;
  $("btnFillSample").textContent = t.fillSample;
  $("t_table").textContent = t.table;
  $("t_table_sub").textContent = t.tableSub;
  $("t_th_k").textContent = t.thK;
  $("t_th_pct").textContent = t.thPct;
  $("t_th_note").textContent = t.thNote;
  $("t_footer").textContent = t.footer;
  $("t_setup_note").textContent = t.setupNote;
  $("t_owner_phone_lbl").textContent = t.ownerPhone;
  $("t_owner_phone_help").textContent = t.ownerPhoneHelp;
  $("t_pure_density_lbl").textContent = t.pureDensity;
  $("t_pure_density_help").textContent = t.pureDensityHelp;
  $("btnSetup").textContent = t.setupSave;

  $("chip_activation").textContent =
    $("btnCalc").disabled ? t.locked : t.unlocked;
}

async function refreshPublicConfig() {
  const cfg = await apiGet("/api/public/config");
  $("chip_density").textContent = `ρ=${fmt(cfg.pureDensity, 2)}`;
  $("chip_credits").textContent = `Credits: ${cfg.credits}`;

  if (!cfg.adminConfigured) {
    $("setupCard").style.display = "block";
  } else {
    $("setupCard").style.display = "none";
  }
}

function showResult(result) {
  $("resultBox").style.display = "block";
  $("kpiQ").textContent = fmt(result.quotient, 2);
  $("kpiP").textContent = `${fmt(result.purityPercent, 2)}%`;
  $("kpiKExact").textContent = fmt(result.karatExact, 2);
  $("kpiKLabel").textContent = result.karatLabel;
}

function setActivationUnlocked(unlocked) {
  $("btnCalc").disabled = !unlocked;
  const lang = $("lang").value || "en";
  applyLang(lang);
}

async function main() {
  renderRefTable();

  $("lang").addEventListener("change", () => applyLang($("lang").value));
  applyLang("en");

  await refreshPublicConfig().catch((e) => {
    setMsg($("setupBox"), e.message, "err");
  });

  $("btnFillSample").addEventListener("click", () => {
    $("airWeight").value = "25.00";
    $("waterLoss").value = "1.410";
  });

  $("btnSetup").addEventListener("click", async () => {
    setMsg($("setupMsg"), "", "");
    try {
      const phone = $("setupPhone").value.trim();
      const pureDensity = $("setupDensity").value.trim() || "19.24";
      await api("/api/setup", { phone, pureDensity });
      setMsg($("setupMsg"), "Setup saved. You can request OTP now.", "ok");
      await refreshPublicConfig();
    } catch (e) {
      setMsg($("setupMsg"), e.message, "err");
    }
  });

  $("btnRequestOtp").addEventListener("click", async () => {
    setMsg($("otpMsg"), "", "");
    try {
      await api("/api/activation/request", {});
      setMsg($("otpMsg"), "OTP sent to owner mobile. Ask owner and enter it here.", "ok");
    } catch (e) {
      setMsg($("otpMsg"), e.message, "err");
    }
  });

  $("btnVerifyOtp").addEventListener("click", async () => {
    setMsg($("otpMsg"), "", "");
    try {
      const otp = $("otp").value.trim();
      await api("/api/activation/verify", { otp });
      setMsg($("otpMsg"), "Activation unlocked for 1 calculation.", "ok");
      setActivationUnlocked(true);
      await refreshPublicConfig().catch(() => {});
    } catch (e) {
      setMsg($("otpMsg"), e.message, "err");
      setActivationUnlocked(false);
    }
  });

  $("btnCalc").addEventListener("click", async () => {
    setMsg($("calcMsg"), "", "");
    try {
      const airWeight = Number($("airWeight").value);
      const waterLoss = Number($("waterLoss").value);
      const data = await api("/api/calc", { airWeight, waterLoss });
      showResult(data.result);
      setMsg($("calcMsg"), "Calculation done. Activation is now consumed.", "ok");
      setActivationUnlocked(false);
      await refreshPublicConfig().catch(() => {});
    } catch (e) {
      setMsg($("calcMsg"), e.message, "err");
    }
  });
}

main();

