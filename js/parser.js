const CATEGORY_RULES = [
  {
    categoryId: 'cat_makan',
    keywords: [
      'kopi', 'coffee', 'teh', 'latte', 'makan', 'nasi', 'lauk', 'sarapan', 'lunch',
      'dinner', 'minum', 'mamak', 'roti', 'burger', 'kfc', 'mcd', 'starbucks', 'zus',
      'boba', 'grabfood', 'foodpanda', 'shopee food', 'mee', 'ayam', 'kuih', 'kedai',
    ],
  },
  {
    categoryId: 'cat_transport',
    keywords: [
      'minyak', 'petrol', 'ron95', 'ron97', 'shell', 'petronas', 'caltex', 'tol',
      'tng tol', 'parking', 'parkir', 'grab', 'lrt', 'mrt', 'ktm', 'bas', 'servis',
      'bengkel', 'tayar', 'carwash',
    ],
  },
  {
    categoryId: 'cat_rumah',
    keywords: [
      'sewa', 'rent', 'bil', 'api', 'elektrik', 'tnb', 'air', 'syabas', 'indah water',
      'unifi', 'wifi', 'maxis', 'celcom', 'digi', 'kereta', 'rumah', 'cukai',
    ],
  },
  {
    categoryId: 'cat_dapur',
    keywords: [
      'dapur', 'barang dapur', 'mydin', 'lotus', 'jaya grocer', 'aeon', 'econsave',
      'speedmart', '99', 'pasar', 'sayur', 'ikan', 'beras', 'telur', 'grocer', 'giant',
    ],
  },
  {
    categoryId: 'cat_kesihatan',
    keywords: [
      'klinik', 'hospital', 'ubat', 'farmasi', 'watson', 'guardian', 'doktor',
      'gigi', 'vitamin', 'gym', 'sukan',
    ],
  },
  {
    categoryId: 'cat_hiburan',
    keywords: [
      'wayang', 'cinema', 'gsc', 'tgv', 'game', 'steam', 'ps5', 'karaoke', 'cuti', 'travel', 'hotel',
    ],
  },
  {
    categoryId: 'cat_shopping',
    keywords: [
      'shopee', 'lazada', 'tiktok', 'baju', 'kasut', 'uniqlo', 'beli', 'shopping', 'hadiah', 'ikea',
    ],
  },
  {
    categoryId: 'cat_langganan',
    keywords: [
      'netflix', 'spotify', 'icloud', 'youtube', 'chatgpt', 'subscription', 'langganan', 'apple', 'google one',
    ],
  },
  {
    categoryId: 'cat_gaji',
    keywords: ['gaji', 'salary', 'upah', 'elaun'],
  },
  {
    categoryId: 'cat_bisnes',
    keywords: ['freelance', 'bisnes', 'jual', 'sale', 'sales', 'komisen', 'untung', 'client', 'bayaran'],
  },
  {
    categoryId: 'cat_bonus',
    keywords: ['bonus', 'duit raya', 'angpau', 'hadiah duit', 'rebat', 'cashback', 'refund'],
  },
  {
    categoryId: 'cat_pelaburan',
    keywords: ['dividen', 'asb', 'tabung haji', 'saham', 'crypto', 'pelaburan', 'hibah'],
  },
];

const INCOME_WORDS = ['gaji', 'salary', 'bonus', 'freelance', 'untung', 'masuk', 'dividen', 'komisen', 'refund', 'rebat', 'hibah', 'elaun'];

const WALLET_MATCHERS = [
  { match: ['aeon bank', 'aeon'], keywords: ['aeon'] },
  { match: ['tng', 'touch', 'ewallet', 'e-wallet', 'boost', 'grabpay'], keywords: ['tng', 'ewallet'] },
  { match: ['cash', 'tunai', 'duit kertas'], keywords: ['tunai', 'cash'] },
  { match: ['maybank', 'mbb', 'mae', 'bank'], keywords: ['maybank', 'bank'] },
  { match: ['kad', 'credit', 'kredit', 'cc', 'visa', 'mastercard'], keywords: ['kad', 'kredit', 'credit'] },
];

export function parseQuickInput(rawText, wallets = [], categories = []) {
  const input = (rawText || '').trim();
  if (!input) {
    return { valid: false, amount: 0, type: 'expense', categoryId: 'cat_lain_exp', walletId: wallets[0]?.id, note: '' };
  }

  const lower = input.toLowerCase();

  // Detect amount (supports "+4500", "RM 12.50", "1,250.00", "7.50")
  const amountMatch = input.match(/([+-])?\s*(?:rm\s*)?(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/i);
  const hasPlus = amountMatch && amountMatch[1] === '+';
  const amount = amountMatch ? parseFloat(amountMatch[2].replace(/,/g, '')) : 0;

  // Detect type
  const hasIncomeKeyword = INCOME_WORDS.some((w) => lower.includes(w));
  const type = hasPlus || hasIncomeKeyword ? 'income' : 'expense';

  // Detect category
  let categoryId = type === 'income' ? 'cat_lain_inc' : 'cat_lain_exp';
  for (const rule of CATEGORY_RULES) {
    const cat = categories.find((c) => c.id === rule.categoryId);
    if (cat && cat.type !== type && !hasIncomeKeyword) continue;
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      if (cat && cat.type === type) {
        categoryId = rule.categoryId;
        break;
      }
    }
  }

  // Detect wallet
  let walletId = wallets[0]?.id || null;
  let matchedWalletToken = null;
  for (const wm of WALLET_MATCHERS) {
    const token = wm.match.find((m) => new RegExp(`\\b${m}\\b`, 'i').test(lower));
    if (token) {
      const target = wallets.find((w) =>
        wm.keywords.some((kw) => w.name.toLowerCase().includes(kw) || w.type.toLowerCase().includes(kw))
      );
      if (target) {
        walletId = target.id;
        matchedWalletToken = token;
        break;
      }
    }
  }

  // Build clean note
  let note = input;
  if (amountMatch) {
    note = note.replace(amountMatch[0], ' ');
  }
  if (matchedWalletToken) {
    note = note.replace(new RegExp(`\\b${matchedWalletToken}\\b`, 'ig'), ' ');
  }
  note = note.replace(/\s+/g, ' ').trim();
  if (!note) {
    const cat = categories.find((c) => c.id === categoryId);
    note = cat ? cat.name : 'Transaksi';
  } else {
    note = note.charAt(0).toUpperCase() + note.slice(1);
  }

  return {
    valid: amount > 0,
    amount,
    type,
    categoryId,
    walletId,
    note,
  };
}
