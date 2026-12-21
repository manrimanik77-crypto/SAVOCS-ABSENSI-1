# Panduan Setup Integrasi Google Sheets

Aplikasi web **Dashboard Latihan Kamis (15.00–17.00 WIB)** mendukung dua cara integrasi dengan Google Sheets:

1. **Opsi A (Direkomendasikan — Gratis & Tanpa Server): Google Apps Script Webhook**
   Paling mudah, aman, tidak butuh backend, dan otomatis membuat 4 tab beserta formula `Rekap` dan validasi hari Kamis.
2. **Opsi B (Lanjutan): Google Sheets API v4 (Service Account / OAuth)**
   Cocok jika nanti aplikasi dikembangkan menjadi sistem multi-user dengan backend Node.js / Next.js.

---

## Opsi A: Setup Google Apps Script Webhook (Langkah demi Langkah)

### Langkah 1 — Buat Google Spreadsheet Baru
1. Buka https://sheets.new di browser (pastikan sudah login akun Google Anda).
2. Beri nama spreadsheet, misalnya: **`Rekap Absensi & Program Latihan Kamis`**.
3. Salin **URL Spreadsheet** dari address bar (contoh: `https://docs.google.com/spreadsheets/d/1ABC...XYZ/edit`).

### Langkah 2 — Pasang Script `Code.gs`
1. Di dalam Google Sheets, klik menu **Ekstensi** → **Apps Script**.
2. Di editor Apps Script, hapus seluruh kode bawaan di `Code.gs`.
3. Buka file [apps-script/Code.gs](apps-script/Code.gs), salin seluruh isinya, lalu tempel ke editor Apps Script.
4. *(Opsional)* Atur zona waktu ke `Asia/Jakarta` melalui menu **Setelan Proyek** (ikon gerigi) → **Zona waktu** → `(GMT+07:00) Waktu Indonesia Barat - Jakarta`.
5. Klik ikon **Simpan** (Ctrl+S / Cmd+S).

### Langkah 3 — Jalankan Auto-Setup Struktur 4 Tab
1. Pada toolbar atas editor Apps Script, pilih fungsi **`setupSpreadsheet`** dari dropdown fungsi.
2. Klik tombol **Jalankan (Run)**.
3. Jika muncul permintaan izin (*Authorization Required*):
   - Klik **Tinjau izin (Review permissions)** → pilih akun Google Anda.
   - Jika muncul peringatan *"Google hasn't verified this app"*, klik **Advanced (Lanjutan)** → **Go to ... (unsafe)** → **Allow (Izinkan)**.
4. Kembali ke tab Google Sheets Anda. Ke-4 tab sudah otomatis terbuat & terformat:
   - **`Anggota`** (`Nama`, `Kelas`)
   - **`Program_Latihan`** (`Tanggal`, `Jam`, `Fokus Latihan`, `Detail Program/Drill`, `Target`, `Pelatih`, `Catatan Evaluasi`) — dilengkapi validasi **hanya hari Kamis** (`=OR(ISBLANK(A2),WEEKDAY(A2,2)=4)`).
   - **`Absensi`** (`Tanggal`, `Nama Anggota`, `Status`, `Keterangan`) — dilengkapi validasi hari Kamis, dropdown status (`Hadir`, `Izin`, `Sakit`, `Alpha`), dropdown nama dinamis dari tab `Anggota`, dan pewarnaan otomatis (*conditional formatting*).
   - **`Rekap`** — dilengkapi formula otomatis (`COUNTIFS`, `COUNTA`, `UNIQUE`, `FILTER`, `IFERROR`, `AVERAGE`) untuk rekap per anggota dan ringkasan jumlah sesi latihan.

> **Tips:** Jika ingin mengimpor data contoh dengan cepat, Anda bisa menjalankan fungsi `seedSampleData` dari menu kustom **Latihan Kamis → Isi Data Contoh (Demo)** di Google Sheets, atau mengimpor file CSV di folder `templates/` via **File → Impor → Unggah**.

### Langkah 4 — Deploy sebagai Web App (Webhook URL)
1. Di editor Apps Script, klik **Terapkan (Deploy)** → **Deployment baru (New deployment)**.
2. Klik ikon gerigi di samping *Pilih jenis* → pilih **Aplikasi web (Web app)**.
3. Isi pengaturan:
   - **Deskripsi:** `Webhook Dashboard Latihan Kamis v1`
   - **Jalankan sebagai (Execute as):** `Saya (Me)`
   - **Yang memiliki akses (Who has access):** `Siapa saja (Anyone)`
4. Klik **Terapkan (Deploy)**.
5. Salin **URL Aplikasi web** yang berakhiran `/exec` (contoh: `https://script.google.com/macros/s/AKfycb.../exec`).

> ⚠️ **Penting:** Jika Anda memperbarui kode di `Code.gs` di kemudian hari, gunakan **Terapkan → Kelola deployment → Edit (ikon pensil) → Versi baru → Terapkan** agar URL `/exec` tetap sama.

### Langkah 5 — Hubungkan ke Dashboard Web
1. Buka file `index.html` di browser.
2. Masuk ke menu **Pengaturan & Sync**.
3. Tempel:
   - **URL Web App Apps Script** (`https://script.google.com/macros/s/.../exec`)
   - **URL Google Spreadsheet** (`https://docs.google.com/spreadsheets/d/.../edit`)
4. Klik **Simpan Pengaturan**, lalu klik **Test Koneksi**.
5. Setelah status berubah menjadi **Terhubung**:
   - Klik **Tarik Data dari Sheet** untuk memuat data dari Google Sheets, **atau**
   - Klik **Kirim Data Demo ke Sheet** jika ingin langsung mengisi Spreadsheet dengan data awal dari dashboard.

---

## Struktur Kolom Referensi

### Tab `Anggota`
| Kolom A | Kolom B |
|---|---|
| Nama | Kelas |

### Tab `Program_Latihan`
| Kolom A | Kolom B | Kolom C | Kolom D | Kolom E | Kolom F | Kolom G |
|---|---|---|---|---|---|---|
| Tanggal | Jam | Fokus Latihan | Detail Program/Drill | Target | Pelatih | Catatan Evaluasi |

*Catatan: Kolom `Tanggal` menggunakan format `YYYY-MM-DD` dan wajib hari Kamis. Kolom `Jam` default `15.00-17.00`.*

### Tab `Absensi`
| Kolom A | Kolom B | Kolom C | Kolom D |
|---|---|---|---|
| Tanggal | Nama Anggota | Status | Keterangan |

*Status valid: `Hadir`, `Izin`, `Sakit`, `Alpha`.*

### Tab `Rekap`
Dibangun otomatis oleh fungsi `buildRekapSheet()` dengan rumus:
- Jumlah Hadir: `=COUNTIFS(Absensi!$B$2:$B$2000,A8,Absensi!$C$2:$C$2000,"Hadir")`
- Jumlah Izin: `=COUNTIFS(Absensi!$B$2:$B$2000,A8,Absensi!$C$2:$C$2000,"Izin")`
- Jumlah Sakit: `=COUNTIFS(Absensi!$B$2:$B$2000,A8,Absensi!$C$2:$C$2000,"Sakit")`
- Jumlah Alpha: `=COUNTIFS(Absensi!$B$2:$B$2000,A8,Absensi!$C$2:$C$2000,"Alpha")`
- Persentase Kehadiran: `=IFERROR(C8/G8,0)`
- Total Sesi Tercatat: `=IFERROR(COUNTA(UNIQUE(FILTER(Absensi!A2:A2000,Absensi!A2:A2000<>""))),0)`

---

## Opsi B: Catatan Google Sheets API v4 (Jika Butuh Backend)

Jika di masa depan Anda ingin memakai backend sendiri (mis. Node.js/Express atau Next.js API Routes) dengan kontrol autentikasi lebih ketat:
1. Buat project di [Google Cloud Console](https://console.cloud.google.com/).
2. Aktifkan **Google Sheets API**.
3. Buat **Service Account** → buat key JSON → simpan sebagai environment variable (`GOOGLE_SERVICE_ACCOUNT_JSON`).
4. Bagikan Google Spreadsheet Anda ke alamat email Service Account (`...@...iam.gserviceaccount.com`) dengan akses **Editor**.
5. Gunakan library resmi `googleapis` (`sheets.spreadsheets.values.get`, `append`, `batchUpdate`) untuk membaca/menulis range `Anggota!A2:B`, `Program_Latihan!A2:G`, dan `Absensi!A2:D`.

---

## Troubleshooting Umum

| Masalah | Penyebab & Solusi |
|---|---|
| Error `Failed to fetch` / CORS | Pastikan URL berakhiran `/exec` (bukan `/dev`) dan deployment disetel **Yang memiliki akses: Siapa saja (Anyone)**. |
| Error `Tanggal bukan hari Kamis` | Sistem & Google Sheets memvalidasi bahwa jadwal rutin adalah Kamis. Gunakan pemilih Kamis cepat di form. |
| Data tidak langsung muncul di dashboard | Klik tombol **Tarik Data (Sync)** di header atau menu **Pengaturan & Sync**. |
| Setelah edit `Code.gs`, perubahan belum aktif | Pastikan deploy ulang sebagai **Versi baru (New version)** di *Kelola deployment*. |
| Formula `Rekap` terhapus tidak sengaja | Di Google Sheets, klik menu **Latihan Kamis → Bangun Ulang Formula Rekap**. |
