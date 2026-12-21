# Dashboard Absensi & Program Latihan Kamis (15.00–17.00 WIB)

Aplikasi web modern untuk mengelola **program latihan mingguan setiap Kamis (15.00–17.00 WIB)**, **input absensi massal**, **dashboard rekap & grafik kehadiran**, serta **manajemen anggota** yang terintegrasi langsung dengan **Google Sheets** via Apps Script Webhook.

## Fitur Utama

- **Dashboard Rekap Interaktif**
  - KPI ringkasan: total sesi latihan, total anggota, rata-rata kehadiran, dan jadwal Kamis berikutnya.
  - Filter berdasarkan preset periode (Semua, Bulan Ini, 3 Bulan Terakhir), rentang tanggal mulai–akhir, dan kelas.
  - 3 grafik interaktif (Chart.js dengan fallback SVG otomatis bila offline): tren kehadiran per sesi Kamis, komposisi status (Hadir/Izin/Sakit/Alpha), dan perbandingan per kelas.
  - Tabel rekap per anggota yang dapat dicari & diurutkan (sort).
  - Export CSV (`Rekap`, `Absensi`, `Program Latihan`), cetak/PDF, dan tombol langsung **Buka Spreadsheet**.
- **Program Latihan (Kamis 15.00–17.00 WIB)**
  - Validasi otomatis hanya menerima tanggal **hari Kamis** + pilihan cepat Kamis terdekat.
  - Jam default `15.00-17.00` (dapat disesuaikan bila ada reschedule).
  - CRUD lengkap (tambah, edit, hapus) dan riwayat sesi dengan tombol cepat menuju input absensi sesi tersebut.
- **Input Absensi Massal**
  - Pilih tanggal sesi Kamis dari daftar program latihan atau kalender tervalidasi Kamis.
  - Aksi cepat massal: **Set Semua Hadir**, **Reset**, centang anggota terpilih lalu ubah status serentak, serta filter kelas/pencarian.
  - Ringkasan live jumlah Hadir, Izin, Sakit, Alpha, dan Belum Diisi.
  - Penyimpanan *upsert* (mencegah baris duplikat untuk tanggal & nama yang sama).
- **Manajemen Anggota**
  - Tambah/edit/hapus anggota satuan.
  - **Import massal** dengan paste daftar `Nama, Kelas` atau tab-separated langsung dari Excel/Google Sheets.
- **Mode Demo + Sinkronisasi Google Sheets**
  - Langsung bisa dicoba tanpa setup apa pun (data contoh tersimpan di `localStorage`).
  - Saat URL Webhook Apps Script dihubungkan, semua perubahan otomatis tersinkronisasi ke Google Sheets.

## Struktur File

```text
dashboard-latihan-kamis/
├── index.html                    # Halaman utama dashboard SPA
├── styles.css                    # Desain responsif + print stylesheet
├── app.js                        # Logika aplikasi, grafik, validasi Kamis, sync webhook
├── apps-script/
│   ├── Code.gs                   # Google Apps Script Webhook + auto-setup 4 tab & formula Rekap
│   └── appsscript.json           # Manifest Apps Script (Asia/Jakarta)
├── templates/
│   ├── Anggota.csv               # Template tab Anggota
│   ├── Program_Latihan.csv       # Template tab Program_Latihan
│   └── Absensi.csv               # Template tab Absensi
├── PANDUAN_SETUP.md              # Panduan lengkap setup Google Sheets & Apps Script
└── README.md
```

## Cara Menjalankan

1. **Langsung pakai (Mode Demo):** Buka [index.html](index.html) di browser modern (Chrome, Safari, Edge, Firefox).
2. **Hubungkan ke Google Sheets:** Ikuti langkah di [PANDUAN_SETUP.md](PANDUAN_SETUP.md) atau buka tab **Pengaturan & Sync** langsung di dalam aplikasi.
3. **Hosting online gratis (opsional):** Upload folder ini ke **Netlify Drop**, **GitHub Pages**, atau **Vercel** agar dapat diakses dari HP pelatih di lapangan.
