(function (global) {
  function num(v) {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }
  function clampPct(v) {
    return Math.min(100, num(v));
  }
  function monthlyPI(loan, annualRatePct, years) {
    if (loan <= 0 || years <= 0) return 0;
    const n = years * 12;
    const r = (annualRatePct / 100) / 12;
    if (r <= 0) return loan / n;
    const f = Math.pow(1 + r, n);
    return loan * (r * f) / (f - 1);
  }

  function computeCoC(inp) {
    const price = num(inp.price);
    const downPct = clampPct(inp.downPct);
    const closing = num(inp.closing);
    const rehab = num(inp.rehab);
    const rate = num(inp.rate);
    const term = num(inp.term);
    const rent = num(inp.rent);
    const vacancy = clampPct(inp.vacancy);
    const opexMo = num(inp.opexMo);
    const benchmark = num(inp.benchmark);

    const downPayment = price * (downPct / 100);
    const loan = Math.max(0, price - downPayment);
    const totalCash = downPayment + closing + rehab;

    const pi = monthlyPI(loan, rate, term);
    const egiMo = rent * (1 - vacancy / 100);
    const noiMo = egiMo - opexMo;
    const monthlyCashFlow = noiMo - pi;
    const annualCashFlow = monthlyCashFlow * 12;

    let coc = null;
    let cocStatus = "ratio";
    if (totalCash <= 0) {
      cocStatus = annualCashFlow > 0 ? "infinite" : "na";
    } else {
      coc = annualCashFlow / totalCash;
    }

    const paybackYears = totalCash > 0 && annualCashFlow > 0 ? totalCash / annualCashFlow : null;
    const spreadPctPoints = coc !== null ? (coc * 100) - benchmark : null;

    return {
      price, downPct, closing, rehab, rate, term, rent, vacancy, opexMo, benchmark,
      downPayment, loan, totalCash, pi, egiMo, noiMo, monthlyCashFlow, annualCashFlow,
      coc, cocStatus, paybackYears, spreadPctPoints
    };
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { computeCoC, monthlyPI };
  }
  if (typeof document === "undefined") return;

  const PRESETS = {
    turnkey: { price: 275000, downPct: 20, closing: 7500, rehab: 8000, rate: 6.75, term: 30, rent: 2650, vacancy: 5, opexMo: 820, benchmark: 8.0 },
    househack: { price: 310000, downPct: 5, closing: 8500, rehab: 5000, rate: 6.5, term: 30, rent: 3100, vacancy: 5, opexMo: 920, benchmark: 8.0 },
    allcash: { price: 195000, downPct: 100, closing: 4500, rehab: 6000, rate: 0, term: 30, rent: 1950, vacancy: 5, opexMo: 620, benchmark: 4.5 },
  };
  const fields = ["price", "downPct", "closing", "rehab", "rate", "term", "rent", "vacancy", "opexMo", "benchmark"];
  const $ = (id) => document.getElementById(id);
  const usd = (n) => (n < 0 ? "-" : "") + "$" + Math.round(Math.abs(n)).toLocaleString("en-US");

  function render() {
    const inp = {};
    for (const f of fields) inp[f] = $(f).value;
    const s = computeCoC(inp);

    const vb = $("verdictBar");
    vb.className = "verdict-bar";
    if (s.cocStatus === "infinite") {
      vb.classList.add("verdict-strong");
      $("verdictTitle").textContent = "INFINITE CASH-ON-CASH RETURN";
      $("verdictSub").textContent = "Positive cash flow with $0 cash left in the deal.";
    } else if (s.cocStatus === "na") {
      vb.classList.add("verdict-mod");
      $("verdictTitle").textContent = "ENTER CASH INVESTED";
      $("verdictSub").textContent = "Add a down payment, closing costs, or rehab amount to compute Cash-on-Cash Return.";
    } else if (s.annualCashFlow < 0) {
      vb.classList.add("verdict-pass");
      $("verdictTitle").textContent = "NEGATIVE CASH FLOW (" + (s.coc * 100).toFixed(2) + "%)";
      $("verdictSub").textContent = "Expenses + mortgage exceed rent by " + usd(-s.monthlyCashFlow) + "/mo.";
    } else if (s.coc * 100 >= s.benchmark && s.coc >= 0.08) {
      vb.classList.add("verdict-strong");
      $("verdictTitle").textContent = "STRONG CASH-ON-CASH (" + (s.coc * 100).toFixed(2) + "%)";
      $("verdictSub").textContent = "Beats your " + s.benchmark.toFixed(1) + "% benchmark on cash flow alone.";
    } else if (s.coc >= 0.05) {
      vb.classList.add("verdict-mod");
      $("verdictTitle").textContent = "MODERATE CASH-ON-CASH (" + (s.coc * 100).toFixed(2) + "%)";
      $("verdictSub").textContent = "Positive cash yield; factor in principal paydown and appreciation.";
    } else {
      vb.classList.add("verdict-pass");
      $("verdictTitle").textContent = "LOW CASH-ON-CASH (" + (s.coc * 100).toFixed(2) + "%)";
      $("verdictSub").textContent = "Under 5% cash yield — consider negotiating price or reviewing financing.";
    }

    $("kpiCoC").textContent = s.cocStatus === "ratio" ? (s.coc * 100).toFixed(2) + "%" : (s.cocStatus === "infinite" ? "∞" : "N/A");
    $("kpiAnnualCF").textContent = usd(s.annualCashFlow);
    $("kpiMoCF").textContent = usd(s.monthlyCashFlow) + "/mo net cash flow";
    $("kpiTotalCash").textContent = usd(s.totalCash);
    $("kpiCashParts").textContent = usd(s.downPayment) + " down + " + usd(s.closing + s.rehab) + " costs";
    $("kpiPI").textContent = usd(s.pi) + "/mo";
    $("kpiLoan").textContent = "Loan: " + usd(s.loan);
    $("kpiPayback").textContent = s.paybackYears !== null ? s.paybackYears.toFixed(1) + " yrs" : "N/A";
    $("kpiSpread").textContent = s.spreadPctPoints !== null
      ? (s.spreadPctPoints >= 0 ? "+" : "") + s.spreadPctPoints.toFixed(2) + "%"
      : "N/A";
    $("kpiBenchHint").textContent = "vs. " + s.benchmark.toFixed(1) + "% benchmark";

    const dealPct = s.coc !== null ? s.coc * 100 : 0;
    const scaleMax = Math.max(15, Math.abs(dealPct) * 1.15, s.benchmark * 1.15);
    const dealWidth = Math.min(100, Math.max(0, (Math.abs(dealPct) / scaleMax) * 100));
    const refWidth = Math.min(100, Math.max(0, (s.benchmark / scaleMax) * 100));
    $("barDealVal").textContent = s.cocStatus === "ratio" ? dealPct.toFixed(2) + "%" : (s.cocStatus === "infinite" ? "∞" : "N/A");
    $("barDealFill").style.width = dealWidth.toFixed(1) + "%";
    $("barDealFill").className = "bench-fill " + (dealPct < 0 ? "deal-neg" : "deal");
    $("barRefVal").textContent = s.benchmark.toFixed(2) + "%";
    $("barRefFill").style.width = refWidth.toFixed(1) + "%";

    $("tDown").textContent = usd(s.downPayment);
    $("tClosing").textContent = usd(s.closing);
    $("tRehab").textContent = usd(s.rehab);
    $("tTotalCash").textContent = usd(s.totalCash);

    $("tEgiMo").textContent = usd(s.egiMo);
    $("tOpexMo").textContent = "-" + usd(s.opexMo);
    $("tNoiMo").textContent = usd(s.noiMo);
    $("tPiMo").textContent = "-" + usd(s.pi);
    $("tCfMo").textContent = usd(s.monthlyCashFlow);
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
  document.querySelectorAll(".bench-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".bench-pill").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      $("benchmark").value = btn.dataset.bench;
      render();
    });
  });
  render();
})(typeof globalThis !== "undefined" ? globalThis : this);
