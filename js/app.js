import {
  getState,
  setTheme,
  toggleHideBalances,
  getCategoryById,
  getWalletById,
  getMonthTransactions,
  getMonthSummary,
  getCategoryBreakdown,
  getDailySpending,
  getCategoryTransactions,
  getChannelFlow,
  getBudgetStatus,
  getCommitmentsStatus,
  getCumulativeBurnSeries,
  getFilteredSixMonthTrend,
  mergePulledTransactions,
  getProfiles,
  getActiveProfile,
  getProfileTxCount,
  switchProfile,
  createProfile,
  updateProfile,
  deleteProfile,
  addTransaction,
  updateTransaction,
  deleteTransaction,
  payCommitment,
  addCustomCategory,
  updateCategory,
  setBudget,
  deleteBudget,
  saveCommitment,
  deleteCommitment,
  saveWallet,
  deleteWallet,
  exportJSON,
  importJSON,
  exportCSV,
  resetToEmpty,
  loadDemoData,
  formatRM,
  formatMonthLabel,
  formatDateShort,
  toISODate,
} from './store.js?v=13';
import { parseQuickInput } from './parser.js?v=13';
import {
  renderCategoryList,
  renderSixMonthChart,
  renderMonthPaceChart,
} from './charts.js?v=13';
import {
  getSyncConfig,
  saveSyncConfig,
  onSyncChange,
  getSheetTabName,
  setActiveSyncProfile,
  clearSyncProfileData,
  getGoogleAppsScriptCode,
  testSheetConnection,
  enqueueAndSync,
  flushSyncQueue,
  syncAllToSheet,
  pullFromSheet,
  buildExcelWorkbookXML,
} from './sync.js?v=13';

const now = new Date();
const ui = {
  activeTab: 'dashboard',
  filterChannelId: 'all',
  chartTab: '6months', // '6months' | 'pace'
  budgetSubTab: 'budgets', // 'budgets' | 'commitments'
  year: now.getFullYear(),
  month: now.getMonth(),
  filterType: 'all',
  filterWallet: 'all',
  searchQuery: '',
};

const appMain = document.getElementById('app-main');
const modalRoot = document.getElementById('modal-root');
const toastRoot = document.getElementById('toast-root');
const metaTheme = document.getElementById('meta-theme-color');
const syncPill = document.getElementById('sync-pill');

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  toastRoot.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

function updateSyncPill() {
  if (!syncPill) return;
  const cfg = getSyncConfig();
  if (!cfg.sheetUrl) {
    syncPill.hidden = true;
    return;
  }
  syncPill.hidden = false;
  if (cfg.pendingQueue.length > 0) {
    syncPill.className = 'sync-pill pending';
    syncPill.textContent = `${cfg.pendingQueue.length} pending`;
  } else if (cfg.autoSync) {
    syncPill.className = 'sync-pill';
    syncPill.textContent = 'Sync';
  } else {
    syncPill.className = 'sync-pill pending';
    syncPill.textContent = 'Manual';
  }
}

onSyncChange(updateSyncPill);

function applyTheme() {
  const { theme } = getState();
  document.documentElement.setAttribute('data-theme', theme);
  if (metaTheme) {
    metaTheme.setAttribute('content', theme === 'dark' ? '#0E1013' : '#F6F7F9');
  }
  updateSyncPill();
}

function shiftActiveMonth(delta) {
  const d = new Date(ui.year, ui.month + delta, 1);
  ui.year = d.getFullYear();
  ui.month = d.getMonth();
  render();
}

function setActiveTab(tab) {
  ui.activeTab = tab;
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function openSheet(title, bodyHtml, onMount) {
  modalRoot.innerHTML = `
    <div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="sheet-handle"></div>
      <div class="sheet-head">
        <h3 class="sheet-title">${esc(title)}</h3>
        <button type="button" class="icon-btn" id="btn-close-sheet" aria-label="Tutup">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </button>
      </div>
      ${bodyHtml}
    </div>
  `;
  modalRoot.hidden = false;
  modalRoot.querySelector('#btn-close-sheet').addEventListener('click', closeSheet);
  modalRoot.onclick = (e) => {
    if (e.target === modalRoot) closeSheet();
  };
  if (onMount) onMount(modalRoot.querySelector('.sheet'));
}

function closeSheet() {
  modalRoot.hidden = true;
  modalRoot.innerHTML = '';
}

function renderTxRow(tx, hideBalances) {
  const cat = tx.type === 'transfer'
    ? { name: 'Pindah Saluran', color: '#6B7280' }
    : getCategoryById(tx.categoryId);
  const wallet = getWalletById(tx.walletId);
  const amountClass = tx.type === 'income' ? 'text-income' : tx.type === 'expense' ? 'text-expense' : '';
  const prefix = tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : '';

  return `
    <button type="button" class="list-row" data-tx-id="${esc(tx.id)}">
      <span class="dot" style="background:${cat.color};"></span>
      <div class="row-main">
        <div class="row-title">${esc(tx.note || cat.name)}</div>
        <div class="row-sub">${esc(cat.name)} · ${esc(wallet?.name || 'Saluran')}</div>
      </div>
      <div class="row-amount num ${amountClass}">
        ${hideBalances ? '••••' : `${prefix}${formatRM(tx.amount)}`}
      </div>
    </button>
  `;
}

function bindTxClicks(container) {
  container.querySelectorAll('[data-tx-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tx = getState().transactions.find((t) => t.id === btn.dataset.txId);
      if (tx) openTransactionSheet(tx);
    });
  });
}

function renderMonthSwitcherHtml() {
  return `
    <div class="month-switcher">
      <button type="button" class="month-btn" id="btn-prev-month" aria-label="Bulan sebelum">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg>
      </button>
      <span class="month-label">${formatMonthLabel(ui.year, ui.month, true)}</span>
      <button type="button" class="month-btn" id="btn-next-month" aria-label="Bulan seterusnya">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>
      </button>
    </div>
  `;
}

function bindMonthSwitcher(container) {
  container.querySelector('#btn-prev-month')?.addEventListener('click', () => shiftActiveMonth(-1));
  container.querySelector('#btn-next-month')?.addEventListener('click', () => shiftActiveMonth(1));
}

function openCategoryDrillDown(categoryId) {
  const { hideBalances } = getState();
  const cat = getCategoryById(categoryId);
  const txs = getCategoryTransactions(ui.year, ui.month, categoryId).filter((t) =>
    ui.filterChannelId === 'all' || t.walletId === ui.filterChannelId
  );
  const total = txs.reduce((s, t) => s + (Number(t.amount) || 0), 0);

  const bodyHtml = `
    <div class="form-stack">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <div>
          <div class="text-muted" style="font-size:0.78rem;">${formatMonthLabel(ui.year, ui.month, true)} · ${txs.length} rekod</div>
          <div class="num text-expense" style="font-size:1.25rem; font-weight:700;">${formatRM(total, hideBalances)}</div>
        </div>
        <button type="button" class="btn-sm" id="btn-add-in-cat">+ Catat</button>
      </div>
      ${txs.length
        ? `<div class="list-card">${txs.map((t) => renderTxRow(t, hideBalances)).join('')}</div>`
        : '<div class="empty-box">Tiada transaksi dalam kategori ini.</div>'}
    </div>
  `;

  openSheet(cat.name, bodyHtml, (sheet) => {
    bindTxClicks(sheet);
    sheet.querySelector('#btn-add-in-cat')?.addEventListener('click', () => {
      openTransactionSheet({ type: 'expense', categoryId, date: toISODate(new Date()) });
    });
  });
}

function renderDashboard() {
  const { hideBalances, wallets } = getState();
  const allMonthTxs = getMonthTransactions(ui.year, ui.month);
  const channelTxs = ui.filterChannelId === 'all'
    ? allMonthTxs
    : allMonthTxs.filter((t) => t.walletId === ui.filterChannelId);

  let income = 0;
  let expense = 0;
  for (const t of channelTxs) {
    if (t.type === 'income') income += Number(t.amount) || 0;
    else if (t.type === 'expense') expense += Number(t.amount) || 0;
  }
  const net = income - expense;

  const nowDate = new Date();
  const daysInMonth = new Date(ui.year, ui.month + 1, 0).getDate();
  const elapsedDays = (nowDate.getFullYear() === ui.year && nowDate.getMonth() === ui.month)
    ? Math.max(1, nowDate.getDate())
    : daysInMonth;
  const avgPerDay = expense / elapsedDays;

  // Category breakdown honoring channel filter
  const catTotals = new Map();
  for (const t of channelTxs) {
    if (t.type !== 'expense') continue;
    catTotals.set(t.categoryId, (catTotals.get(t.categoryId) || 0) + (Number(t.amount) || 0));
  }
  const breakdown = Array.from(catTotals.entries())
    .map(([categoryId, amount]) => {
      const cat = getCategoryById(categoryId);
      return {
        categoryId,
        name: cat.name,
        color: cat.color,
        amount,
        percent: expense > 0 ? Math.round((amount / expense) * 100) : 0,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  const filters = { walletId: ui.filterChannelId };
  const trend = getFilteredSixMonthTrend(ui.year, ui.month, filters);
  const burnData = getCumulativeBurnSeries(ui.year, ui.month, filters);
  const recentTxs = channelTxs.slice(0, 4);

  // If selected month is empty, find most recent month with records so user can jump in 1 tap
  let latestAltMonth = null;
  if (recentTxs.length === 0) {
    const allTxs = getState().transactions
      .filter((t) => t.date && (ui.filterChannelId === 'all' || t.walletId === ui.filterChannelId))
      .sort((a, b) => b.date.localeCompare(a.date));
    if (allTxs.length) {
      const [ly, lm] = allTxs[0].date.split('-').map(Number);
      if (ly !== ui.year || (lm - 1) !== ui.month) {
        latestAltMonth = { year: ly, month: lm - 1, label: formatMonthLabel(ly, lm - 1, true) };
      }
    }
  }

  const eyeSvg = hideBalances
    ? '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/>'
    : '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>';

  appMain.innerHTML = `
    <div class="top-controls">
      ${renderMonthSwitcherHtml()}
      <select class="compact-select" id="dash-channel-filter" aria-label="Pilih bank atau saluran">
        <option value="all">Semua Bank</option>
        ${wallets.map((w) => `<option value="${esc(w.id)}" ${ui.filterChannelId === w.id ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}
      </select>
    </div>

    <section class="cf-card">
      <div class="cf-card-head">
        <span>Ringkasan Cash Flow</span>
        <button type="button" class="icon-btn" id="btn-toggle-privacy" aria-label="Sorok atau papar jumlah" style="width:28px; height:28px;">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${eyeSvg}</svg>
        </button>
      </div>

      <div class="cf-pair">
        <div>
          <div class="cf-label">Duit Keluar</div>
          <div class="cf-value num text-expense">${formatRM(expense, hideBalances)}</div>
        </div>
        <div>
          <div class="cf-label">Duit Masuk</div>
          <div class="cf-value num text-income">${formatRM(income, hideBalances)}</div>
        </div>
      </div>

      <div class="cf-footer num">
        <span>
          ${net >= 0 ? 'Lebihan' : 'Defisit'}:
          <strong class="${net >= 0 ? 'text-income' : 'text-expense'}">${formatRM(net, hideBalances, true)}</strong>
        </span>
        <span>Purata ${formatRM(avgPerDay, hideBalances)}/hari</span>
      </div>
    </section>

    <div class="dash-grid">
      <section class="card">
        <div class="section-head">
          <h2 class="section-title">Ke Mana Duit Pergi</h2>
          <span class="text-muted" style="font-size:0.75rem;">Ketik kategori</span>
        </div>
        <div id="dash-cat-list"></div>
      </section>

      <section class="card">
        <div class="section-head">
          <h2 class="section-title">Graf Cash Flow</h2>
          <div class="segmented" style="width:auto;">
            <button type="button" class="seg-btn ${ui.chartTab === '6months' ? 'active' : ''}" data-chart-tab="6months" style="padding:5px 10px; font-size:0.74rem;">6 Bulan</button>
            <button type="button" class="seg-btn ${ui.chartTab === 'pace' ? 'active' : ''}" data-chart-tab="pace" style="padding:5px 10px; font-size:0.74rem;">Bulan Ini</button>
          </div>
        </div>
        <div id="dash-chart"></div>
      </section>
    </div>

    <section>
      <div class="section-head">
        <h2 class="section-title">Rekod Terkini</h2>
        <button type="button" class="link-btn" id="btn-see-all-tx">Lihat semua</button>
      </div>
      ${recentTxs.length
        ? `<div class="list-card">${recentTxs.map((t) => renderTxRow(t, hideBalances)).join('')}</div>`
        : `<div class="card empty-box">
            <div>Tiada rekod untuk ${formatMonthLabel(ui.year, ui.month, true)}.</div>
            ${latestAltMonth ? `<button type="button" class="btn-secondary" id="btn-jump-latest-month" style="margin-top:10px;">Lihat rekod ${latestAltMonth.label}</button>` : ''}
          </div>`}
    </section>
  `;

  bindMonthSwitcher(appMain);

  appMain.querySelector('#btn-jump-latest-month')?.addEventListener('click', () => {
    if (!latestAltMonth) return;
    ui.year = latestAltMonth.year;
    ui.month = latestAltMonth.month;
    render();
  });

  appMain.querySelector('#dash-channel-filter')?.addEventListener('change', (e) => {
    ui.filterChannelId = e.target.value;
    renderDashboard();
  });

  appMain.querySelector('#btn-toggle-privacy')?.addEventListener('click', () => {
    toggleHideBalances();
    render();
  });

  renderCategoryList(
    appMain.querySelector('#dash-cat-list'),
    breakdown,
    expense,
    hideBalances,
    (catId) => openCategoryDrillDown(catId)
  );

  const chartEl = appMain.querySelector('#dash-chart');
  if (ui.chartTab === 'pace') {
    renderMonthPaceChart(chartEl, burnData, hideBalances);
  } else {
    renderSixMonthChart(chartEl, trend, hideBalances);
  }

  appMain.querySelectorAll('[data-chart-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.chartTab = btn.dataset.chartTab;
      renderDashboard();
    });
  });

  bindTxClicks(appMain);
  appMain.querySelector('#btn-see-all-tx')?.addEventListener('click', () => setActiveTab('records'));
}

function triggerAutoSync(action, txOrId) {
  const { categories, wallets } = getState();
  const sheetName = getSheetTabName(getActiveProfile().name);
  enqueueAndSync(action, txOrId, categories, wallets, sheetName).catch(() => {});
}

function renderRecords() {
  const { hideBalances, wallets } = getState();
  const monthTxs = getMonthTransactions(ui.year, ui.month);
  const filtered = monthTxs.filter((tx) => {
    if (ui.filterType !== 'all' && tx.type !== ui.filterType) return false;
    if (ui.filterWallet !== 'all' && tx.walletId !== ui.filterWallet && tx.toWalletId !== ui.filterWallet) return false;
    if (ui.searchQuery) {
      const q = ui.searchQuery.toLowerCase();
      const cat = getCategoryById(tx.categoryId).name.toLowerCase();
      const note = (tx.note || '').toLowerCase();
      if (!cat.includes(q) && !note.includes(q)) return false;
    }
    return true;
  });

  const groups = new Map();
  for (const tx of filtered) {
    if (!groups.has(tx.date)) groups.set(tx.date, []);
    groups.get(tx.date).push(tx);
  }

  const groupsHtml = Array.from(groups.entries()).map(([date, list]) => {
    const dayOut = list.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0);
    const dayIn = list.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0);
    return `
      <div>
        <div class="date-group-head">
          <span>${formatDateShort(date)}</span>
          <span class="num">
            ${dayIn > 0 ? `<span class="text-income">+${formatRM(dayIn, hideBalances)}</span> ` : ''}
            ${dayOut > 0 ? `<span class="text-expense">-${formatRM(dayOut, hideBalances)}</span>` : ''}
          </span>
        </div>
        <div class="list-card">
          ${list.map((t) => renderTxRow(t, hideBalances)).join('')}
        </div>
      </div>
    `;
  }).join('');

  appMain.innerHTML = `
    <div class="top-controls">
      ${renderMonthSwitcherHtml()}
      <select class="compact-select" id="rec-wallet" aria-label="Tapis bank">
        <option value="all">Semua Bank</option>
        ${wallets.map((w) => `<option value="${esc(w.id)}" ${ui.filterWallet === w.id ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}
      </select>
    </div>

    <input type="search" class="input" id="rec-search" placeholder="Cari nota atau kategori..." value="${esc(ui.searchQuery)}" />

    <div class="segmented" style="grid-template-columns:repeat(3,1fr);">
      ${[
        { id: 'all', label: 'Semua' },
        { id: 'expense', label: 'Keluar' },
        { id: 'income', label: 'Masuk' },
      ].map((f) => `<button type="button" class="seg-btn ${ui.filterType === f.id ? 'active' : ''}" data-type-filter="${f.id}">${f.label}</button>`).join('')}
    </div>

    ${groupsHtml || '<div class="card empty-box">Tiada rekod ditemui.</div>'}
  `;

  bindMonthSwitcher(appMain);
  bindTxClicks(appMain);

  const searchInput = appMain.querySelector('#rec-search');
  searchInput?.addEventListener('input', (e) => {
    ui.searchQuery = e.target.value;
    renderRecords();
    const nextInput = appMain.querySelector('#rec-search');
    if (nextInput) {
      nextInput.focus();
      nextInput.setSelectionRange(nextInput.value.length, nextInput.value.length);
    }
  });

  appMain.querySelector('#rec-wallet')?.addEventListener('change', (e) => {
    ui.filterWallet = e.target.value;
    renderRecords();
  });

  appMain.querySelectorAll('[data-type-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.filterType = btn.dataset.typeFilter;
      renderRecords();
    });
  });
}

function renderBudgets() {
  const { hideBalances } = getState();
  const budgets = getBudgetStatus(ui.year, ui.month);
  const commitments = getCommitmentsStatus(ui.year, ui.month);

  const budgetTabHtml = `
    <div class="section-head" style="margin-bottom:0;">
      <h2 class="section-title">Had Belanja Bulanan</h2>
      <button type="button" class="btn-sm" id="btn-add-budget">+ Tambah</button>
    </div>

    ${budgets.length ? `
      <div class="list-card">
        ${budgets.map((b) => `
          <button type="button" class="list-row" data-edit-budget="${esc(b.categoryId)}" style="flex-direction:column; align-items:stretch; gap:6px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <div style="display:flex; align-items:center; gap:8px;">
                <span class="dot" style="background:${b.color};"></span>
                <span style="font-weight:500;">${esc(b.name)}</span>
              </div>
              <span class="badge ${b.status === 'exceeded' ? 'expense' : b.status === 'warning' ? 'warning' : 'income'}">${b.pct}%</span>
            </div>
            <div class="progress-track" style="margin-top:0;">
              <div class="progress-fill ${b.status === 'exceeded' ? 'danger' : b.status === 'warning' ? 'warning' : ''}" style="width:${Math.min(100, b.pct)}%"></div>
            </div>
            <div style="display:flex; justify-content:space-between; font-size:0.76rem;" class="text-muted num">
              <span>Keluar ${formatRM(b.spent, hideBalances)}</span>
              <span>Had ${formatRM(b.limit, hideBalances)}</span>
            </div>
          </button>
        `).join('')}
      </div>
    ` : '<div class="card empty-box">Tiada had belanja ditetapkan lagi.</div>'}
  `;

  const comTabHtml = `
    <div class="section-head" style="margin-bottom:0;">
      <h2 class="section-title">Bil &amp; Komitmen Tetap</h2>
      <button type="button" class="btn-sm" id="btn-add-commitment">+ Tambah</button>
    </div>

    ${commitments.length ? `
      <div class="list-card">
        ${commitments.map((c) => {
          const w = getWalletById(c.walletId);
          return `
            <div class="list-row">
              <div class="row-main" data-edit-com="${esc(c.id)}" style="cursor:pointer;">
                <div class="row-title">${esc(c.name)}</div>
                <div class="row-sub num">${formatRM(c.amount, hideBalances)} · ${c.dueDay}hb · ${esc(w?.name || 'Bank')}</div>
              </div>
              ${c.paid
                ? '<span class="badge income">Selesai</span>'
                : `<button type="button" class="btn-sm" data-pay-com="${esc(c.id)}">Bayar</button>`}
            </div>
          `;
        }).join('')}
      </div>
    ` : '<div class="card empty-box">Tiada bil tetap lagi.</div>'}
  `;

  appMain.innerHTML = `
    <div class="top-controls">
      ${renderMonthSwitcherHtml()}
    </div>

    <div class="segmented">
      <button type="button" class="seg-btn ${ui.budgetSubTab === 'budgets' ? 'active' : ''}" data-subtab="budgets">Had Belanja</button>
      <button type="button" class="seg-btn ${ui.budgetSubTab === 'commitments' ? 'active' : ''}" data-subtab="commitments">Bil Tetap</button>
    </div>

    ${ui.budgetSubTab === 'budgets' ? budgetTabHtml : comTabHtml}
  `;

  bindMonthSwitcher(appMain);

  appMain.querySelectorAll('[data-subtab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.budgetSubTab = btn.dataset.subtab;
      renderBudgets();
    });
  });

  appMain.querySelector('#btn-add-budget')?.addEventListener('click', () => openBudgetSheet());
  appMain.querySelectorAll('[data-edit-budget]').forEach((el) => {
    el.addEventListener('click', () => openBudgetSheet(el.dataset.editBudget));
  });

  appMain.querySelector('#btn-add-commitment')?.addEventListener('click', () => openCommitmentSheet());
  appMain.querySelectorAll('[data-edit-com]').forEach((el) => {
    el.addEventListener('click', () => {
      const com = getState().commitments.find((c) => c.id === el.dataset.editCom);
      if (com) openCommitmentSheet(com);
    });
  });

  appMain.querySelectorAll('[data-pay-com]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tx = payCommitment(btn.dataset.payCom, ui.year, ui.month);
      if (tx) {
        triggerAutoSync('upsert', tx);
        showToast(`${tx.note} dibayar`);
        render();
      }
    });
  });
}

function renderChannels() {
  const { hideBalances } = getState();
  const channelFlows = getChannelFlow(ui.year, ui.month);
  const syncCfg = getSyncConfig();
  const scriptCode = getGoogleAppsScriptCode();
  const activeSheetTab = getSheetTabName(getActiveProfile().name);

  appMain.innerHTML = `
    <div class="top-controls">
      ${renderMonthSwitcherHtml()}
    </div>

    <section>
      <div class="section-head">
        <h2 class="section-title">Bank &amp; Saluran</h2>
        <button type="button" class="btn-sm" id="btn-add-wallet">+ Tambah</button>
      </div>
      <div class="list-card">
        ${channelFlows.map((c) => `
          <button type="button" class="list-row" data-wallet-id="${esc(c.id)}">
            <span class="dot" style="background:${c.color};"></span>
            <div class="row-main">
              <div class="row-title">${esc(c.name)}</div>
              <div class="row-sub">${esc(c.type)} · ${c.txCount} rekod bulan ini</div>
            </div>
            <div class="row-amount num text-expense">-${formatRM(c.outflow, hideBalances)}</div>
          </button>
        `).join('')}
      </div>
    </section>

    <section class="card">
      <div class="section-head">
        <h2 class="section-title">Google Sheets &amp; Excel</h2>
      </div>
      <div class="form-stack">
        <button type="button" class="btn-primary" id="btn-export-excel">Export Excel (${formatMonthLabel(ui.year, ui.month)})</button>

        <div>
          <label class="field-label" for="sync-url-input">Web App URL Google Sheets</label>
          <input type="url" class="input" id="sync-url-input" value="${esc(syncCfg.sheetUrl)}" placeholder="https://script.google.com/macros/s/.../exec" />
          <div class="text-muted" id="active-sheet-tab-hint" style="font-size:0.74rem; margin-top:5px;">
            Tab helaian ruang ini: <strong>${esc(activeSheetTab)}</strong>
          </div>
        </div>
        <label style="display:flex; align-items:center; gap:10px; font-size:0.85rem; cursor:pointer;">
          <input type="checkbox" id="sync-auto-toggle" ${syncCfg.autoSync ? 'checked' : ''} style="width:17px; height:17px;" />
          <span>Auto-Sync setiap kali rekod disimpan</span>
        </label>
        <div class="btn-row">
          <button type="button" class="btn-secondary" id="btn-test-sync">Uji Sambungan</button>
          <button type="button" class="btn-secondary" id="btn-pull-sync">Tarik Rekod</button>
          <button type="button" class="btn-secondary" id="btn-sync-all">Hantar Semua</button>
        </div>
        ${syncCfg.pendingQueue.length > 0 ? `
          <button type="button" class="btn-secondary" id="btn-flush-queue">
            Hantar ${syncCfg.pendingQueue.length} rekod tertunggak
          </button>
        ` : ''}
        <details>
          <summary style="font-weight:600; font-size:0.82rem; cursor:pointer; color:var(--text-muted);">Back Tap iPhone (Auto-Catat QR)</summary>
          <ol class="guide-steps">
            <li>Buka app <strong>Shortcuts</strong> di iPhone → tekan <strong>+</strong> (Shortcut baru).</li>
            <li>Tambah tindakan: <strong>Take Screenshot</strong> → <strong>Extract Text from Image</strong>.</li>
            <li>Tambah tindakan: <strong>Get Contents of URL</strong> (masukkan Web App URL di atas, Method: <strong>POST</strong>, Request Body: <strong>JSON</strong>, tambah kekunci <code>action</code> = <code>parse_receipt</code> dan <code>text</code> = <em>Text from Image</em>).</li>
            <li>Tambah tindakan: <strong>Get Dictionary Value</strong> (key: <code>summary</code>) → <strong>Show Notification</strong>.</li>
            <li>Pergi ke <strong>Settings → Accessibility → Touch → Back Tap → Double Tap</strong> → pilih Shortcut tersebut.</li>
          </ol>
        </details>
        <details>
          <summary style="font-weight:600; font-size:0.82rem; cursor:pointer; color:var(--text-muted);">Kod Apps Script &amp; Panduan</summary>
          <ol class="guide-steps" style="margin-bottom:10px;">
            <li>Buka Google Sheet → Extensions → Apps Script → gantikan kod di bawah dan Save.</li>
            <li>Deploy → Manage deployments → Edit → Version: New version → Deploy (atau New deployment → Anyone).</li>
            <li>Salin Web App URL dan tampal ke kotak di atas.</li>
          </ol>
          <button type="button" class="btn-secondary" id="btn-copy-gs" style="width:100%; margin-bottom:8px;">Salin Kod Skrip</button>
          <pre class="code-box">${esc(scriptCode)}</pre>
        </details>
      </div>
    </section>

    <section class="card">
      <details>
        <summary style="font-weight:600; font-size:0.9rem; cursor:pointer;">Data &amp; Pasang di iPhone</summary>
        <div class="form-stack" style="margin-top:12px;">
          <div class="btn-row">
            <button type="button" class="btn-secondary" id="btn-export-json">Backup JSON</button>
            <button type="button" class="btn-secondary" id="btn-export-csv">Export CSV</button>
          </div>
          <div class="btn-row">
            <button type="button" class="btn-secondary" id="btn-import-json">Pulih JSON</button>
            <button type="button" class="btn-secondary" id="btn-load-demo">Data Contoh</button>
          </div>
          <button type="button" class="btn-danger" id="btn-reset-empty">Kosongkan Semua Data</button>
          <input type="file" id="import-file-input" accept="application/json,.json" hidden />
          <div style="border-top:1px solid var(--border); padding-top:10px;">
            <div style="font-size:0.84rem; font-weight:600;">Pasang di iPhone</div>
            <ol class="guide-steps">
              <li>Seret folder duitflow ke app.netlify.com/drop dan buka link dalam Safari iPhone.</li>
              <li>Tekan butang Share → Add to Home Screen → Add.</li>
            </ol>
          </div>
        </div>
      </details>
    </section>
  `;

  bindMonthSwitcher(appMain);

  appMain.querySelector('#btn-add-wallet')?.addEventListener('click', () => openWalletSheet());
  appMain.querySelectorAll('[data-wallet-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const w = getWalletById(btn.dataset.walletId);
      if (w) openWalletSheet(w);
    });
  });

  const urlInput = appMain.querySelector('#sync-url-input');
  const autoToggle = appMain.querySelector('#sync-auto-toggle');

  urlInput?.addEventListener('change', () => {
    saveSyncConfig({ sheetUrl: urlInput.value.trim() });
    showToast('URL disimpan');
  });

  autoToggle?.addEventListener('change', () => {
    saveSyncConfig({ sheetUrl: urlInput.value.trim(), autoSync: autoToggle.checked });
    showToast(autoToggle.checked ? 'Auto-Sync diaktifkan' : 'Auto-Sync dimatikan');
  });

  appMain.querySelector('#btn-test-sync')?.addEventListener('click', async () => {
    const url = urlInput.value.trim();
    saveSyncConfig({ sheetUrl: url });
    try {
      showToast('Menguji sambungan...');
      const res = await testSheetConnection(url);
      showToast(res.message || 'Berjaya sambung');
    } catch (err) {
      showToast('Gagal: ' + err.message);
    }
  });

  appMain.querySelector('#btn-pull-sync')?.addEventListener('click', async () => {
    const url = urlInput.value.trim();
    saveSyncConfig({ sheetUrl: url });
    await syncPullFromSheet(false);
  });

  appMain.querySelector('#btn-sync-all')?.addEventListener('click', async () => {
    const url = urlInput.value.trim();
    saveSyncConfig({ sheetUrl: url });
    try {
      const { transactions, categories, wallets } = getState();
      showToast('Menghantar semua rekod...');
      const res = await syncAllToSheet(transactions, categories, wallets, activeSheetTab);
      showToast(`${res.count} rekod diselaraskan ke tab ${activeSheetTab}`);
      renderChannels();
    } catch (err) {
      showToast('Gagal sync: ' + err.message);
    }
  });

  appMain.querySelector('#btn-flush-queue')?.addEventListener('click', async () => {
    try {
      const res = await flushSyncQueue();
      showToast(`${res.synced} rekod dihantar`);
      renderChannels();
    } catch {
      showToast('Gagal menghantar rekod tertunggak');
    }
  });

  appMain.querySelector('#btn-copy-gs')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(scriptCode);
      showToast('Kod skrip disalin');
    } catch {
      showToast('Sila salin kod secara manual');
    }
  });

  appMain.querySelector('#btn-export-excel')?.addEventListener('click', () => {
    const txs = getMonthTransactions(ui.year, ui.month);
    const summary = getMonthSummary(ui.year, ui.month);
    const daily = getDailySpending(ui.year, ui.month);
    const breakdown = getCategoryBreakdown(ui.year, ui.month);
    const xml = buildExcelWorkbookXML({
      monthLabel: formatMonthLabel(ui.year, ui.month, true),
      summary,
      avgPerDay: daily.avgPerDay,
      breakdown,
      transactions: txs,
      getCategoryById,
      getWalletById,
    });
    const mStr = String(ui.month + 1).padStart(2, '0');
    const slug = getActiveProfile().name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'duitflow';
    downloadFile(`DuitFlow-${slug}-${ui.year}-${mStr}.xls`, xml, 'application/vnd.ms-excel');
    showToast('Fail Excel dimuat turun');
  });

  appMain.querySelector('#btn-export-json')?.addEventListener('click', () => {
    downloadFile(`duitflow-backup-${toISODate(new Date())}.json`, exportJSON(), 'application/json');
    showToast('Backup JSON dimuat turun');
  });

  appMain.querySelector('#btn-export-csv')?.addEventListener('click', () => {
    downloadFile(`duitflow-rekod-${toISODate(new Date())}.csv`, exportCSV(), 'text/csv;charset=utf-8');
    showToast('Fail CSV dimuat turun');
  });

  const fileInput = appMain.querySelector('#import-file-input');
  appMain.querySelector('#btn-import-json')?.addEventListener('click', () => fileInput.click());
  fileInput?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      importJSON(text);
      applyTheme();
      showToast('Data dipulihkan');
      render();
    } catch (err) {
      showToast(err.message || 'Gagal membaca fail JSON');
    }
  });

  appMain.querySelector('#btn-load-demo')?.addEventListener('click', () => {
    if (confirm('Muatkan data contoh? Data semasa akan diganti.')) {
      loadDemoData();
      showToast('Data contoh dimuatkan');
      render();
    }
  });

  appMain.querySelector('#btn-reset-empty')?.addEventListener('click', () => {
    if (confirm('Padam semua transaksi, bajet, dan bil tetap?')) {
      resetToEmpty();
      showToast('Semua rekod dikosongkan');
      render();
    }
  });
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function openTransactionSheet(existingTx = null) {
  const { wallets, categories } = getState();
  const isEdit = Boolean(existingTx && existingTx.id);
  let txType = existingTx?.type === 'transfer' ? 'expense' : (existingTx?.type || 'expense');
  let selectedCatId = existingTx?.categoryId || (txType === 'income' ? 'cat_gaji' : 'cat_makan');
  let selectedWalletId = existingTx?.walletId || wallets[0]?.id || '';
  let manualCatTouched = isEdit;

  const bodyHtml = `
    <div class="form-stack">
      <div class="segmented">
        <button type="button" class="seg-btn ${txType === 'expense' ? 'active' : ''}" data-tx-type="expense">Belanja</button>
        <button type="button" class="seg-btn ${txType === 'income' ? 'active' : ''}" data-tx-type="income">Masuk</button>
      </div>

      <form id="tx-form" class="form-stack">
        <div class="amount-box">
          <span class="amount-prefix">RM</span>
          <input type="number" step="0.01" min="0.01" inputmode="decimal" class="amount-input-lg num" id="tx-amount" required value="${existingTx?.amount ? Number(existingTx.amount) : ''}" placeholder="0.00" />
        </div>

        <div>
          <label class="field-label" for="tx-note">Nota (cth: Kasut Nike, Kopi ais)</label>
          <input type="text" class="input" id="tx-note" value="${esc(existingTx?.note || '')}" placeholder="Beli apa / sumber..." autocomplete="off" />
        </div>

        <div>
          <label class="field-label">Bank / Saluran</label>
          <div class="pill-group" id="tx-wallet-pills">
            ${wallets.map((w) => `
              <button type="button" class="pill-opt ${w.id === selectedWalletId ? 'active' : ''}" data-w-id="${esc(w.id)}">
                <span class="dot" style="background:${w.color};"></span>
                <span>${esc(w.name)}</span>
              </button>
            `).join('')}
          </div>
        </div>

        <div>
          <label class="field-label">Kategori</label>
          <div class="pill-group" id="tx-cat-pills"></div>
        </div>

        <div>
          <label class="field-label" for="tx-date">Tarikh</label>
          <input type="date" class="input" id="tx-date" required value="${existingTx?.date || toISODate(new Date())}" />
        </div>

        <div class="btn-row">
          ${isEdit ? '<button type="button" class="btn-danger" id="btn-del-tx">Padam</button>' : ''}
          <button type="submit" class="btn-primary">${isEdit ? 'Kemaskini' : 'Simpan'}</button>
        </div>
      </form>
    </div>
  `;

  openSheet(isEdit ? 'Edit Rekod' : 'Catat Cash Flow', bodyHtml, (sheet) => {
    const amtInput = sheet.querySelector('#tx-amount');
    const noteInput = sheet.querySelector('#tx-note');
    const catPills = sheet.querySelector('#tx-cat-pills');

    function syncCategories() {
      const list = categories.filter((c) => c.type === txType);
      if (!list.some((c) => c.id === selectedCatId)) {
        selectedCatId = list[0]?.id;
      }
      catPills.innerHTML = list.map((c) => `
        <button type="button" class="pill-opt ${c.id === selectedCatId ? 'active' : ''}" data-cat-id="${esc(c.id)}">
          <span class="dot" style="background:${c.color};"></span>
          <span>${esc(c.name)}</span>
        </button>
      `).join('');

      catPills.querySelectorAll('[data-cat-id]').forEach((b) => {
        b.addEventListener('click', () => {
          manualCatTouched = true;
          selectedCatId = b.dataset.catId;
          syncCategories();
        });
      });
    }

    syncCategories();

    sheet.querySelectorAll('[data-w-id]').forEach((b) => {
      b.addEventListener('click', () => {
        selectedWalletId = b.dataset.wId;
        sheet.querySelectorAll('[data-w-id]').forEach((x) => x.classList.toggle('active', x.dataset.wId === selectedWalletId));
      });
    });

    sheet.querySelectorAll('[data-tx-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        txType = btn.dataset.txType;
        sheet.querySelectorAll('[data-tx-type]').forEach((x) => x.classList.toggle('active', x.dataset.txType === txType));
        syncCategories();
      });
    });

    // Silently auto-pick category when typing in Nota (without cluttering UI)
    if (!isEdit) {
      noteInput.addEventListener('input', () => {
        if (manualCatTouched || !noteInput.value.trim()) return;
        const parsed = parseQuickInput(`${noteInput.value} 1`, wallets, categories);
        if (parsed.categoryId && parsed.categoryId !== 'cat_lain_exp' && parsed.categoryId !== 'cat_lain_inc') {
          const catObj = getCategoryById(parsed.categoryId);
          if (catObj && catObj.type === txType) {
            selectedCatId = parsed.categoryId;
            syncCategories();
          }
        }
      });
      setTimeout(() => amtInput.focus(), 60);
    }

    sheet.querySelector('#tx-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const amount = parseFloat(amtInput.value);
      if (!amount || amount <= 0) return;
      const payload = {
        type: txType,
        amount,
        categoryId: selectedCatId,
        walletId: selectedWalletId,
        toWalletId: null,
        date: sheet.querySelector('#tx-date').value,
        note: noteInput.value.trim(),
      };
      if (isEdit) {
        const updated = updateTransaction(existingTx.id, payload);
        if (updated) triggerAutoSync('upsert', updated);
        showToast('Rekod dikemaskini');
      } else {
        const tx = addTransaction(payload);
        triggerAutoSync('upsert', tx);
        showToast('Rekod disimpan');
      }
      closeSheet();
      render();
    });

    sheet.querySelector('#btn-del-tx')?.addEventListener('click', () => {
      deleteTransaction(existingTx.id);
      triggerAutoSync('delete', existingTx.id);
      closeSheet();
      showToast('Rekod dipadam');
      render();
    });
  });
}

function formatLainName(raw) {
  const clean = (raw || '').trim();
  if (!clean) return '';
  return /^lain[\s-]*lain\b/i.test(clean) ? clean : `Lain-lain - ${clean}`;
}

function openBudgetSheet(editCategoryId = null) {
  const { categories, budgets } = getState();
  const expenseCats = categories.filter((c) => c.type === 'expense');
  const currentLimit = editCategoryId ? budgets[editCategoryId] || '' : '';
  const editCat = editCategoryId ? getCategoryById(editCategoryId) : null;
  const isCustomEdit = Boolean(editCat && editCat.custom);
  const isLainEdit = editCategoryId === 'cat_lain_exp';
  const catColors = ['#14B8A6', '#EC4899', '#6366F1', '#F59E0B', '#06B6D4', '#64748B'];
  let selColor = isCustomEdit ? (editCat.color || catColors[0]) : catColors[0];

  const colorPillsHtml = `
    <div>
      <label class="field-label">Warna Penanda</label>
      <div class="pill-group">
        ${catColors.map((col) => `
          <button type="button" class="pill-opt ${col === selColor ? 'active' : ''}" data-cat-color="${col}">
            <span class="dot" style="background:${col}; width:12px; height:12px;"></span>
          </button>
        `).join('')}
      </div>
    </div>
  `;

  let catFieldHtml = '';
  if (isCustomEdit) {
    catFieldHtml = `
      <div>
        <label class="field-label" for="bg-edit-name">Nama Kategori</label>
        <input type="text" class="input" id="bg-edit-name" required value="${esc(editCat.name)}" placeholder="cth: Lain-lain - Sedekah" autocomplete="off" />
      </div>
      ${colorPillsHtml}
    `;
  } else {
    catFieldHtml = `
      <div>
        <label class="field-label" for="bg-cat">Kategori</label>
        <select class="select" id="bg-cat" ${editCategoryId ? 'disabled' : ''}>
          ${expenseCats.map((c) => `<option value="${esc(c.id)}" ${c.id === editCategoryId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
          ${!editCategoryId ? '<option value="__custom__">+ Lain-lain (Tulis nama sendiri...)</option>' : ''}
        </select>
      </div>
      ${(!editCategoryId || isLainEdit) ? `
        <div id="bg-custom-wrap" class="form-stack" ${isLainEdit ? '' : 'hidden'}>
          <div>
            <label class="field-label" for="bg-custom-name" id="bg-custom-label">${isLainEdit ? 'Nama Khusus (Opsyenal)' : 'Nama Kategori (Lain-lain)'}</label>
            <input type="text" class="input" id="bg-custom-name" placeholder="${isLainEdit ? 'cth: Sedekah → Lain-lain - Sedekah' : 'cth: Sedekah, Ibu Bapa, Kucing'}" autocomplete="off" />
            <div class="text-muted" id="bg-custom-hint" style="font-size:0.74rem; margin-top:4px;">${isLainEdit ? 'Biarkan kosong untuk kekalkan "Lain-lain", atau isi nama untuk tukar kepada "Lain-lain - [Nama]".' : ''}</div>
          </div>
          ${colorPillsHtml}
        </div>
      ` : ''}
    `;
  }

  const bodyHtml = `
    <form id="budget-form" class="form-stack">
      ${catFieldHtml}
      <div>
        <label class="field-label" for="bg-limit">Had Bulanan (RM)</label>
        <input type="number" step="1" min="1" inputmode="decimal" class="input num" id="bg-limit" required value="${currentLimit}" placeholder="500" />
      </div>
      <div class="btn-row">
        ${editCategoryId ? '<button type="button" class="btn-danger" id="btn-del-budget">Padam</button>' : ''}
        <button type="submit" class="btn-primary">Simpan</button>
      </div>
    </form>
  `;

  openSheet(editCategoryId ? 'Edit Had Belanja' : 'Tambah Had Belanja', bodyHtml, (sheet) => {
    const catSelect = sheet.querySelector('#bg-cat');
    const customWrap = sheet.querySelector('#bg-custom-wrap');
    const customLabel = sheet.querySelector('#bg-custom-label');
    const customNameInput = sheet.querySelector('#bg-custom-name');
    const customHint = sheet.querySelector('#bg-custom-hint');

    sheet.querySelectorAll('[data-cat-color]').forEach((b) => {
      b.addEventListener('click', () => {
        selColor = b.dataset.catColor;
        sheet.querySelectorAll('[data-cat-color]').forEach((x) => x.classList.toggle('active', x.dataset.catColor === selColor));
      });
    });

    function syncCustomVisibility(focusOnCustom = false) {
      if (!catSelect || !customWrap || !customNameInput) return;
      const val = catSelect.value;
      if (val === '__custom__') {
        customWrap.hidden = false;
        customNameInput.required = true;
        if (customLabel) customLabel.textContent = 'Nama Kategori (Lain-lain)';
        if (customHint) customHint.textContent = 'Disimpan sebagai "Lain-lain - [Nama]" dan boleh dipilih dalam + Catat.';
        if (focusOnCustom) setTimeout(() => customNameInput.focus(), 40);
      } else if (val === 'cat_lain_exp') {
        customWrap.hidden = false;
        customNameInput.required = false;
        if (customLabel) customLabel.textContent = 'Nama Khusus (Opsyenal)';
        if (customHint) customHint.textContent = 'Biarkan kosong untuk "Lain-lain", atau isi nama (cth: Sedekah → "Lain-lain - Sedekah").';
      } else {
        customWrap.hidden = true;
        customNameInput.required = false;
      }
    }

    if (!editCategoryId) {
      syncCustomVisibility(false);
      catSelect?.addEventListener('change', () => syncCustomVisibility(true));
    }

    sheet.querySelector('#budget-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const limit = parseFloat(sheet.querySelector('#bg-limit').value);
      if (!limit || limit <= 0) return;

      if (isCustomEdit) {
        const newName = sheet.querySelector('#bg-edit-name')?.value.trim();
        if (!newName) return;
        updateCategory(editCategoryId, { name: newName, color: selColor });
        setBudget(editCategoryId, limit);
      } else if (isLainEdit) {
        const rawCustom = customNameInput?.value.trim() || '';
        if (rawCustom) {
          const created = addCustomCategory({ name: formatLainName(rawCustom), type: 'expense', color: selColor });
          if (created) {
            deleteBudget('cat_lain_exp');
            setBudget(created.id, limit);
          }
        } else {
          setBudget('cat_lain_exp', limit);
        }
      } else if (editCategoryId) {
        setBudget(editCategoryId, limit);
      } else {
        const selected = catSelect.value;
        const rawCustom = customNameInput?.value.trim() || '';
        if (selected === '__custom__') {
          if (!rawCustom) {
            customNameInput?.focus();
            return;
          }
          const created = addCustomCategory({ name: formatLainName(rawCustom), type: 'expense', color: selColor });
          if (created) setBudget(created.id, limit);
        } else if (selected === 'cat_lain_exp' && rawCustom) {
          const created = addCustomCategory({ name: formatLainName(rawCustom), type: 'expense', color: selColor });
          if (created) setBudget(created.id, limit);
        } else {
          setBudget(selected, limit);
        }
      }

      closeSheet();
      showToast('Had belanja disimpan');
      render();
    });

    sheet.querySelector('#btn-del-budget')?.addEventListener('click', () => {
      deleteBudget(editCategoryId);
      closeSheet();
      showToast('Had belanja dipadam');
      render();
    });
  });
}

function openCommitmentSheet(existing = null) {
  const { categories, wallets } = getState();
  const expenseCats = categories.filter((c) => c.type === 'expense');

  const bodyHtml = `
    <form id="com-form" class="form-stack">
      <div>
        <label class="field-label" for="com-name">Nama Bil</label>
        <input type="text" class="input" id="com-name" required value="${esc(existing?.name || '')}" placeholder="cth: Sewa Rumah, Kereta" />
      </div>
      <div class="btn-row">
        <div>
          <label class="field-label" for="com-amount">Jumlah (RM)</label>
          <input type="number" step="0.01" min="0.01" inputmode="decimal" class="input num" id="com-amount" required value="${existing?.amount || ''}" placeholder="0.00" />
        </div>
        <div>
          <label class="field-label" for="com-due">Tarikh (1–31)</label>
          <input type="number" min="1" max="31" inputmode="numeric" class="input num" id="com-due" required value="${existing?.dueDay || 1}" />
        </div>
      </div>
      <div class="btn-row">
        <div>
          <label class="field-label" for="com-cat">Kategori</label>
          <select class="select" id="com-cat">
            ${expenseCats.map((c) => `<option value="${esc(c.id)}" ${c.id === (existing?.categoryId || 'cat_rumah') ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="field-label" for="com-wallet">Saluran Bayar</label>
          <select class="select" id="com-wallet">
            ${wallets.map((w) => `<option value="${esc(w.id)}" ${w.id === existing?.walletId ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="btn-row">
        ${existing ? '<button type="button" class="btn-danger" id="btn-del-com">Padam</button>' : ''}
        <button type="submit" class="btn-primary">Simpan</button>
      </div>
    </form>
  `;

  openSheet(existing ? 'Edit Bil Tetap' : 'Tambah Bil Tetap', bodyHtml, (sheet) => {
    sheet.querySelector('#com-form').addEventListener('submit', (e) => {
      e.preventDefault();
      saveCommitment({
        id: existing?.id,
        name: sheet.querySelector('#com-name').value.trim(),
        amount: parseFloat(sheet.querySelector('#com-amount').value),
        dueDay: parseInt(sheet.querySelector('#com-due').value, 10),
        categoryId: sheet.querySelector('#com-cat').value,
        walletId: sheet.querySelector('#com-wallet').value,
      });
      closeSheet();
      showToast('Bil tetap disimpan');
      renderBudgets();
    });

    sheet.querySelector('#btn-del-com')?.addEventListener('click', () => {
      deleteCommitment(existing.id);
      closeSheet();
      showToast('Bil tetap dipadam');
      renderBudgets();
    });
  });
}

function openWalletSheet(existing = null) {
  const colors = ['#F59E0B', '#A855F7', '#3B82F6', '#22C55E', '#EF4444', '#6366F1'];
  let selColor = existing?.color || '#3B82F6';

  const bodyHtml = `
    <form id="wallet-form" class="form-stack">
      <div>
        <label class="field-label" for="w-name">Nama Bank / Saluran</label>
        <input type="text" class="input" id="w-name" required value="${esc(existing?.name || '')}" placeholder="cth: CIMB, MAE, Cash" />
      </div>
      <div>
        <label class="field-label" for="w-type">Jenis</label>
        <select class="select" id="w-type">
          ${['Bank', 'eWallet', 'Cash', 'Credit'].map((t) => `<option value="${t}" ${existing?.type === t ? 'selected' : ''}>${t}</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="field-label">Warna Penanda</label>
        <div class="pill-group" id="w-colors">
          ${colors.map((col) => `
            <button type="button" class="pill-opt ${col === selColor ? 'active' : ''}" data-w-color="${col}">
              <span class="dot" style="background:${col}; width:12px; height:12px;"></span>
            </button>
          `).join('')}
        </div>
      </div>
      <div class="btn-row">
        ${existing ? '<button type="button" class="btn-danger" id="btn-del-wallet">Padam</button>' : ''}
        <button type="submit" class="btn-primary">Simpan</button>
      </div>
    </form>
  `;

  openSheet(existing ? 'Edit Saluran' : 'Tambah Bank / Saluran', bodyHtml, (sheet) => {
    sheet.querySelectorAll('[data-w-color]').forEach((b) => {
      b.addEventListener('click', () => {
        selColor = b.dataset.wColor;
        sheet.querySelectorAll('[data-w-color]').forEach((x) => x.classList.toggle('active', x.dataset.wColor === selColor));
      });
    });

    sheet.querySelector('#wallet-form').addEventListener('submit', (e) => {
      e.preventDefault();
      saveWallet({
        id: existing?.id,
        name: sheet.querySelector('#w-name').value.trim(),
        type: sheet.querySelector('#w-type').value,
        initialBalance: existing?.initialBalance || 0,
        icon: existing?.icon || '🏦',
        color: selColor,
      });
      closeSheet();
      showToast('Saluran disimpan');
      renderChannels();
    });

    sheet.querySelector('#btn-del-wallet')?.addEventListener('click', () => {
      if (!deleteWallet(existing.id)) {
        showToast('Minimum 1 saluran mesti dikekalkan.');
        return;
      }
      closeSheet();
      showToast('Saluran dipadam');
      renderChannels();
    });
  });
}

function updateKawalanDot() {
  const kawalanBtn = document.querySelector('.nav-item[data-tab="budgets"]');
  if (!kawalanBtn) return;
  const hasAlert = getBudgetStatus(ui.year, ui.month).some((b) => b.status !== 'safe')
    || getCommitmentsStatus(ui.year, ui.month).some((c) => !c.paid && (c.isDueSoon || c.isOverdue));
  const existingDot = kawalanBtn.querySelector('.nav-dot');
  if (hasAlert && !existingDot) {
    const dot = document.createElement('span');
    dot.className = 'nav-dot';
    kawalanBtn.appendChild(dot);
  } else if (!hasAlert && existingDot) {
    existingDot.remove();
  }
}

async function syncPullFromSheet(silent = false) {
  const cfg = getSyncConfig();
  if (!cfg.sheetUrl || !navigator.onLine) {
    if (!silent) showToast('Sila sambungkan URL Google Sheets dan internet.');
    return;
  }
  try {
    if (!silent) showToast('Menarik rekod dari Google Sheets...');
    await flushSyncQueue();
    const sheetName = getSheetTabName(getActiveProfile().name);
    const rows = await pullFromSheet(sheetName);
    const { addedCount } = mergePulledTransactions(rows);
    if (addedCount > 0) {
      render();
      showToast(`${addedCount} rekod baru ditarik dari Google Sheets`);
    } else if (!silent) {
      showToast('Semua rekod sudah terkini');
    }
  } catch (err) {
    if (!silent) showToast('Gagal tarik rekod: ' + err.message);
  }
}

function updateProfileHeader() {
  const prof = getActiveProfile();
  const nameEl = document.getElementById('active-profile-name');
  const dotEl = document.getElementById('active-profile-dot');
  if (nameEl) nameEl.textContent = prof.name;
  if (dotEl) dotEl.style.background = prof.color || '#22C55E';
}

function selectAndRenderProfile(profileId) {
  switchProfile(profileId);
  setActiveSyncProfile(profileId);
  ui.filterChannelId = 'all';
  ui.filterWallet = 'all';
  ui.searchQuery = '';
  closeSheet();
  render();
  const cfg = getSyncConfig();
  if (cfg.autoSync && cfg.sheetUrl && navigator.onLine) {
    syncPullFromSheet(true);
  }
}

function openCreateOrEditProfileSheet(existing = null) {
  const colors = ['#22C55E', '#3B82F6', '#A855F7', '#F59E0B', '#EF4444', '#EC4899'];
  let selColor = existing?.color || colors[1];
  const canDelete = Boolean(existing && getProfiles().length > 1);

  const bodyHtml = `
    <form id="profile-form" class="form-stack">
      <div>
        <label class="field-label" for="prof-name">Nama Ruang Cash Flow</label>
        <input type="text" class="input" id="prof-name" required value="${esc(existing?.name || '')}" placeholder="cth: Kahwin, Bisnes, Kereta" />
      </div>
      ${!existing ? `
        <div class="pill-group">
          ${['Kahwin', 'Bisnes', 'Kereta', 'Travel'].map((s) => `<button type="button" class="pill-opt" data-prof-preset="${s}">${s}</button>`).join('')}
        </div>
      ` : ''}
      <div>
        <label class="field-label">Warna Penanda</label>
        <div class="pill-group">
          ${colors.map((c) => `
            <button type="button" class="pill-opt ${c === selColor ? 'active' : ''}" data-p-color="${c}">
              <span class="dot" style="background:${c}; width:12px; height:12px;"></span>
            </button>
          `).join('')}
        </div>
      </div>
      <div class="btn-row">
        ${canDelete ? '<button type="button" class="btn-danger" id="btn-del-prof">Padam</button>' : ''}
        <button type="submit" class="btn-primary">${existing ? 'Simpan' : 'Cipta Ruang'}</button>
      </div>
    </form>
  `;

  openSheet(existing ? 'Edit Ruang' : 'Ruang Baru', bodyHtml, (sheet) => {
    const nameInput = sheet.querySelector('#prof-name');
    setTimeout(() => nameInput?.focus(), 50);

    sheet.querySelectorAll('[data-prof-preset]').forEach((b) => {
      b.addEventListener('click', () => {
        nameInput.value = b.dataset.profPreset;
      });
    });

    sheet.querySelectorAll('[data-p-color]').forEach((b) => {
      b.addEventListener('click', () => {
        selColor = b.dataset.pColor;
        sheet.querySelectorAll('[data-p-color]').forEach((x) => x.classList.toggle('active', x.dataset.pColor === selColor));
      });
    });

    sheet.querySelector('#profile-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const val = nameInput.value.trim();
      if (!val) return;
      if (existing) {
        updateProfile(existing.id, val, selColor);
        closeSheet();
        showToast('Ruang dikemaskini');
        render();
      } else {
        const created = createProfile(val, selColor);
        setActiveSyncProfile(created.id);
        ui.filterChannelId = 'all';
        ui.filterWallet = 'all';
        closeSheet();
        showToast(`Ruang "${created.name}" dicipta`);
        render();
      }
    });

    sheet.querySelector('#btn-del-prof')?.addEventListener('click', () => {
      if (!confirm(`Padam ruang "${existing.name}" beserta semua rekod di dalamnya?`)) return;
      if (deleteProfile(existing.id)) {
        clearSyncProfileData(existing.id);
        setActiveSyncProfile(getActiveProfile().id);
        ui.filterChannelId = 'all';
        ui.filterWallet = 'all';
        closeSheet();
        showToast('Ruang dipadam');
        render();
      }
    });
  });
}

function openProfileSheet() {
  const profiles = getProfiles();
  const active = getActiveProfile();

  const bodyHtml = `
    <div class="form-stack">
      <div class="list-card">
        ${profiles.map((p) => {
          const isCur = p.id === active.id;
          const cnt = getProfileTxCount(p.id);
          return `
            <div class="list-row">
              <button type="button" class="row-main" data-pick-prof="${esc(p.id)}" style="text-align:left; display:flex; align-items:center; gap:10px;">
                <span class="dot" style="background:${p.color}; width:10px; height:10px;"></span>
                <div style="min-width:0;">
                  <div class="row-title">${esc(p.name)} ${isCur ? '<span class="badge income" style="margin-left:4px;">Aktif</span>' : ''}</div>
                  <div class="row-sub num">${cnt} rekod</div>
                </div>
              </button>
              <button type="button" class="link-btn" data-edit-prof="${esc(p.id)}">Edit</button>
            </div>
          `;
        }).join('')}
      </div>
      <button type="button" class="btn-primary" id="btn-new-profile">+ Ruang Baru</button>
    </div>
  `;

  openSheet('Ruang Cash Flow', bodyHtml, (sheet) => {
    sheet.querySelectorAll('[data-pick-prof]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.pickProf;
        if (id === active.id) {
          closeSheet();
          return;
        }
        selectAndRenderProfile(id);
        showToast(`Ditukar ke ${getActiveProfile().name}`);
      });
    });

    sheet.querySelectorAll('[data-edit-prof]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const prof = getProfiles().find((p) => p.id === btn.dataset.editProf);
        if (prof) openCreateOrEditProfileSheet(prof);
      });
    });

    sheet.querySelector('#btn-new-profile')?.addEventListener('click', () => {
      openCreateOrEditProfileSheet();
    });
  });
}

function render() {
  applyTheme();
  updateProfileHeader();
  updateKawalanDot();
  if (ui.activeTab === 'dashboard') renderDashboard();
  else if (ui.activeTab === 'records') renderRecords();
  else if (ui.activeTab === 'budgets') renderBudgets();
  else if (ui.activeTab === 'channels') renderChannels();
}

document.getElementById('btn-switch-profile')?.addEventListener('click', () => {
  openProfileSheet();
});

if (syncPill) {
  syncPill.style.cursor = 'pointer';
  syncPill.title = 'Ketik untuk sync dengan Google Sheets';
  syncPill.addEventListener('click', () => syncPullFromSheet(false));
}

document.getElementById('btn-toggle-theme')?.addEventListener('click', () => {
  const next = getState().theme === 'dark' ? 'light' : 'dark';
  setTheme(next);
  applyTheme();
});

document.getElementById('btn-open-quick-add')?.addEventListener('click', () => {
  openTransactionSheet();
});

document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => setActiveTab(btn.dataset.tab));
});

const isLocalHost = location.hostname === '127.0.0.1' || location.hostname === 'localhost';
if ('serviceWorker' in navigator && !isLocalHost) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

setActiveSyncProfile(getActiveProfile().id);
render();
if (getSyncConfig().autoSync && getSyncConfig().sheetUrl && navigator.onLine) {
  syncPullFromSheet(true);
}
