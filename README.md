# Rental Property Deal Analyzer — Free Open-Source Calculators & Underwriting Formulas

[![License: MIT](https://img.shields.io/badge/License-MIT-14b8a6.svg)](./LICENSE)
[![Live Web Calculators](https://img.shields.io/badge/Live%20Calculators-6%20Free%20Tools-0b1c2c.svg)](https://rental-cashflow-analyzer.vercel.app/)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0-16a34a.svg)](./formulas/underwriting.js)

Open-source real estate investment underwriting formulas and **6 free, 100% client-side web calculators** for analyzing single-family, duplex, multifamily, DSCR, and BRRRR rental properties.

No sign-ups, no paywalls, zero external dependencies—just clean, auditable underwriting math.

---

## Live Free Web Calculators

| Calculator | Key Metrics Computed | Live URL |
|---|---|---|
| **Cash Flow, Cap Rate & DSCR Analyzer** | Monthly Cash Flow, NOI, Cap Rate, Cash-on-Cash, DSCR, Stress Tests, 10-Year Wealth | [Open Cash Flow Calculator](https://rental-cashflow-analyzer.vercel.app/) |
| **BRRRR Calculator** | All-In Cost, ARV Refinance Proceeds, Cash Left in Deal, Infinite Return Detection | [Open BRRRR Calculator](https://rental-cashflow-analyzer.vercel.app/brrrr-calculator/) |
| **DSCR Loan Calculator** | Rent / PITIA Ratio, Exact Inverse Max Loan Amount & Min Rent for 1.25x DSCR | [Open DSCR Calculator](https://rental-cashflow-analyzer.vercel.app/dscr-calculator/) |
| **Cap Rate & NOI Calculator** | GPI, EGI, Operating Expense Ratio, NOI, Cap Rate, GRM, Max Offer @ Target Cap | [Open Cap Rate Calculator](https://rental-cashflow-analyzer.vercel.app/cap-rate-calculator/) |
| **Cash-on-Cash Return Calculator** | Total Cash Invested, Monthly P&I, Annual Cash Flow, Payback Period, S&P 500 / HYSA Benchmark | [Open Cash-on-Cash Calculator](https://rental-cashflow-analyzer.vercel.app/cash-on-cash-calculator/) |
| **1% Rule Calculator** | Rent-to-Price Ratio, 0.8% / 1.0% / 2.0% Checks, Min Rent Needed, Max Offer Net of Rehab | [Open 1% Rule Calculator](https://rental-cashflow-analyzer.vercel.app/1-percent-rule-calculator/) |

---

## Core Real Estate Underwriting Formulas

### 1. Net Operating Income (NOI) & Cap Rate
- **Gross Potential Income (GPI):** `(Monthly Rent + Other Monthly Income) × 12`
- **Effective Gross Income (EGI):** `GPI × (1 - Vacancy Rate)`
- **Net Operating Income (NOI):** `EGI - Annual Operating Expenses` *(excludes mortgage debt service)*
- **Cap Rate:** `NOI / Purchase Price`
- **Max Purchase Price for Target Cap Rate:** `NOI / Target Cap Rate`
- **Gross Rent Multiplier (GRM):** `Purchase Price / Annual GPI`

### 2. Monthly Mortgage Payment (Fixed-Rate P&I)
```
P&I = L × [ r(1 + r)^n ] / [ (1 + r)^n - 1 ]
```
where `L` = loan principal, `r` = `(Annual Interest Rate / 100) / 12`, and `n` = `Loan Term Years × 12`. When `r = 0`, `P&I = L / n`.

### 3. Cash-on-Cash Return & Payback Period
- **Total Cash Invested:** `Down Payment + Closing Costs + Initial Rehab`
- **Annual Pre-Tax Cash Flow:** `(Monthly EGI - Monthly Operating Expenses - Monthly P&I) × 12`
- **Cash-on-Cash Return:** `Annual Pre-Tax Cash Flow / Total Cash Invested`
- **Cash Payback Period (Years):** `Total Cash Invested / Annual Pre-Tax Cash Flow`

### 4. DSCR (Debt Service Coverage Ratio) & Inverse Loan Solver
- **PITIA:** `Monthly P&I + Monthly Property Taxes + Monthly Insurance + Monthly HOA`
- **DSCR:** `Gross Monthly Rent / Monthly PITIA`
- **Max Allowed P&I for Target DSCR (e.g. 1.25x):** `(Monthly Rent / Target DSCR) - Taxes - Insurance - HOA`
- **Max Loan Amount:** Inverse PMT applied to `Max Allowed P&I`.

### 5. BRRRR (Buy, Rehab, Rent, Refinance, Repeat)
- **Total Project Cost:** `Purchase Price + Rehab + Acquisition/Holding Costs`
- **New Refinance Loan:** `ARV × Refinance LTV %`
- **Cash Left in Deal:** `max(0, Total Project Cost - (New Loan - Refi Closing Costs))`
- **Infinite Return:** Occurs when `Cash Left in Deal = $0` and `Annual Cash Flow > $0`.

### 6. The 1% Rule (Quick Deal Screen)
- **All-In Basis:** `Purchase Price + Rehab` *(optional toggle)*
- **Rent-to-Price Ratio:** `Expected Monthly Rent / All-In Basis`
- **Max Purchase Price @ 1%:** `(Expected Monthly Rent × 100) - Rehab`

---

## Reusable Code Examples

### JavaScript (Node.js)

```bash
node formulas/test.js
```

```js
const { noiAndCapRate, cashFlowAndCashOnCash, dscrAnalysis } = require("./formulas/underwriting");

const cap = noiAndCapRate({
  price: 320000,
  rent: 2800,
  otherIncome: 100,
  vacancy: 5,
  tax: 3840,
  insurance: 1560,
  maintCapex: 280,
  mgmtPct: 8,
  hoaUtil: 120,
  targetCap: 7.0,
});

console.log({
  noi: Math.round(cap.noi),
  capRate: (cap.capRate * 100).toFixed(2) + "%",
  maxOfferAt7Cap: Math.round(cap.maxPriceForTargetCap),
});

const dscr = dscrAnalysis({
  rent: 2800,
  loan: 240000,
  rate: 7.25,
  term: 30,
  annualTax: 3600,
  annualInsurance: 1440,
  targetDSCR: 1.25,
});

console.log({
  dscr: dscr.dscr.toFixed(2) + "x",
  maxLoanAt125: Math.round(dscr.maxLoanForTargetDSCR),
});
```

### Python

```python
def monthly_pi(loan: float, annual_rate_pct: float, years: int = 30) -> float:
    if loan <= 0 or years <= 0:
        return 0.0
    n = years * 12
    r = (annual_rate_pct / 100.0) / 12.0
    if r <= 0:
        return loan / n
    f = (1 + r) ** n
    return loan * (r * f) / (f - 1)

def quick_underwrite(price: float, down_pct: float, closing_rehab: float,
                     rate: float, monthly_rent: float, monthly_opex: float, vacancy_pct: float = 5.0):
    down = price * (down_pct / 100.0)
    loan = max(0.0, price - down)
    cash_invested = down + closing_rehab
    pi = monthly_pi(loan, rate, 30)
    egi_mo = monthly_rent * (1 - vacancy_pct / 100.0)
    noi_yr = (egi_mo - monthly_opex) * 12
    cf_yr = (egi_mo - monthly_opex - pi) * 12
    return {
        "noi": round(noi_yr, 2),
        "cap_rate_pct": round((noi_yr / price) * 100, 2) if price > 0 else None,
        "annual_cash_flow": round(cf_yr, 2),
        "cash_on_cash_pct": round((cf_yr / cash_invested) * 100, 2) if cash_invested > 0 else None,
    }

print(quick_underwrite(275000, 20, 15500, 6.75, 2650, 820))
```

---

## Repository Structure

```text
.
├── LICENSE
├── README.md
├── package.json
├── formulas/
│   ├── underwriting.js      # Pure JS module (NOI, Cap Rate, PMT, DSCR, BRRRR, CoC, 1% Rule)
│   └── test.js              # Automated unit & edge-case tests (0 failures, 0 NaN)
└── calculators/             # Static MIT-licensed HTML/CSS/JS source of all 6 web calculators
    ├── index.html           # Cash Flow, Cap Rate & DSCR Calculator
    ├── brrrr-calculator/
    ├── dscr-calculator/
    ├── cap-rate-calculator/
    ├── cash-on-cash-calculator/
    └── 1-percent-rule-calculator/
```

---

## Ready-to-Use Excel & Google Sheets Spreadsheets

Prefer working in Excel or Google Sheets with saved deals, multi-year pro formas, and lender-ready PDF summaries?

- **Free Quick Deal Screener ($0+ Pay What You Want):** Fast 1-tab screening spreadsheet for quick Cash Flow, Cap Rate, Cash-on-Cash, and 1% Rule checks — [Download Free on Gumroad](https://rodriguespark283.gumroad.com/l/rental-deal-quick-screener-free)
- **Rental Property Deal Analyzer Pro ($19 One-Time):** Full 8-tab Excel & Google Sheets workbook (3,450+ live verified formulas) including 10-Year Pro Forma, 360-Month Amortization Schedule, BRRRR Refinance Model, Rate & Vacancy Stress-Test Matrices, 5-Property Comparison Dashboard, and a 12-page Underwriting Guide — [Get the Pro Model on Gumroad](https://rodriguespark283.gumroad.com/l/rental-property-deal-analyzer-pro)

---

## Disclaimer

This repository and its calculators are provided strictly for **educational and financial modeling purposes**. Real estate returns depend on local market conditions, tax laws, lender guidelines, and property-specific risks. Nothing here constitutes personalized financial, investment, lending, legal, or tax advice.

## License

MIT License — see [LICENSE](./LICENSE).
