/* Sistem Informasi Akuntansi: General Ledger, Trial Balance & Financial Statements */
(function () {
  "use strict";

  const STORAGE_KEY = "sia_ledger_entries_v1";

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

  const PRESETS = {
    jasa: {
      desc: "Pembayaran jasa konsultasi sistem ERP",
      debit: "1102",
      kredit: "4101",
      amount: 4500000
    },
    beban: {
      desc: "Pembayaran operasional cloud dan lisensi bulanan",
      debit: "5103",
      kredit: "1102",
      amount: 1250000
    },
    piutang: {
      desc: "Penerimaan pelunasan piutang proyek audit",
      debit: "1102",
      kredit: "1103",
      amount: 3500000
    }
  };

  const coaMap = Object.fromEntries(COA.map((a) => [a.code, a]));

  let entries = loadEntries();
  let searchQuery = "";
  let lastDeletedEntry = null;
  let undoTimer = null;

  function formatIDR(num) {
    const abs = Math.abs(Math.round(num));
    const formatted = new Intl.NumberFormat("id-ID").format(abs);
    return num < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
  }

  function formatCompactIDR(num) {
    const abs = Math.abs(num);
    const sign = num < 0 ? "-" : "";
    if (abs >= 1000000) {
      const jt = (abs / 1000000).toFixed(abs % 1000000 === 0 ? 0 : 1).replace(".", ",");
      return `${sign}Rp ${jt} jt`;
    }
    if (abs >= 1000) {
      const rb = Math.round(abs / 1000);
      return `${sign}Rp ${rb} rb`;
    }
    return formatIDR(num);
  }

  function formatPct(value) {
    return `${value.toFixed(1).replace(".", ",")}%`;
  }

  function padIndex(idx) {
    return String(idx).padStart(2, "0");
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
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (_) {
      /* fallback to defaults */
    }
    return DEFAULT_ENTRIES.map((e) => ({ ...e }));
  }

  function saveEntries(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (_) {
      /* ignore quota errors */
    }
  }

  function computeAccountingModel(journalList) {
    const ledgers = {};
    for (const acc of COA) {
      ledgers[acc.code] = { ...acc, totalDebit: 0, totalCredit: 0, endingBalance: 0, lines: [] };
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
      totalEquityWithIncome,
      totalLiabAndEquity,
      isSheetBalanced: Math.abs(totalAssets - totalLiabAndEquity) < 0.01
    };
  }

  const els = {
    heroTotalAssets: document.getElementById("hero-total-assets"),
    heroBalanceSummary: document.getElementById("hero-balance-summary"),
    heroBalanceTag: document.getElementById("hero-balance-tag"),
    heroTxCount: document.getElementById("hero-tx-count"),
    metricLiabilities: document.getElementById("metric-liabilities"),
    metricLiabShare: document.getElementById("metric-liab-share"),
    metricEquity: document.getElementById("metric-equity"),
    metricNetIncome: document.getElementById("metric-net-income"),
    metricMargin: document.getElementById("metric-margin"),
    balanceTape: document.getElementById("balance-composition-tape"),
    balanceLegend: document.getElementById("balance-composition-legend"),
    tapeEqLabel: document.getElementById("tape-equation-label"),
    activeFolioIndex: document.getElementById("active-folio-index"),
    activeFolioTitle: document.getElementById("active-folio-title"),
    journalSearch: document.getElementById("journal-search"),
    journalTableWrap: document.getElementById("journal-table-wrap"),
    journalTbody: document.getElementById("journal-tbody"),
    journalEmptyState: document.getElementById("journal-empty-state"),
    emptyStateTitle: document.getElementById("empty-state-title"),
    emptyStateCopy: document.getElementById("empty-state-copy"),
    btnEmptyAction: document.getElementById("btn-empty-action"),
    undoToast: document.getElementById("undo-toast"),
    undoToastText: document.getElementById("undo-toast-text"),
    btnUndoDelete: document.getElementById("btn-undo-delete"),
    ledgerFilter: document.getElementById("ledger-account-filter"),
    ledgerContainer: document.getElementById("ledger-container"),
    tbVerifyPill: document.getElementById("tb-verify-pill"),
    tbTbody: document.getElementById("tb-tbody"),
    tbTfoot: document.getElementById("tb-tfoot"),
    incomeMarginBadge: document.getElementById("income-margin-badge"),
    revExpTape: document.getElementById("rev-exp-tape"),
    revExpLegend: document.getElementById("rev-exp-legend"),
    revExpSummary: document.getElementById("rev-exp-summary"),
    incomeBody: document.getElementById("income-statement-body"),
    bsVerifyPill: document.getElementById("bs-verify-pill"),
    balanceBody: document.getElementById("balance-sheet-body"),
    coaTbody: document.getElementById("coa-tbody"),
    coaCountBadge: document.getElementById("coa-count-badge"),
    form: document.getElementById("journal-form"),
    jDate: document.getElementById("j-tanggal"),
    jDesc: document.getElementById("j-keterangan"),
    jDebit: document.getElementById("j-debit"),
    jCredit: document.getElementById("j-kredit"),
    jAmount: document.getElementById("j-nominal"),
    formErr: document.getElementById("form-error"),
    previewNominal: document.getElementById("preview-nominal"),
    formBalanceBadge: document.getElementById("form-balance-badge"),
    noirBalanceStatus: document.getElementById("noir-balance-status"),
    noirAssets: document.getElementById("noir-assets"),
    noirLiabilities: document.getElementById("noir-liabilities"),
    noirEquityTotal: document.getElementById("noir-equity-total"),
    noirRevExp: document.getElementById("noir-rev-exp"),
    noirTbTotal: document.getElementById("noir-tb-total"),
    printStamp: document.getElementById("print-date-stamp")
  };

  function populateAccountSelects() {
    const compactOptions = COA.map(
      (a) => `<option value="${a.code}">${a.code} · ${escapeHtml(a.name)}</option>`
    ).join("");
    const fullOptions = COA.map(
      (a) => `<option value="${a.code}">${a.code} · ${escapeHtml(a.name)} (${a.group})</option>`
    ).join("");
    els.jDebit.innerHTML = compactOptions;
    els.jCredit.innerHTML = compactOptions;
    els.jDebit.value = "1102";
    els.jCredit.value = "4101";
    els.ledgerFilter.innerHTML = `<option value="ALL">Semua Akun Aktif</option>` + fullOptions;
    els.coaCountBadge.textContent = `${COA.length} Akun`;
  }

  function renderProportionalTape(tapeEl, legendEl, segments) {
    const total = segments.reduce((sum, seg) => sum + Math.max(0, seg.value), 0);

    if (total <= 0) {
      tapeEl.setAttribute("aria-label", "Belum ada saldo untuk komposisi");
      tapeEl.innerHTML = `<div class="sn-tape-seg sn-tape-seg--stone" style="width:100%"><span>Belum ada saldo tercatat</span></div>`;
      legendEl.innerHTML = segments
        .map(
          (seg) => `
          <div class="sn-tape-legend-item">
            <span class="sn-tape-legend-name"><span class="sn-dot sn-dot--${seg.dot}" aria-hidden="true"></span>${escapeHtml(seg.label)}</span>
            <span class="sn-tape-legend-val">Rp 0 (0,0%)</span>
          </div>`
        )
        .join("");
      return;
    }

    const withPct = segments.map((seg) => {
      const cleanVal = Math.max(0, seg.value);
      const pct = (cleanVal / total) * 100;
      return { ...seg, cleanVal, pct };
    });

    const summaryText = withPct.map((s) => `${s.label} ${formatPct(s.pct)} (${formatIDR(s.value)})`).join(", ");
    tapeEl.setAttribute("aria-label", summaryText);

    tapeEl.innerHTML = withPct
      .map((s) => {
        if (s.pct <= 0.1) return "";
        const showFullText = s.pct >= 20;
        const showPctOnly = !showFullText && s.pct >= 7.5;
        const compactClass = showFullText ? "" : " sn-tape-seg--compact";
        const inner = showFullText
          ? `<span>${escapeHtml(s.shortLabel)}</span><span>${formatPct(s.pct)}</span>`
          : showPctOnly
            ? `<span>${Math.round(s.pct)}%</span>`
            : "";
        return `<div class="sn-tape-seg sn-tape-seg--${s.tone}${compactClass}" style="width:${s.pct.toFixed(2)}%" title="${escapeHtml(s.label)}: ${escapeHtml(formatIDR(s.value))} (${formatPct(s.pct)})">${inner}</div>`;
      })
      .join("");

    legendEl.innerHTML = withPct
      .map(
        (s) => `
        <div class="sn-tape-legend-item">
          <span class="sn-tape-legend-name">
            <span class="sn-dot sn-dot--${s.dot}" aria-hidden="true"></span>
            <span>${escapeHtml(s.label)}</span>
          </span>
          <span class="sn-tape-legend-val">${escapeHtml(formatCompactIDR(s.value))} · ${formatPct(s.pct)}</span>
        </div>`
      )
      .join("");
  }

  function renderJournalTable(model) {
    const q = searchQuery.trim().toLowerCase();
    const reversed = [...model.sorted].reverse();
    const filtered = q
      ? reversed.filter((tx) => {
          const dName = (coaMap[tx.debit]?.name || "").toLowerCase();
          const kName = (coaMap[tx.kredit]?.name || "").toLowerCase();
          return (
            tx.id.toLowerCase().includes(q) ||
            tx.date.toLowerCase().includes(q) ||
            tx.desc.toLowerCase().includes(q) ||
            tx.debit.includes(q) ||
            tx.kredit.includes(q) ||
            dName.includes(q) ||
            kName.includes(q)
          );
        })
      : reversed;

    if (filtered.length === 0) {
      els.journalTableWrap.classList.add("hidden");
      els.journalEmptyState.classList.remove("hidden");
      if (entries.length === 0) {
        els.emptyStateTitle.textContent = "Belum Ada Entri Jurnal";
        els.emptyStateCopy.textContent = "Catat transaksi berpasangan melalui panel kanan atau muat kembali data contoh periode ini.";
        els.btnEmptyAction.textContent = "Muat Data Contoh";
        els.btnEmptyAction.dataset.mode = "restore";
      } else {
        els.emptyStateTitle.textContent = "Transaksi Tidak Ditemukan";
        els.emptyStateCopy.textContent = `Tidak ada entri jurnal yang cocok dengan kata kunci "${searchQuery}".`;
        els.btnEmptyAction.textContent = "Hapus Filter Pencarian";
        els.btnEmptyAction.dataset.mode = "clear-search";
      }
      return;
    }

    els.journalTableWrap.classList.remove("hidden");
    els.journalEmptyState.classList.add("hidden");

    els.journalTbody.innerHTML = filtered
      .map((tx, idx) => {
        const dName = coaMap[tx.debit]?.name || tx.debit;
        const kName = coaMap[tx.kredit]?.name || tx.kredit;
        return `<tr>
          <td class="sn-row-num">${padIndex(idx + 1)}</td>
          <td>
            <div class="sn-ref-code">${escapeHtml(tx.id)}</div>
            <div class="sn-date-cell">${escapeHtml(tx.date)}</div>
          </td>
          <td>
            <span class="sn-desc-main">${escapeHtml(tx.desc)}</span>
            <div class="sn-acct-pair">
              <span class="sn-acct-line"><span class="sn-dk-tag sn-dk-tag--d" aria-label="Debit">D</span><span>${escapeHtml(tx.debit)} ${escapeHtml(dName)}</span></span>
              <span class="sn-acct-line"><span class="sn-dk-tag sn-dk-tag--k" aria-label="Kredit">K</span><span>${escapeHtml(tx.kredit)} ${escapeHtml(kName)}</span></span>
            </div>
          </td>
          <td class="num-col sn-amount-strong">${formatIDR(tx.amount)}</td>
          <td class="num-col no-print">
            <button type="button" class="sn-del-btn" data-del-id="${escapeHtml(tx.id)}" aria-label="Hapus entri ${escapeHtml(tx.id)}">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="square" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </td>
        </tr>`;
      })
      .join("");

    els.journalTbody.querySelectorAll("[data-del-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-del-id");
        const removed = entries.find((e) => e.id === id);
        if (!removed) return;
        lastDeletedEntry = { ...removed };
        entries = entries.filter((e) => e.id !== id);
        saveEntries(entries);
        showUndoToast(removed);
        renderAll();
      });
    });
  }

  function showUndoToast(removed) {
    if (undoTimer) clearTimeout(undoTimer);
    els.undoToastText.textContent = `Entri ${removed.id} (${formatIDR(removed.amount)}) dihapus.`;
    els.undoToast.classList.remove("hidden");
    undoTimer = setTimeout(() => {
      els.undoToast.classList.add("hidden");
      lastDeletedEntry = null;
    }, 6500);
  }

  function renderLedger(model) {
    const filterCode = els.ledgerFilter.value || "ALL";
    const activeCodes =
      filterCode === "ALL"
        ? COA.filter((a) => model.ledgers[a.code].lines.length > 0).map((a) => a.code)
        : [filterCode];

    if (activeCodes.length === 0) {
      els.ledgerContainer.innerHTML = `
        <div class="sn-empty-state">
          <div class="sn-empty-ring" aria-hidden="true"></div>
          <h3 class="sn-empty-title">Belum Ada Mutasi Rekening</h3>
          <p class="sn-empty-copy">Catat minimal satu entri jurnal agar buku besar menampilkan mutasi dan saldo berjalan.</p>
        </div>`;
      return;
    }

    els.ledgerContainer.innerHTML = activeCodes
      .map((code) => {
        const acc = model.ledgers[code];
        const rowsHtml =
          acc.lines.length === 0
            ? `<tr><td colspan="6" style="color:var(--sn-muted);padding:16px 0;">Belum ada mutasi tercatat pada rekening ${escapeHtml(acc.code)}.</td></tr>`
            : acc.lines
                .map(
                  (ln, idx) => `<tr>
                    <td class="sn-row-num">${padIndex(idx + 1)}</td>
                    <td class="sn-ref-code">${escapeHtml(ln.id)}</td>
                    <td class="sn-date-cell">${escapeHtml(ln.date)}</td>
                    <td>${escapeHtml(ln.desc)}</td>
                    <td class="num-col">${ln.debit ? formatIDR(ln.debit) : "–"}</td>
                    <td class="num-col">${ln.credit ? formatIDR(ln.credit) : "–"}</td>
                    <td class="num-col sn-amount-strong">${formatIDR(ln.runningBalance)}</td>
                  </tr>`
                )
                .join("");

        return `<article class="sn-ledger-block">
          <div class="sn-ledger-block-head">
            <div class="sn-ledger-acct-title">
              <span class="sn-ledger-code-big">${escapeHtml(acc.code)} · ${escapeHtml(acc.group)}</span>
              <h3>${escapeHtml(acc.name)}</h3>
            </div>
            <div class="sn-ledger-ending">
              <span class="sn-badge sn-badge--stone">Normal: ${escapeHtml(acc.normal)}</span>
              <strong class="sn-ledger-ending-val">${formatIDR(acc.endingBalance)}</strong>
            </div>
          </div>
          <div class="sn-table-wrap">
            <table class="sn-ledger-table">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Ref</th>
                  <th>Tanggal</th>
                  <th>Keterangan</th>
                  <th class="num-col">Debit</th>
                  <th class="num-col">Kredit</th>
                  <th class="num-col">Saldo Berjalan</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        </article>`;
      })
      .join("");
  }

  function renderStatements(model) {
    const tbBalanced = model.isTrialBalanced;
    els.tbVerifyPill.className = `sn-badge ${tbBalanced ? "sn-badge--solar" : "sn-badge--danger"}`;
    els.tbVerifyPill.innerHTML = `<span class="sn-dot ${tbBalanced ? "sn-dot--ink" : "sn-dot--white"}" aria-hidden="true"></span><span>${tbBalanced ? "SEIMBANG" : "SELISIH"}</span>`;

    if (model.trialRows.length === 0) {
      els.tbTbody.innerHTML = `<tr><td colspan="6" style="color:var(--sn-muted);padding:24px 0;">Belum ada akun aktif dalam neraca saldo.</td></tr>`;
    } else {
      els.tbTbody.innerHTML = model.trialRows
        .map(
          (r, idx) => `<tr>
            <td class="sn-row-num">${padIndex(idx + 1)}</td>
            <td class="sn-ref-code">${escapeHtml(r.code)}</td>
            <td>${escapeHtml(r.name)}</td>
            <td>${escapeHtml(r.group)}</td>
            <td class="num-col">${r.tbDebit ? formatIDR(r.tbDebit) : "–"}</td>
            <td class="num-col">${r.tbCredit ? formatIDR(r.tbCredit) : "–"}</td>
          </tr>`
        )
        .join("");
    }

    els.tbTfoot.innerHTML = `<tr>
      <td colspan="4">Total Neraca Saldo</td>
      <td class="num-col">${formatIDR(model.tbTotalDebit)}</td>
      <td class="num-col">${formatIDR(model.tbTotalCredit)}</td>
    </tr>`;

    const marginNum = model.totalRevenue > 0 ? (model.netIncome / model.totalRevenue) * 100 : 0;
    els.incomeMarginBadge.textContent = `Margin ${formatPct(marginNum)}`;
    els.revExpSummary.textContent = `Pendapatan ${formatCompactIDR(model.totalRevenue)} · Beban ${formatCompactIDR(model.totalExpense)}`;

    renderProportionalTape(els.revExpTape, els.revExpLegend, [
      { label: "Pendapatan", shortLabel: "PENDAPATAN", value: model.totalRevenue, tone: "ink", dot: "ink" },
      { label: "Laba Bersih", shortLabel: "LABA", value: Math.max(0, model.netIncome), tone: "solar", dot: "solar" },
      { label: "Beban Operasional", shortLabel: "BEBAN", value: model.totalExpense, tone: "stone", dot: "stone" }
    ]);

    const revLines = model.revenues
      .filter((a) => a.endingBalance !== 0)
      .map(
        (a) => `<div class="sn-stmt-row">
          <span><strong class="sn-ref-code">${escapeHtml(a.code)}</strong> ${escapeHtml(a.name)}</span>
          <span class="sn-stmt-row-amt">${formatIDR(a.endingBalance)}</span>
        </div>`
      )
      .join("");

    const expLines = model.expenses
      .filter((a) => a.endingBalance !== 0)
      .map(
        (a) => `<div class="sn-stmt-row">
          <span><strong class="sn-ref-code">${escapeHtml(a.code)}</strong> ${escapeHtml(a.name)}</span>
          <span class="sn-stmt-row-amt">${formatIDR(a.endingBalance)}</span>
        </div>`
      )
      .join("");

    els.incomeBody.innerHTML = `
      <div class="sn-stmt-section">
        <h3 class="sn-stmt-heading">Pendapatan Operasional (4xxx)</h3>
        ${revLines || '<div class="sn-stmt-row"><span>Belum ada pendapatan tercatat</span><span class="sn-stmt-row-amt">Rp 0</span></div>'}
        <div class="sn-stmt-row sn-stmt-row--sub">
          <span>Total Pendapatan</span>
          <span class="sn-stmt-row-amt">${formatIDR(model.totalRevenue)}</span>
        </div>
      </div>

      <div class="sn-stmt-section">
        <h3 class="sn-stmt-heading">Beban Operasional (5xxx)</h3>
        ${expLines || '<div class="sn-stmt-row"><span>Belum ada beban tercatat</span><span class="sn-stmt-row-amt">Rp 0</span></div>'}
        <div class="sn-stmt-row sn-stmt-row--sub">
          <span>Total Beban Operasional</span>
          <span class="sn-stmt-row-amt">${formatIDR(model.totalExpense)}</span>
        </div>
      </div>

      <div class="sn-stmt-grand">
        <span class="sn-stmt-grand-label">Laba / (Rugi) Bersih Periode Berjalan</span>
        <strong class="sn-stmt-grand-val">${formatIDR(model.netIncome)}</strong>
      </div>
    `;

    const sheetBalanced = model.isSheetBalanced;
    els.bsVerifyPill.className = `sn-badge ${sheetBalanced ? "sn-badge--solar" : "sn-badge--danger"}`;
    els.bsVerifyPill.innerHTML = `<span class="sn-dot ${sheetBalanced ? "sn-dot--ink" : "sn-dot--white"}" aria-hidden="true"></span><span>${sheetBalanced ? "SEIMBANG" : "SELISIH NERACA"}</span>`;

    const assetLines = model.assets
      .filter((a) => a.endingBalance !== 0)
      .map(
        (a) => `<div class="sn-stmt-row">
          <span><strong class="sn-ref-code">${escapeHtml(a.code)}</strong> ${escapeHtml(a.name)}</span>
          <span class="sn-stmt-row-amt">${formatIDR(a.endingBalance)}</span>
        </div>`
      )
      .join("");

    const liabLines = model.liabilities
      .filter((a) => a.endingBalance !== 0)
      .map(
        (a) => `<div class="sn-stmt-row">
          <span><strong class="sn-ref-code">${escapeHtml(a.code)}</strong> ${escapeHtml(a.name)}</span>
          <span class="sn-stmt-row-amt">${formatIDR(a.endingBalance)}</span>
        </div>`
      )
      .join("");

    const eqLines = model.equities
      .filter((a) => a.endingBalance !== 0)
      .map(
        (a) => `<div class="sn-stmt-row">
          <span><strong class="sn-ref-code">${escapeHtml(a.code)}</strong> ${escapeHtml(a.name)}</span>
          <span class="sn-stmt-row-amt">${formatIDR(a.endingBalance)}</span>
        </div>`
      )
      .join("");

    els.balanceBody.innerHTML = `
      <div class="sn-statement-grid">
        <div class="sn-statement-col">
          <div class="sn-stmt-section">
            <h3 class="sn-stmt-heading">Aktiva: Aset (1xxx)</h3>
            ${assetLines || '<div class="sn-stmt-row"><span>Belum ada saldo aset</span><span class="sn-stmt-row-amt">Rp 0</span></div>'}
          </div>
          <div class="sn-stmt-grand">
            <span class="sn-stmt-grand-label">Total Aset</span>
            <strong class="sn-stmt-grand-val">${formatIDR(model.totalAssets)}</strong>
          </div>
        </div>

        <div class="sn-statement-col">
          <div class="sn-stmt-section">
            <h3 class="sn-stmt-heading">Pasiva: Kewajiban (2xxx)</h3>
            ${liabLines || '<div class="sn-stmt-row"><span>Tidak ada kewajiban tercatat</span><span class="sn-stmt-row-amt">Rp 0</span></div>'}
            <div class="sn-stmt-row sn-stmt-row--sub">
              <span>Total Kewajiban</span>
              <span class="sn-stmt-row-amt">${formatIDR(model.totalLiabilities)}</span>
            </div>
          </div>

          <div class="sn-stmt-section">
            <h3 class="sn-stmt-heading">Pasiva: Ekuitas &amp; Laba (3xxx)</h3>
            ${eqLines || '<div class="sn-stmt-row"><span>Belum ada modal disetor</span><span class="sn-stmt-row-amt">Rp 0</span></div>'}
            <div class="sn-stmt-row">
              <span>Laba Periode Berjalan</span>
              <span class="sn-stmt-row-amt">${formatIDR(model.netIncome)}</span>
            </div>
            <div class="sn-stmt-row sn-stmt-row--sub">
              <span>Total Ekuitas &amp; Laba</span>
              <span class="sn-stmt-row-amt">${formatIDR(model.totalEquityWithIncome)}</span>
            </div>
          </div>

          <div class="sn-stmt-grand">
            <span class="sn-stmt-grand-label">Total Kewajiban + Ekuitas</span>
            <strong class="sn-stmt-grand-val">${formatIDR(model.totalLiabAndEquity)}</strong>
          </div>
        </div>
      </div>
    `;
  }

  function renderAll() {
    const model = computeAccountingModel(entries);
    const allBalanced = model.isTrialBalanced && model.isSheetBalanced;

    /* Broadsheet Hero Eye-Point */
    els.heroTotalAssets.textContent = formatIDR(model.totalAssets);
    els.heroBalanceSummary.textContent = `Neraca Saldo: Debit ${formatIDR(model.tbTotalDebit)} = Kredit ${formatIDR(model.tbTotalCredit)}`;
    els.heroBalanceTag.textContent = allBalanced ? "SEIMBANG" : "SELISIH";
    els.heroBalanceTag.classList.toggle("sn-edge-tag--error", !allBalanced);
    els.heroTxCount.textContent = padIndex(entries.length);

    /* Three Open Unboxed Metrics */
    const pasivaTotal = Math.max(1, model.totalLiabAndEquity);
    const liabRatio = model.totalLiabAndEquity > 0 ? (model.totalLiabilities / pasivaTotal) * 100 : 0;
    const marginPct = model.totalRevenue > 0 ? (model.netIncome / model.totalRevenue) * 100 : 0;

    els.metricLiabilities.textContent = formatIDR(model.totalLiabilities);
    els.metricLiabShare.textContent = `${formatPct(liabRatio)} dari pasiva`;
    els.metricEquity.textContent = formatIDR(model.baseEquity);
    els.metricNetIncome.textContent = formatIDR(model.netIncome);
    els.metricMargin.textContent = `Margin bersih ${formatPct(marginPct)}`;

    /* Swiss Proportional Composition Tape: Aset | Kewajiban | Ekuitas */
    els.tapeEqLabel.textContent = `${formatCompactIDR(model.totalAssets)} = ${formatCompactIDR(model.totalLiabilities)} + ${formatCompactIDR(model.totalEquityWithIncome)}`;
    renderProportionalTape(els.balanceTape, els.balanceLegend, [
      { label: "Aset (Aktiva)", shortLabel: "ASET", value: model.totalAssets, tone: "ink", dot: "ink" },
      { label: "Kewajiban", shortLabel: "KEWAJIBAN", value: model.totalLiabilities, tone: "solar", dot: "solar" },
      { label: "Ekuitas & Laba", shortLabel: "EKUITAS", value: model.totalEquityWithIncome, tone: "stone", dot: "stone" }
    ]);

    /* Right Column Tri-Band Ink Black Verification Slab */
    els.noirBalanceStatus.innerHTML = `<span class="sn-dot ${allBalanced ? "sn-dot--solar" : "sn-dot--danger"}" aria-hidden="true"></span><span>${allBalanced ? "SEIMBANG" : "SELISIH"}</span>`;
    els.noirAssets.textContent = formatIDR(model.totalAssets);
    els.noirLiabilities.textContent = formatIDR(model.totalLiabilities);
    els.noirEquityTotal.textContent = formatIDR(model.totalEquityWithIncome);
    els.noirRevExp.textContent = `${formatCompactIDR(model.totalRevenue)} / ${formatCompactIDR(model.totalExpense)}`;
    els.noirTbTotal.textContent = formatIDR(model.tbTotalDebit);

    /* COA Table */
    els.coaTbody.innerHTML = COA.map((a, idx) => {
      const bal = model.ledgers[a.code].endingBalance;
      return `<tr>
        <td class="sn-row-num">${padIndex(idx + 1)}</td>
        <td class="sn-ref-code">${escapeHtml(a.code)}</td>
        <td>${escapeHtml(a.name)}</td>
        <td>${escapeHtml(a.group)}</td>
        <td>${escapeHtml(a.normal)}</td>
        <td class="num-col sn-amount-strong">${formatIDR(bal)}</td>
      </tr>`;
    }).join("");

    renderJournalTable(model);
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

  function validateAccountPair() {
    const same = els.jDebit.value === els.jCredit.value;
    els.formBalanceBadge.className = `sn-pair-status${same ? " sn-pair-status--err" : ""}`;
    els.formBalanceBadge.innerHTML = `<span class="sn-dot ${same ? "sn-dot--danger" : "sn-dot--solar"}" aria-hidden="true"></span><span>${same ? "Akun Sama" : "Debit = Kredit"}</span>`;
  }

  function showFormError(message) {
    els.formErr.textContent = message;
    els.formErr.classList.remove("hidden");
    els.formErr.focus();
  }

  function clearFormError() {
    els.formErr.textContent = "";
    els.formErr.classList.add("hidden");
  }

  function init() {
    populateAccountSelects();
    els.jDate.value = "2026-11-30";
    els.printStamp.textContent = `Dicetak pada ${new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric"
    })}`;

    els.jAmount.addEventListener("input", () => {
      const val = Number(els.jAmount.value) || 0;
      els.previewNominal.textContent = formatIDR(val);
      clearFormError();
    });

    els.jDebit.addEventListener("change", () => {
      validateAccountPair();
      clearFormError();
    });

    els.jCredit.addEventListener("change", () => {
      validateAccountPair();
      clearFormError();
    });

    els.jDesc.addEventListener("input", clearFormError);

    document.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-preset");
        const preset = PRESETS[key];
        if (!preset) return;
        els.jDesc.value = preset.desc;
        els.jDebit.value = preset.debit;
        els.jCredit.value = preset.kredit;
        els.jAmount.value = String(preset.amount);
        els.previewNominal.textContent = formatIDR(preset.amount);
        validateAccountPair();
        clearFormError();
      });
    });

    els.form.addEventListener("submit", (e) => {
      e.preventDefault();
      clearFormError();

      const date = els.jDate.value;
      const desc = els.jDesc.value.trim();
      const debit = els.jDebit.value;
      const kredit = els.jCredit.value;
      const amount = Number(els.jAmount.value);

      if (!date || !desc) {
        showFormError("Tanggal dan keterangan transaksi wajib diisi sebelum pencatatan.");
        return;
      }
      if (debit === kredit) {
        showFormError("Akun Debit dan Akun Kredit harus berbeda untuk pencatatan berpasangan.");
        return;
      }
      if (!Number.isFinite(amount) || amount <= 0) {
        showFormError("Nominal transaksi harus bernilai positif lebih dari Rp 0.");
        return;
      }

      const nextNum =
        entries.reduce((max, item) => Math.max(max, Number(String(item.id).replace(/\D/g, "")) || 0), 0) + 1;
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

    els.journalSearch.addEventListener("input", () => {
      searchQuery = els.journalSearch.value || "";
      renderJournalTable(computeAccountingModel(entries));
    });

    els.btnEmptyAction.addEventListener("click", () => {
      if (els.btnEmptyAction.dataset.mode === "clear-search") {
        searchQuery = "";
        els.journalSearch.value = "";
        renderJournalTable(computeAccountingModel(entries));
      } else {
        entries = DEFAULT_ENTRIES.map((e) => ({ ...e }));
        saveEntries(entries);
        renderAll();
      }
    });

    els.btnUndoDelete.addEventListener("click", () => {
      if (!lastDeletedEntry) return;
      entries.push(lastDeletedEntry);
      lastDeletedEntry = null;
      if (undoTimer) clearTimeout(undoTimer);
      els.undoToast.classList.add("hidden");
      saveEntries(entries);
      renderAll();
    });

    els.ledgerFilter.addEventListener("change", () => {
      renderLedger(computeAccountingModel(entries));
    });

    document.querySelectorAll(".sn-disc-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.getAttribute("data-tab");
        const folioNum = btn.getAttribute("data-folio") || "01";
        const folioTitle = btn.getAttribute("data-title") || "Jurnal Umum";

        document.querySelectorAll(".sn-disc-tab").forEach((b) => {
          const match = b === btn;
          b.classList.toggle("active", match);
          b.setAttribute("aria-selected", String(match));
        });
        document.querySelectorAll(".sn-panel").forEach((p) => {
          p.classList.toggle("active", p.id === `panel-${target}`);
        });

        els.activeFolioIndex.textContent = `${folioNum} / 06`;
        els.activeFolioTitle.textContent = folioTitle;
      });
    });

    document.getElementById("btn-reset-demo").addEventListener("click", () => {
      entries = DEFAULT_ENTRIES.map((e) => ({ ...e }));
      searchQuery = "";
      els.journalSearch.value = "";
      els.undoToast.classList.add("hidden");
      saveEntries(entries);
      renderAll();
    });

    document.getElementById("btn-export-csv").addEventListener("click", exportCSV);
    document.getElementById("btn-print-report").addEventListener("click", () => window.print());

    renderAll();
  }

  init();
})();
