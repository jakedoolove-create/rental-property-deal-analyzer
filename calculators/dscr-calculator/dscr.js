/* DSCR Loan Calculator — 100% client-side. Pure calc exported for Node tests. */
(function (root) {
  "use strict";

  function num(x) {
    const n = typeof x === "number" ? x : parseFloat(x);
    return Number.isFinite(n) ? n : 0;
  }
  function nonNeg(x) { return Math.max(0, num(x)); }

  function monthlyPI(principal, annualRatePct, years) {
    const L = nonNeg(principal);
    const n = Math.round(nonNeg(years) * 12);
    const r = nonNeg(annualRatePct) / 100 / 12;
    if (L <= 0 || n <= 0) return 0;
    if (r === 0) return L / n;
    const f = Math.pow(1 + r, n);
    return (L * r * f) / (f - 1);
  }

  // Exact inverse of monthlyPI: loan that produces a given monthly P&I.
  function loanFromPI(payment, annualRatePct, years) {
    const P = nonNeg(payment);
    const n = Math.round(nonNeg(years) * 12);
    const r = nonNeg(annualRatePct) / 100 / 12;
    if (P <= 0 || n <= 0) return 0;
    if (r === 0) return P * n;
    const f = Math.pow(1 + r, n);
    return (P * (f - 1)) / (r * f);
  }

  const TARGET = 1.25;

  function calcDSCR(inp) {
    const rent = nonNeg(inp.rent);
    const value = nonNeg(inp.value);
    const downPct = Math.min(100, nonNeg(inp.downPct));
    const rate = nonNeg(inp.rate);
    const term = nonNeg(inp.term);
    const taxesYr = nonNeg(inp.taxesYr);
    const insYr = nonNeg(inp.insYr);
    const hoa = nonNeg(inp.hoa);

    const down = value * downPct / 100;
    const loan = Math.max(0, value - down);
    const ltv = value > 0 ? loan / value : 0;
    const pi = monthlyPI(loan, rate, term);
    const taxMo = taxesYr / 12;
    const insMo = insYr / 12;
    const fixed = taxMo + insMo + hoa; // taxes + insurance + HOA
    const pitia = pi + fixed;

    let dscr = null;
    let dscrLabel;
    if (pitia > 0) { dscr = rent / pitia; dscrLabel = "ratio"; }
    else if (rent > 0) { dscr = null; dscrLabel = "nodebt"; }
    else { dscr = null; dscrLabel = "na"; }

    let tier;
    if (dscrLabel === "nodebt") tier = "prime";
    else if (dscr === null) tier = "na";
    else if (dscr >= TARGET - 1e-9) tier = "prime";
    else if (dscr >= 1.0 - 1e-9) tier = "standard";
    else tier = "below";

    // Max loan such that rent / (P&I(loan) + fixed) >= 1.25  =>  P&I <= rent/1.25 - fixed
    const maxPI = rent / TARGET - fixed;
    const maxLoan = maxPI > 0 ? loanFromPI(maxPI, rate, term) : 0;
    const maxLoanCapped = value > 0 ? Math.min(maxLoan, value) : maxLoan;
    const maxLTV = value > 0 ? maxLoanCapped / value : null;

    const minRent = TARGET * pitia;

    return { rent, value, downPct, down, loan, ltv, pi, taxMo, insMo, hoa, fixed, pitia, dscr, dscrLabel, tier, maxPI, maxLoan, maxLoanCapped, maxLTV, minRent };
  }

  const api = { calcDSCR, monthlyPI, loanFromPI, TARGET };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.DSCRCalc = api;
  if (typeof document === "undefined") return;

  const $ = (id) => document.getElementById(id);
  const fields = ["rent", "value", "downPct", "rate", "term", "taxesYr", "insYr", "hoa"];
  const usd = (n) => (n < 0 ? "-$" : "$") + Math.round(Math.abs(n)).toLocaleString("en-US");
  const pct = (n) => (n * 100).toFixed(1) + "%";
  const PRESETS = {
    prime:    { rent: 3200, value: 320000, downPct: 25, rate: 7.00, term: 30, taxesYr: 3600, insYr: 1500, hoa: 0 },
    standard: { rent: 2200, value: 280000, downPct: 20, rate: 7.25, term: 30, taxesYr: 3400, insYr: 1400, hoa: 50 },
    below:    { rent: 1600, value: 350000, downPct: 20, rate: 7.75, term: 30, taxesYr: 5200, insYr: 1800, hoa: 150 },
  };

  function render() {
    const v = {};
    for (const f of fields) v[f] = $(f).value;
    const s = calcDSCR(v);

    const vb = $("verdictBar");
    vb.className = "verdict-bar";
    document.querySelectorAll(".tier").forEach((t) => t.classList.remove("on-strong", "on-mod", "on-pass"));
    if (s.tier === "prime") {
      vb.classList.add("verdict-strong");
      $("verdictText").textContent = "1.25x+ PRIME DSCR TIER";
      $("verdictSub").textContent = s.dscrLabel === "nodebt" ? "No monthly debt service entered, so rent covers PITIA with no loan payment." : "Rent covers PITIA by 1.25x or more — the tier most DSCR lenders price best.";
      $("tierPrime").classList.add("on-strong");
    } else if (s.tier === "standard") {
      vb.classList.add("verdict-mod");
      $("verdictText").textContent = "1.00x–1.24x STANDARD DSCR TIER";
      $("verdictSub").textContent = "Rent covers PITIA, but below 1.25x. Expect tighter pricing, a larger down payment, or reserves.";
      $("tierStd").classList.add("on-mod");
    } else if (s.tier === "below") {
      vb.classList.add("verdict-pass");
      $("verdictText").textContent = "<1.00x BELOW BREAK-EVEN / HIGHER RESERVE REQUIRED";
      $("verdictSub").textContent = "Rent does not cover PITIA. Many DSCR programs decline or require more down payment and reserves.";
      $("tierBelow").classList.add("on-pass");
    } else {
      vb.classList.add("verdict-mod");
      $("verdictText").textContent = "ENTER RENT AND LOAN DETAILS";
      $("verdictSub").textContent = "DSCR needs a monthly rent or a monthly PITIA above zero.";
    }

    $("kpiDSCR").textContent = s.dscrLabel === "ratio" ? s.dscr.toFixed(2) + "x" : (s.dscrLabel === "nodebt" ? "No debt" : "N/A");
    $("kpiPI").textContent = usd(s.pi) + "/mo";
    $("kpiPITIA").textContent = usd(s.pitia) + "/mo";
    $("kpiLoan").textContent = usd(s.loan);
    $("kpiLTV").textContent = "LTV " + pct(s.ltv);
    $("kpiMaxLoan").textContent = usd(s.maxLoan);
    $("kpiMaxLTV").textContent = s.value <= 0 ? "Exact inverse solution at 1.25x" : "≈ " + pct(s.maxLoan / s.value) + " of property value" + (s.maxLoan > s.value ? " (above 100%)" : "");
    $("kpiMinRent").textContent = usd(s.minRent) + "/mo";
    const gap = s.rent - s.minRent;
    $("kpiRentGap").textContent = gap >= 0 ? usd(gap) + "/mo above minimum" : usd(-gap) + "/mo short of minimum";

    $("pRent").textContent = usd(s.rent);
    $("pPI").textContent = usd(s.pi);
    $("pTax").textContent = usd(s.taxMo);
    $("pIns").textContent = usd(s.insMo);
    $("pHOA").textContent = usd(s.hoa);
    $("pPITIA").textContent = usd(s.pitia);
    $("pDSCR").textContent = s.dscrLabel === "ratio" ? s.dscr.toFixed(3) + "x" : (s.dscrLabel === "nodebt" ? "No debt" : "N/A");

    $("lValue").textContent = usd(s.value);
    $("lDown").textContent = usd(s.down);
    $("lLoan").textContent = usd(s.loan);
    $("lMaxPI").textContent = usd(Math.max(0, s.maxPI));
    $("lMaxLoan").textContent = usd(s.maxLoan);
    $("lMinRent").textContent = usd(s.minRent);
  }

  for (const f of fields) $(f).addEventListener("input", render);
  document.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".preset-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const p = PRESETS[btn.dataset.preset];
      if (!p) return;
      for (const k of fields) $(k).value = p[k];
      render();
    });
  });
  render();
})(typeof globalThis !== "undefined" ? globalThis : this);
