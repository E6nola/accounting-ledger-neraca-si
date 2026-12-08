# Sistem Informasi Akuntansi: General Ledger, Trial Balance & Financial Statements

A self-contained double-entry Accounting Information System (SIA) web application covering Journal Entry posting, General Ledger (`Buku Besar`) running balances, Trial Balance (`Neraca Saldo`) verification, Income Statement (`Laba Rugi`), and Balance Sheet (`Neraca`).

**Live Demo:** [https://e6nola.github.io/accounting-ledger-neraca-si/](https://e6nola.github.io/accounting-ledger-neraca-si/)

## Information Systems Domain Context
In an Accounting Information System (Sistem Informasi Akuntansi), every business event is recorded as a balanced double-entry journal (`Debit = Credit`) mapped to a structured Chart of Accounts (`1xxx` Assets, `2xxx` Liabilities, `3xxx` Equity, `4xxx` Revenue, `5xxx` Expenses). This application demonstrates real-time financial statement compilation directly from the journal register without server dependencies.

## Architecture & Key Features
- **Double-Entry Journal Form**: Validates non-equal Debit/Credit accounts and positive IDR amounts, persisting entries in `localStorage` with one-click **Reset Demo**.
- **General Ledger (`Buku Besar`)**: Filterable by any COA account with chronological Debit/Credit mutations and running balances aligned to each account's normal balance.
- **Trial Balance & Financial Statements**: Live `BALANCED` verification pill (`Total Debit = Total Credit`), automatic Income Statement (`Laba Rugi`), and Balance Sheet (`Aset = Kewajiban + Ekuitas + Laba Berjalan`).
- **SVG Analytics, Print & Export**: Inline SVG Revenue vs Expense bar chart, printable report view (`@media print` + `window.print()`), and CSV export.

## Local Usage
Open `index.html` via any static HTTP server:
```bash
python -m http.server 8080
```

## Author
**Muhammad Sultan Hafidz Herawan (E6nola)**
