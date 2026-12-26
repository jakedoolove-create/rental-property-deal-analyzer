(function (global) {
  function num(v) {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }
  function clampPct(v) {
    const n = num(v);
    return Math.min(100, n);
  }

  function computeCapRate(inp) {
    const price = num(inp.price);
    const rent = num(inp.rent);
    const otherIncome = num(inp.otherIncome);
    const vacancy = clampPct(inp.vacancy);
    const tax = num(inp.tax);
    const insurance = num(inp.insurance);
    const maintCapex = num(inp.maintCapex);
    const mgmtPct = clampPct(inp.mgmtPct);
    const hoaUtil = num(inp.hoaUtil);
    const targetCap = clampPct(inp.targetCap);

    const gpi = (rent + otherIncome) * 12;
    const vacancyLoss = gpi * (vacancy / 100);
    const egi = gpi - vacancyLoss;

    const maintAnnual = maintCapex * 12;
    const mgmtAnnual = egi * (mgmtPct / 100);
    const hoaAnnual = hoaUtil * 12;
    const opex = tax + insurance + maintAnnual + mgmtAnnual + hoaAnnual;
    const expenseRatio = egi > 0 ? opex / egi : 0;

    const noi = egi - opex;
    const capRate = price > 0 ? noi / price : null;
    const grm = gpi > 0 && price > 0 ? price / gpi : null;
    const maxPrice = targetCap > 0 && noi > 0 ? noi / (targetCap / 100) : 0;

    return {
      price, rent, otherIncome, vacancy, tax, insurance, maintCapex, mgmtPct, hoaUtil, targetCap,
      gpi, vacancyLoss, egi, maintAnnual, mgmtAnnual, hoaAnnual, opex, expenseRatio, noi,
      capRate, grm, maxPrice
    };
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { computeCapRate };
  }
  if (typeof document === "undefined") return;

  const PRESETS = {
    duplex: { price: 320000, targetCap: 7.0, rent: 2800, otherIncome: 100, vacancy: 5, mgmtPct: 8, tax: 3840, insurance: 1560, maintCapex: 280, hoaUtil: 120 },
    sfr: { price: 185000, targetCap: 7.5, rent: 1750, otherIncome: 0, vacancy: 5, mgmtPct: 8, tax: 2200, insurance: 1200, maintCapex: 175, hoaUtil: 0 },
    fourplex: { price: 580000, targetCap: 7.0, rent: 5400, otherIncome: 200, vacancy: 6, mgmtPct: 8, tax: 6900, insurance: 2800, maintCapex: 540, hoaUtil: 350 },
  };
  const fields = ["price", "targetCap", "rent", "otherIncome", "vacancy", "mgmtPct", "tax", "insurance", "maintCapex", "hoaUtil"];
  const $ = (id) => document.getElementById(id);
  const usd = (n) => {
    const sign = n < 0 ? "-" : "";
    return sign + "$" + Math.round(Math.abs(n)).toLocaleString("en-US");
  };
  const pct = (n) => (n * 100).toFixed(2) + "%";

  function render() {
    const inp = {};
    for (const f of fields) inp[f] = $(f).value;
    const s = computeCapRate(inp);

    const vb = $("verdictBar");
    vb.className = "verdict-bar";
    if (s.price <= 0) {
      vb.classList.add("verdict-mod");
      $("verdictTitle").textContent = "ENTER A PURCHASE PRICE";
      $("verdictSub").textContent = "Add a positive property value to calculate Cap Rate and GRM.";
    } else if (s.noi <= 0) {
      vb.classList.add("verdict-pass");
      $("verdictTitle").textContent = "NEGATIVE NOI — EXPENSES EXCEED INCOME";
      $("verdictSub").textContent = "Operating expenses exceed Effective Gross Income before mortgage debt.";
    } else if (s.capRate >= 0.08) {
      vb.classList.add("verdict-strong");
      $("verdictTitle").textContent = "STRONG CAP RATE (" + pct(s.capRate) + ")";
      $("verdictSub").textContent = "Above 8.0% unlevered yield — strong positive-leverage potential.";
    } else if (s.capRate >= 0.06) {
      vb.classList.add("verdict-mod");
      $("verdictTitle").textContent = "SOLID MARKET CAP RATE (" + pct(s.capRate) + ")";
      $("verdictSub").textContent = "Within typical 6%–8% residential buy-and-hold targets; check financing spread.";
    } else {
      vb.classList.add("verdict-pass");
      $("verdictTitle").textContent = "LOW CAP RATE (" + pct(s.capRate) + ")";
      $("verdictSub").textContent = "Below 6.0% — likely relies on rent growth or appreciation rather than cash yield.";
    }

    $("kpiCapRate").textContent = s.capRate !== null ? pct(s.capRate) : "N/A";
    $("kpiCapHint").textContent = s.price > 0 ? "NOI ÷ " + usd(s.price) : "Enter purchase price";
    $("kpiNOI").textContent = usd(s.noi);
    $("kpiNOIMo").textContent = usd(s.noi / 12) + "/mo net operating";
    $("kpiMaxPrice").textContent = s.maxPrice > 0 ? usd(s.maxPrice) : "N/A";
    $("kpiMaxPriceHint").textContent = s.targetCap > 0 ? "At " + s.targetCap.toFixed(2) + "% target Cap Rate" : "Enter target Cap Rate > 0%";
    $("kpiEGI").textContent = usd(s.egi);
    $("kpiGPI").textContent = "GPI: " + usd(s.gpi) + "/yr";
    $("kpiOpEx").textContent = usd(s.opex);
    $("kpiExpRatio").textContent = "Expense Ratio: " + (s.expenseRatio * 100).toFixed(1) + "%";
    $("kpiGRM").textContent = s.grm !== null ? s.grm.toFixed(2) + "x" : "N/A";

    $("tGPI").textContent = usd(s.gpi);
    $("tVac").textContent = "-" + usd(s.vacancyLoss);
    $("tEGI").textContent = usd(s.egi);
    $("tOpEx").textContent = "-" + usd(s.opex);
    $("tNOI").textContent = usd(s.noi);

    $("tTax").textContent = usd(s.tax);
    $("tIns").textContent = usd(s.insurance);
    $("tMaint").textContent = usd(s.maintAnnual);
    $("tMgmt").textContent = usd(s.mgmtAnnual);
    $("tHoa").textContent = usd(s.hoaAnnual);
    $("tExpRatio").textContent = (s.expenseRatio * 100).toFixed(1) + "%";

    if (s.maxPrice > 0 && s.price > 0) {
      const diff = s.maxPrice - s.price;
      $("solverText").textContent = diff >= 0
        ? "At " + usd(s.price) + ", this deal is " + usd(diff) + " BELOW your max price of " + usd(s.maxPrice) + " for a " + s.targetCap.toFixed(2) + "% Cap Rate."
        : "To hit a " + s.targetCap.toFixed(2) + "% Cap Rate on " + usd(s.noi) + " NOI, negotiate the price down by " + usd(-diff) + " to " + usd(s.maxPrice) + " (or raise NOI).";
    } else if (s.noi <= 0) {
      $("solverText").textContent = "NOI is zero or negative, so no positive purchase price achieves a positive target Cap Rate until rent rises or expenses drop.";
    } else {
      $("solverText").textContent = "Enter a positive Target Cap Rate (%) to solve for your maximum purchase price.";
    }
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
