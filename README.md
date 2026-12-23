# Sistem Informasi Akuntansi: General Ledger, Trial Balance & Financial Statements

![accounting-ledger-neraca-si preview](assets/preview.png)


A self-contained double-entry Accounting Information System (SIA) web application covering Journal Entry posting, General Ledger (`Buku Besar`) running balances, Trial Balance (`Neraca Saldo`) verification, Income Statement (`Laba Rugi`), Balance Sheet (`Neraca`), and Chart of Accounts (`COA 1xxx–5xxx`).

**Live Demo:** [https://e6nola.github.io/accounting-ledger-neraca-si/](https://e6nola.github.io/accounting-ledger-neraca-si/)

## Information Systems Domain Context
In an Accounting Information System (Sistem Informasi Akuntansi), every business event is recorded as a balanced double-entry journal (`Debit = Credit`) mapped to a structured Chart of Accounts (`1xxx` Assets, `2xxx` Liabilities, `3xxx` Equity, `4xxx` Revenue, `5xxx` Expenses). This application demonstrates real-time financial statement compilation directly from the journal register without server dependencies.

## Architecture & Key Features
- **Double-Entry Journal Composer**: Validates distinct Debit/Credit accounts and positive IDR amounts with quick transaction presets, inline validation, undo support after deletion, and `localStorage` persistence with one-click **Reset Demo**.
- **Swiss Broadsheet Summary & Proportional Composition Tape**: Live monumental Asset figure with balance status strip, unboxed Liability/Equity/Net Income metrics, and proportional composition bars for Balance Sheet and Income Statement structure.
- **Six Folio Modules**: Circular folio switcher covering `Jurnal Umum` (searchable register), `Buku Besar` (filterable running balances by COA account), `Neraca Saldo` (live balanced verification), `Laporan Laba Rugi`, `Neraca Posisi Keuangan`, and `Bagan Akun Standar`.
- **Tri-Band Verification & Export**: Sticky accounting equation verification slab (`Aset = Kewajiban + Ekuitas + Laba Berjalan`), printable A4 financial report layout (`@media print`), and RFC-compliant CSV export.

## Local Usage
Serve `index.html` via any static HTTP server:
```bash
python -m http.server 8080
```

## Author
**Muhammad Sultan Hafidz Herawan**  
S1 Sistem Informasi · Fakultas Teknologi Cerdas (FTC) · Universitas Dian Nuswantoro (UDINUS)
