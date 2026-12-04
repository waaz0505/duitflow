/**
 * DuitFlow -> Google Sheets Real-Time Auto-Sync (Multi-Tab + iPhone Back Tap QR)
 * Cara kemaskini di Google Apps Script:
 * 1. Buka Google Sheet -> Extensions -> Apps Script
 * 2. Gantikan semua kod dengan kod ini -> Save
 * 3. Klik Deploy -> Manage deployments -> ikon pensel (Edit) -> Version: New version -> Deploy
 */

function doGet(e) {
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
        return jsonOut({
          ok: false,
          summary: parsed.summary || 'Gagal kesan jumlah RM daripada resit.',
          error: parsed.error || 'No amount found'
        });
      }
      if (isDuplicateReceipt_(txSheet, parsed.row)) {
        return jsonOut({
          ok: true,
          duplicate: true,
          summary: 'Sudah direkodkan: RM ' + parsed.amount.toFixed(2) + ' · ' + parsed.row.note + '\n' + parsed.row.date + ' (' + parsed.row.channel + ')',
          row: parsed.row
        });
      }
      txSheet.appendRow(toSheetArray_(parsed.row));
      formatTxSheet_(txSheet, txSheet.getLastRow());
      rebuildMonthlySummary_(ss);
      return jsonOut({
        ok: true,
        summary: 'Tercatat: RM ' + parsed.amount.toFixed(2) + ' · ' + parsed.row.note + '\n' + parsed.row.date + ' (' + parsed.row.channel + ')',
        row: parsed.row
      });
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
      if (lastRow > 1) {
        txSheet.getRange(2, 1, lastRow - 1, 10).clearContent();
      }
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
  var clean = String(name || '').replace(/[\[\]:*?\/\\]/g, '').trim();
  if (!clean || clean.toLowerCase() === 'peribadi' || clean.toLowerCase() === 'transaksi') {
    return 'Transaksi';
  }
  if (clean.toLowerCase() === 'ringkasan_bulanan') {
    return 'Ruang_' + clean.slice(0, 32);
  }
  return clean.slice(0, 40);
}

function parseReceiptText_(rawText) {
  var text = String(rawText || '')
    .replace(/\r/g, '\n')
    .replace(/(\d)\s*\.\s*(\d{2})\b/g, '$1.$2')
    .replace(/\b(RM|MYR)\s*\n+\s*([0-9])/gi, '$1 $2')
    .replace(/([+-])\s*\n+\s*(RM|MYR)/gi, '$1$2')
    .trim();
  if (!text) {
    return {
      ok: false,
      summary: 'Teks resit kosong. Semak medan text = Text from Image dalam Shortcut.',
      error: 'Teks resit kosong'
    };
  }

  var lower = text.toLowerCase();
  var lines = text.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);

  var channel = 'Maybank';
  if (/(touch|tng|ewallet|e-wallet)/i.test(lower)) channel = 'TnG eWallet';
  else if (/(aeon|new\s*transfer|transfer\s*to|recipient\s*reference|transaction\s*date|ref\s*id\b|qr\s*payment|rppemykl)/i.test(lower)) channel = 'AEON Bank';
  else if (/(maybank|mae|mbb|scan\s*&\s*pay|transaction\s*type|date\s*&\s*time|reference\s*id)/i.test(lower)) channel = 'Maybank';

  var amount = 0;
  var amountLineIdx = -1;
  var skipLineRe = /(balance|baki|limit|ref|reference|id\b|account|no\.|date|time|tarikh|masa|mobile|phone)/i;
  var amtPrefixRe = /(?:[+-]\s*)?(?:RM|MYR)\s*([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)/i;
  var amtSuffixRe = /([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)\s*(?:RM|MYR)/i;

  // Pass 1: RM/MYR prefix or suffix on non-balance lines
  for (var i = 0; i < lines.length; i++) {
    if (skipLineRe.test(lines[i])) continue;
    var m1 = lines[i].match(amtPrefixRe) || lines[i].match(amtSuffixRe);
    if (m1) {
      var v1 = parseFloat(m1[1].replace(/,/g, ''));
      if (v1 > 0) { amount = v1; amountLineIdx = i; break; }
    }
  }

  // Pass 2: Signed decimal without RM (e.g. "-15.90" on TnG/AEON)
  if (!amount) {
    for (var i2 = 0; i2 < lines.length; i2++) {
      if (skipLineRe.test(lines[i2])) continue;
      var m2 = lines[i2].match(/^[+-]\s*([0-9]{1,3}(?:,[0-9]{3})*\.[0-9]{2}|[0-9]+\.[0-9]{2})$/);
      if (m2) {
        var v2 = parseFloat(m2[1].replace(/,/g, ''));
        if (v2 > 0) { amount = v2; amountLineIdx = i2; break; }
      }
    }
  }

  // Pass 3: Standalone 2-decimal currency number (often OCR drops "RM" on large hero digits)
  if (!amount) {
    for (var i3 = 0; i3 < lines.length; i3++) {
      if (skipLineRe.test(lines[i3])) continue;
      var m3 = lines[i3].match(/^([0-9]{1,3}(?:,[0-9]{3})*\.[0-9]{2}|[0-9]+\.[0-9]{2})$/);
      if (m3) {
        var v3 = parseFloat(m3[1].replace(/,/g, ''));
        if (v3 > 0) { amount = v3; amountLineIdx = i3; break; }
      }
    }
  }

  if (!amount) {
    var fallbackMatch = text.match(amtPrefixRe) || text.match(amtSuffixRe);
    if (fallbackMatch) amount = parseFloat(fallbackMatch[1].replace(/,/g, ''));
  }

  if (!amount || amount <= 0) {
    return {
      ok: false,
      summary: 'Gagal kesan RM. OCR baca: ' + text.replace(/\n+/g, ' ').slice(0, 75),
      error: 'Jumlah RM tidak ditemui'
    };
  }

  var isIncome = /\b(received|credited|duit masuk|incoming|salary|gaji|refund)\b/i.test(lower) || /\+\s*RM/i.test(text);
  var typeLabel = isIncome ? 'Masuk' : 'Keluar';

  var uiNoiseRe = /^(payment\s*successful|successful|berjaya|share\s*receipt|new\s*transfer|done|duitnow(\s*qr)?|scan\s*&\s*pay|qr\s*payment|reference\s*id|ref\s*id.*|date\s*&\s*time|transaction\s*(type|date)|recipient\s*reference|rm\s*[\d,.]+|myr\s*[\d,.]+|\d{1,2}[:.]\d{2}.*|\d{1,3}%?|qr\d{5,}|20\d{2}[a-z0-9]{10,}|\d{1,2}\s+(jan|feb|mar|mac|apr|may|mei|jun|jul|aug|ogs|sep|oct|okt|nov|dec|dis).*)$/i;

  function isNoiseLine_(ln) {
    if (!ln || uiNoiseRe.test(ln)) return true;
    if (/^\d{1,2}[:.]\d{2}/.test(ln)) return true;
    if ((ln.match(/[a-zA-Z]/g) || []).length < 3) return true;
    return false;
  }

  var note = '';
  // Priority 1: Labeled lines (AEON Bank "Transfer to", TnG "Merchant", etc.)
  var labelRe = /^(?:transfer to|paid to|pay to|merchant|beneficiary|kepada\b|penerima\b|recipient(?!\s+reference)\b)\s*[:\-]?\s*(.*)$/i;
  for (var j = 0; j < lines.length; j++) {
    var lm = lines[j].match(labelRe);
    if (lm) {
      var candidate = lm[1].trim();
      if (!candidate && j + 1 < lines.length) candidate = lines[j + 1].trim();
      if (candidate && !isNoiseLine_(candidate)) {
        note = candidate;
        break;
      }
    }
  }

  // Priority 2: Unlabeled line right below Amount (Maybank MAE puts recipient directly under RM X.XX)
  if (!note && amountLineIdx >= 0) {
    for (var nIdx = amountLineIdx + 1; nIdx < Math.min(lines.length, amountLineIdx + 5); nIdx++) {
      var cand2 = lines[nIdx];
      if (!isNoiseLine_(cand2) && cand2.length >= 3 && cand2.length <= 50) {
        note = cand2;
        break;
      }
    }
  }

  // Priority 3: General fallback
  if (!note) {
    for (var k = 0; k < lines.length; k++) {
      var ln = lines[k];
      if (isNoiseLine_(ln) || /^(maybank|mae|aeon|tng|touch)/i.test(ln)) continue;
      if (ln.length >= 3 && ln.length <= 50) {
        note = ln;
        break;
      }
    }
  }
  if (!note) note = isIncome ? 'Duit Masuk QR' : 'Bayaran QR';
  note = note.replace(/\s+/g, ' ').slice(0, 50);

  var category = isIncome ? 'Lain-lain Masuk' : 'Lain-lain';
  if (!isIncome) {
    var catSearch = (note + ' ' + lower).toLowerCase();
    if (/(zus|starbucks|tealive|kopi|coffee|cafe|café|mamak|nasi|restoran|restaurant|bistro|mcd|kfc|burger|pizza|bakery|roti|oriental|kheng|makan|food|grabfood|foodpanda)/.test(catSearch)) {
      category = 'Makan & Minum';
    } else if (/(petronas|shell|caltex|petron|bhp|setel|tol|touch n go|parking|parkir|grab|lrt|mrt|ktm|servis|bengkel)/.test(catSearch)) {
      category = 'Pengangkutan';
    } else if (/(mydin|lotus|aeon big|jaya grocer|village grocer|econsave|speedmart|99|giant|pasar|grocer)/.test(catSearch)) {
      category = 'Barang Dapur';
    } else if (/(tnb|tenaga|syabas|air selangor|indah water|unifi|maxis|celcom|digi|umobile|sewa|bill|bil)/.test(catSearch)) {
      category = 'Rumah & Bil';
    } else if (/(klinik|clinic|hospital|farmasi|pharmacy|watsons|guardian|caring|doktor)/.test(catSearch)) {
      category = 'Kesihatan';
    } else if (/(netflix|spotify|icloud|apple|youtube|google|chatgpt|astro)/.test(catSearch)) {
      category = 'Langganan';
    } else if (/(shopee|lazada|tiktok|mr diy|mr\.diy|diy|uniqlo|nike|adidas|padini|ikea|sports|mall)/.test(catSearch)) {
      category = 'Shopping';
    } else if (/(gsc|tgv|wayang|cinema|karaoke|hotel|resort)/.test(catSearch)) {
      category = 'Hiburan';
    }
  }

  var now = new Date();
  var dateStr = extractReceiptDate_(text) || Utilities.formatDate(now, 'Asia/Kuala_Lumpur', 'yyyy-MM-dd');
  var monthKey = dateStr.slice(0, 7);

  return {
    ok: true,
    amount: amount,
    row: {
      id: 'tx_qr_' + now.getTime().toString(36),
      date: dateStr,
      monthKey: monthKey,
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
  var m1 = text.match(/\b(\d{1,2})\s+(jan|feb|mar|mac|apr|may|mei|jun|jul|aug|ogs|sep|oct|okt|nov|dec|dis)[a-z]*\s+(20\d{2})\b/i);
  if (m1) {
    var d = ('0' + m1[1]).slice(-2);
    var m = monMap[m1[2].toLowerCase().slice(0, 3)];
    if (m) return m1[3] + '-' + m + '-' + d;
  }
  var m2 = text.match(/\b(20\d{2})[-\/](\d{1,2})[-\/](\d{1,2})\b/);
  if (m2) {
    return m2[1] + '-' + ('0' + m2[2]).slice(-2) + '-' + ('0' + m2[3]).slice(-2);
  }
  var m3 = text.match(/\b(\d{1,2})[-\/](\d{1,2})[-\/](20\d{2})\b/);
  if (m3) {
    return m3[3] + '-' + ('0' + m3[2]).slice(-2) + '-' + ('0' + m3[1]).slice(-2);
  }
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
    if (rDate === row.date && rChannel === row.channel && Math.abs(rAmt - (row.expense || row.income)) < 0.01 && rNote === row.note && (nowMs - rUpdated) < 120000) {
      return true;
    }
  }
  return false;
}

function formatCellDate_(val) {
  if (val instanceof Date) {
    return Utilities.formatDate(val, 'Asia/Kuala_Lumpur', 'yyyy-MM-dd');
  }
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
  var txSheet = ss.getSheetByName(targetName);
  if (!txSheet) {
    txSheet = ss.insertSheet(targetName);
  }
  if (txSheet.getLastRow() === 0) {
    txSheet.getRange(1, 1, 1, 10).setValues([[
      'ID', 'Tarikh', 'Bulan', 'Jenis', 'Kategori', 'Saluran',
      'Masuk (RM)', 'Keluar (RM)', 'Nota', 'Dikemaskini'
    ]]);
    txSheet.getRange(1, 1, 1, 10)
      .setFontWeight('bold')
      .setBackground('#0B0F17')
      .setFontColor('#10B981');
    txSheet.setFrozenRows(1);
  }
  return { ss: ss, txSheet: txSheet };
}

function toSheetArray_(r) {
  return [
    r.id || '',
    r.date || '',
    "'" + (r.monthKey || String(r.date || '').slice(0, 7)),
    r.typeLabel || '',
    r.category || '',
    r.channel || '',
    Number(r.income || 0),
    Number(r.expense || 0),
    r.note || '',
    new Date()
  ];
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
    if (String(ids[i][0]) === String(id)) {
      sheet.deleteRow(i + 2);
    }
  }
}

function rebuildMonthlySummary_(ss) {
  var sumSheet = ss.getSheetByName('Ringkasan_Bulanan');
  if (!sumSheet) {
    sumSheet = ss.insertSheet('Ringkasan_Bulanan');
  }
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

  var out = rows.map(function (r) {
    return ["'" + r.bulan, r.ruang, r.inc, r.exp, r.inc - r.exp];
  });
  sumSheet.getRange(2, 1, out.length, 5).setValues(out);
  sumSheet.getRange(2, 3, out.length, 3).setNumberFormat('#,##0.00');
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
