# DuitFlow — Cash Flow & Power BI Analytics (PWA)

Aplikasi pengurusan aliran tunai (*cash flow*) yang dibina khas untuk catat keluar masuk duit sepantas 2 saat, nampak tepat ke mana duit pergi dengan graf gaya **Power BI**, dan boleh auto-sync terus ke **Google Sheets / Excel**.

## Ciri Utama
- **Analitik Gaya Power BI Dalam App**:
  - **Slicers & Cross-Filtering**: Tapis tempoh (`Bulan Ini`, `3 Bulan`, `6 Bulan`, `Tahun Ini`), saluran bayaran, atau ketik mana-mana kategori untuk menapis semua KPI & graf serentak.
  - **4 Kad KPI + Perbandingan Tempoh Lepas (MoM %)**: Duit Keluar, Duit Masuk, Aliran Bersih, dan Kadar Keluar/Hari + unjuran hujung bulan.
  - **Ke Mana Duit Pergi (Bar & Treemap)** + *drill-down* senarai resit.
  - **Burn Kumulatif, Combo Chart 6 Bulan & Corak Hari Minggu (Isn–Ahd)**.
- **Auto-Sync Real-Time ke Google Sheets (+ Excel)**:
  - Sambungkan dalam 3 minit menggunakan [google-apps-script.gs](google-apps-script.gs) (disediakan juga di tab **Saluran**). Setiap rekod baru/edit/padam terus masuk Google Sheets, dan boleh dimuat turun sebagai `.xlsx`.
- **Export Excel Bulanan (`.xls`)**:
  - Muat turun fail Excel siap 3 helaian (`Ringkasan_Bulanan`, `Pecahan_Kategori`, `Rekod_Transaksi`) dengan 1 klik.

## Cara Cuba Di Laptop (Local Preview)
```bash
python -m http.server 8080
```
Buka `http://localhost:8080` dalam browser.

## Cara Pasang Di iPhone (Percuma & Full-Screen)
1. Seret folder `duitflow` ke **[app.netlify.com/drop](https://app.netlify.com/drop)** (atau Cloudflare Pages / Vercel) untuk dapatkan link `https://...`.
2. Buka link tersebut dalam **Safari** di iPhone.
3. Tekan ikon **Share** → pilih **Add to Home Screen** → tekan **Add**.
