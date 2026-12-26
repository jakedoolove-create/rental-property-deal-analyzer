"use strict";

const assert = require("assert");
const u = require("./underwriting");

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
}

function assertFiniteNumbers(obj, label) {
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === "number") {
      assert(Number.isFinite(v), label + "." + k + " must be finite, got " + v);
    }
  }
}

test("pmt & maxLoanFromPayment inverse accuracy", () => {
  const pay = u.pmt(250000, 6.75, 30);
  assert(Math.abs(pay - 1621.50) < 0.05);
  const back = u.maxLoanFromPayment(pay, 6.75, 30);
  assert(Math.abs(back - 250000) < 0.01);

  assert.strictEqual(u.pmt(120000, 0, 10), 1000);
  assert.strictEqual(u.maxLoanFromPayment(1000, 0, 10), 120000);
  assert.strictEqual(u.pmt(0, 6.5, 30), 0);
  assert.strictEqual(u.pmt(200000, 6.5, 0), 0);
});

test("noiAndCapRate standard & edge cases", () => {
  const r = u.noiAndCapRate({
    price: 320000, rent: 2800, otherIncome: 100, vacancy: 5,
    tax: 3840, insurance: 1560, maintCapex: 280, mgmtPct: 8, hoaUtil: 120, targetCap: 7.0
  });
  assertFiniteNumbers(r, "noi");
  assert.strictEqual(r.gpi, 34800);
  assert.strictEqual(r.egi, 33060);
  assert(r.noi > 18000 && r.capRate > 0.055);
  assert(Math.abs(r.maxPriceForTargetCap - r.noi / 0.07) < 0.01);

  assertFiniteNumbers(u.noiAndCapRate({}), "noi-empty");
  assert.strictEqual(u.noiAndCapRate({ price: 0 }).capRate, null);
});

test("cashFlowAndCashOnCash standard & edge cases", () => {
  const r = u.cashFlowAndCashOnCash({
    price: 275000, downPct: 20, closing: 7500, rehab: 8000,
    rate: 6.75, term: 30, rent: 2650, vacancy: 5, opexMo: 820
  });
  assertFiniteNumbers(r, "coc");
  assert.strictEqual(r.totalCashInvested, 70500);
  assert(r.monthlyCashFlow > 0 && r.cashOnCash > 0 && r.paybackYears > 0);

  assertFiniteNumbers(u.cashFlowAndCashOnCash({}), "coc-empty");
  assertFiniteNumbers(u.cashFlowAndCashOnCash({ price: -100, rate: -5 }), "coc-neg");
});

test("dscrAnalysis & inverse maxLoanForTargetDSCR", () => {
  const r = u.dscrAnalysis({
    rent: 2800, loan: 240000, rate: 7.25, term: 30,
    annualTax: 3600, annualInsurance: 1440, monthlyHOA: 0, targetDSCR: 1.25
  });
  assertFiniteNumbers(r, "dscr");
  assert(r.dscr > 1.2);
  // Plugging maxLoanForTargetDSCR back in must yield exactly 1.25x DSCR
  const check = u.dscrAnalysis({
    rent: 2800, loan: r.maxLoanForTargetDSCR, rate: 7.25, term: 30,
    annualTax: 3600, annualInsurance: 1440, monthlyHOA: 0, targetDSCR: 1.25
  });
  assert(Math.abs(check.dscr - 1.25) < 1e-6);
  assertFiniteNumbers(u.dscrAnalysis({}), "dscr-empty");
});

test("brrrrAnalysis infinite return & normal cases", () => {
  const inf = u.brrrrAnalysis({
    purchasePrice: 140000, rehab: 40000, closingAndHolding: 10000,
    arv: 270000, refiLtvPct: 75, refiClosing: 5000,
    refiRate: 6.75, refiTerm: 30, rent: 2450, opexMo: 650
  });
  assertFiniteNumbers(inf, "brrrr-inf");
  assert.strictEqual(inf.cashLeftInDeal, 0);
  assert.strictEqual(inf.infiniteReturn, true);
  assert(inf.cashPulledOut > 0);
  assertFiniteNumbers(u.brrrrAnalysis({}), "brrrr-empty");
});

test("onePercentRule pass/borderline/fail & edge cases", () => {
  const pass = u.onePercentRule({ price: 240000, rehab: 15000, includeRehab: true, rent: 2600 });
  assert.strictEqual(pass.verdict, "pass");
  assert.strictEqual(pass.maxPurchase1Pct, 245000);

  const border = u.onePercentRule({ price: 325000, rehab: 10000, includeRehab: true, rent: 2850 });
  assert.strictEqual(border.verdict, "borderline");

  const fail = u.onePercentRule({ price: 540000, rehab: 20000, includeRehab: true, rent: 3400 });
  assert.strictEqual(fail.verdict, "fail");

  assertFiniteNumbers(u.onePercentRule({}), "1pct-empty");
});

console.log("UNDERWRITING_TESTS_PASSED=" + passed + " FAILURES=0");
