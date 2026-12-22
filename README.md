# TaxWise — Income Tax Calculator

**Old vs new regime, seedha hisaab.** A premium, mobile-first income tax calculator for India (FY 2025–26 / AY 2026–27), built with plain HTML, CSS and vanilla JavaScript.

🔗 **Live:** https://siddhesh3586.github.io/income-tax-calculator/

## Features

- **Old vs new regime comparison** — yearly tax, monthly TDS estimate, take-home and effective rate for both regimes, with a clear winner banner and savings amount
- **FY 2025–26 slabs** — new-regime slabs (₹4L basic exemption), old-regime slabs with senior / super-senior basic exemption
- **87A rebate + marginal relief** — ₹60,000 rebate up to ₹12L taxable (new), ₹12,500 up to ₹5L (old), and marginal relief just above ₹12L
- **Deductions with caps** — standard deduction (₹75k new / ₹50k old), 80C (₹1.5L cap), NPS 80CCD(1B) (₹50k), 80D (₹25k/₹50k), HRA, home-loan interest (₹2L cap), other deductions
- **Break-even insight** — exactly how much extra deduction the old regime needs to beat the new one
- **Slab-by-slab breakdown** table with rebate, surcharge (₹50L+) and 4% cess lines
- **Presets** — Fresher ₹6L, Mid-level ₹12L, Senior dev ₹24L, High earner ₹45L, Deduction-heavy ₹18L
- **Saved scenarios** in localStorage (compare offer A vs B), copyable summary, inputs auto-saved
- Hinglish copy, Indian number formatting (₹12,00,000), accessible, reduced-motion friendly

## Honest labelling

This is an **estimate**, not financial advice. Capital gains / special-rate income, PF and professional tax are not included. Confirm before filing.

## Tech

HTML · CSS · Vanilla JS · localStorage · No backend, no tracking — all data stays in the browser. Tax computation is unit-tested (rebate, marginal relief, caps, presets).
