(function (global) {
  function num(v) {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }

  function computeOnePercent(inp) {
    const price = num(inp.price);
    const rehab = num(inp.rehab);
    const includeRehab = inp.includeRehab !== false;
    const rent = num(inp.rent);

    const rehabUsed = includeRehab ? rehab : 0;
    const basis = price + rehabUsed;
    const ratio = basis > 0 ? rent / basis : null;

    let verdict = "na";
    if (ratio !== null) {
      if (ratio >= 0.01) verdict = "pass";
      else if (ratio >= 0.008) verdict = "borderline";
      else verdict = "fail";
    }

    const minRent1Pct = basis * 0.01;
    const rentGap = rent - minRent1Pct;
    const maxAllIn1Pct = rent * 100;
    const maxPurchase1Pct = Math.max(0, maxAllIn1Pct - rehabUsed);

    return {
      price, rehab, includeRehab, rehabUsed, rent, basis, ratio, verdict,
      pass08: ratio !== null && ratio >= 0.008,
      pass10: ratio !== null && ratio >= 0.01,
      pass20: ratio !== null && ratio >= 0.02,
      minRent1Pct, rentGap, maxAllIn1Pct, maxPurchase1Pct
    };
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { computeOnePercent };
  }
  if (typeof document === "undefined") return;

  const PRESETS = {
    pass: { price: 240000, rehab: 15000, includeRehab: true, rent: 2600 },
    borderline: { price: 325000, rehab: 10000, includeRehab: true, rent: 2850 },
    fail: { price: 540000, rehab: 20000, includeRehab: true, rent: 3400 },
  };
  const $ = (id) => document.getElementById(id);
  const usd = (n) => (n < 0 ? "-" : "") + "$" + Math.round(Math.abs(n)).toLocaleString("en-US");

  function render() {
    const s = computeOnePercent({
      price: $("price").value,
      rehab: $("rehab").value,
      includeRehab: $("includeRehab").checked,
      rent: $("rent").value,
    });

    const vb = $("verdictBar");
    vb.className = "verdict-bar";
    if (s.verdict === "na") {
      vb.classList.add("verdict-mod");
      $("verdictTitle").textContent = "ENTER A PURCHASE PRICE";
      $("verdictSub").textContent = "Add a positive price to compute the Rent-to-Price Ratio.";
    } else if (s.verdict === "pass") {
      vb.classList.add("verdict-strong");
      $("verdictTitle").textContent = "PASSES 1% RULE (" + (s.ratio * 100).toFixed(2) + "%)";
      $("verdictSub").textContent = "Clears the 1.0% screen — proceed to full Cash Flow & DSCR underwriting.";
    } else if (s.verdict === "borderline") {
      vb.classList.add("verdict-mod");
      $("verdictTitle").textContent = "BORDERLINE (" + (s.ratio * 100).toFixed(2) + "%)";
      $("verdictSub").textContent = "Between 0.80% and 0.99% — may still cash flow with low taxes or strong financing.";
    } else {
      vb.classList.add("verdict-pass");
      $("verdictTitle").textContent = "FAILS 1% RULE (" + (s.ratio * 100).toFixed(2) + "%)";
      $("verdictSub").textContent = "Below 0.80% — negotiate price down to " + usd(s.maxPurchase1Pct) + " or verify full cash flow.";
    }

    $("kpiRatio").textContent = s.ratio !== null ? (s.ratio * 100).toFixed(2) + "%" : "N/A";
    $("kpiBasis").textContent = "Basis: " + usd(s.basis);
    $("kpiMinRent").textContent = usd(s.minRent1Pct) + "/mo";
    $("kpiRentGap").textContent = s.rentGap >= 0 ? usd(s.rentGap) + "/mo above 1%" : usd(-s.rentGap) + "/mo short of 1%";
    $("kpiMaxPrice").textContent = usd(s.maxPurchase1Pct);
    $("kpiMaxAllIn").textContent = "All-in cap: " + usd(s.maxAllIn1Pct);

    const setTier = (id, txtId, pass, needPct) => {
      const el = $(id);
      el.className = "tier " + (s.ratio === null ? "" : (pass ? "on-strong" : "on-pass"));
      $(txtId).textContent = s.ratio === null ? "—" : (pass ? "PASS (≥ " + needPct + "%)" : "FAIL (< " + needPct + "%)");
    };
    setTier("tier08", "tier08Txt", s.pass08, "0.8");
    setTier("tier10", "tier10Txt", s.pass10, "1.0");
    setTier("tier20", "tier20Txt", s.pass20, "2.0");

    $("tPrice").textContent = usd(s.price);
    $("tRehab").textContent = usd(s.rehabUsed);
    $("tBasis").textContent = usd(s.basis);
    $("tRent").textContent = usd(s.rent);
    $("tMaxAllIn").textContent = usd(s.maxAllIn1Pct);
    $("tMaxPrice").textContent = usd(s.maxPurchase1Pct);
  }

  for (const id of ["price", "rehab", "rent"]) $(id).addEventListener("input", render);
  $("includeRehab").addEventListener("change", render);
  document.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".preset-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const p = PRESETS[btn.dataset.preset];
      if (!p) return;
      $("price").value = p.price;
      $("rehab").value = p.rehab;
      $("includeRehab").checked = p.includeRehab;
      $("rent").value = p.rent;
      render();
    });
  });
  render();
})(typeof globalThis !== "undefined" ? globalThis : this);
