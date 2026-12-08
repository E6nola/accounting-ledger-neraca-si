/* Sistem Informasi Akuntansi: General Ledger, Trial Balance & Financial Statements */
(function () {
  "use strict";

  const STORAGE_KEY = "sia_ledger_entries_v1";

  // Chart of Accounts (1xxx - 5xxx)
  const COA = [
    { code: "1101", name: "Kas", group: "Aset", normal: "Debit" },
    { code: "1102", name: "Bank BCA Operasional", group: "Aset", normal: "Debit" },
    { code: "1103", name: "Piutang Usaha", group: "Aset", normal: "Debit" },
    { code: "1104", name: "Perlengkapan Kantor", group: "Aset", normal: "Debit" },
    { code: "1201", name: "Peralatan & Server", group: "Aset", normal: "Debit" },
    { code: "2101", name: "Utang Usaha", group: "Kewajiban", normal: "Kredit" },
    { code: "2102", name: "Utang Pajak", group: "Kewajiban", normal: "Kredit" },
    { code: "3101", name: "Modal Disetor", group: "Ekuitas", normal: "Kredit" },
    { code: "4101", name: "Pendapatan Jasa Konsultasi SI", group: "Pendapatan", normal: "Kredit" },
    { code: "4102", name: "Pendapatan Lisensi & Maintenance", group: "Pendapatan", normal: "Kredit" },
    { code: "5101", name: "Beban Gaji & Tunjangan", group: "Beban", normal: "Debit" },
    { code: "5102", name: "Beban Sewa Kantor", group: "Beban", normal: "Debit" },
    { code: "5103", name: "Beban Cloud & Internet", group: "Beban", normal: "Debit" },
    { code: "5104", name: "Beban Perlengkapan", group: "Beban", normal: "Debit" }
  ];

  const DEFAULT_ENTRIES = [
    { id: "JU-001", date: "2026-11-01", desc: "Setoran modal awal pendirian unit SI", debit: "1102", kredit: "3101", amount: 45000000 },
    { id: "JU-002", date: "2026-11-03", desc: "Pembelian server & workstation kredit", debit: "1201", kredit: "2101", amount: 18000000 },
    { id: "JU-003", date: "2026-11-05", desc: "Pembayaran sewa ruang kerja bulanan", debit: "5102", kredit: "1102", amount: 3500000 },
    { id: "JU-004", date: "2026-11-08", desc: "Pendapatan implementasi modul ERP UMKM", debit: "1102", kredit: "4101", amount: 16500000 },
    { id: "JU-005", date: "2026-11-12", desc: "Tagihan proyek audit sistem (piutang)", debit: "1103", kredit: "4101", amount: 8500000 },
    { id: "JU-006", date: "2026-11-15", desc: "Langganan cloud hosting & bandwidth", debit: "5103", kredit: "1101", amount: 1750000 },
    { id: "JU-007", date: "2026-11-20", desc: "Pembayaran gaji tim developer SI", debit: "5101", kredit: "1102", amount: 9000000 },
    { id: "JU-008", date: "2026-11-25", desc: "Pendapatan kontrak maintenance aplikasi", debit: "1101", kredit: "4102", amount: 6000000 },
    { id: "JU-009", date: "2026-11-27", desc: "Pelunasan sebagian utang server", debit: "2101", kredit: "1102", amount: 6000000 },
    { id: "JU-010", date: "2026-11-28", desc: "Transfer kas kecil dari Bank BCA", debit: "1101", kredit: "1102", amount: 3000000 }
  ];

  const coaMap = Object.fromEntries(COA.map((a) => [a.code, a]));

  function formatIDR(num) {
    const abs = Math.abs(Math.round(num));
    const formatted = new Intl.NumberFormat("id-ID").format(abs);
    return num < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function loadEntries() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (_) {
      // Fallback to default demo entries
    }
    return DEFAULT_ENTRIES.map((e) => ({ ...e }));
  }

  function saveEntries(entries) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch (_) {
      // Ignore storage quota errors
    }
  }

  let entries = loadEntries();

  // Compute Ledger, Trial Balance, Income Statement, Balance Sheet
  function computeAccountingModel(journalList) {
    const ledgers = {};
    for (const acc of COA) {
      ledgers[acc.code] = {
        ...acc,
        totalDebit: 0,
        totalCredit: 0,
        endingBalance: 0,
        lines: []
      };
    }

    const sorted = [...journalList].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));

    for (const tx of sorted) {
      const dAcc = ledgers[tx.debit];
      const kAcc = ledgers[tx.kredit];
      if (!dAcc || !kAcc) continue;
      const amt = Number(tx.amount) || 0;

      dAcc.totalDebit += amt;
      const dSign = dAcc.normal === "Debit" ? 1 : -1;
      dAcc.endingBalance += amt * dSign;
      dAcc.lines.push({
        id: tx.id,
        date: tx.date,
        desc: tx.desc,
        debit: amt,
        credit: 0,
        runningBalance: dAcc.endingBalance
      });

      kAcc.totalCredit += amt;
      const kSign = kAcc.normal === "Kredit" ? 1 : -1;
      kAcc.endingBalance += amt * kSign;
      kAcc.lines.push({
        id: tx.id,
        date: tx.date,
        desc: tx.desc,
        debit: 0,
        credit: amt,
        runningBalance: kAcc.endingBalance
      });
    }

    // Trial balance columns (net balance placed on normal side, or opposite if negative)
    let tbTotalDebit = 0;
    let tbTotalCredit = 0;
    const trialRows = [];
    for (const acc of COA) {
      const l = ledgers[acc.code];
      if (l.totalDebit === 0 && l.totalCredit === 0) continue;
      let tbDebit = 0;
      let tbCredit = 0;
      if (l.normal === "Debit") {
        if (l.endingBalance >= 0) tbDebit = l.endingBalance;
        else tbCredit = Math.abs(l.endingBalance);
      } else {
        if (l.endingBalance >= 0) tbCredit = l.endingBalance;
        else tbDebit = Math.abs(l.endingBalance);
      }
      tbTotalDebit += tbDebit;
      tbTotalCredit += tbCredit;
      trialRows.push({ ...l, tbDebit, tbCredit });
    }

    const revenues = COA.filter((a) => a.group === "Pendapatan").map((a) => ledgers[a.code]);
    const expenses = COA.filter((a) => a.group === "Beban").map((a) => ledgers[a.code]);
    const totalRevenue = revenues.reduce((s, a) => s + a.endingBalance, 0);
    const totalExpense = expenses.reduce((s, a) => s + a.endingBalance, 0);
    const netIncome = totalRevenue - totalExpense;

    const assets = COA.filter((a) => a.group === "Aset").map((a) => ledgers[a.code]);
    const liabilities = COA.filter((a) => a.group === "Kewajiban").map((a) => ledgers[a.code]);
    const equities = COA.filter((a) => a.group === "Ekuitas").map((a) => ledgers[a.code]);

    const totalAssets = assets.reduce((s, a) => s + a.endingBalance, 0);
    const totalLiabilities = liabilities.reduce((s, a) => s + a.endingBalance, 0);
    const baseEquity = equities.reduce((s, a) => s + a.endingBalance, 0);
    const totalEquityWithIncome = baseEquity + netIncome;
    const totalLiabAndEquity = totalLiabilities + totalEquityWithIncome;

    return {
      sorted,
      ledgers,
      trialRows,
      tbTotalDebit,
      tbTotalCredit,
      isTrialBalanced: Math.abs(tbTotalDebit - tbTotalCredit) < 0.01,
      revenues,
      expenses,
      totalRevenue,
      totalExpense,
      netIncome,
      assets,
      liabilities,
      equities,
      totalAssets,
      totalLiabilities,
      baseEquity,
      totalLiabAndEquity,
      isSheetBalanced: Math.abs(totalAssets - totalLiabAndEquity) < 0.01
    };
  }

  // DOM References
  const els = {
    kpiRevenue: document.getElementById("kpi-revenue"),
    kpiExpense: document.getElementById("kpi-expense"),
    kpiNetIncome: document.getElementById("kpi-net-income"),
    kpiTxCount: document.getElementById("kpi-tx-count"),
    kpiMargin: document.getElementById("kpi-margin"),
    kpiBalancePill: document.getElementById("kpi-balance-pill"),
    kpiBalanceTotals: document.getElementById("kpi-balance-totals"),
    form: document.getElementById("journal-form"),
    jDate: document.getElementById("j-tanggal"),
    jDesc: document.getElementById("j-keterangan"),
    jDebit: document.getElementById("j-debit"),
    jCredit: document.getElementById("j-kredit"),
    jAmount: document.getElementById("j-nominal"),
    formErr: document.getElementById("form-error"),
    previewNominal: document.getElementById("preview-nominal"),
    formBalanceBadge: document.getElementById("form-balance-badge"),
    journalTbody: document.getElementById("journal-tbody"),
    revExpChart: document.getElementById("rev-exp-chart"),
    eqBar: document.getElementById("accounting-equation-bar"),
    ledgerFilter: document.getElementById("ledger-account-filter"),
    ledgerContainer: document.getElementById("ledger-container"),
    tbVerifyPill: document.getElementById("tb-verify-pill"),
    tbTbody: document.getElementById("tb-tbody"),
    tbTfoot: document.getElementById("tb-tfoot"),
    incomeBody: document.getElementById("income-statement-body"),
    balanceBody: document.getElementById("balance-sheet-body"),
    bsVerifyPill: document.getElementById("bs-verify-pill"),
    coaTbody: document.getElementById("coa-tbody"),
    printStamp: document.getElementById("print-date-stamp")
  };

  function populateAccountSelects() {
    const optionsHtml = COA.map(
      (a) => `<option value="${a.code}">${a.code} — ${escapeHtml(a.name)} (${a.group})</option>`
    ).join("");
    els.jDebit.innerHTML = optionsHtml;
    els.jCredit.innerHTML = optionsHtml;
    els.jDebit.value = "1102";
    els.jCredit.value = "4101";

    els.ledgerFilter.innerHTML =
      `<option value="ALL">Semua Akun Aktif</option>` + optionsHtml;
  }

  function renderChart(model) {
    const items = [
      { label: "Total Pendapatan (4xxx)", value: model.totalRevenue, color: "#1B6B4A" },
      { label: "Total Beban (5xxx)", value: model.totalExpense, color: "#A62B2B" },
      { label: "Laba Bersih", value: Math.max(0, model.netIncome), color: "#16587B" }
    ];
    const maxVal = Math.max(...items.map((i) => i.value), 1);
    const width = 540;
    const padL = 175;
    const padR = 120;
    const barW = width - padL - padR;
    const height = 148;

    const bars = items
      .map((it, idx) => {
        const y = 18 + idx * 42;
        const w = Math.max(4, (it.value / maxVal) * barW);
        return `<g>
          <text x="${padL - 10}" y="${y + 18}" text-anchor="end" font-size="12" fill="#12263A" font-family="Inter, sans-serif">${escapeHtml(it.label)}</text>
          <rect x="${padL}" y="${y + 3}" width="${w.toFixed(1)}" height="22" rx="4" fill="${it.color}" />
          <text x="${padL + w + 8}" y="${y + 18}" font-size="12" font-weight="700" fill="#12263A" font-family="monospace">${escapeHtml(formatIDR(it.value))}</text>
        </g>`;
      })
      .join("");

    els.revExpChart.innerHTML = `<svg viewBox="0 0 ${width} ${height}" width="100%" style="max-width: ${width}px; height: auto;" role="img" aria-label="Grafik Pendapatan vs Beban">${bars}</svg>`;

    els.eqBar.innerHTML = `
      <span><strong>Persamaan Dasar Akuntansi:</strong></span>
      <span>Aset: <strong>${formatIDR(model.totalAssets)}</strong></span>
      <span>=</span>
      <span>Kewajiban (${formatIDR(model.totalLiabilities)}) + Ekuitas &amp; Laba (${formatIDR(model.baseEquity + model.netIncome)})</span>
    `;
  }

  function renderLedger(model) {
    const filterCode = els.ledgerFilter.value || "ALL";
    const activeCodes =
      filterCode === "ALL"
        ? COA.filter((a) => model.ledgers[a.code].lines.length > 0).map((a) => a.code)
        : [filterCode];

    if (activeCodes.length === 0) {
      els.ledgerContainer.innerHTML = `<p class="muted-text">Belum ada mutasi pada akun terpilih.</p>`;
      return;
    }

    els.ledgerContainer.innerHTML = activeCodes
      .map((code) => {
        const acc = model.ledgers[code];
        const rowsHtml =
          acc.lines.length === 0
            ? `<tr><td colspan="6" class="muted-text">Belum ada transaksi untuk akun ${escapeHtml(acc.code)}.</td></tr>`
            : acc.lines
                .map(
                  (ln) => `<tr>
                    <td><code>${escapeHtml(ln.id)}</code></td>
                    <td>${escapeHtml(ln.date)}</td>
                    <td>${escapeHtml(ln.desc)}</td>
                    <td class="num-cell">${ln.debit ? formatIDR(ln.debit) : "-"}</td>
                    <td class="num-cell">${ln.credit ? formatIDR(ln.credit) : "-"}</td>
                    <td class="num-cell"><strong>${formatIDR(ln.runningBalance)}</strong></td>
                  </tr>`
                )
                .join("");

        return `<div class="ledger-card">
          <div class="ledger-card-head">
            <span class="ledger-title">${escapeHtml(acc.code)} — ${escapeHtml(acc.name)}</span>
            <span class="status-pill status-ok">Saldo Normal: ${escapeHtml(acc.normal)} &bull; Akhir: ${formatIDR(acc.endingBalance)}</span>
          </div>
          <div class="table-scroll" style="border:0;border-radius:0;">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Ref</th>
                  <th>Tanggal</th>
                  <th>Keterangan</th>
                  <th class="text-right">Debit</th>
                  <th class="text-right">Kredit</th>
                  <th class="text-right">Saldo Berjalan</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        </div>`;
      })
      .join("");
  }

  function renderStatements(model) {
    // Trial Balance
    els.tbVerifyPill.className = `status-pill ${model.isTrialBalanced ? "status-ok" : "status-err"}`;
    els.tbVerifyPill.textContent = model.isTrialBalanced
      ? `BALANCED: ${formatIDR(model.tbTotalDebit)}`
      : "TIDAK SEIMBANG";

    els.tbTbody.innerHTML = model.trialRows
      .map(
        (r) => `<tr>
          <td><code>${escapeHtml(r.code)}</code></td>
          <td>${escapeHtml(r.name)}</td>
          <td>${escapeHtml(r.group)}</td>
          <td class="num-cell">${r.tbDebit ? formatIDR(r.tbDebit) : "-"}</td>
          <td class="num-cell">${r.tbCredit ? formatIDR(r.tbCredit) : "-"}</td>
        </tr>`
      )
      .join("");

    els.tbTfoot.innerHTML = `<tr>
      <td colspan="3">TOTAL NERACA SALDO</td>
      <td class="num-cell">${formatIDR(model.tbTotalDebit)}</td>
      <td class="num-cell">${formatIDR(model.tbTotalCredit)}</td>
    </tr>`;

    // Income Statement
    const revLines = model.revenues
      .filter((a) => a.endingBalance !== 0)
      .map((a) => `<div class="stmt-line"><span>${escapeHtml(a.code)} ${escapeHtml(a.name)}</span><span class="amt">${formatIDR(a.endingBalance)}</span></div>`)
      .join("");
    const expLines = model.expenses
      .filter((a) => a.endingBalance !== 0)
      .map((a) => `<div class="stmt-line"><span>${escapeHtml(a.code)} ${escapeHtml(a.name)}</span><span class="amt">${formatIDR(a.endingBalance)}</span></div>`)
      .join("");

    els.incomeBody.innerHTML = `
      <div class="stmt-group">
        <div class="stmt-group-title">Pendapatan</div>
        ${revLines || '<div class="stmt-line"><span>Belum ada pendapatan</span><span class="amt">Rp 0</span></div>'}
        <div class="stmt-line"><strong>Total Pendapatan</strong><strong class="amt">${formatIDR(model.totalRevenue)}</strong></div>
      </div>
      <div class="stmt-group">
        <div class="stmt-group-title">Beban Operasional</div>
        ${expLines || '<div class="stmt-line"><span>Belum ada beban</span><span class="amt">Rp 0</span></div>'}
        <div class="stmt-line"><strong>Total Beban</strong><strong class="amt">${formatIDR(model.totalExpense)}</strong></div>
      </div>
      <div class="stmt-total">
        <span>Laba / (Rugi) Bersih</span>
        <span class="amt">${formatIDR(model.netIncome)}</span>
      </div>
    `;

    // Balance Sheet
    const assetLines = model.assets
      .filter((a) => a.endingBalance !== 0)
      .map((a) => `<div class="stmt-line"><span>${escapeHtml(a.code)} ${escapeHtml(a.name)}</span><span class="amt">${formatIDR(a.endingBalance)}</span></div>`)
      .join("");
    const liabLines = model.liabilities
      .filter((a) => a.endingBalance !== 0)
      .map((a) => `<div class="stmt-line"><span>${escapeHtml(a.code)} ${escapeHtml(a.name)}</span><span class="amt">${formatIDR(a.endingBalance)}</span></div>`)
      .join("");
    const eqLines = model.equities
      .filter((a) => a.endingBalance !== 0)
      .map((a) => `<div class="stmt-line"><span>${escapeHtml(a.code)} ${escapeHtml(a.name)}</span><span class="amt">${formatIDR(a.endingBalance)}</span></div>`)
      .join("");

    els.bsVerifyPill.className = `status-pill ${model.isSheetBalanced ? "status-ok" : "status-err"}`;
    els.bsVerifyPill.textContent = model.isSheetBalanced ? "Aset = Kewajiban + Ekuitas" : "Selisih Neraca";

    els.balanceBody.innerHTML = `
      <div class="stmt-group">
        <div class="stmt-group-title">Aset (Aktiva)</div>
        ${assetLines}
        <div class="stmt-total"><span>Total Aset</span><span class="amt">${formatIDR(model.totalAssets)}</span></div>
      </div>
      <div class="stmt-group">
        <div class="stmt-group-title">Kewajiban &amp; Ekuitas (Pasiva)</div>
        ${liabLines}
        ${eqLines}
        <div class="stmt-line"><span>Laba Periode Berjalan</span><span class="amt">${formatIDR(model.netIncome)}</span></div>
        <div class="stmt-total"><span>Total Kewajiban + Ekuitas</span><span class="amt">${formatIDR(model.totalLiabAndEquity)}</span></div>
      </div>
    `;
  }

  function renderAll() {
    const model = computeAccountingModel(entries);

    // KPIs
    els.kpiRevenue.textContent = formatIDR(model.totalRevenue);
    els.kpiExpense.textContent = formatIDR(model.totalExpense);
    els.kpiNetIncome.textContent = formatIDR(model.netIncome);
    els.kpiTxCount.textContent = `${entries.length} entri jurnal`;
    const marginPct = model.totalRevenue > 0 ? ((model.netIncome / model.totalRevenue) * 100).toFixed(1) : "0.0";
    els.kpiMargin.textContent = `Margin bersih ${marginPct}%`;
    els.kpiBalancePill.textContent = model.isTrialBalanced ? "BALANCED" : "UNBALANCED";
    els.kpiBalanceTotals.textContent = `D ${formatIDR(model.tbTotalDebit)} = K ${formatIDR(model.tbTotalCredit)}`;

    // Journal Table
    els.journalTbody.innerHTML = [...model.sorted]
      .reverse()
      .map((tx) => {
        const dName = coaMap[tx.debit]?.name || tx.debit;
        const kName = coaMap[tx.kredit]?.name || tx.kredit;
        return `<tr>
          <td><code>${escapeHtml(tx.id)}</code></td>
          <td>${escapeHtml(tx.date)}</td>
          <td>${escapeHtml(tx.desc)}</td>
          <td><code>${escapeHtml(tx.debit)}</code> ${escapeHtml(dName)}</td>
          <td><code>${escapeHtml(tx.kredit)}</code> ${escapeHtml(kName)}</td>
          <td class="num-cell">${formatIDR(tx.amount)}</td>
          <td class="no-print text-center">
            <button type="button" class="btn-danger-text" data-del-id="${escapeHtml(tx.id)}">Hapus</button>
          </td>
        </tr>`;
      })
      .join("");

    els.journalTbody.querySelectorAll("[data-del-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-del-id");
        entries = entries.filter((e) => e.id !== id);
        saveEntries(entries);
        renderAll();
      });
    });

    // COA Table
    els.coaTbody.innerHTML = COA.map((a) => {
      const bal = model.ledgers[a.code].endingBalance;
      return `<tr>
        <td><code>${escapeHtml(a.code)}</code></td>
        <td>${escapeHtml(a.name)}</td>
        <td>${escapeHtml(a.group)}</td>
        <td>${escapeHtml(a.normal)}</td>
        <td class="num-cell">${formatIDR(bal)}</td>
      </tr>`;
    }).join("");

    renderChart(model);
    renderLedger(model);
    renderStatements(model);
  }

  function exportCSV() {
    const header = ["No_Ref", "Tanggal", "Keterangan", "Kode_Debit", "Akun_Debit", "Kode_Kredit", "Akun_Kredit", "Nominal_IDR"];
    const esc = (v) => {
      const s = String(v ?? "");
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [header.join(",")];
    for (const tx of entries) {
      lines.push(
        [
          tx.id,
          tx.date,
          tx.desc,
          tx.debit,
          coaMap[tx.debit]?.name || "",
          tx.kredit,
          coaMap[tx.kredit]?.name || "",
          tx.amount
        ]
          .map(esc)
          .join(",")
      );
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "jurnal_akuntansi_sia.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function init() {
    populateAccountSelects();
    els.jDate.value = "2026-11-30";
    els.printStamp.textContent = `Dicetak pada ${new Date().toLocaleDateString("id-ID")}`;

    els.jAmount.addEventListener("input", () => {
      const val = Number(els.jAmount.value) || 0;
      els.previewNominal.textContent = formatIDR(val);
    });

    const validatePair = () => {
      const same = els.jDebit.value === els.jCredit.value;
      els.formBalanceBadge.className = `status-pill ${same ? "status-err" : "status-ok"}`;
      els.formBalanceBadge.textContent = same ? "Akun Debit & Kredit Sama" : "Debit = Kredit";
    };
    els.jDebit.addEventListener("change", validatePair);
    els.jCredit.addEventListener("change", validatePair);

    els.form.addEventListener("submit", (e) => {
      e.preventDefault();
      els.formErr.classList.add("hidden");
      const date = els.jDate.value;
      const desc = els.jDesc.value.trim();
      const debit = els.jDebit.value;
      const kredit = els.jCredit.value;
      const amount = Number(els.jAmount.value);

      if (!date || !desc) {
        els.formErr.textContent = "Tanggal dan keterangan transaksi wajib diisi.";
        els.formErr.classList.remove("hidden");
        return;
      }
      if (debit === kredit) {
        els.formErr.textContent = "Akun Debit dan Akun Kredit tidak boleh sama.";
        els.formErr.classList.remove("hidden");
        return;
      }
      if (!Number.isFinite(amount) || amount <= 0) {
        els.formErr.textContent = "Nominal transaksi harus lebih dari Rp 0.";
        els.formErr.classList.remove("hidden");
        return;
      }

      const nextNum =
        entries.reduce((max, item) => {
          const n = Number(String(item.id).replace(/\D/g, "")) || 0;
          return Math.max(max, n);
        }, 0) + 1;

      entries.push({
        id: `JU-${String(nextNum).padStart(3, "0")}`,
        date,
        desc,
        debit,
        kredit,
        amount
      });
      saveEntries(entries);
      els.jDesc.value = "";
      els.jAmount.value = "";
      els.previewNominal.textContent = "Rp 0";
      renderAll();
    });

    els.ledgerFilter.addEventListener("change", () => {
      renderLedger(computeAccountingModel(entries));
    });

    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.getAttribute("data-tab");
        document.querySelectorAll(".tab-btn").forEach((b) => {
          const match = b === btn;
          b.classList.toggle("active", match);
          b.setAttribute("aria-selected", String(match));
        });
        document.querySelectorAll(".tab-panel").forEach((p) => {
          p.classList.toggle("active", p.id === `panel-${target}`);
        });
      });
    });

    document.getElementById("btn-reset-demo").addEventListener("click", () => {
      entries = DEFAULT_ENTRIES.map((e) => ({ ...e }));
      saveEntries(entries);
      renderAll();
    });

    document.getElementById("btn-export-csv").addEventListener("click", exportCSV);
    document.getElementById("btn-print-report").addEventListener("click", () => window.print());

    renderAll();
  }

  init();
})();
