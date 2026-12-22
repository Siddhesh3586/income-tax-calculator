"use strict";
/* TaxWise — FY 2025-26 old vs new regime estimator. 100% in-browser. */

var LAKH = 100000;

function slabsNew() {
  return [
    { from: 0, to: 4 * LAKH, rate: 0 },
    { from: 4 * LAKH, to: 8 * LAKH, rate: 0.05 },
    { from: 8 * LAKH, to: 12 * LAKH, rate: 0.10 },
    { from: 12 * LAKH, to: 16 * LAKH, rate: 0.15 },
    { from: 16 * LAKH, to: 20 * LAKH, rate: 0.20 },
    { from: 20 * LAKH, to: 24 * LAKH, rate: 0.25 },
    { from: 24 * LAKH, to: Infinity, rate: 0.30 }
  ];
}
function slabsOld(age) {
  var basic = age === "super" ? 5 * LAKH : age === "senior" ? 3 * LAKH : 2.5 * LAKH;
  var slabs = [{ from: 0, to: basic, rate: 0 }];
  if (basic < 5 * LAKH) slabs.push({ from: basic, to: 5 * LAKH, rate: 0.05 });
  slabs.push({ from: 5 * LAKH, to: 10 * LAKH, rate: 0.20 });
  slabs.push({ from: 10 * LAKH, to: Infinity, rate: 0.30 });
  return slabs;
}
function surchargeRate(taxable, regime) {
  if (taxable <= 50 * LAKH) return 0;
  if (taxable <= 100 * LAKH) return 0.10;
  if (taxable <= 200 * LAKH) return 0.15;
  if (taxable <= 500 * LAKH) return 0.25;
  return regime === "new" ? 0.25 : 0.37;
}
/* Returns full computation for one regime. */
function computeRegime(regime, taxable, age) {
  taxable = Math.max(0, Math.round(taxable));
  var slabs = regime === "new" ? slabsNew() : slabsOld(age);
  var rows = [], baseTax = 0;
  slabs.forEach(function (s) {
    var inSlab = Math.max(0, Math.min(taxable, s.to) - s.from);
    var tax = inSlab * s.rate;
    baseTax += tax;
    rows.push({ from: s.from, to: s.to, rate: s.rate, inSlab: inSlab, tax: tax });
  });
  var rebate = 0, marginalRelief = 0, afterRebate = baseTax;
  if (regime === "new") {
    if (taxable <= 12 * LAKH) {
      rebate = Math.min(baseTax, 60000);
      afterRebate = baseTax - rebate;
    } else {
      /* Marginal relief: tax must not exceed income above ₹12L. */
      var cap = taxable - 12 * LAKH;
      if (baseTax > cap) { marginalRelief = baseTax - cap; afterRebate = cap; }
    }
  } else if (taxable <= 5 * LAKH) {
    rebate = Math.min(baseTax, 12500);
    afterRebate = baseTax - rebate;
  }
  var sRate = surchargeRate(taxable, regime);
  var surcharge = afterRebate * sRate;
  var cess = (afterRebate + surcharge) * 0.04;
  var total = afterRebate + surcharge + cess;
  total = Math.round(total / 10) * 10; /* s.288B rounding */
  return {
    regime: regime, taxable: taxable, rows: rows, baseTax: baseTax,
    rebate: rebate, marginalRelief: marginalRelief,
    surcharge: surcharge, surchargeRate: sRate, cess: cess, total: total
  };
}
function deductionsOld(inp) {
  var cap80d = inp.age === "below60" ? 25000 : 50000;
  var parts = {
    std: inp.salaried ? 50000 : 0,
    c80: Math.min(Math.max(0, inp.ded80c), 150000),
    nps: Math.min(Math.max(0, inp.dedNps), 50000),
    d80: Math.min(Math.max(0, inp.ded80d), cap80d),
    hra: Math.max(0, inp.dedHra),
    home: Math.min(Math.max(0, inp.dedHome), 200000),
    other: Math.max(0, inp.dedOther)
  };
  var total = 0;
  for (var k in parts) total += parts[k];
  return { parts: parts, total: total, cap80d: cap80d };
}
function computeAll(inp) {
  var gross = Math.max(0, inp.income) + Math.max(0, inp.otherIncome);
  var ded = deductionsOld(inp);
  var taxableNew = gross - (inp.salaried ? 75000 : 0);
  var taxableOld = gross - ded.total;
  var nw = computeRegime("new", taxableNew, inp.age);
  var old = computeRegime("old", taxableOld, inp.age);
  /* Break-even: extra old-regime deduction needed for old to match new. */
  var extraNeeded = 0;
  if (old.total > nw.total) {
    var lo = 0, hi = Math.max(0, taxableOld), guard = 0;
    while (lo < hi && guard++ < 60) {
      var mid = Math.floor((lo + hi) / 2);
      if (computeRegime("old", taxableOld - mid, inp.age).total <= nw.total) hi = mid;
      else lo = mid + 1;
    }
    extraNeeded = lo;
  }
  return { gross: gross, ded: ded, nw: nw, old: old, extraNeeded: extraNeeded };
}

/* ---------- formatting ---------- */
function inr(n) {
  n = Math.round(n);
  return "₹" + n.toLocaleString("en-IN");
}
function inrShort(n) {
  if (n >= 100 * LAKH) return "₹" + trimNum(n / (100 * LAKH)) + " crore";
  if (n >= LAKH) return "₹" + trimNum(n / LAKH) + " lakh";
  if (n >= 1000) return "₹" + trimNum(n / 1000) + "k";
  return inr(n);
}
function trimNum(x) {
  var s = (Math.round(x * 100) / 100).toString();
  return s;
}
function slabLabel(row) {
  var to = row.to === Infinity ? "se upar" : "– " + inrShort(row.to);
  return inrShort(row.from) + " " + to;
}

/* ---------- UI ---------- */
var $ = function (id) { return document.getElementById(id); };
var FIELDS = ["income", "otherIncome", "ded80c", "dedNps", "ded80d", "dedHra", "dedHome", "dedOther"];
var salaried = true, activeTab = "new", lastResult = null, lastInputs = null;

var PRESETS = {
  fresher:    { income: 600000,  otherIncome: 0, ded80c: 50000,  dedNps: 0,     ded80d: 15000, dedHra: 60000,  dedHome: 0,      dedOther: 0 },
  mid:        { income: 1200000, otherIncome: 0, ded80c: 150000, dedNps: 0,     ded80d: 25000, dedHra: 0,      dedHome: 0,      dedOther: 0 },
  dev:        { income: 2400000, otherIncome: 50000, ded80c: 150000, dedNps: 50000, ded80d: 25000, dedHra: 360000, dedHome: 0, dedOther: 0 },
  high:       { income: 4500000, otherIncome: 200000, ded80c: 150000, dedNps: 50000, ded80d: 25000, dedHra: 600000, dedHome: 200000, dedOther: 0 },
  deductions: { income: 1800000, otherIncome: 0, ded80c: 150000, dedNps: 50000, ded80d: 25000, dedHra: 420000, dedHome: 200000, dedOther: 30000 }
};
var DEFAULTS = PRESETS.mid;

function readInputs() {
  var inp = { age: $("age").value, salaried: salaried };
  FIELDS.forEach(function (f) { inp[f] = Math.max(0, parseFloat($(f).value) || 0); });
  return inp;
}
function writeInputs(inp) {
  FIELDS.forEach(function (f) { if (inp[f] != null) $(f).value = inp[f]; });
  if (inp.age) $("age").value = inp.age;
  if (typeof inp.salaried === "boolean") setSalaried(inp.salaried);
  syncRange();
}
function setSalaried(v) {
  salaried = v;
  var t = $("salariedToggle");
  t.classList.toggle("on", v);
  t.setAttribute("aria-pressed", String(v));
  t.querySelector(".toggle-text").textContent = v ? "Haan" : "Nahi";
  $("stdHint").textContent = v
    ? "Standard deduction: new regime ₹75,000 · old regime ₹50,000 (salaried)."
    : "Salaried nahi ho, isliye standard deduction nahi lagega dono regime mein.";
}
function syncRange() {
  var v = parseFloat($("income").value) || 0;
  $("incomeRange").value = Math.min(6000000, Math.max(300000, v));
  $("incomeWords").textContent = inrShort(v);
}
function toast(msg) {
  $("toast").textContent = msg;
  clearTimeout(toast._t);
  toast._t = setTimeout(function () { $("toast").textContent = ""; }, 3200);
}

function render() {
  var inp = readInputs();
  var r = computeAll(inp);
  lastResult = r; lastInputs = inp;
  try { localStorage.setItem("taxwise-inputs-v1", JSON.stringify(inp)); } catch (e) {}

  var nw = r.nw, old = r.old;
  var newWins = nw.total <= old.total;
  var saving = Math.abs(old.total - nw.total);
  var winner = newWins ? nw : old;

  $("statWinner").textContent = saving === 0 ? "Barabar 🤝" : (newWins ? "New regime" : "Old regime");
  $("statSave").textContent = inr(saving);
  $("statRate").textContent = r.gross > 0 ? (winner.total / r.gross * 100).toFixed(1) + "%" : "0%";

  $("winnerBanner").innerHTML = saving === 0
    ? "🤝 <b>Dono regime mein tax barabar hai</b> — " + inr(nw.total) + ". Jo marzi choose karo!"
    : "🏆 <b>" + (newWins ? "New" : "Old") + " regime jeet raha hai</b> — saal ke " + inr(saving) +
      " bachte hain (" + inr(saving / 12) + "/mahina).";

  fillCard("New", nw, r.gross, newWins && saving > 0);
  fillCard("Old", old, r.gross, !newWins && saving > 0);
  var maxTax = Math.max(nw.total, old.total, 1);
  $("barNew").style.width = (nw.total / maxTax * 100) + "%";
  $("barOld").style.width = (old.total / maxTax * 100) + "%";

  $("dedTotal").textContent = "Old-regime deductions total: " + inr(r.ded.total) +
    " (standard " + inr(r.ded.parts.std) + " samet; 80C/80D/NPS/home-loan caps applied).";

  /* insight */
  var ins = "";
  if (nw.total === 0 && old.total === 0) {
    ins = "🎉 <b>Tax zero hai dono mein!</b> Rebate aur basic exemption ne poora tax cover kar liya. ITR phir bhi bharna achhi aadat hai — loan/visa mein kaam aata hai.";
  } else if (newWins && saving > 0) {
    ins = "💡 Old regime ko jeetne ke liye tumhe <b>" + inr(r.extraNeeded) + " ke extra deductions</b> chahiye honge " +
      "(abhi total " + inr(r.ded.total) + " hai, break-even ≈ " + inr(r.ded.total + r.extraNeeded) + "). " +
      "Utna HRA/80C/home-loan nahi hai toh new regime hi sahi hai — bina investment ke jhanjhat ke.";
  } else if (!newWins) {
    ins = "💡 Tumhare deductions (<b>" + inr(r.ded.total) + "</b>) itne mazboot hain ki old regime jeet gaya. " +
      "Dhyaan rahe: ye deductions sach mein claim karne padenge — HRA ke rent receipts, 80C ke proofs sab sambhal ke rakho.";
  } else {
    ins = "💡 Dono barabar hain. New regime mein deduction ke proofs ka jhanjhat nahi hota, isliye aam taur par wahi aasan padta hai.";
  }
  if (nw.rebate > 0) ins += "<br>✨ New regime mein 87A rebate se <b>" + inr(nw.rebate) + "</b> tax maaf hua.";
  if (nw.marginalRelief > 0) ins += "<br>✨ Marginal relief laga hai — tax ₹12L se upar wali income se zyada nahi ho sakta, isliye <b>" + inr(nw.marginalRelief) + "</b> kam hua.";
  $("insightBox").innerHTML = ins;

  renderSlabs(activeTab === "new" ? nw : old);
}
function fillCard(suffix, res, gross, isWinner) {
  $("tax" + suffix).textContent = inr(res.total);
  $("taxable" + suffix).textContent = inr(res.taxable);
  $("tds" + suffix).textContent = inr(res.total / 12);
  $("take" + suffix).textContent = inr(Math.max(0, gross - res.total));
  $("rate" + suffix).textContent = gross > 0 ? (res.total / gross * 100).toFixed(1) + "%" : "0%";
  var card = $("card" + suffix);
  card.classList.toggle("winner", isWinner);
  card.querySelector(".win-tag").hidden = !isWinner;
}
function renderSlabs(res) {
  var body = $("slabBody"), foot = $("slabFoot");
  body.innerHTML = res.rows.map(function (row) {
    return "<tr" + (row.inSlab === 0 ? " class=\"zero\"" : "") + "><td>" + slabLabel(row) +
      "</td><td>" + Math.round(row.rate * 100) + "%</td><td>" +
      (row.inSlab > 0 ? inr(row.inSlab) : "—") + "</td><td>" +
      (row.tax > 0 ? inr(row.tax) : "₹0") + "</td></tr>";
  }).join("");
  var lines = [["Slab tax", res.baseTax]];
  if (res.rebate > 0) lines.push(["87A rebate", -res.rebate]);
  if (res.marginalRelief > 0) lines.push(["Marginal relief", -res.marginalRelief]);
  if (res.surcharge > 0) lines.push(["Surcharge (" + Math.round(res.surchargeRate * 100) + "%)", res.surcharge]);
  lines.push(["Health & education cess (4%)", res.cess]);
  lines.push(["Total tax (nearest ₹10)", res.total]);
  foot.innerHTML = lines.map(function (l, i) {
    return "<tr><td colspan=\"3\">" + l[0] + "</td><td>" +
      (l[1] < 0 ? "− " + inr(-l[1]) : inr(l[1])) + "</td></tr>";
  }).join("");
  $("rebateNote").textContent = res.regime === "new"
    ? "New regime: taxable " + inr(res.taxable) + ". 87A rebate ₹12L taxable tak (₹60,000 tak), uske upar marginal relief."
    : "Old regime: taxable " + inr(res.taxable) + " (deductions ke baad). 87A rebate ₹5L taxable tak (₹12,500 tak).";
}

/* ---------- saved scenarios ---------- */
function loadSaved() {
  try { return JSON.parse(localStorage.getItem("taxwise-saved-v1") || "[]"); }
  catch (e) { return []; }
}
function storeSaved(list) {
  try { localStorage.setItem("taxwise-saved-v1", JSON.stringify(list)); } catch (e) {}
}
function renderSaved() {
  var list = loadSaved();
  $("savedEmpty").style.display = list.length ? "none" : "block";
  $("savedList").innerHTML = list.map(function (s, i) {
    var r = computeAll(s.inputs);
    var win = r.nw.total <= r.old.total ? "New" : "Old";
    return "<div class=\"saved-item\"><div><b>" + escapeHtml(s.name) + "</b>" +
      "<small>Income " + inr(r.gross) + " · New " + inr(r.nw.total) + " · Old " + inr(r.old.total) +
      " · " + win + " jeeta, bachat " + inr(Math.abs(r.old.total - r.nw.total)) + "</small></div>" +
      "<div class=\"mini\"><button type=\"button\" data-load=\"" + i + "\">Load</button>" +
      "<button type=\"button\" class=\"del\" data-del=\"" + i + "\">Hatao</button></div></div>";
  }).join("");
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}

/* ---------- events ---------- */
function init() {
  var savedInputs = null;
  try { savedInputs = JSON.parse(localStorage.getItem("taxwise-inputs-v1") || "null"); } catch (e) {}
  writeInputs(savedInputs || DEFAULTS);
  render();
  renderSaved();

  FIELDS.forEach(function (f) {
    $(f).addEventListener("input", function () { if (f === "income") syncRange(); render(); });
  });
  $("incomeRange").addEventListener("input", function () {
    $("income").value = this.value; syncRange(); render();
  });
  $("age").addEventListener("change", render);
  $("salariedToggle").addEventListener("click", function () { setSalaried(!salaried); render(); });

  document.querySelectorAll("[data-preset]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var p = PRESETS[btn.getAttribute("data-preset")];
      writeInputs(Object.assign({ age: "below60", salaried: true }, p));
      render();
      toast("Preset lag gaya — nateeja dekho 👇");
    });
  });
  document.querySelectorAll(".tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      document.querySelectorAll(".tab").forEach(function (t) {
        t.classList.toggle("active", t === tab);
        t.setAttribute("aria-selected", String(t === tab));
      });
      activeTab = tab.getAttribute("data-tab");
      if (lastResult) renderSlabs(activeTab === "new" ? lastResult.nw : lastResult.old);
    });
  });
  $("copyBtn").addEventListener("click", function () {
    if (!lastResult) return;
    var r = lastResult;
    var win = r.nw.total <= r.old.total ? "New regime" : "Old regime";
    var text = "🧾 TaxWise hisaab (FY 2025-26)\n" +
      "Gross income: " + inr(r.gross) + "\n" +
      "New regime tax: " + inr(r.nw.total) + " (taxable " + inr(r.nw.taxable) + ")\n" +
      "Old regime tax: " + inr(r.old.total) + " (taxable " + inr(r.old.taxable) + ", deductions " + inr(r.ded.total) + ")\n" +
      "🏆 " + win + " behtar hai — bachat " + inr(Math.abs(r.old.total - r.nw.total)) + "/saal\n" +
      "Estimate only — filing se pehle confirm kar lena.";
    function done() { toast("Summary copy ho gaya 📋"); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
    } else { fallbackCopy(text); done(); }
  });
  $("saveBtn").addEventListener("click", function () {
    if (!lastInputs || !lastResult) return;
    var list = loadSaved();
    var name = "Scenario " + (list.length + 1) + " · " + inrShort(lastResult.gross) + " income";
    list.unshift({ name: name, inputs: lastInputs });
    storeSaved(list.slice(0, 12));
    renderSaved();
    toast("Scenario save ho gaya 💾");
  });
  $("savedList").addEventListener("click", function (e) {
    var load = e.target.getAttribute && e.target.getAttribute("data-load");
    var del = e.target.getAttribute && e.target.getAttribute("data-del");
    var list = loadSaved();
    if (load != null && list[+load]) { writeInputs(list[+load].inputs); render(); toast("Scenario load ho gaya"); window.scrollTo({ top: 0, behavior: "smooth" }); }
    if (del != null && list[+del]) { list.splice(+del, 1); storeSaved(list); renderSaved(); toast("Scenario hata diya"); }
  });
  $("resetBtn").addEventListener("click", function () {
    writeInputs(Object.assign({ age: "below60", salaried: true }, DEFAULTS));
    render(); toast("Reset ho gaya");
  });

  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { threshold: 0.08 });
    document.querySelectorAll(".reveal").forEach(function (el) { io.observe(el); });
  } else {
    document.querySelectorAll(".reveal").forEach(function (el) { el.classList.add("in"); });
  }
}
function fallbackCopy(text) {
  var ta = document.createElement("textarea");
  ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
  document.body.appendChild(ta); ta.select();
  try { document.execCommand("copy"); } catch (e) {}
  document.body.removeChild(ta);
}
if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = { computeRegime: computeRegime, computeAll: computeAll, deductionsOld: deductionsOld };
}
