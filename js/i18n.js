const LANG_KEY = 'duitflow_lang_v1';

const MONTHS_MS_SHORT = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogs', 'Sep', 'Okt', 'Nov', 'Dis'];
const MONTHS_MS_FULL = [
  'Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun',
  'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember',
];

const MONTHS_EN_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_EN_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const CATEGORY_NAME_MAP = {
  cat_makan: { ms: 'Makan & Minum', en: 'Food & Dining' },
  cat_transport: { ms: 'Pengangkutan', en: 'Transport' },
  cat_rumah: { ms: 'Rumah & Bil', en: 'Housing & Bills' },
  cat_dapur: { ms: 'Barang Dapur', en: 'Groceries' },
  cat_kesihatan: { ms: 'Kesihatan', en: 'Healthcare' },
  cat_hiburan: { ms: 'Hiburan', en: 'Entertainment' },
  cat_shopping: { ms: 'Shopping', en: 'Shopping' },
  cat_langganan: { ms: 'Langganan', en: 'Subscriptions' },
  cat_lain_exp: { ms: 'Lain-lain', en: 'Others' },
  cat_gaji: { ms: 'Gaji', en: 'Salary' },
  cat_bisnes: { ms: 'Bisnes / Freelance', en: 'Business / Freelance' },
  cat_bonus: { ms: 'Bonus', en: 'Bonus' },
  cat_pelaburan: { ms: 'Pelaburan', en: 'Investment' },
  cat_lain_inc: { ms: 'Lain-lain Masuk', en: 'Other Income' },
};

const DICT = {
  ms: {
    nav_overview: 'Utama',
    nav_money: 'Kewangan',
    nav_analytics: 'Analitik',
    nav_settings: 'Tetapan',

    sync_active: 'Sync',
    sync_pending: '{count} tertunggak',
    sync_manual: 'Manual',
    sync_tooltip: 'Ketik untuk sync dengan Google Sheets',

    aria_switch_profile: 'Tukar ruang aliran tunai',
    aria_toggle_theme: 'Tukar tema',
    aria_toggle_lang: 'Tukar bahasa (BM / EN)',
    aria_add_tx: 'Catat transaksi baru',
    aria_prev_month: 'Bulan sebelum',
    aria_next_month: 'Bulan seterusnya',
    aria_toggle_privacy: 'Sorok atau papar jumlah',
    aria_close: 'Tutup',
    aria_chart_6m: 'Graf aliran tunai 12 bulan',
    aria_chart_pace: 'Perbandingan belanja bulan ini',
    aria_donut: 'Carta pecahan perbelanjaan',

    net_cash_flow: 'Aliran Tunai Bersih',
    surplus: 'Lebihan',
    deficit: 'Defisit',
    avg_per_day: 'Purata {amount}/hari',
    records_count: '{count} rekod',
    all_accounts: 'Semua Akaun',
    all_accounts_sub: '{count} saluran',

    kpi_income: 'Duit Masuk',
    kpi_expenses: 'Duit Keluar',
    kpi_budget_left: 'Baki Bajet',
    kpi_savings_rate: 'Kadar Simpanan',
    vs_last_month_val: '{delta} drpd bln lepas',
    vs_last_month_dash: 'vs bln lepas: —',
    of_planned: 'drpd {amount} had',
    no_budget_short: 'Tiada had bajet',
    net_saved: '{amount} disimpan',
    net_deficit: '{amount} defisit',

    spending_analytics: 'Analitik Perbelanjaan',
    category_share: 'Pecahan kategori bulan ini',
    analytics_link: 'Analitik →',
    spent_label: 'keluar',
    other_grouped: 'Lain-lain',

    left_this_month: 'Bil Bulan Ini',
    tap_to_manage: 'Ketik untuk urus bayaran',
    bills_left: '{count} lagi',
    bills_all_done: 'Selesai',
    completed_of: '{done} drpd {total} selesai',

    recent_records: 'Rekod Terkini',
    see_all: 'Lihat semua →',
    no_records_month: 'Tiada rekod untuk {month}.',
    view_records_month: 'Lihat rekod {month}',

    no_expense_yet: 'Tiada perbelanjaan direkodkan lagi.',
    no_cashflow_yet: 'Tiada data aliran tunai lagi.',
    chart_in: 'Masuk',
    chart_out: 'Keluar',
    tap_month: 'Leret & ketik bulan',
    day_range: 'Hari 1–{days}',
    day_num: 'Hari {day}',
    pace_zero: 'Jumlah hari ke-{day}: {amount}',
    pace_lower: '{diff} lebih rendah drpd {prev}',
    pace_higher: '{diff} lebih tinggi drpd {prev}',

    sub_records: 'Rekod',
    sub_budgets: 'Bajet',
    sub_commitments: 'Bil Tetap',
    search_placeholder: 'Cari nota, kategori, atau saluran...',
    csv_btn: 'CSV',
    filter_all_acc: 'Semua Akaun',
    filter_all: 'Semua',
    filter_expense: 'Keluar',
    filter_income: 'Masuk',
    no_records_found: 'Tiada rekod ditemui.',

    monthly_budgets: 'Had Belanja Bulanan',
    btn_add_plus: '+ Tambah',
    no_budgets_yet: 'Tiada had belanja ditetapkan lagi.',
    spent_short: 'Keluar',
    limit_short: 'Had',

    fixed_bills: 'Bil & Komitmen Tetap',
    no_bills_yet: 'Tiada bil tetap lagi.',
    bill_paid: 'Selesai',
    bill_pay: 'Bayar',
    hb_day: '{day}hb',

    where_money_goes: 'Ke Mana Duit Pergi',
    tap_category: 'Ketik kategori',
    cashflow_chart: 'Graf Aliran Tunai',
    tab_6months: '12 Bulan',
    tab_this_month: 'Bulan Ini',
    flow_by_account: 'Aliran Mengikut Akaun',

    appearance_lang: 'Bahasa & Paparan',
    lang_label: 'Bahasa Aplikasi',
    theme_label: 'Tema Paparan',
    theme_dark: 'Gelap',
    theme_light: 'Cerah',
    accounts_channels: 'Akaun & Saluran',
    records_this_month: '{count} rekod bulan ini',

    sheets_excel_title: 'Google Sheets & Excel',
    export_excel: 'Export Excel ({month})',
    sheet_url_label: 'Web App URL Google Sheets',
    sheet_tab_hint: 'Tab helaian ruang ini: <strong>{tab}</strong>',
    autosync_toggle: 'Auto-Sync setiap kali rekod disimpan',
    btn_test_conn: 'Uji Sambungan',
    btn_pull_sync: 'Tarik Rekod',
    btn_sync_all: 'Hantar Semua',
    btn_flush_queue: 'Hantar {count} rekod tertunggak',
    backtap_summary: 'Back Tap iPhone (Auto-Catat Resit QR)',
    backtap_guide_html: `<ol class="guide-steps">
      <li>Buka app <strong>Shortcuts</strong> di iPhone → tekan <strong>+</strong> (Shortcut baru).</li>
      <li>Tambah tindakan: <strong>Take Screenshot</strong> → <strong>Extract Text from Image</strong>.</li>
      <li>Tambah tindakan: <strong>Get Contents of URL</strong> (masukkan Web App URL di atas, Method: <strong>POST</strong>, Request Body: <strong>JSON</strong>, tambah kekunci <code>action</code> = <code>parse_receipt</code> dan <code>text</code> = <em>Text from Image</em>).</li>
      <li>Tambah tindakan: <strong>Get Dictionary Value</strong> (key: <code>summary</code>) → <strong>Show Notification</strong>.</li>
      <li>Pergi ke <strong>Settings → Accessibility → Touch → Back Tap → Double Tap</strong> → pilih Shortcut tersebut.</li>
    </ol>`,
    apps_script_summary: 'Kod Apps Script & Panduan',
    apps_script_guide_html: `<ol class="guide-steps" style="margin-bottom:10px;">
      <li>Buka Google Sheet → Extensions → Apps Script → gantikan kod di bawah dan Save.</li>
      <li>Deploy → New deployment → jenis Web app → Who has access: <strong>Anyone</strong> → Deploy.</li>
      <li>Salin Web App URL dan tampal ke kotak di atas.</li>
    </ol>`,
    btn_copy_script: 'Salin Kod Skrip',
    data_install_summary: 'Data & Pasang di Telefon',
    btn_backup_json: 'Backup JSON',
    btn_export_csv: 'Export CSV',
    btn_restore_json: 'Pulih JSON',
    btn_sample_data: 'Data Contoh',
    btn_clear_all: 'Kosongkan Semua Data',
    install_guide_title: 'Pasang di iPhone / Android',
    install_guide_html: `<ol class="guide-steps">
      <li>Buka pautan app ini dalam Safari (iPhone) atau Chrome (Android).</li>
      <li>Tekan <strong>Share → Add to Home Screen</strong> (atau <strong>Install app</strong>).</li>
    </ol>`,

    transfer_label: 'Pindah Saluran',
    no_tx_in_cat: 'Tiada transaksi dalam kategori ini.',
    btn_add_short: '+ Catat',

    modal_tx_new: 'Catat Aliran Tunai',
    modal_tx_edit: 'Edit Rekod',
    tx_type_expense: 'Belanja',
    tx_type_income: 'Masuk',
    tx_note_label: 'Nota',
    tx_note_placeholder: 'cth: Makan tengah hari, Petrol, Bil utiliti',
    tx_account_label: 'Akaun / Saluran',
    tx_cat_label: 'Kategori',
    tx_date_label: 'Tarikh',
    btn_save: 'Simpan',
    btn_update: 'Kemaskini',
    btn_delete: 'Padam',

    modal_budget_new: 'Tambah Had Belanja',
    modal_budget_edit: 'Edit Had Belanja',
    bg_cat_name_label: 'Nama Kategori',
    bg_custom_option: '+ Lain-lain (Tulis nama sendiri...)',
    bg_custom_label: 'Nama Kategori (Lain-lain)',
    bg_optional_label: 'Nama Khusus (Opsyenal)',
    bg_custom_placeholder: 'cth: Takaful, Pendidikan, Simpanan',
    bg_optional_placeholder: 'cth: Takaful → Lain-lain - Takaful',
    bg_custom_hint: 'Disimpan sebagai "Lain-lain - [Nama]" dan boleh dipilih dalam + Catat.',
    bg_optional_hint: 'Biarkan kosong untuk "Lain-lain", atau isi nama (cth: Takaful → "Lain-lain - Takaful").',
    bg_optional_edit_hint: 'Biarkan kosong untuk kekalkan "Lain-lain", atau isi nama untuk tukar kepada "Lain-lain - [Nama]".',
    bg_prefix: 'Lain-lain - ',
    bg_limit_label: 'Had Bulanan (RM)',
    color_tag_label: 'Warna Penanda',

    modal_com_new: 'Tambah Bil Tetap',
    modal_com_edit: 'Edit Bil Tetap',
    com_name_label: 'Nama Bil',
    com_name_placeholder: 'cth: Sewa Rumah, Ansuran Kereta, Internet',
    com_amount_label: 'Jumlah (RM)',
    com_due_label: 'Tarikh (1–31)',
    com_wallet_label: 'Saluran Bayar',

    modal_wallet_new: 'Tambah Akaun / Saluran',
    modal_wallet_edit: 'Edit Saluran',
    w_name_label: 'Nama Akaun / Saluran',
    w_name_placeholder: 'cth: Maybank, CIMB, AEON Bank',
    w_type_label: 'Jenis',

    modal_spaces: 'Ruang Aliran Tunai',
    modal_space_new: 'Ruang Baru',
    modal_space_edit: 'Edit Ruang',
    space_active: 'Aktif',
    btn_edit: 'Edit',
    btn_new_space: '+ Ruang Baru',
    space_name_label: 'Nama Ruang',
    space_name_placeholder: 'cth: Bisnes, Keluarga, Pelaburan',
    space_presets: ['Bisnes', 'Keluarga', 'Pelaburan', 'Simpanan'],
    btn_create_space: 'Cipta Ruang',

    confirm_sample_data: 'Muatkan data contoh? Data semasa akan diganti.',
    confirm_clear_all: 'Padam semua transaksi, bajet, dan bil tetap?',
    confirm_delete_space: 'Padam ruang "{name}" beserta semua rekod di dalamnya?',

    toast_url_saved: 'URL disimpan',
    toast_autosync_on: 'Auto-Sync diaktifkan',
    toast_autosync_off: 'Auto-Sync dimatikan',
    toast_testing_conn: 'Menguji sambungan...',
    toast_conn_ok: 'Berjaya sambung',
    toast_conn_fail: 'Gagal: {msg}',
    toast_pushing_all: 'Menghantar semua rekod...',
    toast_synced_tab: '{count} rekod diselaraskan ke tab {tab}',
    toast_sync_fail: 'Gagal sync: {msg}',
    toast_queue_pushed: '{count} rekod dihantar',
    toast_queue_fail: 'Gagal menghantar rekod tertunggak',
    toast_script_copied: 'Kod skrip disalin',
    toast_script_copy_manual: 'Sila salin kod secara manual',
    toast_excel_done: 'Fail Excel dimuat turun',
    toast_json_done: 'Backup JSON dimuat turun',
    toast_csv_done: 'Fail CSV dimuat turun',
    toast_restored: 'Data dipulihkan',
    toast_restore_fail: 'Gagal membaca fail JSON',
    toast_sample_loaded: 'Data contoh dimuatkan',
    toast_cleared: 'Semua rekod dikosongkan',
    toast_tx_updated: 'Rekod dikemaskini',
    toast_tx_saved: 'Rekod disimpan',
    toast_tx_deleted: 'Rekod dipadam',
    toast_budget_saved: 'Had belanja disimpan',
    toast_budget_deleted: 'Had belanja dipadam',
    toast_com_saved: 'Bil tetap disimpan',
    toast_com_deleted: 'Bil tetap dipadam',
    toast_com_paid: '{name} dibayar',
    toast_wallet_saved: 'Saluran disimpan',
    toast_wallet_deleted: 'Saluran dipadam',
    toast_wallet_min: 'Minimum 1 saluran mesti dikekalkan.',
    toast_pull_need_net: 'Sila sambungkan URL Google Sheets dan internet.',
    toast_pulling: 'Menarik rekod dari Google Sheets...',
    toast_pulled_count: '{count} rekod baru ditarik dari Google Sheets',
    toast_pulled_latest: 'Semua rekod sudah terkini',
    toast_pull_fail: 'Gagal tarik rekod: {msg}',
    toast_space_switched: 'Ditukar ke {name}',
    toast_space_updated: 'Ruang dikemaskini',
    toast_space_created: 'Ruang "{name}" dicipta',
    toast_space_deleted: 'Ruang dipadam',

    fab_add_label: 'Catat',
    cash_pulse: 'Nadi Tunai',
    spent_ratio: '{pct}% daripada pendapatan telah digunakan',
    no_income_ratio: 'Rekodkan pendapatan untuk lihat nisbah perbelanjaan',

    safe_to_spend_title: 'Had Selamat Hari Ini',
    safe_days_left: 'Baki {days} hari',
    safe_per_day: '/hari',
    safe_over_limit: 'Melebihi had sebanyak {amount}',
    safe_setup_hint: 'Tetapkan bajet atau catat pendapatan untuk anggaran harian',
    safe_based_budget: 'Berdasarkan baki bajet & bil tetap',
    safe_based_income: 'Berdasarkan baki aliran tunai bulan ini',

    quick_log_label: 'Catat Pantas (1 Baris)',
    quick_log_placeholder: 'cth: petrol 60 tng · atau · +4500 gaji',
    quick_log_parsed: 'Dikesan: {type} · {amount} · {cat} · {wallet}',

    health_title: 'Skor Kesihatan Tunai',
    health_empty: 'Catat aliran tunai bulan ini untuk mengira skor kesihatan kewangan anda.',
    health_insight_strong: 'Aliran tunai kukuh — kadar simpanan & disiplin bajet dalam keadaan sihat.',
    health_insight_lower_spend: 'Aliran tunai positif — perbelanjaan {pct}% lebih rendah berbanding bulan lepas.',
    health_insight_steady: 'Aliran tunai stabil. Tingkatkan simpanan atau lengkapkan bayaran bil tetap untuk skor lebih tinggi.',
    health_insight_budget_warn: 'Perhatian: sebahagian had bajet hampir atau sudah melebihi 100%.',
    health_insight_deficit: 'Perbelanjaan melebihi pendapatan bulan ini — semak kategori utama.',
    health_savings: 'Simpanan',
    health_budget: 'Bajet',
    health_bills: 'Bil Tetap',

    btn_check_update: 'Muat Semula Versi Terkini',
    toast_updating: 'Menyemak versi terkini...',
  },
  en: {
    nav_overview: 'Overview',
    nav_money: 'Money',
    nav_analytics: 'Analytics',
    nav_settings: 'Settings',

    sync_active: 'Sync',
    sync_pending: '{count} pending',
    sync_manual: 'Manual',
    sync_tooltip: 'Tap to sync with Google Sheets',

    aria_switch_profile: 'Switch cash flow space',
    aria_toggle_theme: 'Toggle theme',
    aria_toggle_lang: 'Switch language (BM / EN)',
    aria_add_tx: 'Log new transaction',
    aria_prev_month: 'Previous month',
    aria_next_month: 'Next month',
    aria_toggle_privacy: 'Hide or show amounts',
    aria_close: 'Close',
    aria_chart_6m: '12-month cash flow chart',
    aria_chart_pace: 'Monthly spending pace chart',
    aria_donut: 'Expense breakdown donut chart',

    net_cash_flow: 'Net Cash Flow',
    surplus: 'Surplus',
    deficit: 'Deficit',
    avg_per_day: 'Avg {amount}/day',
    records_count: '{count} records',
    all_accounts: 'All Accounts',
    all_accounts_sub: '{count} channels',

    kpi_income: 'Income',
    kpi_expenses: 'Expenses',
    kpi_budget_left: 'Left in Budget',
    kpi_savings_rate: 'Savings Rate',
    vs_last_month_val: '{delta} vs last mo',
    vs_last_month_dash: 'vs last mo: —',
    of_planned: 'of {amount} planned',
    no_budget_short: 'No budget set',
    net_saved: '{amount} saved',
    net_deficit: '{amount} deficit',

    spending_analytics: 'Spending Analytics',
    category_share: 'Category share this month',
    analytics_link: 'Analytics →',
    spent_label: 'spent',
    other_grouped: 'Other',

    left_this_month: 'Left This Month',
    tap_to_manage: 'Tap to manage bills',
    bills_left: '{count} left',
    bills_all_done: 'All paid',
    completed_of: '{done} of {total} completed',

    recent_records: 'Recent Transactions',
    see_all: 'See all →',
    no_records_month: 'No records for {month}.',
    view_records_month: 'View {month} records',

    no_expense_yet: 'No expenses recorded yet.',
    no_cashflow_yet: 'No cash flow data yet.',
    chart_in: 'In',
    chart_out: 'Out',
    tap_month: 'Slide & tap month',
    day_range: 'Days 1–{days}',
    day_num: 'Day {day}',
    pace_zero: 'Day {day} total: {amount}',
    pace_lower: '{diff} lower than {prev}',
    pace_higher: '{diff} higher than {prev}',

    sub_records: 'Transactions',
    sub_budgets: 'Budget',
    sub_commitments: 'Recurring',
    search_placeholder: 'Search notes, categories, or accounts...',
    csv_btn: 'CSV',
    filter_all_acc: 'All Accounts',
    filter_all: 'All',
    filter_expense: 'Expenses',
    filter_income: 'Income',
    no_records_found: 'No records found.',

    monthly_budgets: 'Monthly Budgets',
    btn_add_plus: '+ Add',
    no_budgets_yet: 'No monthly budgets set yet.',
    spent_short: 'Spent',
    limit_short: 'Limit',

    fixed_bills: 'Recurring & Fixed Bills',
    no_bills_yet: 'No recurring bills yet.',
    bill_paid: 'Paid',
    bill_pay: 'Pay',
    hb_day: 'Day {day}',

    where_money_goes: 'Expense Breakdown',
    tap_category: 'Tap category',
    cashflow_chart: 'Cash Flow Trend',
    tab_6months: '12 Months',
    tab_this_month: 'This Month',
    flow_by_account: 'Flow by Account',

    appearance_lang: 'Language & Appearance',
    lang_label: 'App Language',
    theme_label: 'Theme',
    theme_dark: 'Dark',
    theme_light: 'Light',
    accounts_channels: 'Accounts & Channels',
    records_this_month: '{count} records this month',

    sheets_excel_title: 'Google Sheets & Excel',
    export_excel: 'Export Excel ({month})',
    sheet_url_label: 'Google Sheets Web App URL',
    sheet_tab_hint: 'Active sheet tab for this space: <strong>{tab}</strong>',
    autosync_toggle: 'Auto-Sync whenever a record is saved',
    btn_test_conn: 'Test Link',
    btn_pull_sync: 'Pull Data',
    btn_sync_all: 'Push All',
    btn_flush_queue: 'Push {count} pending records',
    backtap_summary: 'iPhone Back Tap (Auto-Log QR Receipts)',
    backtap_guide_html: `<ol class="guide-steps">
      <li>Open the <strong>Shortcuts</strong> app on iPhone → tap <strong>+</strong> (New Shortcut).</li>
      <li>Add actions: <strong>Take Screenshot</strong> → <strong>Extract Text from Image</strong>.</li>
      <li>Add action: <strong>Get Contents of URL</strong> (paste the Web App URL above, Method: <strong>POST</strong>, Request Body: <strong>JSON</strong>, add keys <code>action</code> = <code>parse_receipt</code> and <code>text</code> = <em>Text from Image</em>).</li>
      <li>Add actions: <strong>Get Dictionary Value</strong> (key: <code>summary</code>) → <strong>Show Notification</strong>.</li>
      <li>Go to <strong>Settings → Accessibility → Touch → Back Tap → Double Tap</strong> → select the Shortcut.</li>
    </ol>`,
    apps_script_summary: 'Apps Script Code & Guide',
    apps_script_guide_html: `<ol class="guide-steps" style="margin-bottom:10px;">
      <li>Open Google Sheets → Extensions → Apps Script → replace all code below and Save.</li>
      <li>Deploy → New deployment → Web app → Who has access: <strong>Anyone</strong> → Deploy.</li>
      <li>Copy the Web App URL and paste it into the field above.</li>
    </ol>`,
    btn_copy_script: 'Copy Script Code',
    data_install_summary: 'Data & Install App',
    btn_backup_json: 'Backup JSON',
    btn_export_csv: 'Export CSV',
    btn_restore_json: 'Restore JSON',
    btn_sample_data: 'Sample Data',
    btn_clear_all: 'Clear All Data',
    install_guide_title: 'Install on iPhone / Android',
    install_guide_html: `<ol class="guide-steps">
      <li>Open this app URL in Safari (iPhone) or Chrome (Android).</li>
      <li>Tap <strong>Share → Add to Home Screen</strong> (or <strong>Install app</strong>).</li>
    </ol>`,

    transfer_label: 'Account Transfer',
    no_tx_in_cat: 'No transactions in this category.',
    btn_add_short: '+ Add',

    modal_tx_new: 'Log Cash Flow',
    modal_tx_edit: 'Edit Transaction',
    tx_type_expense: 'Expense',
    tx_type_income: 'Income',
    tx_note_label: 'Note',
    tx_note_placeholder: 'e.g. Lunch, Fuel, Utility bill',
    tx_account_label: 'Account / Channel',
    tx_cat_label: 'Category',
    tx_date_label: 'Date',
    btn_save: 'Save',
    btn_update: 'Update',
    btn_delete: 'Delete',

    modal_budget_new: 'Add Monthly Budget',
    modal_budget_edit: 'Edit Monthly Budget',
    bg_cat_name_label: 'Category Name',
    bg_custom_option: '+ Others (Custom name...)',
    bg_custom_label: 'Category Name (Others)',
    bg_optional_label: 'Custom Name (Optional)',
    bg_custom_placeholder: 'e.g. Insurance, Education, Savings',
    bg_optional_placeholder: 'e.g. Insurance → Others - Insurance',
    bg_custom_hint: 'Saved as "Others - [Name]" and available when logging transactions.',
    bg_optional_hint: 'Leave blank for "Others", or enter a name (e.g. Insurance → "Others - Insurance").',
    bg_optional_edit_hint: 'Leave blank to keep "Others", or enter a name to rename to "Others - [Name]".',
    bg_prefix: 'Others - ',
    bg_limit_label: 'Monthly Limit (RM)',
    color_tag_label: 'Color Tag',

    modal_com_new: 'Add Recurring Bill',
    modal_com_edit: 'Edit Recurring Bill',
    com_name_label: 'Bill Name',
    com_name_placeholder: 'e.g. House Rent, Car Loan, Internet',
    com_amount_label: 'Amount (RM)',
    com_due_label: 'Due Day (1–31)',
    com_wallet_label: 'Pay From',

    modal_wallet_new: 'Add Account / Channel',
    modal_wallet_edit: 'Edit Account',
    w_name_label: 'Account / Channel Name',
    w_name_placeholder: 'e.g. Maybank, CIMB, AEON Bank',
    w_type_label: 'Type',

    modal_spaces: 'Cash Flow Spaces',
    modal_space_new: 'New Space',
    modal_space_edit: 'Edit Space',
    space_active: 'Active',
    btn_edit: 'Edit',
    btn_new_space: '+ New Space',
    space_name_label: 'Space Name',
    space_name_placeholder: 'e.g. Business, Family, Investment',
    space_presets: ['Business', 'Family', 'Investment', 'Savings'],
    btn_create_space: 'Create Space',

    confirm_sample_data: 'Load sample data? Current data in this space will be replaced.',
    confirm_clear_all: 'Delete all transactions, budgets, and recurring bills?',
    confirm_delete_space: 'Delete space "{name}" and all records inside it?',

    toast_url_saved: 'URL saved',
    toast_autosync_on: 'Auto-Sync enabled',
    toast_autosync_off: 'Auto-Sync disabled',
    toast_testing_conn: 'Testing connection...',
    toast_conn_ok: 'Connection active',
    toast_conn_fail: 'Failed: {msg}',
    toast_pushing_all: 'Pushing all records...',
    toast_synced_tab: '{count} records synced to tab {tab}',
    toast_sync_fail: 'Sync failed: {msg}',
    toast_queue_pushed: '{count} pending records sent',
    toast_queue_fail: 'Failed to send pending records',
    toast_script_copied: 'Script code copied',
    toast_script_copy_manual: 'Please copy the code manually',
    toast_excel_done: 'Excel file downloaded',
    toast_json_done: 'JSON backup downloaded',
    toast_csv_done: 'CSV file downloaded',
    toast_restored: 'Data restored',
    toast_restore_fail: 'Failed to read JSON file',
    toast_sample_loaded: 'Sample data loaded',
    toast_cleared: 'All records cleared',
    toast_tx_updated: 'Transaction updated',
    toast_tx_saved: 'Transaction saved',
    toast_tx_deleted: 'Transaction deleted',
    toast_budget_saved: 'Budget saved',
    toast_budget_deleted: 'Budget deleted',
    toast_com_saved: 'Recurring bill saved',
    toast_com_deleted: 'Recurring bill deleted',
    toast_com_paid: '{name} marked paid',
    toast_wallet_saved: 'Account saved',
    toast_wallet_deleted: 'Account deleted',
    toast_wallet_min: 'At least 1 account must be kept.',
    toast_pull_need_net: 'Please connect your Google Sheets URL and internet.',
    toast_pulling: 'Pulling records from Google Sheets...',
    toast_pulled_count: '{count} new records pulled from Google Sheets',
    toast_pulled_latest: 'All records are up to date',
    toast_pull_fail: 'Pull failed: {msg}',
    toast_space_switched: 'Switched to {name}',
    toast_space_updated: 'Space updated',
    toast_space_created: 'Space "{name}" created',
    toast_space_deleted: 'Space deleted',

    fab_add_label: 'Log',
    cash_pulse: 'Cash Pulse',
    spent_ratio: '{pct}% of income spent this month',
    no_income_ratio: 'Log income to track your monthly spending ratio',

    safe_to_spend_title: 'Safe-to-Spend Today',
    safe_days_left: '{days} days left',
    safe_per_day: '/day',
    safe_over_limit: 'Over limit by {amount}',
    safe_setup_hint: 'Set a budget or log income for a daily safe allowance',
    safe_based_budget: 'Based on remaining budget & unpaid bills',
    safe_based_income: 'Based on net monthly cash flow',

    quick_log_label: '1-Line Quick-Log',
    quick_log_placeholder: 'e.g. fuel 60 tng · or · +4500 salary',
    quick_log_parsed: 'Detected: {type} · {amount} · {cat} · {wallet}',

    health_title: 'Cashflow Health Score',
    health_empty: 'Log this month’s transactions to calculate your cashflow health score.',
    health_insight_strong: 'Strong cash flow — savings rate and budget discipline are in healthy shape.',
    health_insight_lower_spend: 'Positive cash flow — spending is {pct}% lower than last month.',
    health_insight_steady: 'Steady cash flow. Boost savings or settle upcoming bills to raise your score.',
    health_insight_budget_warn: 'Heads up: one or more monthly budgets are near or over 100%.',
    health_insight_deficit: 'Expenses exceed income this month — review your top categories.',
    health_savings: 'Savings',
    health_budget: 'Budget',
    health_bills: 'Bills',

    btn_check_update: 'Refresh Latest Version',
    toast_updating: 'Checking latest version...',
  },
};

export function getLang() {
  try {
    return localStorage.getItem(LANG_KEY) === 'en' ? 'en' : 'ms';
  } catch {
    return 'ms';
  }
}

export function setLang(lang) {
  const next = lang === 'en' ? 'en' : 'ms';
  try {
    localStorage.setItem(LANG_KEY, next);
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function t(key, vars = {}) {
  const lang = getLang();
  const str = DICT[lang]?.[key] ?? DICT.ms[key] ?? key;
  if (typeof str !== 'string') return str;
  return str.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
}

export function getMonthName(monthIndex, full = false) {
  const idx = Math.max(0, Math.min(11, Number(monthIndex) || 0));
  if (getLang() === 'en') {
    return full ? MONTHS_EN_FULL[idx] : MONTHS_EN_SHORT[idx];
  }
  return full ? MONTHS_MS_FULL[idx] : MONTHS_MS_SHORT[idx];
}

export function getCategoryDisplayName(cat) {
  if (!cat) return t('other_grouped');
  const mapped = CATEGORY_NAME_MAP[cat.id];
  if (mapped) {
    return mapped[getLang()] || cat.name;
  }
  return cat.name;
}
