import {
  getState,
  setTheme,
  toggleHideBalances,
  getCategoryById,
  getWalletById,
  getMonthTransactions,
  getPreviousMonthSummary,
  getCategoryBreakdown,
  getDailySpending,
  getCategoryTransactions,
  getChannelFlow,
  getBudgetStatus,
  getTotalBudgetOverview,
  getSafeToSpendToday,
  getCashflowHealthScore,
  getCommitmentsStatus,
  getCumulativeBurnSeries,
  getFilteredMonthlyTrend,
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
} from './store.js?v=21';
import { parseQuickInput } from './parser.js?v=21';
import {
  renderCategoryDonutChart,
  renderCategoryList,
  renderSixMonthChart,
  renderMonthPaceChart,
} from './charts.js?v=21';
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
} from './sync.js?v=21';
import { getLang, setLang, t, getCategoryDisplayName } from './i18n.js?v=21';

let isPullingSheet = false;
let lastAutoPullAt = 0;
let resumeFollowUpTimer = null;

const now = new Date();
const ui = {
  activeTab: 'dashboard', // 'dashboard' | 'money' | 'analytics' | 'settings'
  moneySubTab: 'records', // 'records' | 'budgets' | 'commitments'
  chartTab: '6months', // '6months' | 'pace'
  filterChannelId: 'all',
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
const langBtn = document.getElementById('btn-toggle-lang');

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

function updateSyncPill(pulling = false) {
  if (!syncPill) return;
  const cfg = getSyncConfig();
  if (!cfg.sheetUrl) {
    syncPill.hidden = true;
    return;
  }
  syncPill.hidden = false;
  syncPill.title = t('sync_tooltip');
  if (pulling || isPullingSheet) {
    syncPill.className = 'sync-pill';
    syncPill.textContent = `${t('sync_active')}...`;
  } else if (cfg.pendingQueue.length > 0) {
    syncPill.className = 'sync-pill pending';
    syncPill.textContent = t('sync_pending', { count: cfg.pendingQueue.length });
  } else if (cfg.autoSync) {
    syncPill.className = 'sync-pill';
    syncPill.textContent = t('sync_active');
  } else {
    syncPill.className = 'sync-pill pending';
    syncPill.textContent = t('sync_manual');
  }
}

onSyncChange(() => updateSyncPill(false));

function applyTheme() {
  const { theme } = getState();
  document.documentElement.setAttribute('data-theme', theme);
  if (metaTheme) {
    metaTheme.setAttribute('content', theme === 'dark' ? '#0B0F17' : '#F4F6FA');
  }
  updateSyncPill();
}

function applyLanguage() {
  const lang = getLang();
  document.documentElement.lang = lang;
  if (langBtn) {
    langBtn.textContent = lang === 'en' ? 'EN' : 'BM';
    langBtn.setAttribute('aria-label', t('aria_toggle_lang'));
  }
  document.getElementById('btn-switch-profile')?.setAttribute('aria-label', t('aria_switch_profile'));
  document.getElementById('btn-toggle-theme')?.setAttribute('aria-label', t('aria_toggle_theme'));
  document.getElementById('btn-open-quick-add')?.setAttribute('aria-label', t('aria_add_tx'));

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (key) el.textContent = t(key);
  });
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
  if (tab === 'dashboard' || tab === 'money' || tab === 'analytics') {
    maybeAutoPull(false, false);
  }
}

function openSheet(title, bodyHtml, onMount) {
  modalRoot.innerHTML = `
    <div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="sheet-handle"></div>
      <div class="sheet-head">
        <h3 class="sheet-title">${esc(title)}</h3>
        <button type="button" class="icon-btn" id="btn-close-sheet" aria-label="${esc(t('aria_close'))}">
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
    ? { name: t('transfer_label'), color: '#6B7280' }
    : getCategoryById(tx.categoryId);
  const catLabel = tx.type === 'transfer' ? cat.name : getCategoryDisplayName(cat);
  const wallet = getWalletById(tx.walletId);
  const amountClass = tx.type === 'income' ? 'text-income' : tx.type === 'expense' ? 'text-expense' : '';
  const prefix = tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : '';

  return `
    <button type="button" class="list-row" data-tx-id="${esc(tx.id)}">
      <span class="dot" style="background:${cat.color};"></span>
      <div class="row-main">
        <div class="row-title">${esc(tx.note || catLabel)}</div>
        <div class="row-sub">${esc(catLabel)} · ${esc(wallet?.name || '')}</div>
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
      const tx = getState().transactions.find((tItem) => tItem.id === btn.dataset.txId);
      if (tx) openTransactionSheet(tx);
    });
  });
}

function renderMonthSwitcherHtml() {
  return `
    <div class="month-switcher">
      <button type="button" class="month-btn" id="btn-prev-month" aria-label="${esc(t('aria_prev_month'))}">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg>
      </button>
      <span class="month-label">${esc(formatMonthLabel(ui.year, ui.month, true))}</span>
      <button type="button" class="month-btn" id="btn-next-month" aria-label="${esc(t('aria_next_month'))}">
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
  const catLabel = getCategoryDisplayName(cat);
  const txs = getCategoryTransactions(ui.year, ui.month, categoryId).filter((tx) =>
    ui.filterChannelId === 'all' || tx.walletId === ui.filterChannelId
  );
  const total = txs.reduce((s, tx) => s + (Number(tx.amount) || 0), 0);

  const bodyHtml = `
    <div class="form-stack">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <div>
          <div class="text-muted" style="font-size:0.78rem;">${esc(formatMonthLabel(ui.year, ui.month, true))} · ${esc(t('records_count', { count: txs.length }))}</div>
          <div class="num text-expense" style="font-size:1.25rem; font-weight:700;">${formatRM(total, hideBalances)}</div>
        </div>
        <button type="button" class="btn-sm" id="btn-add-in-cat">${esc(t('btn_add_short'))}</button>
      </div>
      ${txs.length
        ? `<div class="list-card">${txs.map((tx) => renderTxRow(tx, hideBalances)).join('')}</div>`
        : `<div class="empty-box">${esc(t('no_tx_in_cat'))}</div>`}
    </div>
  `;

  openSheet(catLabel, bodyHtml, (sheet) => {
    bindTxClicks(sheet);
    sheet.querySelector('#btn-add-in-cat')?.addEventListener('click', () => {
      openTransactionSheet({ type: 'expense', categoryId, date: toISODate(new Date()) });
    });
  });
}

function renderDeltaPill(current, previous, invertGood = false) {
  if (!previous || previous <= 0) {
    return `<span class="kpi-delta">${esc(t('vs_last_month_dash'))}</span>`;
  }
  const pct = Math.round(((current - previous) / previous) * 100);
  const sign = pct > 0 ? '+' : '';
  let cls = '';
  if (pct !== 0) {
    const isGood = invertGood ? pct < 0 : pct > 0;
    cls = isGood ? 'good' : 'bad';
  }
  return `<span class="kpi-delta ${cls} num">${esc(t('vs_last_month_val', { delta: `${sign}${pct}%` }))}</span>`;
}

function renderDashboard() {
  const { hideBalances } = getState();
  const allMonthTxs = getMonthTransactions(ui.year, ui.month);
  const channelTxs = ui.filterChannelId === 'all'
    ? allMonthTxs
    : allMonthTxs.filter((tx) => tx.walletId === ui.filterChannelId);

  let income = 0;
  let expense = 0;
  for (const tx of channelTxs) {
    if (tx.type === 'income') income += Number(tx.amount) || 0;
    else if (tx.type === 'expense') expense += Number(tx.amount) || 0;
  }
  const net = income - expense;
  const savingsRate = income > 0 ? Math.round((net / income) * 100) : 0;
  const spentPct = income > 0 ? Math.round((expense / income) * 100) : 0;
  const ratioWidth = income > 0 ? Math.min(100, spentPct) : 0;
  const safeToday = getSafeToSpendToday(ui.year, ui.month);
  const commitments = getCommitmentsStatus(ui.year, ui.month);
  const channelFlows = getChannelFlow(ui.year, ui.month);

  const nowDate = new Date();
  const daysInMonth = new Date(ui.year, ui.month + 1, 0).getDate();
  const elapsedDays = (nowDate.getFullYear() === ui.year && nowDate.getMonth() === ui.month)
    ? Math.max(1, nowDate.getDate())
    : daysInMonth;
  const avgPerDay = expense / elapsedDays;

  const catTotals = new Map();
  for (const tx of channelTxs) {
    if (tx.type !== 'expense') continue;
    catTotals.set(tx.categoryId, (catTotals.get(tx.categoryId) || 0) + (Number(tx.amount) || 0));
  }
  const breakdown = Array.from(catTotals.entries())
    .map(([categoryId, amount]) => {
      const cat = getCategoryById(categoryId);
      return {
        categoryId,
        name: cat.name,
        displayName: getCategoryDisplayName(cat),
        color: cat.color,
        amount,
        percent: expense > 0 ? Math.round((amount / expense) * 100) : 0,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  const recentTxs = channelTxs.slice(0, 4);

  let latestAltMonth = null;
  if (recentTxs.length === 0) {
    const allTxs = getState().transactions
      .filter((tx) => tx.date && (ui.filterChannelId === 'all' || tx.walletId === ui.filterChannelId))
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

  const activeWallet = ui.filterChannelId === 'all' ? null : getWalletById(ui.filterChannelId);
  const doneBills = commitments.filter((c) => c.paid).length;
  const totalBills = commitments.length;
  const billsLeft = totalBills - doneBills;
  const billsPct = totalBills > 0 ? Math.round((doneBills / totalBills) * 100) : 0;

  const accountStripHtml = `
    <div class="account-strip" role="tablist" aria-label="${esc(t('accounts_channels'))}">
      <button type="button" class="acc-chip ${ui.filterChannelId === 'all' ? 'active' : ''}" data-acc-chip="all">
        <div class="acc-chip-head">
          <span class="dot" style="background:var(--accent);"></span>
          <span class="acc-chip-name">${esc(t('all_accounts'))}</span>
        </div>
        <div class="acc-chip-sub num">${esc(t('all_accounts_sub', { count: channelFlows.length }))}</div>
      </button>
      ${channelFlows.map((w) => `
        <button type="button" class="acc-chip ${ui.filterChannelId === w.id ? 'active' : ''}" data-acc-chip="${esc(w.id)}">
          <div class="acc-chip-head">
            <span class="dot" style="background:${w.color};"></span>
            <span class="acc-chip-name">${esc(w.name)}</span>
          </div>
          <div class="acc-chip-sub num ${w.outflow > 0 ? 'text-expense' : ''}">${esc(t('chart_out'))} ${formatRM(w.outflow, hideBalances)}</div>
        </button>
      `).join('')}
    </div>
  `;

  const safeSubText = safeToday.source === 'none'
    ? t('safe_setup_hint')
    : safeToday.isOver
      ? t('safe_over_limit', { amount: formatRM(Math.abs(safeToday.pool), hideBalances) })
      : t(safeToday.source === 'budget' ? 'safe_based_budget' : 'safe_based_income');

  appMain.innerHTML = `
    <div class="top-controls">
      ${renderMonthSwitcherHtml()}
      <span class="text-muted" style="font-size:0.76rem; font-weight:600;">${esc(activeWallet ? activeWallet.name : getActiveProfile().name)}</span>
    </div>

    <section class="pulse-card">
      <div class="pulse-top">
        <span class="pulse-label">${esc(t('cash_pulse'))} · ${net >= 0 ? esc(t('surplus')) : esc(t('deficit'))}</span>
        <button type="button" class="pulse-eye-btn" id="btn-toggle-privacy" aria-label="${esc(t('aria_toggle_privacy'))}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${eyeSvg}</svg>
        </button>
      </div>
      <div class="pulse-value num ${net > 0 ? 'is-income' : net < 0 ? 'is-expense' : ''}">${formatRM(net, hideBalances, true)}</div>
      <div class="ratio-wrap">
        <div class="ratio-track">
          <div class="ratio-fill ${spentPct > 95 ? 'danger' : spentPct > 75 ? 'warn' : ''}" style="width:${ratioWidth}%;"></div>
        </div>
        <div class="ratio-caption num">${income > 0 ? esc(t('spent_ratio', { pct: spentPct })) : esc(t('no_income_ratio'))}</div>
      </div>
      <div class="pulse-metrics">
        <div>
          <div class="pulse-metric-label">${esc(t('kpi_income'))}</div>
          <div class="pulse-metric-val num is-in">${formatRM(income, hideBalances)}</div>
        </div>
        <div>
          <div class="pulse-metric-label">${esc(t('kpi_expenses'))}</div>
          <div class="pulse-metric-val num is-out">${formatRM(expense, hideBalances)}</div>
        </div>
        <div>
          <div class="pulse-metric-label">${esc(t('kpi_savings_rate'))}</div>
          <div class="pulse-metric-val num ${savingsRate >= 0 ? 'is-in' : 'is-out'}">${income > 0 ? `${savingsRate}%` : '0%'}</div>
        </div>
      </div>
    </section>

    <button type="button" class="safe-card ${safeToday.isOver ? 'is-over' : ''}" id="btn-safe-setup">
      <div style="min-width:0;">
        <div class="safe-title">${esc(t('safe_to_spend_title'))} · <span class="text-muted num" style="font-weight:500;">${esc(t('safe_days_left', { days: safeToday.remainingDays }))}</span></div>
        <div class="safe-sub">${esc(safeSubText)}</div>
      </div>
      <div class="safe-right num">
        ${safeToday.source === 'none'
          ? '<span class="safe-amount">—</span>'
          : `<span class="safe-amount">${formatRM(safeToday.dailySafe, hideBalances)}</span><span class="safe-unit">${esc(t('safe_per_day'))}</span>`}
      </div>
    </button>

    ${accountStripHtml}

    <section class="card">
      <div class="section-head">
        <div>
          <h2 class="section-title">${esc(t('spending_analytics'))}</h2>
          <div class="text-muted" style="font-size:0.74rem; margin-top:2px;">${esc(t('category_share'))}</div>
        </div>
        <button type="button" class="link-btn" id="btn-go-analytics">${esc(t('analytics_link'))}</button>
      </div>
      <div id="dash-donut-chart"></div>
    </section>

    ${totalBills > 0 ? `
      <button type="button" class="card" id="btn-go-bills" style="text-align:left; width:100%;">
        <div class="section-head" style="margin-bottom:8px;">
          <div>
            <h2 class="section-title">${esc(t('left_this_month'))}</h2>
            <div class="text-muted" style="font-size:0.74rem; margin-top:2px;">${esc(t('tap_to_manage'))}</div>
          </div>
          <span class="badge ${billsLeft === 0 ? 'income' : ''}" style="${billsLeft > 0 ? 'background:var(--accent-soft); color:var(--accent);' : ''}">
            ${billsLeft === 0 ? esc(t('bills_all_done')) : esc(t('bills_left', { count: billsLeft }))}
          </span>
        </div>
        <div style="display:flex; justify-content:space-between; font-size:0.76rem;" class="text-muted num">
          <span>${esc(t('completed_of', { done: doneBills, total: totalBills }))}</span>
          <span>${billsPct}%</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width:${billsPct}%;"></div>
        </div>
      </button>
    ` : ''}

    <section>
      <div class="section-head">
        <h2 class="section-title">${esc(t('recent_records'))}</h2>
        <button type="button" class="link-btn" id="btn-see-all-tx">${esc(t('see_all'))}</button>
      </div>
      ${recentTxs.length
        ? `<div class="list-card">${recentTxs.map((tx) => renderTxRow(tx, hideBalances)).join('')}</div>`
        : `<div class="card empty-box">
            <div>${esc(t('no_records_month', { month: formatMonthLabel(ui.year, ui.month, true) }))}</div>
            ${latestAltMonth ? `<button type="button" class="btn-secondary" id="btn-jump-latest-month" style="margin-top:10px;">${esc(t('view_records_month', { month: latestAltMonth.label }))}</button>` : ''}
          </div>`}
    </section>
  `;

  bindMonthSwitcher(appMain);

  appMain.querySelectorAll('[data-acc-chip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.filterChannelId = btn.dataset.accChip;
      renderDashboard();
    });
  });

  appMain.querySelector('#btn-toggle-privacy')?.addEventListener('click', () => {
    toggleHideBalances();
    render();
  });

  appMain.querySelector('#btn-safe-setup')?.addEventListener('click', () => {
    ui.moneySubTab = 'budgets';
    setActiveTab('money');
  });

  appMain.querySelector('#btn-go-analytics')?.addEventListener('click', () => {
    setActiveTab('analytics');
  });

  appMain.querySelector('#btn-go-bills')?.addEventListener('click', () => {
    ui.moneySubTab = 'commitments';
    setActiveTab('money');
  });

  appMain.querySelector('#btn-see-all-tx')?.addEventListener('click', () => {
    ui.moneySubTab = 'records';
    setActiveTab('money');
  });

  appMain.querySelector('#btn-jump-latest-month')?.addEventListener('click', () => {
    if (!latestAltMonth) return;
    ui.year = latestAltMonth.year;
    ui.month = latestAltMonth.month;
    render();
  });

  renderCategoryDonutChart(
    appMain.querySelector('#dash-donut-chart'),
    breakdown,
    expense,
    hideBalances,
    (catId) => openCategoryDrillDown(catId)
  );

  bindTxClicks(appMain);
}

function triggerAutoSync(action, txOrId) {
  const { categories, wallets } = getState();
  const sheetName = getSheetTabName(getActiveProfile().name);
  enqueueAndSync(action, txOrId, categories, wallets, sheetName).catch(() => {});
}

function renderMoney() {
  const { hideBalances, wallets } = getState();
  let subHtml = '';

  if (ui.moneySubTab === 'records') {
    const monthTxs = getMonthTransactions(ui.year, ui.month);
    const filtered = monthTxs.filter((tx) => {
      if (ui.filterType !== 'all' && tx.type !== ui.filterType) return false;
      if (ui.filterWallet !== 'all' && tx.walletId !== ui.filterWallet && tx.toWalletId !== ui.filterWallet) return false;
      if (ui.searchQuery) {
        const q = ui.searchQuery.toLowerCase();
        const cat = getCategoryDisplayName(getCategoryById(tx.categoryId)).toLowerCase();
        const wallet = (getWalletById(tx.walletId)?.name || '').toLowerCase();
        const note = (tx.note || '').toLowerCase();
        if (!cat.includes(q) && !note.includes(q) && !wallet.includes(q)) return false;
      }
      return true;
    });

    const groups = new Map();
    for (const tx of filtered) {
      if (!groups.has(tx.date)) groups.set(tx.date, []);
      groups.get(tx.date).push(tx);
    }

    const groupsHtml = Array.from(groups.entries()).map(([date, list]) => {
      const dayOut = list.filter((tx) => tx.type === 'expense').reduce((s, tx) => s + Number(tx.amount), 0);
      const dayIn = list.filter((tx) => tx.type === 'income').reduce((s, tx) => s + Number(tx.amount), 0);
      return `
        <div>
          <div class="date-group-head">
            <span>${esc(formatDateShort(date))}</span>
            <span class="num">
              ${dayIn > 0 ? `<span class="text-income">+${formatRM(dayIn, hideBalances)}</span> ` : ''}
              ${dayOut > 0 ? `<span class="text-expense">-${formatRM(dayOut, hideBalances)}</span>` : ''}
            </span>
          </div>
          <div class="list-card">
            ${list.map((tx) => renderTxRow(tx, hideBalances)).join('')}
          </div>
        </div>
      `;
    }).join('');

    subHtml = `
      <div class="search-row">
        <input type="search" class="input" id="rec-search" placeholder="${esc(t('search_placeholder'))}" value="${esc(ui.searchQuery)}" />
        <button type="button" class="btn-secondary" id="btn-quick-csv" style="padding:10px 12px; font-size:0.78rem;">${esc(t('csv_btn'))}</button>
      </div>

      <div class="top-controls" style="gap:8px;">
        <div class="segmented seg-3" style="flex:1;">
          ${[
            { id: 'all', label: t('filter_all') },
            { id: 'expense', label: t('filter_expense') },
            { id: 'income', label: t('filter_income') },
          ].map((f) => `<button type="button" class="seg-btn ${ui.filterType === f.id ? 'active' : ''}" data-type-filter="${f.id}">${esc(f.label)}</button>`).join('')}
        </div>
        <select class="compact-select" id="rec-wallet" aria-label="${esc(t('filter_all_acc'))}">
          <option value="all">${esc(t('filter_all_acc'))}</option>
          ${wallets.map((w) => `<option value="${esc(w.id)}" ${ui.filterWallet === w.id ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}
        </select>
      </div>

      ${groupsHtml || `<div class="card empty-box">${esc(t('no_records_found'))}</div>`}
    `;
  } else if (ui.moneySubTab === 'budgets') {
    const budgets = getBudgetStatus(ui.year, ui.month);
    subHtml = `
      <div class="section-head" style="margin-bottom:0;">
        <h2 class="section-title">${esc(t('monthly_budgets'))}</h2>
        <button type="button" class="btn-sm" id="btn-add-budget">${esc(t('btn_add_plus'))}</button>
      </div>

      ${budgets.length ? `
        <div class="list-card">
          ${budgets.map((b) => `
            <button type="button" class="list-row" data-edit-budget="${esc(b.categoryId)}" style="flex-direction:column; align-items:stretch; gap:6px;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <div style="display:flex; align-items:center; gap:8px;">
                  <span class="dot" style="background:${b.color};"></span>
                  <span style="font-weight:600;">${esc(b.displayName || b.name)}</span>
                </div>
                <span class="badge ${b.status === 'exceeded' ? 'expense' : b.status === 'warning' ? 'warning' : 'income'} num">${b.pct}%</span>
              </div>
              <div class="progress-track" style="margin-top:0;">
                <div class="progress-fill ${b.status === 'exceeded' ? 'danger' : b.status === 'warning' ? 'warning' : ''}" style="width:${Math.min(100, b.pct)}%"></div>
              </div>
              <div style="display:flex; justify-content:space-between; font-size:0.76rem;" class="text-muted num">
                <span>${esc(t('spent_short'))} ${formatRM(b.spent, hideBalances)}</span>
                <span>${esc(t('limit_short'))} ${formatRM(b.limit, hideBalances)}</span>
              </div>
            </button>
          `).join('')}
        </div>
      ` : `<div class="card empty-box">${esc(t('no_budgets_yet'))}</div>`}
    `;
  } else {
    const commitments = getCommitmentsStatus(ui.year, ui.month);
    subHtml = `
      <div class="section-head" style="margin-bottom:0;">
        <h2 class="section-title">${esc(t('fixed_bills'))}</h2>
        <button type="button" class="btn-sm" id="btn-add-commitment">${esc(t('btn_add_plus'))}</button>
      </div>

      ${commitments.length ? `
        <div class="list-card">
          ${commitments.map((c) => {
            const w = getWalletById(c.walletId);
            return `
              <div class="list-row">
                <div class="row-main" data-edit-com="${esc(c.id)}" style="cursor:pointer;">
                  <div class="row-title">${esc(c.name)}</div>
                  <div class="row-sub num">${formatRM(c.amount, hideBalances)} · ${esc(t('hb_day', { day: c.dueDay }))} · ${esc(w?.name || '')}</div>
                </div>
                ${c.paid
                  ? `<span class="badge income">${esc(t('bill_paid'))}</span>`
                  : `<button type="button" class="btn-sm" data-pay-com="${esc(c.id)}">${esc(t('bill_pay'))}</button>`}
              </div>
            `;
          }).join('')}
        </div>
      ` : `<div class="card empty-box">${esc(t('no_bills_yet'))}</div>`}
    `;
  }

  appMain.innerHTML = `
    <div class="top-controls">
      ${renderMonthSwitcherHtml()}
    </div>

    <div class="segmented seg-3">
      <button type="button" class="seg-btn ${ui.moneySubTab === 'records' ? 'active' : ''}" data-money-tab="records">${esc(t('sub_records'))}</button>
      <button type="button" class="seg-btn ${ui.moneySubTab === 'budgets' ? 'active' : ''}" data-money-tab="budgets">${esc(t('sub_budgets'))}</button>
      <button type="button" class="seg-btn ${ui.moneySubTab === 'commitments' ? 'active' : ''}" data-money-tab="commitments">${esc(t('sub_commitments'))}</button>
    </div>

    ${subHtml}
  `;

  bindMonthSwitcher(appMain);

  appMain.querySelectorAll('[data-money-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.moneySubTab = btn.dataset.moneyTab;
      renderMoney();
    });
  });

  if (ui.moneySubTab === 'records') {
    bindTxClicks(appMain);

    const searchInput = appMain.querySelector('#rec-search');
    searchInput?.addEventListener('input', (e) => {
      ui.searchQuery = e.target.value;
      renderMoney();
      const nextInput = appMain.querySelector('#rec-search');
      if (nextInput) {
        nextInput.focus();
        nextInput.setSelectionRange(nextInput.value.length, nextInput.value.length);
      }
    });

    appMain.querySelector('#btn-quick-csv')?.addEventListener('click', () => {
      downloadFile(`duitflow-records-${toISODate(new Date())}.csv`, exportCSV(), 'text/csv;charset=utf-8');
      showToast(t('toast_csv_done'));
    });

    appMain.querySelector('#rec-wallet')?.addEventListener('change', (e) => {
      ui.filterWallet = e.target.value;
      renderMoney();
    });

    appMain.querySelectorAll('[data-type-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.filterType = btn.dataset.typeFilter;
        renderMoney();
      });
    });
  } else if (ui.moneySubTab === 'budgets') {
    appMain.querySelector('#btn-add-budget')?.addEventListener('click', () => openBudgetSheet());
    appMain.querySelectorAll('[data-edit-budget]').forEach((el) => {
      el.addEventListener('click', () => openBudgetSheet(el.dataset.editBudget));
    });
  } else {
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
          showToast(t('toast_com_paid', { name: tx.note }));
          render();
        }
      });
    });
  }
}

function renderAnalytics() {
  const { hideBalances, wallets } = getState();
  const allMonthTxs = getMonthTransactions(ui.year, ui.month);
  const channelTxs = ui.filterChannelId === 'all'
    ? allMonthTxs
    : allMonthTxs.filter((tx) => tx.walletId === ui.filterChannelId);

  let expense = 0;
  for (const tx of channelTxs) {
    if (tx.type === 'expense') expense += Number(tx.amount) || 0;
  }

  const catTotals = new Map();
  for (const tx of channelTxs) {
    if (tx.type !== 'expense') continue;
    catTotals.set(tx.categoryId, (catTotals.get(tx.categoryId) || 0) + (Number(tx.amount) || 0));
  }
  const breakdown = Array.from(catTotals.entries())
    .map(([categoryId, amount]) => {
      const cat = getCategoryById(categoryId);
      return {
        categoryId,
        name: cat.name,
        displayName: getCategoryDisplayName(cat),
        color: cat.color,
        amount,
        percent: expense > 0 ? Math.round((amount / expense) * 100) : 0,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  const filters = { walletId: ui.filterChannelId };
  const trend = getFilteredMonthlyTrend(ui.year, ui.month, filters, 12);
  const burnData = getCumulativeBurnSeries(ui.year, ui.month, filters);
  const channelFlows = getChannelFlow(ui.year, ui.month);
  const health = getCashflowHealthScore(ui.year, ui.month);
  const hRadius = 32;
  const hCirc = 2 * Math.PI * hRadius;
  const hStroke = !health.hasData ? 'var(--text-dim)' : health.score >= 80 ? '#10B981' : health.score >= 55 ? '#F59E0B' : '#EF4444';
  const hLen = health.hasData ? Math.max(4, (health.score / 100) * hCirc) : 0;

  appMain.innerHTML = `
    <div class="top-controls">
      ${renderMonthSwitcherHtml()}
      <select class="compact-select" id="ana-channel-filter" aria-label="${esc(t('filter_all_acc'))}">
        <option value="all">${esc(t('filter_all_acc'))}</option>
        ${wallets.map((w) => `<option value="${esc(w.id)}" ${ui.filterChannelId === w.id ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}
      </select>
    </div>

    <section class="card health-card">
      <div class="health-ring-wrap">
        <svg viewBox="0 0 80 80" style="display:block; width:100%; height:auto;" role="img" aria-label="${esc(t('health_title'))}">
          <circle cx="40" cy="40" r="${hRadius}" fill="none" stroke="var(--surface-2)" stroke-width="7" />
          ${health.hasData ? `<circle cx="40" cy="40" r="${hRadius}" fill="none" stroke="${hStroke}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${hLen.toFixed(2)} ${(hCirc - hLen).toFixed(2)}" transform="rotate(-90 40 40)" />` : ''}
        </svg>
        <div class="health-ring-center">
          <div class="health-grade num">${esc(health.grade)}</div>
          <div class="health-score-num num">${health.hasData ? `${health.score}/100` : '—'}</div>
        </div>
      </div>
      <div class="health-body">
        <h2 class="section-title">${esc(t('health_title'))}</h2>
        <div class="health-insight">${esc(t(health.insightKey, health.insightVars))}</div>
        ${health.hasData ? `
          <div class="health-pills num">
            <span class="health-pill">${esc(t('health_savings'))} ${health.savingsPts}/45</span>
            <span class="health-pill">${esc(t('health_budget'))} ${health.budgetPts}/35</span>
            <span class="health-pill">${esc(t('health_bills'))} ${health.billsPts}/20</span>
          </div>
        ` : ''}
      </div>
    </section>

    <div class="dash-grid">
      <section class="card">
        <div class="section-head">
          <div>
            <h2 class="section-title">${esc(t('spending_analytics'))}</h2>
            <div class="text-muted" style="font-size:0.74rem; margin-top:2px;">${esc(t('category_share'))}</div>
          </div>
        </div>
        <div id="ana-donut-chart"></div>
      </section>

      <section class="card">
        <div class="section-head">
          <h2 class="section-title">${esc(t('cashflow_chart'))}</h2>
          <div class="segmented" style="width:auto;">
            <button type="button" class="seg-btn ${ui.chartTab === '6months' ? 'active' : ''}" data-chart-tab="6months" style="padding:5px 10px; font-size:0.74rem;">${esc(t('tab_6months'))}</button>
            <button type="button" class="seg-btn ${ui.chartTab === 'pace' ? 'active' : ''}" data-chart-tab="pace" style="padding:5px 10px; font-size:0.74rem;">${esc(t('tab_this_month'))}</button>
          </div>
        </div>
        <div id="ana-trend-chart"></div>
      </section>
    </div>

    <section class="card">
      <div class="section-head">
        <h2 class="section-title">${esc(t('where_money_goes'))}</h2>
        <span class="text-muted" style="font-size:0.75rem;">${esc(t('tap_category'))}</span>
      </div>
      <div id="ana-cat-list"></div>
    </section>

    <section>
      <div class="section-head">
        <h2 class="section-title">${esc(t('flow_by_account'))}</h2>
      </div>
      <div class="list-card">
        ${channelFlows.map((c) => `
          <div class="list-row">
            <span class="dot" style="background:${c.color};"></span>
            <div class="row-main">
              <div class="row-title">${esc(c.name)}</div>
              <div class="row-sub">${esc(c.type)} · ${esc(t('records_this_month', { count: c.txCount }))}</div>
            </div>
            <div class="row-amount num" style="font-size:0.82rem;">
              <div class="text-income">+${formatRM(c.inflow, hideBalances)}</div>
              <div class="text-expense">-${formatRM(c.outflow, hideBalances)}</div>
            </div>
          </div>
        `).join('')}
      </div>
    </section>
  `;

  bindMonthSwitcher(appMain);

  appMain.querySelector('#ana-channel-filter')?.addEventListener('change', (e) => {
    ui.filterChannelId = e.target.value;
    renderAnalytics();
  });

  renderCategoryDonutChart(
    appMain.querySelector('#ana-donut-chart'),
    breakdown,
    expense,
    hideBalances,
    (catId) => openCategoryDrillDown(catId)
  );

  renderCategoryList(
    appMain.querySelector('#ana-cat-list'),
    breakdown,
    expense,
    hideBalances,
    (catId) => openCategoryDrillDown(catId)
  );

  const chartEl = appMain.querySelector('#ana-trend-chart');
  if (ui.chartTab === 'pace') {
    renderMonthPaceChart(chartEl, burnData, hideBalances);
  } else {
    renderSixMonthChart(chartEl, trend, hideBalances);
  }

  appMain.querySelectorAll('[data-chart-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.chartTab = btn.dataset.chartTab;
      renderAnalytics();
    });
  });
}

function renderSettings() {
  const { hideBalances, theme } = getState();
  const lang = getLang();
  const channelFlows = getChannelFlow(ui.year, ui.month);
  const syncCfg = getSyncConfig();
  const scriptCode = getGoogleAppsScriptCode();
  const activeSheetTab = getSheetTabName(getActiveProfile().name);

  appMain.innerHTML = `
    <section class="card">
      <div class="section-head">
        <h2 class="section-title">${esc(t('appearance_lang'))}</h2>
      </div>
      <div class="form-stack">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:12px;">
          <span style="font-size:0.86rem; font-weight:500;">${esc(t('lang_label'))}</span>
          <div class="segmented" style="width:168px;">
            <button type="button" class="seg-btn ${lang === 'ms' ? 'active' : ''}" data-set-lang="ms">Melayu</button>
            <button type="button" class="seg-btn ${lang === 'en' ? 'active' : ''}" data-set-lang="en">English</button>
          </div>
        </div>
        <div style="display:flex; align-items:center; justify-content:space-between; gap:12px;">
          <span style="font-size:0.86rem; font-weight:500;">${esc(t('theme_label'))}</span>
          <div class="segmented" style="width:168px;">
            <button type="button" class="seg-btn ${theme === 'dark' ? 'active' : ''}" data-set-theme="dark">${esc(t('theme_dark'))}</button>
            <button type="button" class="seg-btn ${theme === 'light' ? 'active' : ''}" data-set-theme="light">${esc(t('theme_light'))}</button>
          </div>
        </div>
      </div>
    </section>

    <section>
      <div class="section-head">
        <h2 class="section-title">${esc(t('accounts_channels'))}</h2>
        <button type="button" class="btn-sm" id="btn-add-wallet">${esc(t('btn_add_plus'))}</button>
      </div>
      <div class="list-card">
        ${channelFlows.map((c) => `
          <button type="button" class="list-row" data-wallet-id="${esc(c.id)}">
            <span class="dot" style="background:${c.color};"></span>
            <div class="row-main">
              <div class="row-title">${esc(c.name)}</div>
              <div class="row-sub">${esc(c.type)} · ${esc(t('records_this_month', { count: c.txCount }))}</div>
            </div>
            <div class="row-amount num text-expense">-${formatRM(c.outflow, hideBalances)}</div>
          </button>
        `).join('')}
      </div>
    </section>

    <section class="card">
      <div class="section-head">
        <h2 class="section-title">${esc(t('sheets_excel_title'))}</h2>
      </div>
      <div class="form-stack">
        <button type="button" class="btn-primary" id="btn-export-excel">${esc(t('export_excel', { month: formatMonthLabel(ui.year, ui.month) }))}</button>

        <div>
          <label class="field-label" for="sync-url-input">${esc(t('sheet_url_label'))}</label>
          <input type="url" class="input" id="sync-url-input" value="${esc(syncCfg.sheetUrl)}" placeholder="https://script.google.com/macros/s/.../exec" />
          <div class="text-muted" id="active-sheet-tab-hint" style="font-size:0.74rem; margin-top:5px;">
            ${t('sheet_tab_hint', { tab: esc(activeSheetTab) })}
          </div>
        </div>
        <label style="display:flex; align-items:center; gap:10px; font-size:0.85rem; cursor:pointer;">
          <input type="checkbox" id="sync-auto-toggle" ${syncCfg.autoSync ? 'checked' : ''} style="width:17px; height:17px;" />
          <span>${esc(t('autosync_toggle'))}</span>
        </label>
        <div class="btn-row">
          <button type="button" class="btn-secondary" id="btn-test-sync">${esc(t('btn_test_conn'))}</button>
          <button type="button" class="btn-secondary" id="btn-pull-sync">${esc(t('btn_pull_sync'))}</button>
          <button type="button" class="btn-secondary" id="btn-sync-all">${esc(t('btn_sync_all'))}</button>
        </div>
        ${syncCfg.pendingQueue.length > 0 ? `
          <button type="button" class="btn-secondary" id="btn-flush-queue">
            ${esc(t('btn_flush_queue', { count: syncCfg.pendingQueue.length }))}
          </button>
        ` : ''}
        <details>
          <summary style="font-weight:600; font-size:0.82rem; cursor:pointer; color:var(--text-muted);">${esc(t('backtap_summary'))}</summary>
          ${t('backtap_guide_html')}
        </details>
        <details>
          <summary style="font-weight:600; font-size:0.82rem; cursor:pointer; color:var(--text-muted);">${esc(t('apps_script_summary'))}</summary>
          ${t('apps_script_guide_html')}
          <button type="button" class="btn-secondary" id="btn-copy-gs" style="width:100%; margin-bottom:8px;">${esc(t('btn_copy_script'))}</button>
          <pre class="code-box">${esc(scriptCode)}</pre>
        </details>
      </div>
    </section>

    <section class="card">
      <details>
        <summary style="font-weight:600; font-size:0.9rem; cursor:pointer;">${esc(t('data_install_summary'))}</summary>
        <div class="form-stack" style="margin-top:12px;">
          <div class="btn-row">
            <button type="button" class="btn-secondary" id="btn-export-json">${esc(t('btn_backup_json'))}</button>
            <button type="button" class="btn-secondary" id="btn-export-csv">${esc(t('btn_export_csv'))}</button>
          </div>
          <div class="btn-row">
            <button type="button" class="btn-secondary" id="btn-import-json">${esc(t('btn_restore_json'))}</button>
            <button type="button" class="btn-secondary" id="btn-load-demo">${esc(t('btn_sample_data'))}</button>
          </div>
          <button type="button" class="btn-secondary" id="btn-force-update">${esc(t('btn_check_update'))}</button>
          <button type="button" class="btn-danger" id="btn-reset-empty">${esc(t('btn_clear_all'))}</button>
          <input type="file" id="import-file-input" accept="application/json,.json" hidden />
          <div style="border-top:1px solid var(--border); padding-top:10px;">
            <div style="font-size:0.84rem; font-weight:600;">${esc(t('install_guide_title'))}</div>
            ${t('install_guide_html')}
          </div>
        </div>
      </details>
    </section>
  `;

  appMain.querySelectorAll('[data-set-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setLang(btn.dataset.setLang);
      render();
    });
  });

  appMain.querySelectorAll('[data-set-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setTheme(btn.dataset.setTheme);
      render();
    });
  });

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
    const newUrl = urlInput.value.trim();
    const hadUrl = Boolean(getSyncConfig().sheetUrl);
    if (!hadUrl && newUrl.startsWith('https://script.google.com/')) {
      saveSyncConfig({ sheetUrl: newUrl, autoSync: true });
      if (autoToggle) autoToggle.checked = true;
    } else {
      saveSyncConfig({ sheetUrl: newUrl });
    }
    showToast(t('toast_url_saved'));
  });

  autoToggle?.addEventListener('change', () => {
    saveSyncConfig({ sheetUrl: urlInput.value.trim(), autoSync: autoToggle.checked });
    showToast(autoToggle.checked ? t('toast_autosync_on') : t('toast_autosync_off'));
  });

  appMain.querySelector('#btn-test-sync')?.addEventListener('click', async () => {
    const url = urlInput.value.trim();
    saveSyncConfig({ sheetUrl: url });
    try {
      showToast(t('toast_testing_conn'));
      const res = await testSheetConnection(url);
      showToast(res.message || t('toast_conn_ok'));
    } catch (err) {
      showToast(t('toast_conn_fail', { msg: err.message }));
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
      showToast(t('toast_pushing_all'));
      const pulled = await pullFromSheet(activeSheetTab);
      mergePulledTransactions(pulled);
      const { transactions, categories, wallets } = getState();
      const res = await syncAllToSheet(transactions, categories, wallets, activeSheetTab);
      showToast(t('toast_synced_tab', { count: res.count, tab: activeSheetTab }));
      render();
    } catch (err) {
      showToast(t('toast_sync_fail', { msg: err.message }));
    }
  });

  appMain.querySelector('#btn-flush-queue')?.addEventListener('click', async () => {
    try {
      const res = await flushSyncQueue();
      showToast(t('toast_queue_pushed', { count: res.synced }));
      renderSettings();
    } catch {
      showToast(t('toast_queue_fail'));
    }
  });

  appMain.querySelector('#btn-copy-gs')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(scriptCode);
      showToast(t('toast_script_copied'));
    } catch {
      showToast(t('toast_script_copy_manual'));
    }
  });

  appMain.querySelector('#btn-export-excel')?.addEventListener('click', () => {
    const txs = getMonthTransactions(ui.year, ui.month);
    const allMonthIncome = txs.filter((tx) => tx.type === 'income').reduce((s, tx) => s + Number(tx.amount), 0);
    const allMonthExpense = txs.filter((tx) => tx.type === 'expense').reduce((s, tx) => s + Number(tx.amount), 0);
    const summary = { income: allMonthIncome, expense: allMonthExpense, net: allMonthIncome - allMonthExpense, count: txs.length };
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
    showToast(t('toast_excel_done'));
  });

  appMain.querySelector('#btn-export-json')?.addEventListener('click', () => {
    downloadFile(`duitflow-backup-${toISODate(new Date())}.json`, exportJSON(), 'application/json');
    showToast(t('toast_json_done'));
  });

  appMain.querySelector('#btn-export-csv')?.addEventListener('click', () => {
    downloadFile(`duitflow-records-${toISODate(new Date())}.csv`, exportCSV(), 'text/csv;charset=utf-8');
    showToast(t('toast_csv_done'));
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
      showToast(t('toast_restored'));
      render();
    } catch (err) {
      showToast(err.message || t('toast_restore_fail'));
    }
  });

  appMain.querySelector('#btn-load-demo')?.addEventListener('click', () => {
    if (confirm(t('confirm_sample_data'))) {
      loadDemoData();
      showToast(t('toast_sample_loaded'));
      render();
    }
  });

  appMain.querySelector('#btn-force-update')?.addEventListener('click', async () => {
    showToast(t('toast_updating'));
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
    } catch {
      // continue to hard reload
    }
    location.replace(`${location.pathname}?v=${Date.now()}`);
  });

  appMain.querySelector('#btn-reset-empty')?.addEventListener('click', () => {
    if (confirm(t('confirm_clear_all'))) {
      resetToEmpty();
      showToast(t('toast_cleared'));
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
        <button type="button" class="seg-btn ${txType === 'expense' ? 'active' : ''}" data-tx-type="expense">${esc(t('tx_type_expense'))}</button>
        <button type="button" class="seg-btn ${txType === 'income' ? 'active' : ''}" data-tx-type="income">${esc(t('tx_type_income'))}</button>
      </div>

      <form id="tx-form" class="form-stack">
        ${!isEdit ? `
          <div class="quick-log-box">
            <label class="field-label" for="tx-quick-input" style="margin-bottom:0;">${esc(t('quick_log_label'))}</label>
            <input type="text" class="input" id="tx-quick-input" placeholder="${esc(t('quick_log_placeholder'))}" autocomplete="off" style="background:var(--surface);" />
            <div class="quick-log-preview" id="tx-quick-preview" hidden></div>
          </div>
        ` : ''}

        <div class="amount-box">
          <span class="amount-prefix">RM</span>
          <input type="number" step="0.01" min="0.01" inputmode="decimal" class="amount-input-lg num ${txType === 'income' ? 'text-income' : 'text-expense'}" id="tx-amount" required value="${existingTx?.amount ? Number(existingTx.amount) : ''}" placeholder="0.00" />
        </div>

        <div>
          <label class="field-label" for="tx-note">${esc(t('tx_note_label'))}</label>
          <input type="text" class="input" id="tx-note" value="${esc(existingTx?.note || '')}" placeholder="${esc(t('tx_note_placeholder'))}" autocomplete="off" />
        </div>

        <div>
          <label class="field-label">${esc(t('tx_account_label'))}</label>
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
          <label class="field-label">${esc(t('tx_cat_label'))}</label>
          <div class="pill-group" id="tx-cat-pills"></div>
        </div>

        <div>
          <label class="field-label" for="tx-date">${esc(t('tx_date_label'))}</label>
          <input type="date" class="input" id="tx-date" required value="${existingTx?.date || toISODate(new Date())}" />
        </div>

        <div class="btn-row">
          ${isEdit ? `<button type="button" class="btn-danger" id="btn-del-tx">${esc(t('btn_delete'))}</button>` : ''}
          <button type="submit" class="btn-primary">${isEdit ? esc(t('btn_update')) : esc(t('btn_save'))}</button>
        </div>
      </form>
    </div>
  `;

  openSheet(isEdit ? t('modal_tx_edit') : t('modal_tx_new'), bodyHtml, (sheet) => {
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
          <span>${esc(getCategoryDisplayName(c))}</span>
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
        amtInput.classList.toggle('text-income', txType === 'income');
        amtInput.classList.toggle('text-expense', txType !== 'income');
        syncCategories();
      });
    });

    if (!isEdit) {
      const quickInput = sheet.querySelector('#tx-quick-input');
      const quickPreview = sheet.querySelector('#tx-quick-preview');

      quickInput?.addEventListener('input', () => {
        const raw = quickInput.value.trim();
        if (!raw) {
          if (quickPreview) quickPreview.hidden = true;
          return;
        }
        const parsed = parseQuickInput(raw, wallets, categories);
        txType = parsed.type;
        sheet.querySelectorAll('[data-tx-type]').forEach((x) => x.classList.toggle('active', x.dataset.txType === txType));
        amtInput.classList.toggle('text-income', txType === 'income');
        amtInput.classList.toggle('text-expense', txType !== 'income');

        if (parsed.amount > 0) {
          amtInput.value = parsed.amount;
        }
        if (parsed.note) {
          noteInput.value = parsed.note;
        }
        if (parsed.walletId) {
          selectedWalletId = parsed.walletId;
          sheet.querySelectorAll('[data-w-id]').forEach((x) => x.classList.toggle('active', x.dataset.wId === selectedWalletId));
        }
        if (parsed.categoryId) {
          selectedCatId = parsed.categoryId;
        }
        syncCategories();

        if (quickPreview) {
          const catObj = getCategoryById(selectedCatId);
          const wObj = getWalletById(selectedWalletId);
          quickPreview.hidden = false;
          quickPreview.textContent = t('quick_log_parsed', {
            type: txType === 'income' ? t('tx_type_income') : t('tx_type_expense'),
            amount: parsed.amount > 0 ? formatRM(parsed.amount, false) : '—',
            cat: getCategoryDisplayName(catObj),
            wallet: wObj?.name || '',
          });
        }
      });

      quickInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && parseFloat(amtInput.value) > 0) {
          e.preventDefault();
          sheet.querySelector('#tx-form').requestSubmit();
        }
      });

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
      setTimeout(() => (quickInput || amtInput).focus(), 60);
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
        showToast(t('toast_tx_updated'));
      } else {
        const tx = addTransaction(payload);
        triggerAutoSync('upsert', tx);
        showToast(t('toast_tx_saved'));
      }
      closeSheet();
      render();
    });

    sheet.querySelector('#btn-del-tx')?.addEventListener('click', () => {
      deleteTransaction(existingTx.id);
      triggerAutoSync('delete', existingTx.id);
      closeSheet();
      showToast(t('toast_tx_deleted'));
      render();
    });
  });
}

function formatLainName(raw) {
  const clean = (raw || '').trim();
  if (!clean) return '';
  if (/^(lain[\s-]*lain|others?)\b/i.test(clean)) return clean;
  return `${t('bg_prefix')}${clean}`;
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
      <label class="field-label">${esc(t('color_tag_label'))}</label>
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
        <label class="field-label" for="bg-edit-name">${esc(t('bg_cat_name_label'))}</label>
        <input type="text" class="input" id="bg-edit-name" required value="${esc(editCat.name)}" placeholder="${esc(t('bg_custom_placeholder'))}" autocomplete="off" />
      </div>
      ${colorPillsHtml}
    `;
  } else {
    catFieldHtml = `
      <div>
        <label class="field-label" for="bg-cat">${esc(t('tx_cat_label'))}</label>
        <select class="select" id="bg-cat" ${editCategoryId ? 'disabled' : ''}>
          ${expenseCats.map((c) => `<option value="${esc(c.id)}" ${c.id === editCategoryId ? 'selected' : ''}>${esc(getCategoryDisplayName(c))}</option>`).join('')}
          ${!editCategoryId ? `<option value="__custom__">${esc(t('bg_custom_option'))}</option>` : ''}
        </select>
      </div>
      ${(!editCategoryId || isLainEdit) ? `
        <div id="bg-custom-wrap" class="form-stack" ${isLainEdit ? '' : 'hidden'}>
          <div>
            <label class="field-label" for="bg-custom-name" id="bg-custom-label">${esc(isLainEdit ? t('bg_optional_label') : t('bg_custom_label'))}</label>
            <input type="text" class="input" id="bg-custom-name" placeholder="${esc(isLainEdit ? t('bg_optional_placeholder') : t('bg_custom_placeholder'))}" autocomplete="off" />
            <div class="text-muted" id="bg-custom-hint" style="font-size:0.74rem; margin-top:4px;">${isLainEdit ? esc(t('bg_optional_edit_hint')) : ''}</div>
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
        <label class="field-label" for="bg-limit">${esc(t('bg_limit_label'))}</label>
        <input type="number" step="1" min="1" inputmode="decimal" class="input num" id="bg-limit" required value="${currentLimit}" placeholder="500" />
      </div>
      <div class="btn-row">
        ${editCategoryId ? `<button type="button" class="btn-danger" id="btn-del-budget">${esc(t('btn_delete'))}</button>` : ''}
        <button type="submit" class="btn-primary">${esc(t('btn_save'))}</button>
      </div>
    </form>
  `;

  openSheet(editCategoryId ? t('modal_budget_edit') : t('modal_budget_new'), bodyHtml, (sheet) => {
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
        if (customLabel) customLabel.textContent = t('bg_custom_label');
        if (customHint) customHint.textContent = t('bg_custom_hint');
        if (focusOnCustom) setTimeout(() => customNameInput.focus(), 40);
      } else if (val === 'cat_lain_exp') {
        customWrap.hidden = false;
        customNameInput.required = false;
        if (customLabel) customLabel.textContent = t('bg_optional_label');
        if (customHint) customHint.textContent = t('bg_optional_hint');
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
      showToast(t('toast_budget_saved'));
      render();
    });

    sheet.querySelector('#btn-del-budget')?.addEventListener('click', () => {
      deleteBudget(editCategoryId);
      closeSheet();
      showToast(t('toast_budget_deleted'));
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
        <label class="field-label" for="com-name">${esc(t('com_name_label'))}</label>
        <input type="text" class="input" id="com-name" required value="${esc(existing?.name || '')}" placeholder="${esc(t('com_name_placeholder'))}" />
      </div>
      <div class="btn-row">
        <div>
          <label class="field-label" for="com-amount">${esc(t('com_amount_label'))}</label>
          <input type="number" step="0.01" min="0.01" inputmode="decimal" class="input num" id="com-amount" required value="${existing?.amount || ''}" placeholder="0.00" />
        </div>
        <div>
          <label class="field-label" for="com-due">${esc(t('com_due_label'))}</label>
          <input type="number" min="1" max="31" inputmode="numeric" class="input num" id="com-due" required value="${existing?.dueDay || 1}" />
        </div>
      </div>
      <div class="btn-row">
        <div>
          <label class="field-label" for="com-cat">${esc(t('tx_cat_label'))}</label>
          <select class="select" id="com-cat">
            ${expenseCats.map((c) => `<option value="${esc(c.id)}" ${c.id === (existing?.categoryId || 'cat_rumah') ? 'selected' : ''}>${esc(getCategoryDisplayName(c))}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="field-label" for="com-wallet">${esc(t('com_wallet_label'))}</label>
          <select class="select" id="com-wallet">
            ${wallets.map((w) => `<option value="${esc(w.id)}" ${w.id === existing?.walletId ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="btn-row">
        ${existing ? `<button type="button" class="btn-danger" id="btn-del-com">${esc(t('btn_delete'))}</button>` : ''}
        <button type="submit" class="btn-primary">${esc(t('btn_save'))}</button>
      </div>
    </form>
  `;

  openSheet(existing ? t('modal_com_edit') : t('modal_com_new'), bodyHtml, (sheet) => {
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
      showToast(t('toast_com_saved'));
      render();
    });

    sheet.querySelector('#btn-del-com')?.addEventListener('click', () => {
      deleteCommitment(existing.id);
      closeSheet();
      showToast(t('toast_com_deleted'));
      render();
    });
  });
}

function openWalletSheet(existing = null) {
  const colors = ['#F59E0B', '#A855F7', '#3B82F6', '#22C55E', '#EF4444', '#6366F1'];
  let selColor = existing?.color || '#3B82F6';

  const bodyHtml = `
    <form id="wallet-form" class="form-stack">
      <div>
        <label class="field-label" for="w-name">${esc(t('w_name_label'))}</label>
        <input type="text" class="input" id="w-name" required value="${esc(existing?.name || '')}" placeholder="${esc(t('w_name_placeholder'))}" />
      </div>
      <div>
        <label class="field-label" for="w-type">${esc(t('w_type_label'))}</label>
        <select class="select" id="w-type">
          ${['Bank', 'eWallet', 'Cash', 'Credit'].map((tp) => `<option value="${tp}" ${existing?.type === tp ? 'selected' : ''}>${tp}</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="field-label">${esc(t('color_tag_label'))}</label>
        <div class="pill-group" id="w-colors">
          ${colors.map((col) => `
            <button type="button" class="pill-opt ${col === selColor ? 'active' : ''}" data-w-color="${col}">
              <span class="dot" style="background:${col}; width:12px; height:12px;"></span>
            </button>
          `).join('')}
        </div>
      </div>
      <div class="btn-row">
        ${existing ? `<button type="button" class="btn-danger" id="btn-del-wallet">${esc(t('btn_delete'))}</button>` : ''}
        <button type="submit" class="btn-primary">${esc(t('btn_save'))}</button>
      </div>
    </form>
  `;

  openSheet(existing ? t('modal_wallet_edit') : t('modal_wallet_new'), bodyHtml, (sheet) => {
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
      showToast(t('toast_wallet_saved'));
      render();
    });

    sheet.querySelector('#btn-del-wallet')?.addEventListener('click', () => {
      if (!deleteWallet(existing.id)) {
        showToast(t('toast_wallet_min'));
        return;
      }
      closeSheet();
      showToast(t('toast_wallet_deleted'));
      render();
    });
  });
}

function updateKawalanDot() {
  const moneyBtn = document.querySelector('.nav-item[data-tab="money"]');
  if (!moneyBtn) return;
  const hasAlert = getBudgetStatus(ui.year, ui.month).some((b) => b.status !== 'safe')
    || getCommitmentsStatus(ui.year, ui.month).some((c) => !c.paid && (c.isDueSoon || c.isOverdue));
  const existingDot = moneyBtn.querySelector('.nav-dot');
  if (hasAlert && !existingDot) {
    const dot = document.createElement('span');
    dot.className = 'nav-dot';
    moneyBtn.appendChild(dot);
  } else if (!hasAlert && existingDot) {
    existingDot.remove();
  }
}

async function syncPullFromSheet(silent = false) {
  const cfg = getSyncConfig();
  if (!cfg.sheetUrl || !navigator.onLine) {
    if (!silent) showToast(t('toast_pull_need_net'));
    return;
  }
  if (isPullingSheet) return;
  isPullingSheet = true;
  updateSyncPill(true);
  try {
    if (!silent) showToast(t('toast_pulling'));
    await flushSyncQueue();
    const sheetName = getSheetTabName(getActiveProfile().name);
    const rows = await pullFromSheet(sheetName);
    const { addedCount, updatedCount } = mergePulledTransactions(rows);
    if (addedCount > 0 || updatedCount > 0) {
      render();
      if (addedCount > 0) {
        showToast(t('toast_pulled_count', { count: addedCount }));
      } else if (!silent) {
        showToast(t('toast_tx_updated'));
      }
    } else if (!silent) {
      showToast(t('toast_pulled_latest'));
    }
  } catch (err) {
    if (!silent) showToast(t('toast_pull_fail', { msg: err.message }));
  } finally {
    isPullingSheet = false;
    updateSyncPill(false);
  }
}

function maybeAutoPull(force = false, scheduleFollowUp = false) {
  const cfg = getSyncConfig();
  if (!cfg.sheetUrl || !navigator.onLine) return;
  const nowMs = Date.now();
  if (force || nowMs - lastAutoPullAt >= 3000) {
    lastAutoPullAt = nowMs;
    syncPullFromSheet(true);
  }
  if (scheduleFollowUp) {
    clearTimeout(resumeFollowUpTimer);
    resumeFollowUpTimer = setTimeout(() => {
      if (document.visibilityState === 'visible') {
        lastAutoPullAt = Date.now();
        syncPullFromSheet(true);
      }
    }, 4000);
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
  const presets = t('space_presets');

  const bodyHtml = `
    <form id="profile-form" class="form-stack">
      <div>
        <label class="field-label" for="prof-name">${esc(t('space_name_label'))}</label>
        <input type="text" class="input" id="prof-name" required value="${esc(existing?.name || '')}" placeholder="${esc(t('space_name_placeholder'))}" />
      </div>
      ${!existing ? `
        <div class="pill-group">
          ${presets.map((s) => `<button type="button" class="pill-opt" data-prof-preset="${esc(s)}">${esc(s)}</button>`).join('')}
        </div>
      ` : ''}
      <div>
        <label class="field-label">${esc(t('color_tag_label'))}</label>
        <div class="pill-group">
          ${colors.map((c) => `
            <button type="button" class="pill-opt ${c === selColor ? 'active' : ''}" data-p-color="${c}">
              <span class="dot" style="background:${c}; width:12px; height:12px;"></span>
            </button>
          `).join('')}
        </div>
      </div>
      <div class="btn-row">
        ${canDelete ? `<button type="button" class="btn-danger" id="btn-del-prof">${esc(t('btn_delete'))}</button>` : ''}
        <button type="submit" class="btn-primary">${existing ? esc(t('btn_save')) : esc(t('btn_create_space'))}</button>
      </div>
    </form>
  `;

  openSheet(existing ? t('modal_space_edit') : t('modal_space_new'), bodyHtml, (sheet) => {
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
        showToast(t('toast_space_updated'));
        render();
      } else {
        const created = createProfile(val, selColor);
        setActiveSyncProfile(created.id);
        ui.filterChannelId = 'all';
        ui.filterWallet = 'all';
        closeSheet();
        showToast(t('toast_space_created', { name: created.name }));
        render();
      }
    });

    sheet.querySelector('#btn-del-prof')?.addEventListener('click', () => {
      if (!confirm(t('confirm_delete_space', { name: existing.name }))) return;
      if (deleteProfile(existing.id)) {
        clearSyncProfileData(existing.id);
        setActiveSyncProfile(getActiveProfile().id);
        ui.filterChannelId = 'all';
        ui.filterWallet = 'all';
        closeSheet();
        showToast(t('toast_space_deleted'));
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
                  <div class="row-title">${esc(p.name)} ${isCur ? `<span class="badge income" style="margin-left:4px;">${esc(t('space_active'))}</span>` : ''}</div>
                  <div class="row-sub num">${esc(t('records_count', { count: cnt }))}</div>
                </div>
              </button>
              <button type="button" class="link-btn" data-edit-prof="${esc(p.id)}">${esc(t('btn_edit'))}</button>
            </div>
          `;
        }).join('')}
      </div>
      <button type="button" class="btn-primary" id="btn-new-profile">${esc(t('btn_new_space'))}</button>
    </div>
  `;

  openSheet(t('modal_spaces'), bodyHtml, (sheet) => {
    sheet.querySelectorAll('[data-pick-prof]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.pickProf;
        if (id === active.id) {
          closeSheet();
          return;
        }
        selectAndRenderProfile(id);
        showToast(t('toast_space_switched', { name: getActiveProfile().name }));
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
  applyLanguage();
  applyTheme();
  updateProfileHeader();
  updateKawalanDot();
  if (ui.activeTab === 'dashboard') renderDashboard();
  else if (ui.activeTab === 'money') renderMoney();
  else if (ui.activeTab === 'analytics') renderAnalytics();
  else if (ui.activeTab === 'settings') renderSettings();
}

document.getElementById('btn-switch-profile')?.addEventListener('click', () => {
  openProfileSheet();
});

if (syncPill) {
  syncPill.style.cursor = 'pointer';
  syncPill.addEventListener('click', () => syncPullFromSheet(false));
}

langBtn?.addEventListener('click', () => {
  setLang(getLang() === 'ms' ? 'en' : 'ms');
  render();
});

document.getElementById('btn-toggle-theme')?.addEventListener('click', () => {
  const next = getState().theme === 'dark' ? 'light' : 'dark';
  setTheme(next);
  render();
});

document.getElementById('btn-open-quick-add')?.addEventListener('click', () => {
  openTransactionSheet();
});

document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => setActiveTab(btn.dataset.tab));
});

const isLocalHost = location.hostname === '127.0.0.1' || location.hostname === 'localhost';
if ('serviceWorker' in navigator && !isLocalHost) {
  let swReloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (swReloading) return;
    swReloading = true;
    location.reload();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
  });
}

setActiveSyncProfile(getActiveProfile().id);
render();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') maybeAutoPull(false, true);
});
window.addEventListener('pageshow', () => maybeAutoPull(false, true));
window.addEventListener('focus', () => maybeAutoPull(false, true));
window.addEventListener('online', () => maybeAutoPull(true, false));
setInterval(() => {
  if (document.visibilityState === 'visible') {
    maybeAutoPull(false, false);
  }
}, 12000);
maybeAutoPull(true, false);
