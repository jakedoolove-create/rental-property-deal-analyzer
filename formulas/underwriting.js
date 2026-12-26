/**
 * Rental Property Deal Analyzer — Open-Source Underwriting Formulas (MIT)
 * Pure, zero-dependency real estate investment math for buy-and-hold, DSCR, and BRRRR deals.
 * Live web calculators: https://rental-cashflow-analyzer.vercel.app/
 */

"use strict";

function pos(v) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function clampPct(v) {
  return Math.min(100, pos(v));
}

/**
 * Standard fixed-rate monthly Principal & Interest (P&I) mortgage payment.
 * Handles 0% interest rate and 0 loan/term cleanly without NaN.
 */
function pmt(loan, annualRatePct, years) {
  const L = pos(loan);
  const Y = pos(years);
  if (L <= 0 || Y <= 0) return 0;
  const n = Y * 12;
  const r = (pos(annualRatePct) / 100) / 12;
  if (r <= 0) return L / n;
  const factor = Math.pow(1 + r, n);
  return (L * r * factor) / (factor - 1);
}

/**
 * Inverse PMT: maximum loan principal supported by a given monthly P&I payment.
 */
function maxLoanFromPayment(monthlyPayment, annualRatePct, years) {
  const P = pos(monthlyPayment);
  const Y = pos(years);
  if (P <= 0 || Y <= 0) return 0;
  const n = Y * 12;
  const r = (pos(annualRatePct) / 100) / 12;
  if (r <= 0) return P * n;
  const factor = Math.pow(1 + r, n);
  return (P * (factor - 1)) / (r * factor);
}

/**
 * Net Operating Income (NOI), Cap Rate, Operating Expense Ratio, GRM,
 * and inverse Max Purchase Price for a Target Cap Rate.
 */
function noiAndCapRate(inp = {}) {
  const price = pos(inp.price);
  const rent = pos(inp.rent);
  const otherIncome = pos(inp.otherIncome);
  const vacancy = clampPct(inp.vacancy);
  const tax = pos(inp.tax);
  const insurance = pos(inp.insurance);
  const maintCapex = pos(inp.maintCapex);
  const mgmtPct = clampPct(inp.mgmtPct);
  const hoaUtil = pos(inp.hoaUtil);
  const targetCap = clampPct(inp.targetCap ?? 7.0);

  const gpi = (rent + otherIncome) * 12;
  const vacancyLoss = gpi * (vacancy / 100);
  const egi = gpi - vacancyLoss;
  const mgmtAnnual = egi * (mgmtPct / 100);
  const opex = tax + insurance + maintCapex * 12 + mgmtAnnual + hoaUtil * 12;
  const expenseRatio = egi > 0 ? opex / egi : 0;
  const noi = egi - opex;
  const capRate = price > 0 ? noi / price : null;
  const grm = gpi > 0 && price > 0 ? price / gpi : null;
  const maxPriceForTargetCap = targetCap > 0 && noi > 0 ? noi / (targetCap / 100) : 0;

  return { gpi, vacancyLoss, egi, opex, expenseRatio, noi, capRate, grm, maxPriceForTargetCap };
}

/**
 * Monthly & Annual Cash Flow, Total Cash Invested, Cash-on-Cash Return, and Payback Period.
 */
function cashFlowAndCashOnCash(inp = {}) {
  const price = pos(inp.price);
  const downPct = clampPct(inp.downPct ?? 20);
  const closing = pos(inp.closing);
  const rehab = pos(inp.rehab);
  const rate = pos(inp.rate);
  const term = pos(inp.term ?? 30);
  const rent = pos(inp.rent);
  const vacancy = clampPct(inp.vacancy);
  const opexMo = pos(inp.opexMo);

  const downPayment = price * (downPct / 100);
  const loan = Math.max(0, price - downPayment);
  const totalCashInvested = downPayment + closing + rehab;
  const monthlyPI = pmt(loan, rate, term);
  const egiMo = rent * (1 - vacancy / 100);
  const noiMo = egiMo - opexMo;
  const monthlyCashFlow = noiMo - monthlyPI;
  const annualCashFlow = monthlyCashFlow * 12;
  const cashOnCash = totalCashInvested > 0 ? annualCashFlow / totalCashInvested : null;
  const paybackYears = totalCashInvested > 0 && annualCashFlow > 0 ? totalCashInvested / annualCashFlow : null;

  return {
    downPayment,
    loan,
    totalCashInvested,
    monthlyPI,
    egiMo,
    noiMo,
    monthlyCashFlow,
    annualCashFlow,
    cashOnCash,
    paybackYears,
  };
}

/**
 * DSCR (Debt Service Coverage Ratio = Rent / PITIA), plus exact inverse
 * Max Loan Amount and Minimum Monthly Rent for a Target DSCR (default 1.25x).
 */
function dscrAnalysis(inp = {}) {
  const rent = pos(inp.rent);
  const loan = pos(inp.loan);
  const rate = pos(inp.rate);
  const term = pos(inp.term ?? 30);
  const taxMo = pos(inp.annualTax) / 12;
  const insMo = pos(inp.annualInsurance) / 12;
  const hoaMo = pos(inp.monthlyHOA);
  const targetDSCR = pos(inp.targetDSCR ?? 1.25) || 1.25;

  const monthlyPI = pmt(loan, rate, term);
  const pitia = monthlyPI + taxMo + insMo + hoaMo;
  const dscr = pitia > 0 ? rent / pitia : null;

  const maxAllowedPITIA = rent / targetDSCR;
  const maxAllowedPI = Math.max(0, maxAllowedPITIA - taxMo - insMo - hoaMo);
  const maxLoanForTargetDSCR = maxLoanFromPayment(maxAllowedPI, rate, term);
  const minRentForTargetDSCR = pitia * targetDSCR;

  return { monthlyPI, pitia, dscr, maxAllowedPI, maxLoanForTargetDSCR, minRentForTargetDSCR };
}

/**
 * BRRRR (Buy, Rehab, Rent, Refinance, Repeat) cash-out refinance analysis.
 */
function brrrrAnalysis(inp = {}) {
  const purchasePrice = pos(inp.purchasePrice);
  const rehab = pos(inp.rehab);
  const closingAndHolding = pos(inp.closingAndHolding);
  const arv = pos(inp.arv);
  const refiLtvPct = clampPct(inp.refiLtvPct ?? 75);
  const refiClosing = pos(inp.refiClosing);
  const refiRate = pos(inp.refiRate);
  const refiTerm = pos(inp.refiTerm ?? 30);
  const rent = pos(inp.rent);
  const opexMo = pos(inp.opexMo);

  const totalProjectCost = purchasePrice + rehab + closingAndHolding;
  const newLoan = arv * (refiLtvPct / 100);
  const netRefiProceeds = Math.max(0, newLoan - refiClosing);
  const cashLeftInDeal = Math.max(0, totalProjectCost - netRefiProceeds);
  const cashPulledOut = Math.max(0, netRefiProceeds - totalProjectCost);
  const equityAtRefi = arv - newLoan;

  const monthlyPI = pmt(newLoan, refiRate, refiTerm);
  const monthlyCashFlow = rent - opexMo - monthlyPI;
  const annualCashFlow = monthlyCashFlow * 12;
  const infiniteReturn = cashLeftInDeal === 0 && annualCashFlow > 0;
  const postRefiCoC = cashLeftInDeal > 0 ? annualCashFlow / cashLeftInDeal : null;

  return {
    totalProjectCost,
    newLoan,
    netRefiProceeds,
    cashLeftInDeal,
    cashPulledOut,
    equityAtRefi,
    monthlyPI,
    monthlyCashFlow,
    annualCashFlow,
    infiniteReturn,
    postRefiCoC,
  };
}

/**
 * 1% Rule (plus 0.8% and 2% Rule) quick deal screening.
 */
function onePercentRule(inp = {}) {
  const price = pos(inp.price);
  const rehab = pos(inp.rehab);
  const includeRehab = inp.includeRehab !== false;
  const rent = pos(inp.rent);

  const basis = price + (includeRehab ? rehab : 0);
  const ratio = basis > 0 ? rent / basis : null;
  const verdict = ratio === null ? "na" : ratio >= 0.01 ? "pass" : ratio >= 0.008 ? "borderline" : "fail";
  const minRent1Pct = basis * 0.01;
  const maxAllIn1Pct = rent * 100;
  const maxPurchase1Pct = Math.max(0, maxAllIn1Pct - (includeRehab ? rehab : 0));

  return {
    basis,
    ratio,
    verdict,
    pass08: ratio !== null && ratio >= 0.008,
    pass10: ratio !== null && ratio >= 0.01,
    pass20: ratio !== null && ratio >= 0.02,
    minRent1Pct,
    maxAllIn1Pct,
    maxPurchase1Pct,
  };
}

module.exports = {
  pmt,
  maxLoanFromPayment,
  noiAndCapRate,
  cashFlowAndCashOnCash,
  dscrAnalysis,
  brrrrAnalysis,
  onePercentRule,
};
