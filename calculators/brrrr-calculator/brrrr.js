/* BRRRR Calculator — 100% client-side. Pure calc exported for Node tests. */
(function (root) {
  "use strict";

  function num(x) {
    const n = typeof x === "number" ? x : parseFloat(x);
    return Number.isFinite(n) ? n : 0;
  }
  function nonNeg(x) { return Math.max(0, num(x)); }

  // Monthly principal & interest. Handles 0% rate and 0-length term without NaN/Infinity.
  function monthlyPI(principal, annualRatePct, years) {
    const L = nonNeg(principal);
    const n = Math.round(nonNeg(years) * 12);
    const r = nonNeg(annualRatePct) / 100 / 12;
    if (L <= 0 || n <= 0) return 0;
    if (r === 0) return L / n;
    const f = Math.pow(1 + r, n);
    return (L * r * f) / (f - 1);
  }

  function calcBRRRR(inp) {
    const purchase = nonNeg(inp.purchase);
    const rehab = nonNeg(inp.rehab);
    const closing = nonNeg(inp.closing);
    const arv = nonNeg(inp.arv);
    const ltv = Math.min(100, nonNeg(inp.ltv)) / 100;
    const rate = nonNeg(inp.rate);
    const term = nonNeg(inp.term);
    const rent = nonNeg(inp.rent);
    const vacancy = Math.min(100, nonNeg(inp.vacancy)) / 100;
    const taxes = nonNeg(inp.taxes);
    const ins = nonNeg(inp.ins);
    const maint = nonNeg(inp.maint);
    const mgmt = nonNeg(inp.mgmt);

    const allIn = purchase + rehab + closing;
    const refiLoan = arv * ltv;
    const cashLeft = allIn - refiLoan; // >0 cash left in deal; <0 cash pulled out
    const pi = monthlyPI(refiLoan, rate, term);
    const vacLoss = rent * vacancy;
    const egi = rent - vacLoss;
    const opex = taxes + ins + maint + mgmt;
    const noi = egi - opex;
    const cashFlow = noi - pi;
    const annualCF = cashFlow * 12;

    let coc; // number or null
    let cocLabel;
    if (cashLeft > 0.005) {
      coc = annualCF / cashLeft;
      cocLabel = "ratio";
    } else if (cashFlow > 0) {
      coc = null;
      cocLabel = "infinite";
    } else {
      coc = null;
      cocLabel = "na";
    }

    let dscr = null; // null => no debt service
    if (pi > 0) dscr = noi / pi;

    const rule75Max = arv * 0.75;
    const rule75Used = purchase + rehab;
    const rule75Pass = arv > 0 && rule75Used <= rule75Max + 0.005;
    const rule75Headroom = rule75Max - rule75Used;

    const equityAfterRefi = arv - refiLoan;
    const recoveredPct = allIn > 0 ? refiLoan / allIn : 0;

    return { purchase, rehab, closing, arv, allIn, refiLoan, cashLeft, pi, vacLoss, egi, opex, noi, cashFlow, annualCF, coc, cocLabel, dscr, rule75Max, rule75Used, rule75Pass, rule75Headroom, equityAfterRefi, recoveredPct };
  }

  const api = { calcBRRRR, monthlyPI };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.BRRRRCalc = api;
  if (typeof document === "undefined") return;

  const $ = (id) => document.getElementById(id);
  const fields = ["purchase", "rehab", "closing", "arv", "ltv", "rate", "term", "rent", "vacancy", "taxes", "ins", "maint", "mgmt"];
  const usd = (n) => (n < 0 ? "-$" : "$") + Math.round(Math.abs(n)).toLocaleString("en-US");
  const pct = (n) => (n * 100).toFixed(2) + "%";
  const PRESETS = {
    duplex: { purchase: 180000, rehab: 45000, closing: 12000, arv: 320000, ltv: 75, rate: 7.25, term: 30, rent: 2800, vacancy: 5, taxes: 300, ins: 120, maint: 250, mgmt: 224 },
    sfr:    { purchase: 210000, rehab: 25000, closing: 10000, arv: 280000, ltv: 75, rate: 7.25, term: 30, rent: 2350, vacancy: 5, taxes: 260, ins: 110, maint: 190, mgmt: 188 },
    equity: { purchase: 150000, rehab: 60000, closing: 14000, arv: 340000, ltv: 75, rate: 7.00, term: 30, rent: 3000, vacancy: 5, taxes: 320, ins: 130, maint: 230, mgmt: 240 },
  };

  function render() {
    const v = {};
    for (const f of fields) v[f] = $(f).value;
    const s = calcBRRRR(v);

    const vb = $("verdictBar");
    vb.className = "verdict-bar";
    const noDeal = s.allIn <= 0 && s.refiLoan <= 0 && nonNeg(v.rent) <= 0;
    if (noDeal) {
      vb.classList.add("verdict-mod");
      $("verdictText").textContent = "ENTER YOUR BRRRR DEAL";
      $("verdictSub").textContent = "Add a purchase price, ARV, and rent to see cash left in the deal and post-refi returns.";
    } else if (s.cashLeft <= 0.005 && s.cashFlow > 0) {
      vb.classList.add("verdict-strong");
      $("verdictText").textContent = "BRRRR RESULT: ALL CAPITAL RECOVERED";
      $("verdictSub").textContent = "The refinance returns 100%+ of your all-in cost (" + usd(-s.cashLeft) + " pulled out) and the property still cash flows" +
        (s.dscr !== null && s.dscr < 1.2 ? ". DSCR is " + s.dscr.toFixed(2) + "x, below the 1.20x many lenders prefer." : ".");
    } else if (s.cashFlow >= 0 && (s.dscr === null || s.dscr >= 1.0)) {
      vb.classList.add("verdict-mod");
      $("verdictText").textContent = "BRRRR RESULT: WORKABLE / NEGOTIATE";
      $("verdictSub").textContent = s.cashLeft > 0.005
        ? "Positive post-refi cash flow, but " + usd(s.cashLeft) + " stays in the deal. Revisit price, rehab, or ARV."
        : "All capital recovered, but post-refi cash flow is about break-even. Revisit rent, rate, or rehab.";
    } else {
      vb.classList.add("verdict-pass");
      $("verdictText").textContent = "BRRRR RESULT: WEAK / REWORK NUMBERS";
      $("verdictSub").textContent = "Negative post-refi cash flow or DSCR below 1.00x. Lower the offer or raise rent assumptions carefully.";
    }

    $("kpiAllIn").textContent = usd(s.allIn);
    $("kpiRefi").textContent = usd(s.refiLoan);
    if (s.cashLeft > 0.005 || noDeal) {
      $("kpiCashLbl").textContent = "Cash Left in Deal";
      $("kpiCash").textContent = usd(s.cashLeft);
      $("kpiCashHint").textContent = "All-In Cost − Refinance Loan";
    } else {
      $("kpiCashLbl").textContent = "Cash Pulled Out at Refi";
      $("kpiCash").textContent = usd(-s.cashLeft);
      $("kpiCashHint").textContent = "Refinance Loan − All-In Cost";
    }
    $("kpiPI").textContent = usd(s.pi) + "/mo";
    $("kpiCF").textContent = (s.cashFlow >= 0 ? "+" : "") + usd(s.cashFlow) + "/mo";
    $("kpiCFYr").textContent = usd(s.annualCF) + " / year";
    $("kpiDSCR").textContent = s.dscr === null ? "No debt" : s.dscr.toFixed(2) + "x";
    if (s.cocLabel === "infinite") {
      $("kpiCoC").textContent = "Infinite Return ♾️";
      $("kpiCoC").classList.add("small");
    } else if (s.cocLabel === "na") {
      $("kpiCoC").textContent = "N/A";
      $("kpiCoC").classList.remove("small");
    } else {
      $("kpiCoC").textContent = pct(s.coc);
      $("kpiCoC").classList.remove("small");
    }
    $("kpiRule").textContent = noDeal ? "—" : (s.rule75Pass ? "Pass" : "Fail");

    $("bPurchase").textContent = usd(s.purchase);
    $("bRehab").textContent = usd(s.rehab);
    $("bClosing").textContent = usd(s.closing);
    $("bAllIn").textContent = usd(s.allIn);
    $("bRefi").textContent = usd(s.refiLoan);
    $("bCashLeft").textContent = (s.cashLeft > 0.005 || noDeal) ? usd(s.cashLeft) + " left in" : usd(-s.cashLeft) + " pulled out";
    $("bEquity").textContent = usd(s.equityAfterRefi);
    $("bRecovered").textContent = pct(s.recoveredPct);

    $("cRent").textContent = usd(nonNeg(v.rent));
    $("cVac").textContent = "-" + usd(s.vacLoss);
    $("cEGI").textContent = usd(s.egi);
    $("cOpEx").textContent = "-" + usd(s.opex);
    $("cNOI").textContent = usd(s.noi);
    $("cPI").textContent = "-" + usd(s.pi);
    $("cCF").textContent = (s.cashFlow >= 0 ? "+" : "") + usd(s.cashFlow);

    const rb = $("ruleBox");
    rb.className = "check-box " + (s.rule75Pass ? "check-pass" : "check-fail");
    if (noDeal) rb.className = "check-box";
    $("ruleTitle").textContent = noDeal ? "75% Rule" : (s.rule75Pass ? "75% Rule: PASS" : "75% Rule: FAIL");
    $("ruleText").textContent = noDeal ? "Enter a purchase price, rehab budget, and ARV to check the 75% rule." : "Purchase + Rehab = " + usd(s.rule75Used) + " vs. 75% of ARV = " + usd(s.rule75Max) +
      (s.rule75Pass ? " → " + usd(s.rule75Headroom) + " of headroom." : " → " + usd(-s.rule75Headroom) + " over the limit. Negotiate a lower price or trim rehab.");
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
