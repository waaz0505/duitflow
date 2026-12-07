const SYNC_KEY = 'duitflow_sync_v1';

const APPS_SCRIPT_CODE = `function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) || 'ping';
    if (action === 'pull_all') {
      var sheetName = resolveSheetName_(e && e.parameter && e.parameter.sheetName);
      return jsonOut({ ok: true, sheetName: sheetName, rows: readAllRows_(sheetName) });
    }
    return jsonOut({ ok: true, message: 'DuitFlow Web App sedia menerima data.' });
  } catch (err) {
    return jsonOut({ ok: false, error: err.message });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var action = payload.action || 'ping';
    var sheetName = resolveSheetName_(payload.sheetName);
    if (action === 'ping') {
      ensureSheets_(sheetName);
      return jsonOut({ ok: true, message: 'DuitFlow Sync Aktif' });
    }
    if (action === 'pull_all') {
      return jsonOut({ ok: true, sheetName: sheetName, rows: readAllRows_(sheetName) });
    }
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var txSheet = ensureSheets_(sheetName).txSheet;
    if (action === 'parse_receipt') {
      var parsed = parseReceiptText_(payload.text || '');
      if (!parsed.ok) {
        return jsonOut({ ok: false, summary: parsed.summary || 'Gagal kesan jumlah RM daripada resit.', error: parsed.error || 'No amount found' });
      }
      if (isDuplicateReceipt_(txSheet, parsed.row)) {
        return jsonOut({ ok: true, duplicate: true, summary: 'Sudah direkodkan: RM ' + parsed.amount.toFixed(2) + ' · ' + parsed.row.note + '\\n' + parsed.row.date + ' (' + parsed.row.channel + ')', row: parsed.row });
      }
      txSheet.appendRow(toSheetArray_(parsed.row));
      formatTxSheet_(txSheet, txSheet.getLastRow());
      rebuildMonthlySummary_(ss);
      return jsonOut({ ok: true, summary: 'Tercatat: RM ' + parsed.amount.toFixed(2) + ' · ' + parsed.row.note + '\\n' + parsed.row.date + ' (' + parsed.row.channel + ')', row: parsed.row });
    }
    if (action === 'upsert' && payload.row) {
      upsertRow_(txSheet, payload.row);
      rebuildMonthlySummary_(ss);
      return jsonOut({ ok: true, action: 'upsert', sheetName: sheetName, id: payload.row.id });
    }
    if (action === 'delete' && payload.id) {
      deleteRowById_(txSheet, payload.id);
      rebuildMonthlySummary_(ss);
      return jsonOut({ ok: true, action: 'delete', sheetName: sheetName, id: payload.id });
    }
    if (action === 'sync_all' && Array.isArray(payload.rows)) {
      var lastRow = txSheet.getLastRow();
      if (lastRow > 1) txSheet.getRange(2, 1, lastRow - 1, 10).clearContent();
      if (payload.rows.length > 0) {
        var values = payload.rows.map(toSheetArray_);
        txSheet.getRange(2, 1, values.length, 10).setValues(values);
        formatTxSheet_(txSheet, values.length + 1);
      }
      rebuildMonthlySummary_(ss);
      return jsonOut({ ok: true, action: 'sync_all', sheetName: sheetName, count: payload.rows.length });
    }
    return jsonOut({ ok: false, error: 'Tindakan tidak dikenali' });
  } catch (err) {
    return jsonOut({ ok: false, error: err.message });
  } finally {
    lock.releaseLock();
  }
}

function resolveSheetName_(name) {
  var clean = String(name || '').replace(/[\\[\\]:*?\\/\\\\]/g, '').trim();
  if (!clean || clean.toLowerCase() === 'peribadi' || clean.toLowerCase() === 'transaksi') return 'Transaksi';
  if (clean.toLowerCase() === 'ringkasan_bulanan') return 'Ruang_' + clean.slice(0, 32);
  return clean.slice(0, 40);
}

function parseReceiptText_(rawText) {
  var text = String(rawText || '')
    .replace(/\\r/g, '\\n')
    .replace(/(\\d)\\s*\\.\\s*(\\d{2})\\b/g, '$1.$2')
    .replace(/\\b(RM|MYR)\\s*\\n+\\s*([0-9])/gi, '$1 $2')
    .replace(/([+-])\\s*\\n+\\s*(RM|MYR)/gi, '$1$2')
    .trim();
  if (!text) return { ok: false, summary: 'Teks resit kosong. Semak medan text = Text from Image dalam Shortcut.', error: 'Teks resit kosong' };
  var lower = text.toLowerCase();
  var lines = text.split('\\n').map(function (s) { return s.trim(); }).filter(Boolean);

  var channel = 'Maybank';
  if (/(touch|tng|ewallet|e-wallet)/i.test(lower)) channel = 'TnG eWallet';
  else if (/(aeon|new\\s*transfer|transfer\\s*to|recipient\\s*reference|transaction\\s*date|ref\\s*id\\b|qr\\s*payment|rppemykl)/i.test(lower)) channel = 'AEON Bank';
  else if (/(maybank|mae|mbb|scan\\s*&\\s*pay|transaction\\s*type|date\\s*&\\s*time|reference\\s*id)/i.test(lower)) channel = 'Maybank';

  var amount = 0;
  var amountLineIdx = -1;
  var skipLineRe = /(balance|baki|limit|ref|reference|id\\b|account|no\\.|date|time|tarikh|masa|mobile|phone)/i;
  var amtPrefixRe = /(?:[+-]\\s*)?(?:RM|MYR)\\s*([0-9]{1,3}(?:,[0-9]{3})*(?:\\.[0-9]{1,2})?|[0-9]+(?:\\.[0-9]{1,2})?)/i;
  var amtSuffixRe = /([0-9]{1,3}(?:,[0-9]{3})*(?:\\.[0-9]{1,2})?|[0-9]+(?:\\.[0-9]{1,2})?)\\s*(?:RM|MYR)/i;

  for (var i = 0; i < lines.length; i++) {
    if (skipLineRe.test(lines[i])) continue;
    var m1 = lines[i].match(amtPrefixRe) || lines[i].match(amtSuffixRe);
    if (m1) {
      var v1 = parseFloat(m1[1].replace(/,/g, ''));
      if (v1 > 0) { amount = v1; amountLineIdx = i; break; }
    }
  }
  if (!amount) {
    for (var i2 = 0; i2 < lines.length; i2++) {
      if (skipLineRe.test(lines[i2])) continue;
      var m2 = lines[i2].match(/^[+-]\\s*([0-9]{1,3}(?:,[0-9]{3})*\\.[0-9]{2}|[0-9]+\\.[0-9]{2})$/);
      if (m2) {
        var v2 = parseFloat(m2[1].replace(/,/g, ''));
        if (v2 > 0) { amount = v2; amountLineIdx = i2; break; }
      }
    }
  }
  if (!amount) {
    for (var i3 = 0; i3 < lines.length; i3++) {
      if (skipLineRe.test(lines[i3])) continue;
      var m3 = lines[i3].match(/^([0-9]{1,3}(?:,[0-9]{3})*\\.[0-9]{2}|[0-9]+\\.[0-9]{2})$/);
      if (m3) {
        var v3 = parseFloat(m3[1].replace(/,/g, ''));
        if (v3 > 0) { amount = v3; amountLineIdx = i3; break; }
      }
    }
  }
  if (!amount) {
    var fb = text.match(amtPrefixRe) || text.match(amtSuffixRe);
    if (fb) amount = parseFloat(fb[1].replace(/,/g, ''));
  }
  if (!amount || amount <= 0) {
    return { ok: false, summary: 'Gagal kesan RM. OCR baca: ' + text.replace(/\\n+/g, ' ').slice(0, 75), error: 'Jumlah RM tidak ditemui' };
  }

  var isIncome = /\\b(received|credited|duit masuk|incoming|salary|gaji|refund)\\b/i.test(lower) || /\\+\\s*RM/i.test(text);
  var typeLabel = isIncome ? 'Masuk' : 'Keluar';

  var uiNoiseRe = /^(payment\\s*successful|successful|berjaya|share\\s*receipt|new\\s*transfer|done|duitnow(\\s*qr)?|scan\\s*&\\s*pay|qr\\s*payment|reference\\s*id|ref\\s*id.*|date\\s*&\\s*time|transaction\\s*(type|date)|recipient\\s*reference|rm\\s*[\\d,.]+|myr\\s*[\\d,.]+|\\d{1,2}[:.]\\d{2}.*|\\d{1,3}%?|qr\\d{5,}|20\\d{2}[a-z0-9]{10,}|\\d{1,2}\\s+(jan|feb|mar|mac|apr|may|mei|jun|jul|aug|ogs|sep|oct|okt|nov|dec|dis).*)$/i;

  function isNoiseLine_(ln) {
    if (!ln || uiNoiseRe.test(ln)) return true;
    if (/^\\d{1,2}[:.]\\d{2}/.test(ln)) return true;
    if ((ln.match(/[a-zA-Z]/g) || []).length < 3) return true;
    return false;
  }

  var note = '';
  var labelRe = /^(?:transfer to|paid to|pay to|merchant|beneficiary|kepada\\b|penerima\\b|recipient(?!\\s+reference)\\b)\\s*[:\\-]?\\s*(.*)$/i;
  for (var j = 0; j < lines.length; j++) {
    var lm = lines[j].match(labelRe);
    if (lm) {
      var cand = lm[1].trim();
      if (!cand && j + 1 < lines.length) cand = lines[j + 1].trim();
      if (cand && !isNoiseLine_(cand)) { note = cand; break; }
    }
  }
  if (!note && amountLineIdx >= 0) {
    for (var nIdx = amountLineIdx + 1; nIdx < Math.min(lines.length, amountLineIdx + 5); nIdx++) {
      var cand2 = lines[nIdx];
      if (!isNoiseLine_(cand2) && cand2.length >= 3 && cand2.length <= 50) { note = cand2; break; }
    }
  }
  if (!note) {
    for (var k = 0; k < lines.length; k++) {
      var ln = lines[k];
      if (isNoiseLine_(ln) || /^(maybank|mae|aeon|tng|touch)/i.test(ln)) continue;
      if (ln.length >= 3 && ln.length <= 50) { note = ln; break; }
    }
  }
  if (!note) note = isIncome ? 'Duit Masuk QR' : 'Bayaran QR';
  note = note.replace(/\\s+/g, ' ').slice(0, 50);

  var category = isIncome ? 'Lain-lain Masuk' : 'Lain-lain';
  if (!isIncome) {
    var s = (note + ' ' + lower).toLowerCase();
    if (/(zus|starbucks|tealive|kopi|coffee|cafe|café|mamak|nasi|restoran|restaurant|bistro|mcd|kfc|burger|pizza|bakery|roti|oriental|kheng|makan|food|grabfood|foodpanda)/.test(s)) category = 'Makan & Minum';
    else if (/(petronas|shell|caltex|petron|bhp|setel|tol|touch n go|parking|parkir|grab|lrt|mrt|ktm|servis|bengkel)/.test(s)) category = 'Pengangkutan';
    else if (/(mydin|lotus|aeon big|jaya grocer|village grocer|econsave|speedmart|99|giant|pasar|grocer)/.test(s)) category = 'Barang Dapur';
    else if (/(tnb|tenaga|syabas|air selangor|indah water|unifi|maxis|celcom|digi|umobile|sewa|bill|bil)/.test(s)) category = 'Rumah & Bil';
    else if (/(klinik|clinic|hospital|farmasi|pharmacy|watsons|guardian|caring|doktor)/.test(s)) category = 'Kesihatan';
    else if (/(netflix|spotify|icloud|apple|youtube|google|chatgpt|astro)/.test(s)) category = 'Langganan';
    else if (/(shopee|lazada|tiktok|mr diy|mr\\.diy|diy|uniqlo|nike|adidas|padini|ikea|sports|mall)/.test(s)) category = 'Shopping';
    else if (/(gsc|tgv|wayang|cinema|karaoke|hotel|resort)/.test(s)) category = 'Hiburan';
  }

  var now = new Date();
  var dateStr = extractReceiptDate_(text) || Utilities.formatDate(now, 'Asia/Kuala_Lumpur', 'yyyy-MM-dd');
  return {
    ok: true,
    amount: amount,
    row: {
      id: 'tx_qr_' + now.getTime().toString(36),
      date: dateStr,
      monthKey: dateStr.slice(0, 7),
      typeLabel: typeLabel,
      category: category,
      channel: channel,
      income: isIncome ? amount : 0,
      expense: isIncome ? 0 : amount,
      note: note
    }
  };
}

function extractReceiptDate_(text) {
  var monMap = {
    jan: '01', feb: '02', mar: '03', mac: '03', apr: '04', may: '05', mei: '05',
    jun: '06', jul: '07', aug: '08', ogs: '08', sep: '09', oct: '10', okt: '10',
    nov: '11', dec: '12', dis: '12'
  };
  var m1 = text.match(/\\b(\\d{1,2})\\s+(jan|feb|mar|mac|apr|may|mei|jun|jul|aug|ogs|sep|oct|okt|nov|dec|dis)[a-z]*\\s+(20\\d{2})\\b/i);
  if (m1) {
    var d = ('0' + m1[1]).slice(-2);
    var m = monMap[m1[2].toLowerCase().slice(0, 3)];
    if (m) return m1[3] + '-' + m + '-' + d;
  }
  var m2 = text.match(/\\b(20\\d{2})[-\\/](\\d{1,2})[-\\/](\\d{1,2})\\b/);
  if (m2) return m2[1] + '-' + ('0' + m2[2]).slice(-2) + '-' + ('0' + m2[3]).slice(-2);
  var m3 = text.match(/\\b(\\d{1,2})[-\\/](\\d{1,2})[-\\/](20\\d{2})\\b/);
  if (m3) return m3[3] + '-' + ('0' + m3[2]).slice(-2) + '-' + ('0' + m3[1]).slice(-2);
  return '';
}

function isDuplicateReceipt_(txSheet, row) {
  var lastRow = txSheet.getLastRow();
  if (lastRow < 2) return false;
  var start = Math.max(2, lastRow - 10);
  var vals = txSheet.getRange(start, 1, lastRow - start + 1, 10).getValues();
  var nowMs = Date.now();
  for (var i = vals.length - 1; i >= 0; i--) {
    var rDate = formatCellDate_(vals[i][1]);
    var rChannel = String(vals[i][5] || '');
    var rAmt = Number(vals[i][7] || vals[i][6] || 0);
    var rNote = String(vals[i][8] || '');
    var rUpdated = vals[i][9] instanceof Date ? vals[i][9].getTime() : 0;
    if (rDate === row.date && rChannel === row.channel && Math.abs(rAmt - (row.expense || row.income)) < 0.01 && rNote === row.note && (nowMs - rUpdated) < 120000) return true;
  }
  return false;
}

function formatCellDate_(val) {
  if (val instanceof Date) return Utilities.formatDate(val, 'Asia/Kuala_Lumpur', 'yyyy-MM-dd');
  return String(val || '').slice(0, 10);
}

function readAllRows_(sheetName) {
  var txSheet = ensureSheets_(sheetName).txSheet;
  var lastRow = txSheet.getLastRow();
  if (lastRow < 2) return [];
  var data = txSheet.getRange(2, 1, lastRow - 1, 9).getValues();
  var rows = [];
  for (var i = 0; i < data.length; i++) {
    var id = String(data[i][0] || '').trim();
    if (!id) continue;
    rows.push({
      id: id,
      date: formatCellDate_(data[i][1]),
      monthKey: String(data[i][2] || '').slice(0, 7),
      typeLabel: String(data[i][3] || 'Keluar'),
      category: String(data[i][4] || 'Lain-lain'),
      channel: String(data[i][5] || 'Maybank'),
      income: Number(data[i][6] || 0),
      expense: Number(data[i][7] || 0),
      note: String(data[i][8] || '')
    });
  }
  return rows;
}

function ensureSheets_(sheetName) {
  var targetName = resolveSheetName_(sheetName);
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var txSheet = ss.getSheetByName(targetName) || ss.insertSheet(targetName);
  if (txSheet.getLastRow() === 0) {
    txSheet.getRange(1, 1, 1, 10).setValues([[
      'ID', 'Tarikh', 'Bulan', 'Jenis', 'Kategori', 'Saluran',
      'Masuk (RM)', 'Keluar (RM)', 'Nota', 'Dikemaskini'
    ]]);
    txSheet.getRange(1, 1, 1, 10).setFontWeight('bold').setBackground('#0B0F17').setFontColor('#10B981');
    txSheet.setFrozenRows(1);
  }
  return { ss: ss, txSheet: txSheet };
}

function toSheetArray_(r) {
  return [r.id || '', r.date || '', "'" + (r.monthKey || String(r.date || '').slice(0, 7)), r.typeLabel || '', r.category || '', r.channel || '', Number(r.income || 0), Number(r.expense || 0), r.note || '', new Date()];
}

function formatTxSheet_(sheet, lastRow) {
  if (lastRow < 2) return;
  sheet.getRange(2, 7, lastRow - 1, 2).setNumberFormat('#,##0.00');
}

function upsertRow_(sheet, row) {
  var lastRow = sheet.getLastRow();
  var arr = toSheetArray_(row);
  if (lastRow >= 2) {
    var ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === String(row.id)) {
        sheet.getRange(i + 2, 1, 1, 10).setValues([arr]);
        formatTxSheet_(sheet, lastRow);
        return;
      }
    }
  }
  sheet.appendRow(arr);
  formatTxSheet_(sheet, sheet.getLastRow());
}

function deleteRowById_(sheet, id) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return;
  var ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (var i = ids.length - 1; i >= 0; i--) {
    if (String(ids[i][0]) === String(id)) sheet.deleteRow(i + 2);
  }
}

function rebuildMonthlySummary_(ss) {
  var sumSheet = ss.getSheetByName('Ringkasan_Bulanan') || ss.insertSheet('Ringkasan_Bulanan');
  sumSheet.clear();
  sumSheet.getRange(1, 1, 1, 5).setValues([['Bulan', 'Ruang', 'Duit Masuk (RM)', 'Duit Keluar (RM)', 'Lebihan (RM)']]);
  sumSheet.getRange(1, 1, 1, 5).setFontWeight('bold').setBackground('#0B0F17').setFontColor('#10B981');
  sumSheet.setFrozenRows(1);

  var sheets = ss.getSheets();
  var map = {};
  for (var sIdx = 0; sIdx < sheets.length; sIdx++) {
    var sh = sheets[sIdx];
    var shName = sh.getName();
    if (shName === 'Ringkasan_Bulanan' || sh.getLastRow() < 2) continue;
    if (String(sh.getRange(1, 1).getValue() || '').trim() !== 'ID') continue;

    var labelRuang = shName === 'Transaksi' ? 'Peribadi' : shName;
    var data = sh.getRange(2, 1, sh.getLastRow() - 1, 9).getValues();
    for (var i = 0; i < data.length; i++) {
      var mKey = formatCellDate_(data[i][1]).slice(0, 7);
      if (!mKey) continue;
      var k = mKey + '||' + labelRuang;
      if (!map[k]) map[k] = { bulan: mKey, ruang: labelRuang, inc: 0, exp: 0 };
      map[k].inc += Number(data[i][6] || 0);
      map[k].exp += Number(data[i][7] || 0);
    }
  }

  var rows = Object.keys(map).map(function (k) { return map[k]; });
  if (!rows.length) return;
  rows.sort(function (a, b) {
    if (a.bulan !== b.bulan) return b.bulan.localeCompare(a.bulan);
    return a.ruang.localeCompare(b.ruang);
  });
  var out = rows.map(function (r) { return ["'" + r.bulan, r.ruang, r.inc, r.exp, r.inc - r.exp]; });
  sumSheet.getRange(2, 1, out.length, 5).setValues(out);
  sumSheet.getRange(2, 3, out.length, 3).setNumberFormat('#,##0.00');
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}`;

let syncConfig = loadSyncConfig();
let syncListeners = [];

function loadSyncConfig() {
  try {
    const raw = localStorage.getItem(SYNC_KEY);
    if (!raw) {
      return { sheetUrl: '', autoSync: false, lastSyncAt: null, pendingQueue: [] };
    }
    const parsed = JSON.parse(raw);
    return {
      sheetUrl: parsed.sheetUrl || '',
      autoSync: Boolean(parsed.autoSync),
      lastSyncAt: parsed.lastSyncAt || null,
      pendingQueue: Array.isArray(parsed.pendingQueue) ? parsed.pendingQueue : [],
    };
  } catch {
    return { sheetUrl: '', autoSync: false, lastSyncAt: null, pendingQueue: [] };
  }
}

function persistSyncConfig() {
  localStorage.setItem(SYNC_KEY, JSON.stringify(syncConfig));
  syncListeners.forEach((fn) => fn(syncConfig));
}

export function getSheetTabName(profileName) {
  const clean = String(profileName || '').replace(/[\[\]:*?\/\\]/g, '').trim();
  if (!clean || clean.toLowerCase() === 'peribadi' || clean.toLowerCase() === 'transaksi') {
    return 'Transaksi';
  }
  if (clean.toLowerCase() === 'ringkasan_bulanan') {
    return `Ruang_${clean.slice(0, 32)}`;
  }
  return clean.slice(0, 40);
}

export function setActiveSyncProfile() {
  // Single shared Google Sheet connection across all spaces; tabs are partitioned by sheetName
  syncListeners.forEach((fn) => fn(syncConfig));
}

export function clearSyncProfileData() {
  // Shared URL stays intact when deleting a local space
}

export function onSyncChange(fn) {
  syncListeners.push(fn);
}

export function getSyncConfig() {
  return syncConfig;
}

export function saveSyncConfig(partial) {
  syncConfig = { ...syncConfig, ...partial };
  persistSyncConfig();
  return syncConfig;
}

export function getGoogleAppsScriptCode() {
  return APPS_SCRIPT_CODE;
}

export function formatRowForSheet(tx, categories, wallets) {
  const cat = tx.type === 'transfer'
    ? { name: 'Pindah Saluran' }
    : (categories.find((c) => c.id === tx.categoryId) || { name: 'Lain-lain' });
  const w = wallets.find((x) => x.id === tx.walletId);
  const amt = Number(tx.amount) || 0;
  return {
    id: tx.id,
    date: tx.date,
    monthKey: (tx.date || '').slice(0, 7),
    typeLabel: tx.type === 'income' ? 'Masuk' : tx.type === 'expense' ? 'Keluar' : 'Pindah',
    category: cat.name,
    channel: w?.name || '',
    income: tx.type === 'income' ? amt : 0,
    expense: tx.type === 'expense' ? amt : 0,
    note: tx.note || '',
  };
}

async function postToAppsScript(url, bodyObj) {
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(bodyObj),
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const data = await resp.json();
  if (!data || !data.ok) {
    throw new Error(data?.error || 'Respons tidak sah daripada Google Sheets');
  }
  return data;
}

export async function testSheetConnection(url) {
  const cleanUrl = (url || '').trim();
  if (!cleanUrl.startsWith('https://script.google.com/')) {
    throw new Error('URL mesti bermula dengan https://script.google.com/...');
  }
  return postToAppsScript(cleanUrl, { action: 'ping' });
}

export async function enqueueAndSync(action, txOrId, categories, wallets, sheetName = 'Transaksi') {
  if (!syncConfig.sheetUrl || !syncConfig.autoSync) return { skipped: true };

  const item = action === 'delete'
    ? { action: 'delete', sheetName, id: txOrId }
    : { action: 'upsert', sheetName, row: formatRowForSheet(txOrId, categories, wallets) };

  const itemId = `${sheetName}::${item.id || item.row?.id}`;
  syncConfig.pendingQueue = syncConfig.pendingQueue.filter(
    (q) => `${q.sheetName || 'Transaksi'}::${q.id || q.row?.id}` !== itemId
  );
  syncConfig.pendingQueue.push(item);
  persistSyncConfig();

  if (!navigator.onLine) return { queued: true };
  return flushSyncQueue();
}

export async function flushSyncQueue() {
  if (!syncConfig.sheetUrl || !syncConfig.pendingQueue.length) {
    return { synced: 0 };
  }
  const remaining = [];
  let synced = 0;

  for (let i = 0; i < syncConfig.pendingQueue.length; i++) {
    const item = syncConfig.pendingQueue[i];
    try {
      await postToAppsScript(syncConfig.sheetUrl, item);
      synced += 1;
    } catch {
      remaining.push(...syncConfig.pendingQueue.slice(i));
      break;
    }
  }

  syncConfig.pendingQueue = remaining;
  if (synced > 0) syncConfig.lastSyncAt = Date.now();
  persistSyncConfig();
  return { synced, remaining: remaining.length };
}

export async function syncAllToSheet(transactions, categories, wallets, sheetName = 'Transaksi') {
  if (!syncConfig.sheetUrl) {
    throw new Error('Sila masukkan Web App URL Google Sheets dahulu.');
  }
  const rows = transactions.map((tx) => formatRowForSheet(tx, categories, wallets));
  const res = await postToAppsScript(syncConfig.sheetUrl, { action: 'sync_all', sheetName, rows });
  syncConfig.pendingQueue = syncConfig.pendingQueue.filter((q) => (q.sheetName || 'Transaksi') !== sheetName);
  syncConfig.lastSyncAt = Date.now();
  persistSyncConfig();
  return res;
}

export async function pullFromSheet(sheetName = 'Transaksi') {
  if (!syncConfig.sheetUrl) {
    throw new Error('Sila masukkan Web App URL Google Sheets dahulu.');
  }
  const sep = syncConfig.sheetUrl.includes('?') ? '&' : '?';
  const getUrl = `${syncConfig.sheetUrl}${sep}action=pull_all&sheetName=${encodeURIComponent(sheetName)}&_t=${Date.now()}`;
  let res;
  try {
    const resp = await fetch(getUrl, { method: 'GET', cache: 'no-store' });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    res = await resp.json();
    if (!res || !res.ok) throw new Error(res?.error || 'Respons tidak sah');
  } catch {
    res = await postToAppsScript(syncConfig.sheetUrl, { action: 'pull_all', sheetName });
  }
  syncConfig.lastSyncAt = Date.now();
  persistSyncConfig();
  return Array.isArray(res.rows) ? res.rows : [];
}

function xmlEsc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function makeRow(cells, styleId = '') {
  const styleAttr = styleId ? ` ss:StyleID="${styleId}"` : '';
  return `<Row>${cells.map((c) => {
    const isNum = typeof c === 'number' && Number.isFinite(c);
    const type = isNum ? 'Number' : 'String';
    return `<Cell${styleAttr}><Data ss:Type="${type}">${isNum ? c.toFixed(2) : xmlEsc(c)}</Data></Cell>`;
  }).join('')}</Row>`;
}

export function buildExcelWorkbookXML({ monthLabel, summary, avgPerDay, breakdown, transactions, getCategoryById, getWalletById }) {
  const spentPct = summary.income > 0 ? Math.round((summary.expense / summary.income) * 100) : 0;

  const summaryRows = [
    makeRow(['Metrik Aliran Tunai', monthLabel], 'Header'),
    makeRow(['Duit Masuk (RM)', Number(summary.income || 0)]),
    makeRow(['Duit Keluar (RM)', Number(summary.expense || 0)]),
    makeRow(['Lebihan / Defisit (RM)', Number(summary.net || 0)]),
    makeRow(['Purata Belanja Harian (RM)', Number(avgPerDay || 0)]),
    makeRow(['Nisbah Belanja (%)', `${spentPct}%`]),
    makeRow(['Jumlah Rekod', String(summary.count || 0)]),
  ].join('');

  const catRows = [
    makeRow(['Kategori', 'Jumlah Keluar (RM)', '% Belanja', '% Pendapatan'], 'Header'),
    ...breakdown.map((b) => {
      const incPct = summary.income > 0 ? `${Math.round((b.amount / summary.income) * 100)}%` : '-';
      return makeRow([b.name, Number(b.amount || 0), `${b.percent}%`, incPct]);
    }),
  ].join('');

  const txRows = [
    makeRow(['Tarikh', 'Jenis', 'Kategori', 'Saluran', 'Masuk (RM)', 'Keluar (RM)', 'Nota'], 'Header'),
    ...transactions.map((tx) => {
      const cat = tx.type === 'transfer' ? 'Pindah Saluran' : getCategoryById(tx.categoryId).name;
      const w = getWalletById(tx.walletId)?.name || '';
      const amt = Number(tx.amount) || 0;
      return makeRow([
        tx.date,
        tx.type === 'income' ? 'Masuk' : tx.type === 'expense' ? 'Keluar' : 'Pindah',
        cat,
        w,
        tx.type === 'income' ? amt : 0,
        tx.type === 'expense' ? amt : 0,
        tx.note || '',
      ]);
    }),
  ].join('');

  return `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Header">
   <Font ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#0F172A" ss:Pattern="Solid"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="Ringkasan_Bulanan"><Table>${summaryRows}</Table></Worksheet>
 <Worksheet ss:Name="Pecahan_Kategori"><Table>${catRows}</Table></Worksheet>
 <Worksheet ss:Name="Rekod_Transaksi"><Table>${txRows}</Table></Worksheet>
</Workbook>`;
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    flushSyncQueue().catch(() => {});
  });
}
