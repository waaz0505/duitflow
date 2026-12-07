import { getMonthName, getCategoryDisplayName } from './i18n.js?v=21';

const STORAGE_KEY_BASE = 'duitflow_state_v2';
const PROFILES_KEY = 'duitflow_profiles_v1';

function loadProfileRegistry() {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    if (!raw) {
      const def = {
        activeId: 'p_default',
        profiles: [{ id: 'p_default', name: 'Peribadi', color: '#22C55E' }],
      };
      localStorage.setItem(PROFILES_KEY, JSON.stringify(def));
      return def;
    }
    const parsed = JSON.parse(raw);
    const profiles = Array.isArray(parsed.profiles) && parsed.profiles.length
      ? parsed.profiles
      : [{ id: 'p_default', name: 'Peribadi', color: '#22C55E' }];
    const activeId = profiles.some((p) => p.id === parsed.activeId) ? parsed.activeId : profiles[0].id;
    return { activeId, profiles };
  } catch {
    return {
      activeId: 'p_default',
      profiles: [{ id: 'p_default', name: 'Peribadi', color: '#22C55E' }],
    };
  }
}

let profileRegistry = loadProfileRegistry();

function saveProfileRegistry() {
  localStorage.setItem(PROFILES_KEY, JSON.stringify(profileRegistry));
}

function getStorageKeyFor(profileId = profileRegistry.activeId) {
  return profileId === 'p_default' ? STORAGE_KEY_BASE : `${STORAGE_KEY_BASE}__${profileId}`;
}

export const DEFAULT_CATEGORIES = [
  // Expense categories
  { id: 'cat_makan', name: 'Makan & Minum', type: 'expense', icon: '🍜', color: '#F97316' },
  { id: 'cat_transport', name: 'Pengangkutan', type: 'expense', icon: '⛽', color: '#3B82F6' },
  { id: 'cat_rumah', name: 'Rumah & Bil', type: 'expense', icon: '🏠', color: '#8B5CF6' },
  { id: 'cat_dapur', name: 'Barang Dapur', type: 'expense', icon: '🛒', color: '#14B8A6' },
  { id: 'cat_kesihatan', name: 'Kesihatan', type: 'expense', icon: '🩺', color: '#EC4899' },
  { id: 'cat_hiburan', name: 'Hiburan', type: 'expense', icon: '🎬', color: '#EAB308' },
  { id: 'cat_shopping', name: 'Shopping', type: 'expense', icon: '🛍️', color: '#F43F5E' },
  { id: 'cat_langganan', name: 'Langganan', type: 'expense', icon: '📱', color: '#06B6D4' },
  { id: 'cat_lain_exp', name: 'Lain-lain', type: 'expense', icon: '📦', color: '#64748B' },
  // Income categories
  { id: 'cat_gaji', name: 'Gaji', type: 'income', icon: '💼', color: '#10B981' },
  { id: 'cat_bisnes', name: 'Bisnes / Freelance', type: 'income', icon: '🚀', color: '#06B6D4' },
  { id: 'cat_bonus', name: 'Bonus', type: 'income', icon: '🎁', color: '#6366F1' },
  { id: 'cat_pelaburan', name: 'Pelaburan', type: 'income', icon: '📈', color: '#22C55E' },
  { id: 'cat_lain_inc', name: 'Lain-lain Masuk', type: 'income', icon: '✨', color: '#14B8A6' },
];

export const DEFAULT_WALLETS = [
  { id: 'w_bank', name: 'Maybank', type: 'Bank', initialBalance: 0, icon: '🏦', color: '#F59E0B' },
  { id: 'w_aeon', name: 'AEON Bank', type: 'Bank', initialBalance: 0, icon: '💜', color: '#A855F7' },
  { id: 'w_tng', name: 'TnG eWallet', type: 'eWallet', initialBalance: 0, icon: '📱', color: '#3B82F6' },
  { id: 'w_cash', name: 'Tunai', type: 'Cash', initialBalance: 0, icon: '💵', color: '#10B981' },
];

const MALAY_MONTHS = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogs', 'Sep', 'Okt', 'Nov', 'Dis'];
const MALAY_MONTHS_FULL = [
  'Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun',
  'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember',
];

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function pad2(n) {
  return String(n).padStart(2, '0');
}

export function toISODate(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function formatMonthLabel(year, month, full = false) {
  return `${getMonthName(month, full)} ${year}`;
}

export function formatDateShort(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return `${d} ${getMonthName(m - 1, false)} ${y}`;
}

export function formatRM(amount, hide = false, showSign = false) {
  if (hide) return 'RM ••••';
  const num = Number(amount) || 0;
  const abs = Math.abs(num).toLocaleString('en-MY', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (num < 0) return `-RM ${abs}`;
  if (showSign && num > 0) return `+RM ${abs}`;
  return `RM ${abs}`;
}

function shiftMonth(year, month, delta) {
  const d = new Date(year, month + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}

function buildDemoState() {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const todayDay = now.getDate();

  const mkDate = (deltaM, day) => {
    const target = shiftMonth(y, m, deltaM);
    const maxDay = new Date(target.year, target.month + 1, 0).getDate();
    return `${target.year}-${pad2(target.month + 1)}-${pad2(Math.min(day, maxDay))}`;
  };

  const txs = [];
  const addTx = (deltaM, day, type, amount, categoryId, walletId, note, toWalletId = null, commitmentId = null) => {
    txs.push({
      id: uid('tx'),
      type,
      amount,
      categoryId,
      walletId,
      toWalletId,
      date: mkDate(deltaM, day),
      note,
      commitmentId,
      createdAt: Date.now() - Math.abs(deltaM) * 86400000,
    });
  };

  // Prior 3 months realistic cash flow
  [-3, -2, -1].forEach((dm, idx) => {
    addTx(dm, 1, 'income', 4600, 'cat_gaji', 'w_bank', 'Gaji Bulanan');
    addTx(dm, 3, 'transfer', 1050, 'cat_lain_exp', 'w_bank', 'Topup TnG eWallet', 'w_tng');
    addTx(dm, 14, 'income', 450 + idx * 120, 'cat_bisnes', 'w_bank', 'Projek Freelance');
    addTx(dm, 2, 'expense', 950, 'cat_rumah', 'w_bank', 'Sewa Rumah', null, 'com_sewa');
    addTx(dm, 5, 'expense', 149, 'cat_rumah', 'w_bank', 'Bil Internet Unifi', null, 'com_unifi');
    addTx(dm, 6, 'expense', 650, 'cat_rumah', 'w_bank', 'Ansuran Kereta', null, 'com_kereta');
    addTx(dm, 8, 'expense', 290 + idx * 25, 'cat_dapur', 'w_tng', 'Barang Dapur Lotus');
    addTx(dm, 11, 'expense', 180, 'cat_transport', 'w_tng', 'Petrol & Tol');
    addTx(dm, 16, 'expense', 480 + idx * 40, 'cat_makan', 'w_tng', 'Makan Tengah Hari');
    addTx(dm, 20, 'expense', 55, 'cat_langganan', 'w_aeon', 'Netflix & Spotify', null, 'com_sub');
    addTx(dm, 23, 'expense', 160 + idx * 30, 'cat_shopping', 'w_aeon', 'Keperluan Harian');
  });

  // Current month transactions up to today
  addTx(0, 1, 'income', 4600, 'cat_gaji', 'w_bank', 'Gaji Bulanan');
  addTx(0, 2, 'expense', 950, 'cat_rumah', 'w_bank', 'Sewa Rumah', null, 'com_sewa');
  addTx(0, 3, 'transfer', 300, 'cat_lain_exp', 'w_bank', 'Pindahan TnG eWallet', 'w_tng');
  addTx(0, Math.min(todayDay, 4), 'expense', 12.5, 'cat_makan', 'w_tng', 'Sarapan Pagi');
  addTx(0, Math.min(todayDay, 7), 'expense', 55, 'cat_transport', 'w_tng', 'Petrol & Tol');
  if (todayDay >= 10) {
    addTx(0, 10, 'expense', 215, 'cat_dapur', 'w_tng', 'Barangan Runcit');
    addTx(0, 12, 'income', 580, 'cat_bisnes', 'w_bank', 'Perkhidmatan Perundingan');
  }
  if (todayDay >= 15) {
    addTx(0, 15, 'expense', 84, 'cat_kesihatan', 'w_cash', 'Klinik & Perubatan');
  }
  addTx(0, todayDay, 'expense', 18.9, 'cat_makan', 'w_tng', 'Makan Tengah Hari');

  return {
    theme: 'dark',
    hideBalances: false,
    wallets: structuredClone(DEFAULT_WALLETS),
    categories: structuredClone(DEFAULT_CATEGORIES),
    transactions: txs,
    budgets: {
      cat_makan: 650,
      cat_transport: 300,
      cat_dapur: 400,
      cat_shopping: 250,
      cat_hiburan: 150,
    },
    commitments: [
      { id: 'com_sewa', name: 'Sewa Rumah', amount: 950, dueDay: 2, categoryId: 'cat_rumah', walletId: 'w_bank', active: true },
      { id: 'com_kereta', name: 'Ansuran Kereta', amount: 650, dueDay: 28, categoryId: 'cat_rumah', walletId: 'w_bank', active: true },
      { id: 'com_unifi', name: 'Internet Unifi', amount: 149, dueDay: 25, categoryId: 'cat_rumah', walletId: 'w_bank', active: true },
      { id: 'com_sub', name: 'Netflix & Spotify', amount: 55, dueDay: 29, categoryId: 'cat_langganan', walletId: 'w_aeon', active: true },
    ],
  };
}

function buildEmptyState() {
  return {
    theme: 'dark',
    hideBalances: false,
    wallets: structuredClone(DEFAULT_WALLETS),
    categories: structuredClone(DEFAULT_CATEGORIES),
    transactions: [],
    budgets: {},
    commitments: [],
  };
}

let state = loadState();

function loadState(profileId = profileRegistry.activeId) {
  const key = getStorageKeyFor(profileId);
  try {
    localStorage.removeItem('duitflow_state_v1');
    const raw = localStorage.getItem(key);
    if (!raw) {
      const fresh = buildEmptyState();
      localStorage.setItem(key, JSON.stringify(fresh));
      return fresh;
    }
    const parsed = JSON.parse(raw);
    const wallets = Array.isArray(parsed.wallets) && parsed.wallets.length
      ? parsed.wallets.map((w) => (w.id === 'w_bank' && w.name === 'Maybank / Bank' ? { ...w, name: 'Maybank' } : w))
      : structuredClone(DEFAULT_WALLETS);

    let migrated = false;
    if (!wallets.some((w) => w.name && w.name.toLowerCase().includes('aeon'))) {
      wallets.splice(1, 0, { id: 'w_aeon', name: 'AEON Bank', type: 'Bank', initialBalance: 0, icon: '💜', color: '#A855F7' });
      migrated = true;
    }

    const loaded = {
      theme: parsed.theme === 'light' ? 'light' : 'dark',
      hideBalances: Boolean(parsed.hideBalances),
      wallets,
      categories: Array.isArray(parsed.categories) && parsed.categories.length ? parsed.categories : structuredClone(DEFAULT_CATEGORIES),
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      budgets: parsed.budgets && typeof parsed.budgets === 'object' ? parsed.budgets : {},
      commitments: Array.isArray(parsed.commitments) ? parsed.commitments : [],
    };
    if (migrated) {
      localStorage.setItem(key, JSON.stringify(loaded));
    }
    return loaded;
  } catch {
    return buildEmptyState();
  }
}

function saveState() {
  localStorage.setItem(getStorageKeyFor(), JSON.stringify(state));
}

export function getProfiles() {
  return profileRegistry.profiles;
}

export function getActiveProfile() {
  return profileRegistry.profiles.find((p) => p.id === profileRegistry.activeId) || profileRegistry.profiles[0];
}

export function getProfileTxCount(profileId) {
  if (profileId === profileRegistry.activeId) return state.transactions.length;
  try {
    const raw = localStorage.getItem(getStorageKeyFor(profileId));
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed.transactions) ? parsed.transactions.length : 0;
  } catch {
    return 0;
  }
}

export function switchProfile(profileId) {
  if (!profileRegistry.profiles.some((p) => p.id === profileId)) return getActiveProfile();
  const prevTheme = state.theme;
  const prevHide = state.hideBalances;
  profileRegistry.activeId = profileId;
  saveProfileRegistry();
  state = loadState(profileId);
  state.theme = prevTheme;
  state.hideBalances = prevHide;
  saveState();
  return getActiveProfile();
}

export function createProfile(name, color = '#3B82F6') {
  const cleanName = (name || '').trim() || 'Ruang Baru';
  const id = uid('prof');
  const prevTheme = state.theme;
  const prevHide = state.hideBalances;
  profileRegistry.profiles.push({ id, name: cleanName, color });
  profileRegistry.activeId = id;
  saveProfileRegistry();
  const fresh = buildEmptyState();
  fresh.theme = prevTheme;
  fresh.hideBalances = prevHide;
  state = fresh;
  saveState();
  return getActiveProfile();
}

export function updateProfile(profileId, name, color) {
  const idx = profileRegistry.profiles.findIndex((p) => p.id === profileId);
  if (idx === -1) return null;
  profileRegistry.profiles[idx] = {
    ...profileRegistry.profiles[idx],
    name: (name || '').trim() || profileRegistry.profiles[idx].name,
    color: color || profileRegistry.profiles[idx].color,
  };
  saveProfileRegistry();
  return profileRegistry.profiles[idx];
}

export function deleteProfile(profileId) {
  if (profileRegistry.profiles.length <= 1) return false;
  profileRegistry.profiles = profileRegistry.profiles.filter((p) => p.id !== profileId);
  localStorage.removeItem(getStorageKeyFor(profileId));
  if (profileRegistry.activeId === profileId) {
    profileRegistry.activeId = profileRegistry.profiles[0].id;
    state = loadState(profileRegistry.activeId);
  }
  saveProfileRegistry();
  return true;
}

export function getState() {
  return state;
}

export function setTheme(theme) {
  state.theme = theme === 'light' ? 'light' : 'dark';
  saveState();
}

export function toggleHideBalances() {
  state.hideBalances = !state.hideBalances;
  saveState();
  return state.hideBalances;
}

export function getCategoryById(id) {
  return state.categories.find((c) => c.id === id) || {
    id,
    name: 'Lain-lain',
    type: 'expense',
    icon: '📦',
    color: '#64748B',
  };
}

export function getWalletById(id) {
  return state.wallets.find((w) => w.id === id) || null;
}

export function getWalletBalance(walletId) {
  const wallet = getWalletById(walletId);
  if (!wallet) return 0;
  let bal = Number(wallet.initialBalance) || 0;
  for (const tx of state.transactions) {
    const amt = Number(tx.amount) || 0;
    if (tx.type === 'income' && tx.walletId === walletId) bal += amt;
    else if (tx.type === 'expense' && tx.walletId === walletId) bal -= amt;
    else if (tx.type === 'transfer') {
      if (tx.walletId === walletId) bal -= amt;
      if (tx.toWalletId === walletId) bal += amt;
    }
  }
  return bal;
}

export function getTotalNetWorth() {
  return state.wallets.reduce((sum, w) => sum + getWalletBalance(w.id), 0);
}

export function getMonthTransactions(year, month) {
  const prefix = `${year}-${pad2(month + 1)}-`;
  return state.transactions
    .filter((tx) => tx.date && tx.date.startsWith(prefix))
    .sort((a, b) => (b.date.localeCompare(a.date)) || (b.createdAt - a.createdAt));
}

export function getMonthSummary(year, month) {
  const txs = getMonthTransactions(year, month);
  let income = 0;
  let expense = 0;
  for (const tx of txs) {
    if (tx.type === 'income') income += Number(tx.amount) || 0;
    else if (tx.type === 'expense') expense += Number(tx.amount) || 0;
  }
  const net = income - expense;
  const savingsRate = income > 0 ? Math.round((net / income) * 100) : 0;
  return { income, expense, net, savingsRate, count: txs.length };
}

export function getPreviousMonthSummary(year, month, walletId = 'all') {
  const prev = shiftMonth(year, month, -1);
  const txs = getMonthTransactions(prev.year, prev.month).filter(
    (tx) => walletId === 'all' || tx.walletId === walletId
  );
  let income = 0;
  let expense = 0;
  for (const tx of txs) {
    if (tx.type === 'income') income += Number(tx.amount) || 0;
    else if (tx.type === 'expense') expense += Number(tx.amount) || 0;
  }
  return { income, expense, net: income - expense };
}

export function getSixMonthTrend(year, month) {
  const result = [];
  for (let i = -5; i <= 0; i++) {
    const mInfo = shiftMonth(year, month, i);
    const summary = getMonthSummary(mInfo.year, mInfo.month);
    result.push({
      year: mInfo.year,
      month: mInfo.month,
      label: getMonthName(mInfo.month, false),
      ...summary,
    });
  }
  return result;
}

export function getCategoryBreakdown(year, month) {
  const txs = getMonthTransactions(year, month).filter((t) => t.type === 'expense');
  const totals = new Map();
  let totalExpense = 0;
  for (const tx of txs) {
    const amt = Number(tx.amount) || 0;
    totalExpense += amt;
    totals.set(tx.categoryId, (totals.get(tx.categoryId) || 0) + amt);
  }
  return Array.from(totals.entries())
    .map(([categoryId, amount]) => {
      const cat = getCategoryById(categoryId);
      return {
        categoryId,
        name: cat.name,
        displayName: getCategoryDisplayName(cat),
        icon: cat.icon,
        color: cat.color,
        amount,
        percent: totalExpense > 0 ? Math.round((amount / totalExpense) * 100) : 0,
      };
    })
    .sort((a, b) => b.amount - a.amount);
}

export function getBudgetStatus(year, month) {
  const txs = getMonthTransactions(year, month).filter((t) => t.type === 'expense');
  const spentMap = new Map();
  for (const tx of txs) {
    spentMap.set(tx.categoryId, (spentMap.get(tx.categoryId) || 0) + (Number(tx.amount) || 0));
  }
  return Object.entries(state.budgets)
    .map(([categoryId, limit]) => {
      const cat = getCategoryById(categoryId);
      const spent = spentMap.get(categoryId) || 0;
      const numLimit = Number(limit) || 0;
      const ratio = numLimit > 0 ? spent / numLimit : 0;
      const pct = Math.round(ratio * 100);
      let status = 'safe';
      if (ratio >= 1) status = 'exceeded';
      else if (ratio >= 0.8) status = 'warning';
      return {
        categoryId,
        name: cat.name,
        displayName: getCategoryDisplayName(cat),
        icon: cat.icon,
        color: cat.color,
        limit: numLimit,
        spent,
        remaining: numLimit - spent,
        pct,
        status,
      };
    })
    .sort((a, b) => b.pct - a.pct);
}

export function getTotalBudgetOverview(year, month) {
  const list = getBudgetStatus(year, month);
  let totalLimit = 0;
  let totalSpent = 0;
  for (const b of list) {
    totalLimit += b.limit;
    totalSpent += b.spent;
  }
  const pct = totalLimit > 0 ? Math.round((totalSpent / totalLimit) * 100) : 0;
  return {
    totalLimit,
    totalSpent,
    remaining: totalLimit - totalSpent,
    pct,
    count: list.length,
  };
}

export function getSafeToSpendToday(year, month) {
  const now = new Date();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  let remainingDays = 1;
  if (now.getFullYear() === year && now.getMonth() === month) {
    remainingDays = Math.max(1, daysInMonth - now.getDate() + 1);
  } else if (year > now.getFullYear() || (year === now.getFullYear() && month > now.getMonth())) {
    remainingDays = daysInMonth;
  }

  const commitments = getCommitmentsStatus(year, month);
  const unpaid = commitments.filter((c) => !c.paid);
  const allUnpaidBills = unpaid.reduce((s, c) => s + (Number(c.amount) || 0), 0);
  const unbudgetedUnpaidBills = unpaid
    .filter((c) => !(c.categoryId in state.budgets))
    .reduce((s, c) => s + (Number(c.amount) || 0), 0);

  const budgetOverview = getTotalBudgetOverview(year, month);
  const summary = getMonthSummary(year, month);

  let source = 'none';
  let pool = 0;
  if (budgetOverview.count > 0) {
    source = 'budget';
    pool = budgetOverview.remaining - unbudgetedUnpaidBills;
  } else if (summary.income > 0) {
    source = 'income';
    pool = summary.income - summary.expense - allUnpaidBills;
  }

  return {
    dailySafe: source === 'none' ? 0 : Math.max(0, pool / remainingDays),
    pool,
    remainingDays,
    source,
    isOver: source !== 'none' && pool < 0,
  };
}

export function getCashflowHealthScore(year, month) {
  const summary = getMonthSummary(year, month);
  const prev = getPreviousMonthSummary(year, month);
  const budgets = getBudgetStatus(year, month);
  const commitments = getCommitmentsStatus(year, month);

  const hasData = summary.income > 0 || summary.expense > 0;
  if (!hasData) {
    return {
      hasData: false,
      score: 0,
      grade: '—',
      savingsPts: 0,
      budgetPts: 0,
      billsPts: 0,
      insightKey: 'health_empty',
      insightVars: {},
    };
  }

  let savingsPts = 0;
  if (summary.income > 0) {
    const ratio = Math.max(0, Math.min(1, summary.net / summary.income));
    savingsPts = Math.round(Math.min(45, (ratio / 0.3) * 45));
  }

  let budgetPts = 0;
  if (budgets.length > 0) {
    const withinCount = budgets.filter((b) => b.pct <= 100).length;
    const penalty = budgets.some((b) => b.pct >= 100) ? 0.85 : budgets.some((b) => b.pct >= 80) ? 0.95 : 1;
    budgetPts = Math.round((withinCount / budgets.length) * 35 * penalty);
  } else {
    budgetPts = summary.income >= summary.expense ? 25 : 10;
  }

  let billsPts = 20;
  if (commitments.length > 0) {
    const paidCount = commitments.filter((c) => c.paid).length;
    const overdueCount = commitments.filter((c) => !c.paid && c.isOverdue).length;
    const raw = Math.round((paidCount / commitments.length) * 20) - overdueCount * 5;
    billsPts = Math.max(0, Math.min(20, raw));
  }

  const score = Math.max(0, Math.min(100, savingsPts + budgetPts + billsPts));
  const grade = score >= 90 ? 'A+' : score >= 80 ? 'A' : score >= 70 ? 'B' : score >= 55 ? 'C' : 'D';

  let insightKey = 'health_insight_steady';
  let insightVars = {};
  if (summary.net < 0) {
    insightKey = 'health_insight_deficit';
  } else if (budgets.some((b) => b.pct >= 80)) {
    insightKey = 'health_insight_budget_warn';
  } else if (prev.expense > 0 && summary.expense > 0 && summary.expense < prev.expense) {
    const pctLower = Math.round(((prev.expense - summary.expense) / prev.expense) * 100);
    if (pctLower >= 5) {
      insightKey = 'health_insight_lower_spend';
      insightVars = { pct: pctLower };
    } else if (score >= 80) {
      insightKey = 'health_insight_strong';
    }
  } else if (score >= 80) {
    insightKey = 'health_insight_strong';
  }

  return {
    hasData: true,
    score,
    grade,
    savingsPts,
    budgetPts,
    billsPts,
    insightKey,
    insightVars,
  };
}

export function getCommitmentsStatus(year, month) {
  const monthTxs = getMonthTransactions(year, month);
  const now = new Date();
  const isCurrentMonth = now.getFullYear() === year && now.getMonth() === month;
  const today = now.getDate();

  return state.commitments
    .filter((c) => c.active !== false)
    .map((c) => {
      const paidTx = monthTxs.find((t) => t.commitmentId === c.id);
      const dueDay = Number(c.dueDay) || 1;
      const daysUntil = dueDay - today;
      const isDueSoon = !paidTx && isCurrentMonth && daysUntil >= -3 && daysUntil <= 5;
      const isOverdue = !paidTx && ((isCurrentMonth && daysUntil < 0) || (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth())));
      return {
        ...c,
        paid: Boolean(paidTx),
        paidTx,
        isDueSoon,
        isOverdue,
        daysUntil,
      };
    })
    .sort((a, b) => Number(a.paid) - Number(b.paid) || a.dueDay - b.dueDay);
}

export function addTransaction(payload) {
  const tx = {
    id: uid('tx'),
    type: payload.type || 'expense',
    amount: Math.abs(Number(payload.amount) || 0),
    categoryId: payload.categoryId || (payload.type === 'income' ? 'cat_lain_inc' : 'cat_lain_exp'),
    walletId: payload.walletId || state.wallets[0]?.id,
    toWalletId: payload.type === 'transfer' ? payload.toWalletId : null,
    date: payload.date || toISODate(new Date()),
    note: (payload.note || '').trim(),
    commitmentId: payload.commitmentId || null,
    createdAt: Date.now(),
  };
  state.transactions.unshift(tx);
  saveState();
  return tx;
}

export function updateTransaction(id, updates) {
  const idx = state.transactions.findIndex((t) => t.id === id);
  if (idx === -1) return null;
  state.transactions[idx] = {
    ...state.transactions[idx],
    ...updates,
    amount: Math.abs(Number(updates.amount ?? state.transactions[idx].amount) || 0),
  };
  saveState();
  return state.transactions[idx];
}

export function deleteTransaction(id) {
  state.transactions = state.transactions.filter((t) => t.id !== id);
  saveState();
}

export function payCommitment(commitmentId, year, month) {
  const com = state.commitments.find((c) => c.id === commitmentId);
  if (!com) return null;
  const maxDay = new Date(year, month + 1, 0).getDate();
  const now = new Date();
  const day = year === now.getFullYear() && month === now.getMonth()
    ? now.getDate()
    : Math.min(Number(com.dueDay) || 1, maxDay);
  return addTransaction({
    type: 'expense',
    amount: com.amount,
    categoryId: com.categoryId || 'cat_rumah',
    walletId: com.walletId || state.wallets[0]?.id,
    date: `${year}-${pad2(month + 1)}-${pad2(day)}`,
    note: com.name,
    commitmentId: com.id,
  });
}

export function addCustomCategory({ name, type = 'expense', color = '#14B8A6' }) {
  const cleanName = (name || '').trim();
  if (!cleanName) return null;
  const existing = state.categories.find(
    (c) => c.type === type && c.name.toLowerCase() === cleanName.toLowerCase()
  );
  if (existing) return existing;

  const newCat = {
    id: uid('cat'),
    name: cleanName,
    type,
    icon: '📦',
    color: color || '#14B8A6',
    custom: true,
  };
  const anchorId = type === 'income' ? 'cat_lain_inc' : 'cat_lain_exp';
  const anchorIdx = state.categories.findIndex((c) => c.id === anchorId);
  if (anchorIdx !== -1) {
    state.categories.splice(anchorIdx + 1, 0, newCat);
  } else {
    state.categories.push(newCat);
  }
  saveState();
  return newCat;
}

export function updateCategory(categoryId, { name, color } = {}) {
  const idx = state.categories.findIndex((c) => c.id === categoryId);
  if (idx === -1) return null;
  const existing = state.categories[idx];
  state.categories[idx] = {
    ...existing,
    name: (name || '').trim() || existing.name,
    color: color || existing.color,
  };
  saveState();
  return state.categories[idx];
}

export function setBudget(categoryId, limit) {
  const val = Number(limit);
  if (!val || val <= 0) {
    delete state.budgets[categoryId];
  } else {
    state.budgets[categoryId] = val;
  }
  saveState();
}

export function deleteBudget(categoryId) {
  delete state.budgets[categoryId];
  const cat = state.categories.find((c) => c.id === categoryId);
  if (cat && cat.custom === true) {
    const isUsed = state.transactions.some((t) => t.categoryId === categoryId)
      || state.commitments.some((c) => c.categoryId === categoryId);
    if (!isUsed) {
      state.categories = state.categories.filter((c) => c.id !== categoryId);
    }
  }
  saveState();
}

export function saveCommitment(payload) {
  if (payload.id) {
    const idx = state.commitments.findIndex((c) => c.id === payload.id);
    if (idx !== -1) state.commitments[idx] = { ...state.commitments[idx], ...payload };
  } else {
    state.commitments.push({
      id: uid('com'),
      name: payload.name,
      amount: Math.abs(Number(payload.amount) || 0),
      dueDay: Math.min(31, Math.max(1, Number(payload.dueDay) || 1)),
      categoryId: payload.categoryId || 'cat_rumah',
      walletId: payload.walletId || state.wallets[0]?.id,
      active: true,
    });
  }
  saveState();
}

export function deleteCommitment(id) {
  state.commitments = state.commitments.filter((c) => c.id !== id);
  saveState();
}

export function saveWallet(payload) {
  if (payload.id) {
    const idx = state.wallets.findIndex((w) => w.id === payload.id);
    if (idx !== -1) state.wallets[idx] = { ...state.wallets[idx], ...payload };
  } else {
    state.wallets.push({
      id: uid('w'),
      name: payload.name,
      type: payload.type || 'Bank',
      initialBalance: Number(payload.initialBalance) || 0,
      icon: payload.icon || '💳',
      color: payload.color || '#10B981',
    });
  }
  saveState();
}

export function deleteWallet(id) {
  if (state.wallets.length <= 1) return false;
  state.wallets = state.wallets.filter((w) => w.id !== id);
  saveState();
  return true;
}

export function exportJSON() {
  return JSON.stringify(state, null, 2);
}

export function importJSON(jsonText) {
  const parsed = JSON.parse(jsonText);
  if (!parsed || !Array.isArray(parsed.wallets) || !Array.isArray(parsed.transactions)) {
    throw new Error('Format fail JSON tidak sah.');
  }
  state = {
    theme: parsed.theme === 'light' ? 'light' : 'dark',
    hideBalances: Boolean(parsed.hideBalances),
    wallets: parsed.wallets,
    categories: Array.isArray(parsed.categories) && parsed.categories.length ? parsed.categories : structuredClone(DEFAULT_CATEGORIES),
    transactions: parsed.transactions,
    budgets: parsed.budgets || {},
    commitments: parsed.commitments || [],
  };
  saveState();
}

export function exportCSV() {
  const header = ['Tarikh', 'Jenis', 'Kategori', 'Dompet', 'Jumlah (RM)', 'Nota'];
  const rows = state.transactions.map((tx) => {
    const cat = tx.type === 'transfer' ? 'Pindah Dompet' : getCategoryById(tx.categoryId).name;
    const wFrom = getWalletById(tx.walletId)?.name || '';
    const wTo = tx.toWalletId ? ` -> ${getWalletById(tx.toWalletId)?.name || ''}` : '';
    const note = `"${(tx.note || '').replace(/"/g, '""')}"`;
    return [tx.date, tx.type, `"${cat}"`, `"${wFrom}${wTo}"`, Number(tx.amount).toFixed(2), note].join(',');
  });
  return [header.join(','), ...rows].join('\n');
}

export function resetToEmpty() {
  state = {
    theme: state.theme,
    hideBalances: false,
    wallets: structuredClone(DEFAULT_WALLETS).map((w) => ({ ...w, initialBalance: 0 })),
    categories: structuredClone(DEFAULT_CATEGORIES),
    transactions: [],
    budgets: {},
    commitments: [],
  };
  saveState();
}

export function loadDemoData() {
  const theme = state.theme;
  state = buildDemoState();
  state.theme = theme;
  saveState();
}

export function getDailySpending(year, month) {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const now = new Date();
  const isCurrent = now.getFullYear() === year && now.getMonth() === month;
  const elapsedDays = isCurrent ? Math.max(1, now.getDate()) : daysInMonth;

  const totals = Array.from({ length: daysInMonth }, (_, i) => ({
    day: i + 1,
    amount: 0,
  }));

  const txs = getMonthTransactions(year, month).filter((t) => t.type === 'expense');
  let totalSpent = 0;
  for (const tx of txs) {
    const dayNum = Number(tx.date.split('-')[2]);
    if (dayNum >= 1 && dayNum <= daysInMonth) {
      const amt = Number(tx.amount) || 0;
      totals[dayNum - 1].amount += amt;
      totalSpent += amt;
    }
  }

  let peakDay = null;
  for (const d of totals) {
    if (d.amount > 0 && (!peakDay || d.amount > peakDay.amount)) {
      peakDay = d;
    }
  }

  return {
    days: totals,
    totalSpent,
    avgPerDay: totalSpent / elapsedDays,
    peakDay,
    elapsedDays,
  };
}

export function getTopExpenses(year, month, limit = 3) {
  return getMonthTransactions(year, month)
    .filter((t) => t.type === 'expense')
    .sort((a, b) => (Number(b.amount) || 0) - (Number(a.amount) || 0))
    .slice(0, limit);
}

export function getCategoryTransactions(year, month, categoryId) {
  return getMonthTransactions(year, month)
    .filter((t) => t.type === 'expense' && t.categoryId === categoryId);
}

export function getChannelFlow(year, month) {
  const txs = getMonthTransactions(year, month);
  return state.wallets.map((w) => {
    let outflow = 0;
    let inflow = 0;
    let txCount = 0;
    for (const tx of txs) {
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'expense' && tx.walletId === w.id) {
        outflow += amt;
        txCount += 1;
      } else if (tx.type === 'income' && tx.walletId === w.id) {
        inflow += amt;
        txCount += 1;
      }
    }
    return {
      ...w,
      outflow,
      inflow,
      txCount,
    };
  });
}

function getRangeMonthList(year, month, range = '1m') {
  const list = [];
  if (range === 'ytd') {
    for (let m = 0; m <= month; m++) {
      list.push({ year, month: m });
    }
    return list;
  }
  const count = range === '3m' ? 3 : range === '6m' ? 6 : 1;
  for (let i = -(count - 1); i <= 0; i++) {
    list.push(shiftMonth(year, month, i));
  }
  return list;
}

function filterBySlicers(txs, filters = {}) {
  return txs.filter((tx) => {
    if (filters.walletId && filters.walletId !== 'all') {
      if (tx.walletId !== filters.walletId && tx.toWalletId !== filters.walletId) return false;
    }
    if (filters.categoryId && tx.type === 'expense' && tx.categoryId !== filters.categoryId) {
      return false;
    }
    return true;
  });
}

export function getRangeTransactions(year, month, range = '1m', filters = {}) {
  const months = getRangeMonthList(year, month, range);
  const prefixes = new Set(months.map((m) => `${m.year}-${pad2(m.month + 1)}-`));
  const inRange = state.transactions.filter((tx) => tx.date && prefixes.has(tx.date.slice(0, 8)));
  return filterBySlicers(inRange, filters)
    .sort((a, b) => (b.date.localeCompare(a.date)) || (b.createdAt - a.createdAt));
}

export function getBICashFlowMetrics(year, month, range = '1m', filters = {}) {
  const txs = getRangeTransactions(year, month, range, filters);
  let income = 0;
  let expense = 0;
  for (const tx of txs) {
    const amt = Number(tx.amount) || 0;
    if (tx.type === 'income') income += amt;
    else if (tx.type === 'expense') expense += amt;
  }

  // Previous period comparison
  const months = getRangeMonthList(year, month, range);
  const first = months[0];
  const prevAnchor = range === 'ytd'
    ? { year: year - 1, month }
    : shiftMonth(first.year, first.month, -1);
  const prevTxs = getRangeTransactions(prevAnchor.year, prevAnchor.month, range === 'ytd' ? 'ytd' : range, filters);

  let prevIncome = 0;
  let prevExpense = 0;
  for (const tx of prevTxs) {
    const amt = Number(tx.amount) || 0;
    if (tx.type === 'income') prevIncome += amt;
    else if (tx.type === 'expense') prevExpense += amt;
  }

  const now = new Date();
  let totalDays = 0;
  let elapsedDays = 0;
  for (const mInfo of months) {
    const dim = new Date(mInfo.year, mInfo.month + 1, 0).getDate();
    totalDays += dim;
    if (mInfo.year === now.getFullYear() && mInfo.month === now.getMonth()) {
      elapsedDays += Math.max(1, now.getDate());
    } else if (mInfo.year < now.getFullYear() || (mInfo.year === now.getFullYear() && mInfo.month < now.getMonth())) {
      elapsedDays += dim;
    } else {
      elapsedDays += dim;
    }
  }
  elapsedDays = Math.max(1, elapsedDays);

  const avgPerDay = expense / elapsedDays;
  const daysInCurrent = new Date(year, month + 1, 0).getDate();
  const projectedMonthEnd = range === '1m' ? avgPerDay * daysInCurrent : expense;
  const net = income - expense;
  const savingsRate = income > 0 ? Math.round((net / income) * 100) : 0;
  const expenseDeltaPct = prevExpense > 0 ? Math.round(((expense - prevExpense) / prevExpense) * 100) : null;
  const incomeDeltaPct = prevIncome > 0 ? Math.round(((income - prevIncome) / prevIncome) * 100) : null;

  return {
    income,
    expense,
    net,
    savingsRate,
    avgPerDay,
    projectedMonthEnd,
    txCount: txs.length,
    prevIncome,
    prevExpense,
    expenseDeltaPct,
    incomeDeltaPct,
  };
}

export function getRangeCategoryBreakdown(txs) {
  const expenses = txs.filter((t) => t.type === 'expense');
  const totals = new Map();
  const counts = new Map();
  let totalExpense = 0;
  for (const tx of expenses) {
    const amt = Number(tx.amount) || 0;
    totalExpense += amt;
    totals.set(tx.categoryId, (totals.get(tx.categoryId) || 0) + amt);
    counts.set(tx.categoryId, (counts.get(tx.categoryId) || 0) + 1);
  }
  return Array.from(totals.entries())
    .map(([categoryId, amount]) => {
      const cat = getCategoryById(categoryId);
      return {
        categoryId,
        name: cat.name,
        displayName: getCategoryDisplayName(cat),
        icon: cat.icon,
        color: cat.color,
        amount,
        count: counts.get(categoryId) || 0,
        percent: totalExpense > 0 ? Math.round((amount / totalExpense) * 100) : 0,
      };
    })
    .sort((a, b) => b.amount - a.amount);
}

export function getCumulativeBurnSeries(year, month, filters = {}) {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prev = shiftMonth(year, month, -1);
  const prevDaysInMonth = new Date(prev.year, prev.month + 1, 0).getDate();
  const maxDays = Math.max(daysInMonth, prevDaysInMonth);

  const curTxs = filterBySlicers(getMonthTransactions(year, month), filters).filter((t) => t.type === 'expense');
  const prevTxs = filterBySlicers(getMonthTransactions(prev.year, prev.month), filters).filter((t) => t.type === 'expense');

  const curDaily = Array(maxDays).fill(0);
  const prevDaily = Array(maxDays).fill(0);
  for (const t of curTxs) {
    const d = Number(t.date.split('-')[2]);
    if (d >= 1 && d <= maxDays) curDaily[d - 1] += Number(t.amount) || 0;
  }
  for (const t of prevTxs) {
    const d = Number(t.date.split('-')[2]);
    if (d >= 1 && d <= maxDays) prevDaily[d - 1] += Number(t.amount) || 0;
  }

  const now = new Date();
  const isCurrent = now.getFullYear() === year && now.getMonth() === month;
  const activeDay = isCurrent ? Math.min(daysInMonth, now.getDate()) : daysInMonth;

  const curCum = [];
  const prevCum = [];
  let cAcc = 0;
  let pAcc = 0;
  for (let i = 0; i < maxDays; i++) {
    pAcc += prevDaily[i];
    prevCum.push(pAcc);
    if (i < activeDay) {
      cAcc += curDaily[i];
      curCum.push(cAcc);
    }
  }

  const curAtDay = curCum[activeDay - 1] || 0;
  const prevAtDay = prevCum[activeDay - 1] || 0;

  return {
    days: maxDays,
    activeDay,
    curCum,
    prevCum,
    curAtDay,
    prevAtDay,
    diffAtDay: curAtDay - prevAtDay,
    prevLabel: formatMonthLabel(prev.year, prev.month),
    curLabel: formatMonthLabel(year, month),
  };
}

export function getDayOfWeekSpending(txs) {
  const labels = ['Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab', 'Ahd'];
  const fullLabels = ['Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu', 'Ahad'];
  const buckets = labels.map((label, i) => ({ label, fullLabel: fullLabels[i], amount: 0, count: 0 }));

  for (const tx of txs) {
    if (tx.type !== 'expense' || !tx.date) continue;
    const [y, m, d] = tx.date.split('-').map(Number);
    const jsDay = new Date(y, m - 1, d).getDay(); // 0=Sun..6=Sat
    const idx = jsDay === 0 ? 6 : jsDay - 1;
    buckets[idx].amount += Number(tx.amount) || 0;
    buckets[idx].count += 1;
  }

  let peak = null;
  for (const b of buckets) {
    if (b.amount > 0 && (!peak || b.amount > peak.amount)) peak = b;
  }
  return { buckets, peak };
}

export function getFilteredMonthlyTrend(year, month, filters = {}, count = 12) {
  const result = [];
  for (let i = -(count - 1); i <= 0; i++) {
    const mInfo = shiftMonth(year, month, i);
    const txs = filterBySlicers(getMonthTransactions(mInfo.year, mInfo.month), filters);
    let income = 0;
    let expense = 0;
    for (const tx of txs) {
      if (tx.type === 'income') income += Number(tx.amount) || 0;
      else if (tx.type === 'expense') expense += Number(tx.amount) || 0;
    }
    result.push({
      year: mInfo.year,
      month: mInfo.month,
      label: getMonthName(mInfo.month, false),
      income,
      expense,
      net: income - expense,
    });
  }
  return result;
}

export function getFilteredSixMonthTrend(year, month, filters = {}) {
  return getFilteredMonthlyTrend(year, month, filters, 6);
}

export function mergePulledTransactions(sheetRows = []) {
  if (!Array.isArray(sheetRows) || !sheetRows.length) return { addedCount: 0, updatedCount: 0 };
  const existingMap = new Map(state.transactions.map((t) => [String(t.id), t]));
  let addedCount = 0;
  let updatedCount = 0;

  for (const r of sheetRows) {
    const id = String(r.id || '').trim();
    if (!id) continue;

    const inc = Number(r.income || 0);
    const exp = Number(r.expense || 0);
    const tLabel = String(r.typeLabel || '').toLowerCase();
    const type = (tLabel === 'masuk' || (inc > 0 && exp === 0))
      ? 'income'
      : (tLabel === 'pindah' ? 'transfer' : 'expense');
    const amount = type === 'income' ? inc : exp;
    if (!amount || amount <= 0) continue;

    const rawCat = String(r.category || '').trim();
    const catName = rawCat.toLowerCase();
    let matchedCat = state.categories.find(
      (c) => c.type === type && c.name.toLowerCase() === catName
    ) || state.categories.find((c) => c.name.toLowerCase() === catName);
    if (!matchedCat && rawCat && !['lain-lain', 'lain-lain masuk', 'pindah dompet', 'pindah saluran'].includes(catName)) {
      matchedCat = addCustomCategory({ name: rawCat, type, color: '#14B8A6' });
    }
    const categoryId = matchedCat ? matchedCat.id : (type === 'income' ? 'cat_lain_inc' : 'cat_lain_exp');

    const chName = String(r.channel || '').toLowerCase();
    const matchedWallet = state.wallets.find(
      (w) => w.name.toLowerCase() === chName || chName.includes(w.name.toLowerCase())
    );
    const walletId = matchedWallet ? matchedWallet.id : state.wallets[0]?.id;
    const date = String(r.date || '').slice(0, 10) || toISODate(new Date());
    const note = String(r.note || '').trim();

    const existing = existingMap.get(id);
    if (existing) {
      if (
        existing.type !== type
        || Number(existing.amount) !== amount
        || existing.categoryId !== categoryId
        || existing.walletId !== walletId
        || existing.date !== date
        || (existing.note || '') !== note
      ) {
        existing.type = type;
        existing.amount = amount;
        existing.categoryId = categoryId;
        existing.walletId = walletId;
        existing.date = date;
        existing.note = note;
        updatedCount += 1;
      }
      continue;
    }

    const added = {
      id,
      type,
      amount,
      categoryId,
      walletId,
      toWalletId: null,
      date,
      note,
      commitmentId: null,
      createdAt: Date.now(),
    };
    state.transactions.push(added);
    existingMap.set(id, added);
    addedCount += 1;
  }

  if (addedCount > 0 || updatedCount > 0) {
    state.transactions.sort((a, b) => (b.date.localeCompare(a.date)) || (b.createdAt - a.createdAt));
    saveState();
  }
  return { addedCount, updatedCount };
}
