(() => {
  const $ = (id) => document.getElementById(id);
  const fields = ["price","downPct","closingRehab","rate","term","rent","otherInc","vacancy","taxesYr","insYr","maintPct","capexPct","mgmtPct","otherMo"];
  const fmtUSD = (n) => (n < 0 ? "-$" : "$") + Math.round(Math.abs(n)).toLocaleString("en-US");
  const fmtPct = (n) => (n * 100).toFixed(2) + "%";
  const fmtX = (n) => n.toFixed(2) + "x";
  const PRESETS = {
    duplex: { price: 285000, downPct: 20, closingRehab: 20550, rate: 6.75, term: 30, rent: 2950, otherInc: 100, vacancy: 5, taxesYr: 3420, insYr: 1560, maintPct: 6, capexPct: 6, mgmtPct: 8, otherMo: 110 },
    sfr:    { price: 225000, downPct: 20, closingRehab: 14000, rate: 6.65, term: 30, rent: 2150, otherInc: 0,   vacancy: 5, taxesYr: 2700, insYr: 1320, maintPct: 6, capexPct: 5, mgmtPct: 8, otherMo: 50 },
    brrrr:  { price: 195000, downPct: 20, closingRehab: 32000, rate: 7.00, term: 30, rent: 2450, otherInc: 50,  vacancy: 5, taxesYr: 2400, insYr: 1250, maintPct: 5, capexPct: 5, mgmtPct: 8, otherMo: 60 },
  };
  function pmt(annualRate, years, principal) {
    const r = annualRate / 12;
    const n = years * 12;
    if (principal <= 0 || n <= 0) return 0;
    if (r === 0) return principal / n;
    return (principal * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
  }
  function calcScenario(v, rateDelta = 0, rentMult = 1) {
    const down = v.price * (v.downPct / 100);
    const loan = Math.max(0, v.price - down);
    const totalCash = down + v.closingRehab;
    const mPmt = pmt(Math.max(0, (v.rate + rateDelta) / 100), v.term, loan);
    const grossRent = v.rent * rentMult;
    const grossInc = grossRent + v.otherInc;
    const vacLoss = grossInc * (v.vacancy / 100);
    const egi = grossInc - vacLoss;
    const opex = (v.taxesYr / 12) + (v.insYr / 12) + grossRent * ((v.maintPct + v.capexPct) / 100) + egi * (v.mgmtPct / 100) + v.otherMo;
    const noiMo = egi - opex;
    const cfMo = noiMo - mPmt;
    const cfYr = cfMo * 12;
    const capRate = v.price > 0 ? (noiMo * 12) / v.price : 0;
    const coc = totalCash > 0 ? cfYr / totalCash : 0;
    const dscr = mPmt > 0 ? noiMo / mPmt : 0;
    const onePct = v.price > 0 ? grossRent / v.price : 0;
    const grm = grossRent > 0 ? v.price / (grossRent * 12) : 0;
    const breakeven = grossInc > 0 ? (opex + mPmt) / grossInc : 0;
    return { down, loan, totalCash, mPmt, grossInc, vacLoss, egi, opex, noiMo, cfMo, cfYr, capRate, coc, dscr, onePct, grm, breakeven };
  }
  function render() {
    const v = {};
    for (const f of fields) v[f] = parseFloat($(f).value) || 0;
    const s = calcScenario(v);
    const vb = $("verdictBar");
    vb.className = "verdict-bar";
    if (s.cfMo >= 250 && s.coc >= 0.07 && s.dscr >= 1.20) {
      vb.classList.add("verdict-strong");
      $("verdictText").textContent = "VERDICT: STRONG BUY";
      $("verdictSub").textContent = "Solid positive cash flow, healthy DSCR (>=1.20x), and strong yield.";
    } else if (s.cfMo >= 0 && s.dscr >= 1.05) {
      vb.classList.add("verdict-mod");
      $("verdictText").textContent = "VERDICT: MODERATE / NEGOTIATE";
      $("verdictSub").textContent = "Positive cash flow, but negotiate price, rate, or rent upside for wider margin.";
    } else {
      vb.classList.add("verdict-pass");
      $("verdictText").textContent = "VERDICT: PASS - HIGH RISK";
      $("verdictSub").textContent = "Negative cash flow or thin DSCR (<1.05x). Lower offer price before proceeding.";
    }
    $("kpiCF").textContent = (s.cfMo >= 0 ? "+" : "") + fmtUSD(s.cfMo) + "/mo";
    $("kpiCFYr").textContent = fmtUSD(s.cfYr) + " / year";
    $("kpiCoC").textContent = fmtPct(s.coc);
    $("kpiCap").textContent = fmtPct(s.capRate);
    $("kpiDSCR").textContent = fmtX(s.dscr);
    $("kpiCash").textContent = fmtUSD(s.totalCash);
    $("kpiOnePct").textContent = fmtPct(s.onePct);
    $("bGross").textContent = fmtUSD(s.grossInc);
    $("bVac").textContent = "-" + fmtUSD(s.vacLoss);
    $("bEGI").textContent = fmtUSD(s.egi);
    $("bOpEx").textContent = "-" + fmtUSD(s.opex);
    $("bNOI").textContent = fmtUSD(s.noiMo);
    $("bPmt").textContent = "-" + fmtUSD(s.mPmt);
    $("bCF").textContent = (s.cfMo >= 0 ? "+" : "") + fmtUSD(s.cfMo);
    $("bLoan").textContent = fmtUSD(s.loan);
    $("bDown").textContent = fmtUSD(s.down);
    $("bUpfront").textContent = fmtUSD(s.totalCash);
    $("bGRM").textContent = fmtX(s.grm);
    $("bBE").textContent = fmtPct(s.breakeven);
    const sRate = calcScenario(v, 0.5, 1.0);
    const sRent = calcScenario(v, 0, 0.95);
    $("stressRate").textContent = (sRate.cfMo >= 0 ? "+" : "") + fmtUSD(sRate.cfMo) + "/mo (DSCR " + fmtX(sRate.dscr) + ")";
    $("stressRent").textContent = (sRent.cfMo >= 0 ? "+" : "") + fmtUSD(sRent.cfMo) + "/mo (DSCR " + fmtX(sRent.dscr) + ")";
    let bal = s.loan;
    const rMo = (v.rate / 100) / 12;
    let cumCF = 0;
    const wealth = [];
    for (let yr = 1; yr <= 10; yr++) {
      const yrRent = v.rent * Math.pow(1.03, yr - 1);
      const yrOther = v.otherInc * Math.pow(1.03, yr - 1);
      const yrEGI = (yrRent + yrOther) * (1 - v.vacancy / 100) * 12;
      const yrOpEx = (v.taxesYr + v.insYr + v.otherMo * 12) * Math.pow(1.025, yr - 1) + yrRent * 12 * ((v.maintPct + v.capexPct) / 100) + yrEGI * (v.mgmtPct / 100);
      let yrDebt = 0;
      for (let m = 0; m < 12; m++) {
        if (bal > 0.01) {
          const interest = bal * rMo;
          const p = Math.min(s.mPmt, bal + interest);
          bal = Math.max(0, bal - (p - interest));
          yrDebt += p;
        }
      }
      cumCF += (yrEGI - yrOpEx - yrDebt);
      const propVal = v.price * Math.pow(1.035, yr);
      const netEq = propVal * 0.93 - bal;
      wealth.push({ yr, total: Math.max(0, netEq + cumCF) });
    }
    const maxW = Math.max(1, ...wealth.map((w) => w.total));
    $("yr10Wealth").textContent = "Year 10 Est. Total Wealth: " + fmtUSD(wealth[9].total);
    $("wealthBars").innerHTML = wealth.map((w) => {
      const h = Math.max(8, Math.round((w.total / maxW) * 100));
      const k = "$" + Math.round(w.total / 1000) + "k";
      return "<div class=\"bar-col\"><div class=\"bar-val\">" + k + "</div><div class=\"bar-fill\" style=\"height:" + h + "%\"></div><div class=\"bar-yr\">Y" + w.yr + "</div></div>";
    }).join("");
  }
  for (const f of fields) $(f).addEventListener("input", render);
  document.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".preset-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const p = PRESETS[btn.dataset.preset];
      for (const k of fields) $(k).value = p[k];
      render();
    });
  });
  render();
})();