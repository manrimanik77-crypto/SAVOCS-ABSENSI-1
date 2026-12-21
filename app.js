/* =========================================================================
 * Dashboard Absensi & Program Latihan Kamis (15.00–17.00 WIB)
 * v2: Login Anggota & Admin, Geofencing GPS (50 m), & Foto Selfie Kehadiran
 * ========================================================================= */

(function () {
  'use strict';

  const STORAGE_DATA_KEY = 'latihanKamis_data_v2';
  const STORAGE_CFG_KEY = 'latihanKamis_cfg_v2';
  const STORAGE_AUTH_KEY = 'latihanKamis_auth_v2';
  const DEFAULT_WEBHOOK_URL =
    'https://script.google.com/macros/s/AKfycbw88qwQIu_kOgMt0vqqpi15WmXPveAUOV6F-lkKEOdexFshWyL-chtl3E5KC1mUaYBV_w/exec';
  const DEFAULT_SHEET_URL =
    'https://docs.google.com/spreadsheets/d/1rGnB0Uf3GG2ydS7vtgX4SeZIk_Z6yWGn75Muj1-TiP4/edit?gid=688419561#gid=688419561';
  const DEFAULT_JAM = '15.00-17.00 WIB';

  const VIEW_META = {
    dashboard: {
      title: 'Dashboard Rekap',
      subtitle: 'Ringkasan kehadiran & progres sesi latihan rutin hari Kamis',
    },
    program: {
      title: 'Program Latihan',
      subtitle: 'Input materi Kamis 15.00–17.00 WIB, kelola drill, edit & riwayat sesi',
    },
    absensi: {
      title: 'Input Absensi',
      subtitle: 'Pilih sesi Kamis, kelola status massal & tinjau bukti GPS/selfie',
    },
    anggota: {
      title: 'Data Anggota & PIN',
      subtitle: 'Kelola daftar nama, kelas, & PIN login anggota',
    },
    setup: {
      title: 'Pengaturan & Sync',
      subtitle: 'Webhook Google Sheets, titik GPS geofencing (50 m) & PIN admin',
    },
  };

  const INDO_MONTHS = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  const INDO_MONTHS_SHORT = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
  ];
  const INDO_DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const STATUS_LIST = ['Hadir', 'Izin', 'Sakit', 'Alpha'];

  const state = {
    view: 'dashboard',
    cfg: loadConfig(),
    data: loadData(),
    auth: loadAuth(), // null | { role: 'admin' } | { role: 'member', nama, kelas, pin }
    connected: false,
    cameraStream: null,
    filter: {
      preset: 'all',
      start: '',
      end: '',
      kelas: '',
      search: '',
      sortKey: 'persentase',
      sortDir: 'desc',
    },
    absDraft: {
      tanggal: '',
      records: {},
      selected: new Set(),
      search: '',
      kelas: '',
    },
    portal: {
      tanggal: '',
      status: 'Hadir',
      lat: null,
      lng: null,
      accuracy: null,
      distance: null,
      selfieDataUrl: '',
    },
    charts: { trend: null, composition: null, kelas: null },
    confirmCallback: null,
  };

  /* ===================== DEMO DATA ===================== */
  function createDemoData() {
    const anggota = [
      { nama: 'Alya Putri Rahmadani', kelas: 'X-A', pin: '1234', role: 'Anggota' },
      { nama: 'Bima Sakti Nugraha', kelas: 'X-A', pin: '1234', role: 'Anggota' },
      { nama: 'Intan Maharani', kelas: 'X-A', pin: '1234', role: 'Anggota' },
      { nama: 'Citra Lestari Dewi', kelas: 'X-B', pin: '1234', role: 'Anggota' },
      { nama: 'Dimas Pratama Putra', kelas: 'X-B', pin: '1234', role: 'Anggota' },
      { nama: 'Joko Santoso', kelas: 'X-B', pin: '1234', role: 'Anggota' },
      { nama: 'Eka Wulandari', kelas: 'XI-IPA-1', pin: '1234', role: 'Anggota' },
      { nama: 'Fajar Hidayatullah', kelas: 'XI-IPA-1', pin: '1234', role: 'Anggota' },
      { nama: 'Kirana Salsabila', kelas: 'XI-IPA-1', pin: '1234', role: 'Anggota' },
      { nama: 'Gita Permata Sari', kelas: 'XI-IPS-2', pin: '1234', role: 'Anggota' },
      { nama: 'Hendra Wijaya', kelas: 'XI-IPS-2', pin: '1234', role: 'Anggota' },
      { nama: 'Lukman Hakim', kelas: 'XI-IPS-2', pin: '1234', role: 'Anggota' },
      { nama: 'Maya Anggraini', kelas: 'XII-IPA-1', pin: '1234', role: 'Anggota' },
      { nama: 'Naufal Rizky', kelas: 'XII-IPA-1', pin: '1234', role: 'Anggota' },
      { nama: 'Olivia Kusuma', kelas: 'XII-IPS-1', pin: '1234', role: 'Anggota' },
      { nama: 'Prasetyo Wibowo', kelas: 'XII-IPS-1', pin: '1234', role: 'Anggota' },
    ];

    const program = [
      {
        tanggal: '2026-12-17',
        jam: '15.00-17.00',
        fokus: 'Evaluasi Taktik & Mini Match',
        detail: 'Pemanasan terpadu 15 mnt; Pengulangan set piece 25 mnt; Mini turnamen internal 60 mnt; Evaluasi & refleksi akhir tahun 20 mnt.',
        target: 'Penerapan pola menyerang & bertahan dari 5 sesi sebelumnya.',
        pelatih: 'Coach Raka & Coach Nadia',
        catatan: 'Kerja sama tim solid dan disiplin posisi meningkat pesat.',
      },
      {
        tanggal: '2026-12-10',
        jam: '15.00-17.00',
        fokus: 'Finishing & Akurasi',
        detail: 'Pemanasan tembak ringan 15 mnt; Shooting luar kotak 30 mnt; Crossing & finishing 35 mnt; Game 2 gawang mini 30 mnt; Pendinginan 10 mnt.',
        target: 'Minimal 60% tembakan mengarah tepat ke gawang (on target).',
        pelatih: 'Coach Raka',
        catatan: 'Ketenangan saat peluang satu lawan satu mulai terlihat.',
      },
      {
        tanggal: '2026-12-03',
        jam: '15.00-17.00',
        fokus: 'Pertahanan & Pressing',
        detail: 'Pemanasan agility 15 mnt; Shadow defending 25 mnt; Pressing trap 4v4 40 mnt; Scrimmage 30 mnt; Evaluasi 10 mnt.',
        target: 'Kompak menjaga jarak antarpemain maksimal 10 meter.',
        pelatih: 'Coach Nadia',
        catatan: 'Transisi bertahan setelah kehilangan bola perlu dipercepat.',
      },
      {
        tanggal: '2026-11-26',
        jam: '15.00-17.00',
        fokus: 'Passing & Kombinasi Umpan',
        detail: 'Dynamic stretching 15 mnt; Rondo 4v2 25 mnt; Triangular passing & wall-pass 35 mnt; Simulasi serangan balik 35 mnt; Cooling down 10 mnt.',
        target: 'Akurasi umpan pendek minimal 80% dengan maksimal 2 sentuhan.',
        pelatih: 'Coach Nadia',
        catatan: 'Komunikasi antar lini jauh lebih hidup pada sesi game.',
      },
      {
        tanggal: '2026-11-19',
        jam: '15.00-17.00',
        fokus: 'Ball Handling & Dribbling',
        detail: 'Warm-up bola 15 mnt; Cone slalom kaki kanan-kiri 30 mnt; 1v1 duel ruang sempit 35 mnt; Game aplikasi 30 mnt; Evaluasi 10 mnt.',
        target: 'Kontrol bola di bawah tekanan & minimal 2 variasi gerak tipuan.',
        pelatih: 'Coach Raka',
        catatan: 'Anggota kelas X perlu pendampingan kontrol kaki lemah.',
      },
      {
        tanggal: '2026-11-12',
        jam: '15.00-17.00',
        fokus: 'Fondasi Fisik & Agility',
        detail: 'Pemanasan dinamis 15 mnt; Ladder drill & sprint 10–20m 30 mnt; Circuit core & daya tahan 35 mnt; Small-sided game 30 mnt; Pendinginan 10 mnt.',
        target: 'Peningkatan kecepatan reaksi dan konsistensi tempo kerja.',
        pelatih: 'Coach Raka',
        catatan: 'Stamina mayoritas anggota mulai membaik dibanding awal semester.',
      },
    ];

    const exceptions = {
      '2026-11-12': { 'Joko Santoso': ['Izin', 'Urusan OSIS'], 'Hendra Wijaya': ['Alpha', 'Belum konfirmasi'], 'Prasetyo Wibowo': ['Sakit', 'Flu ringan'] },
      '2026-11-19': { 'Citra Lestari Dewi': ['Sakit', 'Demam'], 'Lukman Hakim': ['Izin', 'Acara keluarga'], 'Joko Santoso': ['Alpha', 'Tanpa keterangan'] },
      '2026-11-26': { 'Fajar Hidayatullah': ['Izin', 'Lomba sains'], 'Prasetyo Wibowo': ['Alpha', 'Belum konfirmasi'] },
      '2026-12-03': { 'Hendra Wijaya': ['Sakit', 'Cedera engkel ringan'], 'Intan Maharani': ['Izin', 'Bimbingan akademik'], 'Olivia Kusuma': ['Izin', 'Tugas kepanitiaan'] },
      '2026-12-10': { 'Citra Lestari Dewi': ['Izin', 'Lomba akademik'], 'Fajar Hidayatullah': ['Sakit', 'Surat orang tua'], 'Hendra Wijaya': ['Alpha', 'Belum konfirmasi'] },
      '2026-12-17': { 'Gita Permata Sari': ['Izin', 'Acara keluarga'], 'Prasetyo Wibowo': ['Izin', 'Persiapan ujian praktik'] },
    };

    const absensi = [];
    program.map((p) => p.tanggal).sort().forEach((tgl) => {
      const exc = exceptions[tgl] || {};
      anggota.forEach((a, idx) => {
        const entry = exc[a.nama];
        if (entry) {
          absensi.push({
            tanggal: tgl, nama: a.nama, status: entry[0], keterangan: entry[1],
            waktu: '', jarak: '', koordinat: '', selfie: '', metode: 'Manual Admin',
          });
        } else {
          absensi.push({
            tanggal: tgl, nama: a.nama, status: 'Hadir', keterangan: '',
            waktu: `14:${String(52 + (idx % 12)).padStart(2, '0')}:${String((idx * 7) % 60).padStart(2, '0')}`,
            jarak: 8 + ((idx * 3) % 34),
            koordinat: '-6.393731, 106.849388',
            selfie: '',
            metode: 'Selfie+GPS',
          });
        }
      });
    });

    return { anggota, program, absensi };
  }

  /* ===================== STORAGE ===================== */
  function loadConfig() {
    const defaults = {
      webhookUrl: DEFAULT_WEBHOOK_URL,
      sheetUrl: DEFAULT_SHEET_URL,
      appTitle: 'SAVOCS SMADA DEPOK 26/27',
      namaLokasi: 'Lapangan Utama Sekolah',
      latitude: -6.393731,
      longitude: 106.849388,
      radiusMax: 50,
      pinAdmin: '123456',
      wajibKamis: true,
    };
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_CFG_KEY) || '{}');
      const title = !saved.appTitle || saved.appTitle === 'LatihanKamis' ? 'SAVOCS SMADA DEPOK 26/27' : saved.appTitle;
      const webhookUrl =
        saved.webhookUrl && saved.webhookUrl.includes('/exec')
          ? saved.webhookUrl
          : DEFAULT_WEBHOOK_URL;
      const sheetUrl =
        saved.sheetUrl && saved.sheetUrl.includes('/spreadsheets/')
          ? saved.sheetUrl
          : DEFAULT_SHEET_URL;
      return {
        ...defaults,
        ...saved,
        appTitle: title,
        webhookUrl,
        sheetUrl,
      };
    } catch {
      return defaults;
    }
  }

  function saveConfig() {
    localStorage.setItem(STORAGE_CFG_KEY, JSON.stringify(state.cfg));
  }

  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_DATA_KEY);
      if (!raw) {
        const demo = createDemoData();
        localStorage.setItem(STORAGE_DATA_KEY, JSON.stringify(demo));
        return demo;
      }
      const parsed = JSON.parse(raw);
      return {
        anggota: (Array.isArray(parsed.anggota) ? parsed.anggota : []).map((a) => ({
          nama: a.nama, kelas: a.kelas || '', pin: String(a.pin || '1234'), role: a.role || 'Anggota',
        })),
        program: Array.isArray(parsed.program) ? parsed.program : [],
        absensi: Array.isArray(parsed.absensi) ? parsed.absensi : [],
      };
    } catch {
      return createDemoData();
    }
  }

  function saveDataLocal() {
    try {
      localStorage.setItem(STORAGE_DATA_KEY, JSON.stringify(state.data));
    } catch {
      toast('Penyimpanan browser hampir penuh (hapus beberapa foto demo lama atau sambungkan Google Drive).', 'warn');
    }
  }

  function loadAuth() {
    try {
      const raw = sessionStorage.getItem(STORAGE_AUTH_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveAuth(authObj) {
    state.auth = authObj;
    if (authObj) sessionStorage.setItem(STORAGE_AUTH_KEY, JSON.stringify(authObj));
    else sessionStorage.removeItem(STORAGE_AUTH_KEY);
  }

  /* ===================== DATE & GEO HELPERS ===================== */
  function parseISODate(dateStr) {
    if (!dateStr) return null;
    const m = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  }

  function toISODateUTC(d) {
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  }

  function todayISO() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }

  function nowTimeWIB() {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
  }

  function isThursday(dateStr) {
    const d = parseISODate(dateStr);
    return Boolean(d && d.getUTCDay() === 4);
  }

  function getDayName(dateStr) {
    const d = parseISODate(dateStr);
    return d ? INDO_DAYS[d.getUTCDay()] : '';
  }

  function getNextThursday(fromStr) {
    const base = parseISODate(fromStr || todayISO());
    base.setUTCDate(base.getUTCDate() + ((4 - base.getUTCDay() + 7) % 7));
    return toISODateUTC(base);
  }

  function getQuickThursdays() {
    const next = parseISODate(getNextThursday());
    return [-7, 0, 7, 14].map((off) => {
      const d = new Date(next.getTime());
      d.setUTCDate(d.getUTCDate() + off);
      return toISODateUTC(d);
    });
  }

  function formatIndoDate(dateStr, short = false) {
    const d = parseISODate(dateStr);
    if (!d) return dateStr || '-';
    return `${d.getUTCDate()} ${(short ? INDO_MONTHS_SHORT : INDO_MONTHS)[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  }

  function formatShortLabel(dateStr) {
    const d = parseISODate(dateStr);
    if (!d) return dateStr;
    return `${d.getUTCDate()} ${INDO_MONTHS_SHORT[d.getUTCMonth()]}`;
  }

  function calcDistanceMeters(lat1, lng1, lat2, lng2) {
    const R = 6371000;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  /* ===================== GENERAL HELPERS ===================== */
  function $(id) { return document.getElementById(id); }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function getUniqueClasses() {
    const set = new Set();
    state.data.anggota.forEach((a) => { if (a.kelas && a.kelas.trim()) set.add(a.kelas.trim()); });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }

  function toast(message, type = 'info') {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    $('toastContainer').appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(6px)';
      el.style.transition = 'all 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 3200);
  }

  function openConfirm(title, message, onOk) {
    $('confirmTitle').textContent = title;
    $('confirmMessage').textContent = message;
    state.confirmCallback = onOk;
    $('confirmModal').classList.remove('hidden');
  }

  function closeConfirm() {
    $('confirmModal').classList.add('hidden');
    state.confirmCallback = null;
  }

  function openSelfiePreview(rec) {
    if (!rec || !rec.selfie) {
      toast('Tidak ada foto selfie pada catatan ini.', 'info');
      return;
    }
    $('selfieModalTitle').textContent = `Bukti Selfie — ${rec.nama || ''}`;
    $('selfieModalMeta').textContent = `${formatIndoDate(rec.tanggal)} ${rec.waktu ? '• ' + rec.waktu + ' WIB' : ''}${rec.jarak !== '' && rec.jarak !== undefined ? ' • Jarak ' + rec.jarak + ' m' : ''}`;
    const img = $('selfieModalImg');
    const link = $('selfieModalLink');
    if (rec.selfie.startsWith('data:image/')) {
      img.src = rec.selfie;
      img.classList.remove('hidden');
      link.classList.add('hidden');
    } else {
      img.classList.add('hidden');
      link.href = rec.selfie;
      link.classList.remove('hidden');
    }
    $('selfieModal').classList.remove('hidden');
  }

  /* ===================== APPS SCRIPT API ===================== */
  async function apiGet(action) {
    if (!state.cfg.webhookUrl) throw new Error('URL Web App Apps Script belum diatur.');
    const sep = state.cfg.webhookUrl.includes('?') ? '&' : '?';
    const res = await fetch(`${state.cfg.webhookUrl}${sep}action=${encodeURIComponent(action)}`, {
      method: 'GET', redirect: 'follow',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: gagal menghubungi Apps Script.`);
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || 'Respons Apps Script tidak valid.');
    return json;
  }

  async function apiPost(payload) {
    if (!state.cfg.webhookUrl) throw new Error('URL Web App Apps Script belum diatur.');
    const res = await fetch(state.cfg.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      redirect: 'follow',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: gagal mengirim data ke Apps Script.`);
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || 'Gagal memproses di Apps Script.');
    return json;
  }

  function applyServerGeo(geo) {
    if (!geo) return;
    state.cfg.namaLokasi = geo.namaLokasi || state.cfg.namaLokasi;
    if (!isNaN(Number(geo.latitude))) state.cfg.latitude = Number(geo.latitude);
    if (!isNaN(Number(geo.longitude))) state.cfg.longitude = Number(geo.longitude);
    if (!isNaN(Number(geo.radiusMax))) state.cfg.radiusMax = Number(geo.radiusMax);
    if (typeof geo.wajibKamis === 'boolean') state.cfg.wajibKamis = geo.wajibKamis;
    saveConfig();
  }

  async function pullPublicInfo(silent = true) {
    if (!state.cfg.webhookUrl) return;
    try {
      const res = await apiGet('getPublicInfo');
      if (Array.isArray(res.anggota)) state.data.anggota = res.anggota.map((a) => ({ ...a, pin: a.pin || '' }));
      if (Array.isArray(res.program)) state.data.program = res.program;
      if (res.spreadsheetUrl && res.spreadsheetUrl.includes('/spreadsheets/')) {
        state.cfg.sheetUrl = res.spreadsheetUrl;
      }
      applyServerGeo(res.geo);
      state.connected = true;
      saveConfig();
      populateLoginMemberSelect();
      updateConnectionUI();
    } catch (err) {
      if (!silent) toast(`Gagal memuat info server: ${err.message}`, 'warn');
    }
  }

  async function pullFromSheet(silent = false) {
    if (!state.cfg.webhookUrl) {
      if (!silent) {
        toast('Isi URL Web App Apps Script di menu Pengaturan & Sync terlebih dahulu.', 'warn');
        switchView('setup');
      }
      return;
    }
    try {
      $('btnSyncNow').disabled = true;
      const data = await apiGet('getAll');
      state.data = {
        anggota: data.anggota || [],
        program: data.program || [],
        absensi: data.absensi || [],
      };
      if (data.spreadsheetUrl && data.spreadsheetUrl.includes('/spreadsheets/')) {
        state.cfg.sheetUrl = data.spreadsheetUrl;
      }
      applyServerGeo(data.geo);
      state.connected = true;
      saveConfig();
      saveDataLocal();
      updateConnectionUI();
      refreshAllViews();
      if (!silent) toast('Data berhasil disinkronkan dari Google Sheets.', 'success');
    } catch (err) {
      state.connected = false;
      updateConnectionUI();
      if (!silent) toast(`Sync gagal: ${err.message}`, 'error');
    } finally {
      $('btnSyncNow').disabled = false;
    }
  }

  /* ===================== CONNECTION & AUTH ROUTING ===================== */
  function updateConnectionUI() {
    const hasUrl = Boolean(state.cfg.webhookUrl);
    const dot = $('connDot');
    const label = $('connLabel');
    const desc = $('connDesc');
    const badge = $('setupStatusBadge');
    const loginBadge = $('loginConnBadge');
    const brandTitle = document.querySelector('.brand-title');
    if (brandTitle) brandTitle.textContent = state.cfg.appTitle || 'SAVOCS';
    $('loginBrandTitle').textContent = state.cfg.appTitle || 'SAVOCS';

    if (hasUrl && state.connected) {
      dot.className = 'status-dot online';
      label.textContent = 'Google Sheets Terhubung';
      desc.textContent = 'Data & foto selfie tersinkron ke Sheets & Google Drive.';
      badge.className = 'badge badge-hadir';
      badge.textContent = 'Terhubung';
      loginBadge.className = 'badge badge-hadir';
      loginBadge.textContent = 'Terhubung Sheets';
    } else if (hasUrl) {
      dot.className = 'status-dot demo';
      label.textContent = 'URL Terpasang';
      desc.textContent = 'Klik Test Koneksi atau Sync untuk memastikan sambungan.';
      badge.className = 'badge badge-sakit';
      badge.textContent = 'Menunggu Sync';
      loginBadge.className = 'badge badge-sakit';
      loginBadge.textContent = 'Menunggu Sync';
    } else {
      dot.className = 'status-dot demo';
      label.textContent = 'Mode Demo Lokal';
      desc.textContent = 'Data lokal browser. Pasang URL Webhook untuk sync ke Sheets & Drive.';
      badge.className = 'badge';
      badge.textContent = 'Mode Demo';
      loginBadge.className = 'badge';
      loginBadge.textContent = 'Mode Demo Lokal';
    }
  }

  function populateLoginMemberSelect() {
    const sel = $('loginMemberSelect');
    const list = state.data.anggota.slice().sort((a, b) => a.nama.localeCompare(b.nama));
    if (list.length === 0) {
      sel.innerHTML = '<option value="">(Belum ada anggota terdaftar)</option>';
      return;
    }
    sel.innerHTML =
      '<option value="">— Pilih nama Anda —</option>' +
      list.map((a) => `<option value="${esc(a.nama)}">${esc(a.nama)} — ${esc(a.kelas)}</option>`).join('');
  }

  function applyAuthView() {
    stopCamera();
    const login = $('loginScreen');
    const portal = $('memberPortal');
    const admin = $('adminShell');

    if (!state.auth) {
      login.classList.remove('hidden');
      portal.classList.add('hidden');
      admin.classList.add('hidden');
      populateLoginMemberSelect();
      updateConnectionUI();
      return;
    }

    if (state.auth.role === 'member') {
      login.classList.add('hidden');
      portal.classList.remove('hidden');
      admin.classList.add('hidden');
      initMemberPortal();
      return;
    }

    login.classList.add('hidden');
    portal.classList.add('hidden');
    admin.classList.remove('hidden');
    refreshAllViews();
    switchView(state.view || 'dashboard');
  }

  async function handleMemberLogin(e) {
    e.preventDefault();
    const nama = $('loginMemberSelect').value;
    const pin = $('loginMemberPin').value.trim();
    if (!nama || !pin) {
      toast('Pilih nama dan masukkan PIN Anda.', 'warn');
      return;
    }

    const btn = $('btnMemberLogin');
    btn.disabled = true;
    try {
      if (state.cfg.webhookUrl) {
        const res = await apiPost({ action: 'loginAnggota', nama, pin });
        state.connected = true;
        applyServerGeo(res.geo);
        if (Array.isArray(res.program)) state.data.program = res.program;
        const others = state.data.absensi.filter((r) => r.nama.toLowerCase() !== res.member.nama.toLowerCase());
        state.data.absensi = others.concat(res.history || []);
        saveAuth({ role: 'member', nama: res.member.nama, kelas: res.member.kelas, pin });
      } else {
        const member = state.data.anggota.find((a) => a.nama === nama);
        if (!member) throw new Error('Anggota tidak ditemukan.');
        if (String(member.pin || '1234') !== pin) throw new Error('PIN salah. (PIN demo: 1234)');
        saveAuth({ role: 'member', nama: member.nama, kelas: member.kelas, pin });
      }
      $('loginMemberPin').value = '';
      toast(`Selamat datang, ${state.auth.nama}!`, 'success');
      applyAuthView();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  }

  async function handleAdminLogin(e) {
    e.preventDefault();
    const pin = $('loginAdminPin').value.trim();
    if (!pin) return;
    const btn = $('btnAdminLogin');
    btn.disabled = true;
    try {
      if (state.cfg.webhookUrl) {
        const res = await apiPost({ action: 'loginAdmin', pin });
        state.data = {
          anggota: res.anggota || [],
          program: res.program || [],
          absensi: res.absensi || [],
        };
        if (res.spreadsheetUrl && res.spreadsheetUrl.includes('/spreadsheets/')) {
          state.cfg.sheetUrl = res.spreadsheetUrl;
        }
        applyServerGeo(res.geo);
        state.cfg.pinAdmin = pin;
        state.connected = true;
        saveConfig();
        saveDataLocal();
      } else {
        if (pin !== String(state.cfg.pinAdmin || '123456')) {
          throw new Error('PIN Admin salah. (PIN demo: 123456)');
        }
      }
      $('loginAdminPin').value = '';
      saveAuth({ role: 'admin' });
      toast('Login Pelatih / Admin berhasil.', 'success');
      applyAuthView();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  }

  function logout() {
    stopCamera();
    saveAuth(null);
    state.portal = {
      tanggal: '', status: 'Hadir', lat: null, lng: null, accuracy: null, distance: null, selfieDataUrl: '',
    };
    applyAuthView();
  }

  /* ===================== PORTAL ANGGOTA (HARI INI + GPS 50m + SELFIE) ===================== */
  function hasMemberSubmittedToday(dateStr) {
    if (!state.auth || state.auth.role !== 'member') return false;
    return state.data.absensi.some(
      (r) => r.tanggal === dateStr && r.nama.toLowerCase() === state.auth.nama.toLowerCase()
    );
  }

  function checkMemberAttendanceEligibility(dateStr) {
    const today = todayISO();
    if (dateStr !== today) {
      return {
        allowed: false,
        reason: `Absensi anggota hanya dibuka untuk hari ini (${formatIndoDate(today, true)}).`,
      };
    }
    if (state.cfg.wajibKamis && !isThursday(dateStr)) {
      return {
        allowed: false,
        reason: 'Absensi rutin anggota hanya dibuka pada hari Kamis.',
      };
    }
    if (hasMemberSubmittedToday(dateStr)) {
      return {
        allowed: false,
        reason: `Anda sudah mengirim absensi untuk hari ini (${formatIndoDate(dateStr, true)}).`,
      };
    }
    return { allowed: true, reason: '' };
  }

  function initMemberPortal() {
    $('portalMemberName').textContent = state.auth.nama;
    $('portalMemberMeta').textContent = `Kelas ${state.auth.kelas} • Anggota`;
    $('portalRadiusText').textContent = `${state.cfg.radiusMax} m`;
    $('portalVenueName').textContent = state.cfg.namaLokasi;
    $('btnSimulateGps').classList.toggle('hidden', Boolean(state.cfg.webhookUrl));

    const today = todayISO();
    state.portal.tanggal = today;
    $('portalTanggal').value = today;
    $('portalTanggal').min = today;
    $('portalTanggal').max = today;
    $('portalTanggal').disabled = true;

    updatePortalSessionCard();
    resetSelfieUI();
    renderGeoStatus();
    updatePortalGuard();
    renderMemberHistory();
  }

  function updatePortalSessionCard() {
    const today = todayISO();
    $('portalTanggal').value = today;
    state.portal.tanggal = today;

    const prog = state.data.program.find((p) => p.tanggal === today);
    const thuOk = isThursday(today);

    $('portalDayBadge').textContent = thuOk
      ? `Hari Ini • Kamis, ${formatIndoDate(today, true)} • 15.00–17.00 WIB`
      : `Hari Ini • ${getDayName(today)}, ${formatIndoDate(today, true)} (Bukan Kamis)`;

    if (prog) {
      $('portalSessionTitle').textContent = prog.fokus;
      $('portalSessionMeta').textContent = `${prog.jam || DEFAULT_JAM} WIB${prog.pelatih ? ' • ' + prog.pelatih : ''}`;
    } else {
      $('portalSessionTitle').textContent = thuOk ? 'Sesi Latihan Rutin Kamis' : 'Bukan Jadwal Kamis';
      $('portalSessionMeta').textContent = thuOk
        ? 'Belum ada catatan fokus materi dari pelatih.'
        : state.cfg.wajibKamis
          ? 'Absensi rutin anggota dikunci khusus hari Kamis.'
          : 'Mode uji coba aktif: absensi di luar hari Kamis diizinkan.';
    }
    updatePortalGuard();
  }

  function renderGeoStatus() {
    const box = $('geoStatusBox');
    const title = $('geoStatusTitle');
    const detail = $('geoStatusDetail');
    const metrics = $('geoMetrics');

    if (state.portal.distance === null) {
      box.className = 'geo-status-box waiting';
      title.textContent = 'Lokasi belum diambil';
      detail.textContent = `Tekan tombol GPS untuk memastikan Anda berada dalam radius ${state.cfg.radiusMax} m dari ${state.cfg.namaLokasi}.`;
      metrics.innerHTML = '';
      return;
    }

    const inside = state.portal.distance <= state.cfg.radiusMax;
    box.className = `geo-status-box ${inside ? 'ok' : 'fail'}`;
    title.textContent = inside
      ? `Di Dalam Area Latihan (${state.portal.distance} m)`
      : `Di Luar Area Latihan (${state.portal.distance} m)`;
    detail.textContent = inside
      ? `Jarak memenuhi batas radius maksimal ${state.cfg.radiusMax} m. Anda dapat absen Hadir.`
      : `Anda berada ${state.portal.distance - state.cfg.radiusMax} m di luar batas radius ${state.cfg.radiusMax} m. Status Hadir dikunci.`;

    metrics.innerHTML = `
      <span class="geo-chip">Jarak: ${state.portal.distance} m / ${state.cfg.radiusMax} m</span>
      <span class="geo-chip">GPS: ${state.portal.lat.toFixed(5)}, ${state.portal.lng.toFixed(5)}</span>
      ${state.portal.accuracy ? `<span class="geo-chip">Akurasi: ±${Math.round(state.portal.accuracy)} m</span>` : ''}
    `;
  }

  function captureDeviceLocation() {
    if (!navigator.geolocation) {
      toast('Browser Anda tidak mendukung GPS / Geolocation.', 'error');
      return;
    }
    const btn = $('btnGetLocation');
    btn.disabled = true;
    btn.textContent = 'Mengambil GPS...';

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const acc = pos.coords.accuracy;
        const dist = Math.round(calcDistanceMeters(lat, lng, state.cfg.latitude, state.cfg.longitude));
        state.portal.lat = lat;
        state.portal.lng = lng;
        state.portal.accuracy = acc;
        state.portal.distance = dist;
        renderGeoStatus();
        updatePortalGuard();
        toast(`Lokasi terdeteksi: jarak ${dist} m dari lokasi latihan.`, dist <= state.cfg.radiusMax ? 'success' : 'warn');
        btn.disabled = false;
        btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/></svg> Perbarui GPS`;
      },
      (err) => {
        toast(`Gagal mengambil GPS: ${err.message}. Pastikan izin lokasi aktif.`, 'error');
        btn.disabled = false;
        btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/></svg> Ambil / Perbarui GPS`;
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  }

  function simulateInsideLocation() {
    const lat = Number(state.cfg.latitude) + 0.00012;
    const lng = Number(state.cfg.longitude) + 0.00008;
    const dist = Math.round(calcDistanceMeters(lat, lng, state.cfg.latitude, state.cfg.longitude));
    state.portal.lat = lat;
    state.portal.lng = lng;
    state.portal.accuracy = 8;
    state.portal.distance = dist;
    renderGeoStatus();
    updatePortalGuard();
    toast(`Simulasi GPS demo: ${dist} m (di dalam radius ${state.cfg.radiusMax} m).`, 'success');
  }

  function stopCamera() {
    if (state.cameraStream) {
      state.cameraStream.getTracks().forEach((t) => t.stop());
      state.cameraStream = null;
    }
  }

  function resetSelfieUI() {
    stopCamera();
    state.portal.selfieDataUrl = '';
    $('selfieVideo').classList.add('hidden');
    $('selfiePreview').classList.add('hidden');
    $('selfiePlaceholder').classList.remove('hidden');
    $('btnStartCamera').classList.remove('hidden');
    $('btnCaptureSelfie').classList.add('hidden');
    $('btnRetakeSelfie').classList.add('hidden');
    updatePortalGuard();
  }

  async function startCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      $('cameraHint').textContent = 'Kamera langsung tidak tersedia di browser ini. Gunakan tombol "Kamera HP (Alternatif)".';
      toast('Gunakan tombol Kamera HP (Alternatif) untuk mengambil selfie.', 'warn');
      return;
    }
    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      state.cameraStream = stream;
      const video = $('selfieVideo');
      video.srcObject = stream;
      video.classList.remove('hidden');
      $('selfiePreview').classList.add('hidden');
      $('selfiePlaceholder').classList.add('hidden');
      $('btnStartCamera').classList.add('hidden');
      $('btnCaptureSelfie').classList.remove('hidden');
      $('btnRetakeSelfie').classList.add('hidden');
    } catch (err) {
      toast(`Tidak bisa membuka kamera: ${err.message}. Gunakan tombol Kamera HP (Alternatif).`, 'error');
    }
  }

  function stampWatermarkAndSave(sourceEl, sourceW, sourceH, mirror = false) {
    const canvas = $('selfieCanvas');
    const maxW = 640;
    const scale = Math.min(1, maxW / (sourceW || 640));
    const cw = Math.round((sourceW || 640) * scale);
    const ch = Math.round((sourceH || 480) * scale);
    canvas.width = cw;
    canvas.height = ch;

    const ctx = canvas.getContext('2d');
    ctx.save();
    if (mirror) {
      ctx.translate(cw, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(sourceEl, 0, 0, cw, ch);
    ctx.restore();

    const barH = 54;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(0, ch - barH, cw, barH);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`${state.auth.nama} (${state.auth.kelas})`, 12, ch - 31);
    ctx.font = '12px sans-serif';
    ctx.fillStyle = '#cbd5e1';
    const distText = state.portal.distance !== null ? ` • Jarak ${state.portal.distance} m` : '';
    const coordText = state.portal.lat !== null ? ` • ${state.portal.lat.toFixed(4)},${state.portal.lng.toFixed(4)}` : '';
    ctx.fillText(`${formatIndoDate(todayISO(), true)} ${nowTimeWIB()} WIB${distText}${coordText}`, 12, ch - 12);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
    state.portal.selfieDataUrl = dataUrl;
    stopCamera();

    $('selfiePreview').src = dataUrl;
    $('selfiePreview').classList.remove('hidden');
    $('selfieVideo').classList.add('hidden');
    $('selfiePlaceholder').classList.add('hidden');
    $('btnStartCamera').classList.add('hidden');
    $('btnCaptureSelfie').classList.add('hidden');
    $('btnRetakeSelfie').classList.remove('hidden');
    updatePortalGuard();
    toast('Foto selfie berhasil diambil & diberi watermark.', 'success');
  }

  function captureFromVideo() {
    const video = $('selfieVideo');
    if (!video.videoWidth) return;
    stampWatermarkAndSave(video, video.videoWidth, video.videoHeight, true);
  }

  function captureFromFileInput(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => stampWatermarkAndSave(img, img.width, img.height, false);
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  function updatePortalGuard() {
    const today = todayISO();
    state.portal.tanggal = today;
    const elig = checkMemberAttendanceEligibility(today);
    const insideGeo = state.portal.distance !== null && state.portal.distance <= state.cfg.radiusMax;
    const hasSelfie = Boolean(state.portal.selfieDataUrl);

    const hadirBtn = document.querySelector('[data-portal-status="Hadir"]');
    if (hadirBtn) {
      hadirBtn.textContent = `Hadir (Wajib ≤ ${state.cfg.radiusMax}m & Selfie)`;
      hadirBtn.disabled = !elig.allowed;
    }

    const note = $('portalGuardNote');
    const submitBtn = $('btnSubmitPortalAbsensi');
    if (!elig.allowed) {
      note.textContent = elig.reason;
      submitBtn.disabled = true;
      return;
    }

    if (state.portal.status === 'Hadir') {
      const missing = [];
      if (!insideGeo) missing.push(`GPS dalam radius ${state.cfg.radiusMax} m`);
      if (!hasSelfie) missing.push('foto selfie');
      if (missing.length > 0) {
        note.textContent = `Belum lengkap untuk Hadir: ${missing.join(' & ')}.`;
        submitBtn.disabled = true;
        return;
      }
      note.textContent = 'Siap kirim absensi Hadir untuk hari ini!';
      submitBtn.disabled = false;
    } else {
      note.textContent = `Status ${state.portal.status} dapat dikirim untuk hari ini dengan keterangan.`;
      submitBtn.disabled = false;
    }
  }

  async function submitPortalAbsensi() {
    const today = todayISO();
    const elig = checkMemberAttendanceEligibility(today);
    if (!elig.allowed) {
      toast(elig.reason, 'warn');
      updatePortalGuard();
      return;
    }

    const status = state.portal.status;
    const ket = $('portalKeterangan').value.trim();

    if (status !== 'Hadir' && !ket) {
      toast(`Isi keterangan singkat untuk status ${status}.`, 'warn');
      $('portalKeterangan').focus();
      return;
    }

    const btn = $('btnSubmitPortalAbsensi');
    btn.disabled = true;
    btn.textContent = 'Mengirim Absensi...';

    try {
      const payload = {
        action: 'submitSelfieAbsensi',
        nama: state.auth.nama,
        pin: state.auth.pin,
        tanggal: today,
        status,
        keterangan: ket,
        lat: state.portal.lat,
        lng: state.portal.lng,
        selfie: state.portal.selfieDataUrl,
      };

      if (state.cfg.webhookUrl) {
        const res = await apiPost(payload);
        const others = state.data.absensi.filter((r) => r.nama.toLowerCase() !== state.auth.nama.toLowerCase());
        state.data.absensi = others.concat(res.history || []);
        toast(res.message || 'Absensi berhasil dikirim ke Google Sheets!', 'success');
      } else {
        const rec = {
          tanggal: today,
          nama: state.auth.nama,
          status,
          keterangan: ket,
          waktu: nowTimeWIB(),
          jarak: state.portal.distance !== null ? state.portal.distance : '',
          koordinat: state.portal.lat !== null ? `${state.portal.lat.toFixed(6)}, ${state.portal.lng.toFixed(6)}` : '',
          selfie: state.portal.selfieDataUrl,
          metode: state.portal.selfieDataUrl ? 'Selfie+GPS' : 'Mandiri',
        };
        const kept = state.data.absensi.filter(
          (r) => !(r.tanggal === today && r.nama.toLowerCase() === state.auth.nama.toLowerCase())
        );
        kept.push(rec);
        state.data.absensi = kept;
        saveDataLocal();
        toast(`Absensi ${status} tersimpan (Mode Demo)!`, 'success');
      }

      $('portalKeterangan').value = '';
      resetSelfieUI();
      renderMemberHistory();
    } catch (err) {
      toast(`Gagal mengirim absensi: ${err.message}`, 'error');
    } finally {
      btn.textContent = 'Kirim Absensi Sekarang';
      updatePortalGuard();
    }
  }

  function renderMemberHistory() {
    const mine = state.data.absensi
      .filter((r) => r.nama.toLowerCase() === state.auth.nama.toLowerCase())
      .sort((a, b) => (a.tanggal < b.tanggal ? 1 : -1));

    const c = { Hadir: 0, Izin: 0, Sakit: 0, Alpha: 0 };
    mine.forEach((r) => { if (c[r.status] !== undefined) c[r.status]++; });
    const tot = mine.length;
    const pct = tot > 0 ? Math.round((c.Hadir / tot) * 1000) / 10 : 0;

    $('myHadir').textContent = c.Hadir;
    $('myIzin').textContent = c.Izin;
    $('mySakit').textContent = c.Sakit;
    $('myAlpha').textContent = c.Alpha;
    $('portalMyPct').textContent = `${pct.toFixed(1)}% Hadir`;

    const tbody = $('portalHistoryTbody');
    const empty = $('portalHistoryEmpty');
    if (mine.length === 0) {
      tbody.innerHTML = '';
      empty.classList.remove('hidden');
      return;
    }
    empty.classList.add('hidden');

    tbody.innerHTML = mine
      .map((r, i) => {
        const stCls = `badge-${r.status.toLowerCase()}`;
        const selfieBtn = r.selfie
          ? `<button type="button" class="proof-btn" data-my-selfie="${i}">Lihat</button>`
          : '<span style="color:#94a3b8">-</span>';
        return `
          <tr>
            <td><strong>${formatIndoDate(r.tanggal, true)}</strong></td>
            <td><span class="badge ${stCls}">${esc(r.status)}</span></td>
            <td>${esc(r.waktu || '-')}</td>
            <td>${r.jarak !== '' && r.jarak !== undefined ? r.jarak + ' m' : '-'}</td>
            <td>${esc(r.keterangan || '-')}</td>
            <td>${selfieBtn}</td>
          </tr>
        `;
      })
      .join('');

    tbody.querySelectorAll('[data-my-selfie]').forEach((btn) => {
      btn.addEventListener('click', () => openSelfiePreview(mine[Number(btn.dataset.mySelfie)]));
    });
  }

  /* ===================== NAVIGATION (ADMIN) ===================== */
  function switchView(viewName) {
    if (!VIEW_META[viewName]) return;
    state.view = viewName;
    document.querySelectorAll('.nav-item').forEach((btn) => btn.classList.toggle('active', btn.dataset.view === viewName));
    document.querySelectorAll('.view').forEach((sec) => sec.classList.toggle('active', sec.id === `view-${viewName}`));
    $('pageTitle').textContent = VIEW_META[viewName].title;
    $('pageSubtitle').textContent = VIEW_META[viewName].subtitle;
    $('sidebar').classList.remove('open');
    $('sidebarBackdrop').classList.remove('open');

    if (viewName === 'dashboard') renderDashboard();
    if (viewName === 'program') renderProgramView();
    if (viewName === 'absensi') renderAbsensiView();
    if (viewName === 'anggota') renderAnggotaView();
    if (viewName === 'setup') renderSetupView();
  }

  function refreshAllViews() {
    populateKelasFilters();
    populateLoginMemberSelect();
    if (state.auth && state.auth.role === 'admin') {
      renderDashboard();
      renderProgramView();
      loadAbsensiDraftForDate(state.absDraft.tanggal || getDefaultAbsensiDate(), true);
      renderAbsensiView();
      renderAnggotaView();
      renderSetupView();
    }
    updateConnectionUI();
  }

  function populateKelasFilters() {
    const classes = getUniqueClasses();
    const fill = (id, keep) => {
      const sel = $(id);
      if (!sel) return;
      const cur = keep !== undefined ? keep : sel.value;
      sel.innerHTML = `<option value="">Semua Kelas</option>` + classes.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
      if (classes.includes(cur)) sel.value = cur;
    };
    fill('filterKelas', state.filter.kelas);
    fill('absKelasFilter', state.absDraft.kelas);
  }

  /* ===================== DASHBOARD REKAP ===================== */
  function applyPeriodPreset(preset) {
    state.filter.preset = preset;
    document.querySelectorAll('#periodPresets .chip').forEach((c) => c.classList.toggle('active', c.dataset.preset === preset));
    const now = parseISODate(todayISO());
    if (preset === 'all') { state.filter.start = ''; state.filter.end = ''; }
    else if (preset === 'thisMonth') {
      state.filter.start = toISODateUTC(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)));
      state.filter.end = toISODateUTC(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)));
    } else if (preset === 'last3Months') {
      state.filter.start = toISODateUTC(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 2, 1)));
      state.filter.end = toISODateUTC(now);
    }
    if (preset !== 'custom') {
      $('filterStart').value = state.filter.start;
      $('filterEnd').value = state.filter.end;
    }
    renderDashboard();
  }

  function getFilteredData() {
    const { start, end, kelas } = state.filter;
    const inRange = (tgl) => (!start || tgl >= start) && (!end || tgl <= end);
    const anggota = kelas ? state.data.anggota.filter((a) => a.kelas === kelas) : state.data.anggota.slice();
    const names = new Set(anggota.map((a) => a.nama));
    return {
      anggota,
      program: state.data.program.filter((p) => inRange(p.tanggal)),
      absensi: state.data.absensi.filter((r) => inRange(r.tanggal) && names.has(r.nama)),
    };
  }

  function computeRekap(anggota, absensi) {
    const map = {};
    anggota.forEach((a) => {
      map[a.nama] = { nama: a.nama, kelas: a.kelas, hadir: 0, izin: 0, sakit: 0, alpha: 0, total: 0, persentase: 0 };
    });
    const statusTotals = { Hadir: 0, Izin: 0, Sakit: 0, Alpha: 0 };
    const sessionMap = {};
    absensi.forEach((r) => {
      if (!STATUS_LIST.includes(r.status)) return;
      statusTotals[r.status]++;
      if (!sessionMap[r.tanggal]) sessionMap[r.tanggal] = { tanggal: r.tanggal, Hadir: 0, Izin: 0, Sakit: 0, Alpha: 0, total: 0 };
      sessionMap[r.tanggal][r.status]++;
      sessionMap[r.tanggal].total++;
      if (map[r.nama]) { map[r.nama][r.status.toLowerCase()]++; map[r.nama].total++; }
    });
    const perAnggota = Object.values(map).map((item) => {
      item.persentase = item.total > 0 ? Math.round((item.hadir / item.total) * 1000) / 10 : 0;
      return item;
    });
    const sessions = Object.values(sessionMap).sort((a, b) => (a.tanggal < b.tanggal ? -1 : 1));
    const kelasMap = {};
    perAnggota.forEach((item) => {
      const k = item.kelas || 'Lainnya';
      if (!kelasMap[k]) kelasMap[k] = { kelas: k, hadir: 0, total: 0 };
      kelasMap[k].hadir += item.hadir;
      kelasMap[k].total += item.total;
    });
    const perKelas = Object.values(kelasMap)
      .map((k) => ({ kelas: k.kelas, persentase: k.total > 0 ? Math.round((k.hadir / k.total) * 1000) / 10 : 0 }))
      .sort((a, b) => a.kelas.localeCompare(b.kelas));
    const totalEntri = statusTotals.Hadir + statusTotals.Izin + statusTotals.Sakit + statusTotals.Alpha;
    const avgPct = totalEntri > 0 ? Math.round((statusTotals.Hadir / totalEntri) * 1000) / 10 : 0;
    return { perAnggota, sessions, statusTotals, perKelas, totalEntri, avgPct };
  }

  function renderDashboard() {
    populateKelasFilters();
    const { anggota, program, absensi } = getFilteredData();
    const rekap = computeRekap(anggota, absensi);

    const allDates = new Set([...program.map((p) => p.tanggal), ...rekap.sessions.map((s) => s.tanggal)]);
    $('kpiTotalSesi').textContent = allDates.size;
    $('kpiSesiMeta').textContent = `${rekap.sessions.length} sesi tercatat absensi`;
    $('kpiTotalAnggota').textContent = anggota.length;
    $('kpiAnggotaMeta').textContent = state.filter.kelas
      ? `Filter kelas ${state.filter.kelas}`
      : `Tersebar di ${new Set(anggota.map((a) => a.kelas)).size} kelas`;
    $('kpiAvgAttendance').textContent = `${rekap.avgPct.toFixed(1)}%`;
    $('kpiAvgMeta').textContent = rekap.totalEntri === 0 ? 'Belum ada data absensi' : rekap.avgPct >= 85 ? 'Sangat baik (≥ 85%)' : 'Target ideal ≥ 85%';
    const nextThu = getNextThursday();
    $('kpiNextThursday').textContent = formatIndoDate(nextThu, true);
    const nextProg = state.data.program.find((p) => p.tanggal === nextThu);
    $('kpiNextMeta').textContent = nextProg ? `Materi: ${nextProg.fokus}` : '15.00–17.00 WIB • Belum ada materi';

    renderTrendChart(rekap.sessions);
    renderCompositionChart(rekap.statusTotals);
    renderKelasChart(rekap.perKelas);
    renderRekapTable(rekap.perAnggota);
  }

  function renderRekapTable(rows) {
    const q = state.filter.search.trim().toLowerCase();
    const list = q ? rows.filter((r) => r.nama.toLowerCase().includes(q) || r.kelas.toLowerCase().includes(q)) : rows.slice();
    const { sortKey, sortDir } = state.filter;
    list.sort((a, b) => {
      const av = a[sortKey], bv = b[sortKey];
      const cmp = typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av).localeCompare(String(bv));
      return sortDir === 'asc' ? cmp : -cmp;
    });
    document.querySelectorAll('#rekapTable th.sortable').forEach((th) => {
      th.classList.remove('sort-asc', 'sort-desc');
      if (th.dataset.sort === sortKey) th.classList.add(sortDir === 'asc' ? 'sort-asc' : 'sort-desc');
    });
    const tbody = $('rekapTbody');
    const empty = $('rekapEmpty');
    if (list.length === 0) { tbody.innerHTML = ''; empty.classList.remove('hidden'); return; }
    empty.classList.add('hidden');
    tbody.innerHTML = list.map((r) => {
      const cls = r.persentase >= 85 ? 'good' : r.persentase >= 70 ? 'warn' : 'bad';
      return `
        <tr>
          <td><strong>${esc(r.nama)}</strong></td>
          <td><span class="badge">${esc(r.kelas || '-')}</span></td>
          <td class="num"><span class="badge badge-hadir">${r.hadir}</span></td>
          <td class="num"><span class="badge badge-izin">${r.izin}</span></td>
          <td class="num"><span class="badge badge-sakit">${r.sakit}</span></td>
          <td class="num"><span class="badge badge-alpha">${r.alpha}</span></td>
          <td class="num"><strong>${r.total}</strong></td>
          <td><div class="progress-cell"><div class="progress-track"><div class="progress-fill ${cls}" style="width:${Math.min(100, r.persentase)}%"></div></div><span class="pct-label">${r.persentase.toFixed(1)}%</span></div></td>
        </tr>`;
    }).join('');
  }

  /* ===================== CHARTS ===================== */
  function destroyChart(key) {
    if (state.charts[key]) { state.charts[key].destroy(); state.charts[key] = null; }
  }

  function renderTrendChart(sessions) {
    const canvas = $('chartTrend');
    const fb = $('chartTrendFallback');
    if (typeof window.Chart === 'function') {
      canvas.classList.remove('hidden'); fb.classList.add('hidden'); destroyChart('trend');
      state.charts.trend = new Chart(canvas, {
        data: {
          labels: sessions.map((s) => formatShortLabel(s.tanggal)),
          datasets: [
            { type: 'bar', label: 'Hadir', data: sessions.map((s) => s.Hadir), backgroundColor: '#10b981', borderRadius: 5, stack: 'st', yAxisID: 'y' },
            { type: 'bar', label: 'Izin', data: sessions.map((s) => s.Izin), backgroundColor: '#3b82f6', borderRadius: 4, stack: 'st', yAxisID: 'y' },
            { type: 'bar', label: 'Sakit', data: sessions.map((s) => s.Sakit), backgroundColor: '#f59e0b', borderRadius: 4, stack: 'st', yAxisID: 'y' },
            { type: 'bar', label: 'Alpha', data: sessions.map((s) => s.Alpha), backgroundColor: '#ef4444', borderRadius: 4, stack: 'st', yAxisID: 'y' },
            { type: 'line', label: '% Hadir', data: sessions.map((s) => (s.total > 0 ? Math.round((s.Hadir / s.total) * 1000) / 10 : 0)), borderColor: '#0f766e', backgroundColor: '#0f766e', tension: 0.35, pointRadius: 4, borderWidth: 2.5, yAxisID: 'y1' },
          ],
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, font: { size: 11.5 } } } },
          scales: {
            x: { grid: { display: false } },
            y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } },
            y1: { position: 'right', min: 0, max: 100, grid: { drawOnChartArea: false }, ticks: { callback: (v) => `${v}%` } },
          },
        },
      });
      return;
    }
    canvas.classList.add('hidden'); fb.classList.remove('hidden');
    fb.innerHTML = '<div class="empty-state">Grafik interaktif membutuhkan koneksi internet untuk memuat Chart.js.</div>';
  }

  function renderCompositionChart(totals) {
    const canvas = $('chartComposition');
    const fb = $('chartCompositionFallback');
    const colors = { Hadir: '#10b981', Izin: '#3b82f6', Sakit: '#f59e0b', Alpha: '#ef4444' };
    const total = totals.Hadir + totals.Izin + totals.Sakit + totals.Alpha;
    $('statusTotalsPills').innerHTML = STATUS_LIST.map((st) => {
      const val = totals[st];
      const pct = total > 0 ? Math.round((val / total) * 1000) / 10 : 0;
      return `<div class="legend-item"><span><i class="legend-dot" style="background:${colors[st]}"></i>${st}</span><strong>${val} <small style="color:#64748b">(${pct}%)</small></strong></div>`;
    }).join('');
    if (typeof window.Chart === 'function') {
      canvas.classList.remove('hidden'); fb.classList.add('hidden'); destroyChart('composition');
      state.charts.composition = new Chart(canvas, {
        type: 'doughnut',
        data: {
          labels: STATUS_LIST,
          datasets: [{ data: total > 0 ? STATUS_LIST.map((s) => totals[s]) : [1], backgroundColor: total > 0 ? STATUS_LIST.map((s) => colors[s]) : ['#e2e8f0'], borderWidth: 2, borderColor: '#fff' }],
        },
        options: { responsive: true, maintainAspectRatio: false, cutout: '66%', plugins: { legend: { display: false } } },
      });
      return;
    }
    canvas.classList.add('hidden'); fb.classList.remove('hidden');
    fb.innerHTML = total ? `<div style="text-align:center;padding:24px;font-size:32px;font-weight:800;color:#0f766e">${Math.round((totals.Hadir / total) * 100)}%</div>` : '';
  }

  function renderKelasChart(perKelas) {
    const canvas = $('chartKelas');
    const fb = $('chartKelasFallback');
    if (typeof window.Chart === 'function') {
      canvas.classList.remove('hidden'); fb.classList.add('hidden'); destroyChart('kelas');
      state.charts.kelas = new Chart(canvas, {
        type: 'bar',
        data: {
          labels: perKelas.map((k) => k.kelas),
          datasets: [{ label: '% Kehadiran', data: perKelas.map((k) => k.persentase), backgroundColor: perKelas.map((k) => (k.persentase >= 85 ? '#0f766e' : k.persentase >= 70 ? '#f59e0b' : '#ef4444')), borderRadius: 7, maxBarThickness: 54 }],
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { min: 0, max: 100, ticks: { callback: (v) => `${v}%` } } } },
      });
      return;
    }
    canvas.classList.add('hidden'); fb.classList.remove('hidden');
    fb.innerHTML = perKelas.map((k) => `<div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;"><span style="min-width:85px;font-weight:600;font-size:12px">${esc(k.kelas)}</span><div class="progress-track"><div class="progress-fill good" style="width:${k.persentase}%"></div></div><span class="pct-label">${k.persentase.toFixed(1)}%</span></div>`).join('');
  }

  /* ===================== EXPORT CSV ===================== */
  function toCsvCell(val) {
    const s = String(val ?? '');
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  function downloadCsv(filename, headers, rows) {
    const lines = [headers.map(toCsvCell).join(',')];
    rows.forEach((r) => lines.push(r.map(toCsvCell).join(',')));
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
    toast(`File ${filename} berhasil diunduh.`, 'success');
  }

  function handleExport(type) {
    $('exportDropdown').classList.add('hidden');
    if (type === 'print') { window.print(); return; }
    const { anggota, program, absensi } = getFilteredData();
    if (type === 'rekap') {
      const { perAnggota } = computeRekap(anggota, absensi);
      downloadCsv(`Rekap_Kehadiran_${todayISO()}.csv`, ['Nama', 'Kelas', 'Hadir', 'Izin', 'Sakit', 'Alpha', 'Total Sesi', 'Persentase (%)'], perAnggota.map((r) => [r.nama, r.kelas, r.hadir, r.izin, r.sakit, r.alpha, r.total, r.persentase]));
    } else if (type === 'absensi') {
      downloadCsv(`Absensi_${todayISO()}.csv`, ['Tanggal', 'Nama Anggota', 'Status', 'Keterangan', 'Waktu Absen', 'Jarak (m)', 'Koordinat', 'Link Selfie', 'Metode'], absensi.map((r) => [r.tanggal, r.nama, r.status, r.keterangan, r.waktu || '', r.jarak ?? '', r.koordinat || '', r.selfie && !r.selfie.startsWith('data:') ? r.selfie : (r.selfie ? '[Foto Lokal]' : ''), r.metode || '']));
    } else if (type === 'program') {
      downloadCsv(`Program_Latihan_${todayISO()}.csv`, ['Tanggal', 'Jam', 'Fokus Latihan', 'Detail Program/Drill', 'Target', 'Pelatih', 'Catatan Evaluasi'], program.map((p) => [p.tanggal, p.jam, p.fokus, p.detail, p.target, p.pelatih, p.catatan]));
    }
  }

  /* ===================== PROGRAM LATIHAN ===================== */
  function renderQuickThursdayChips() {
    const container = $('quickThursdayChips');
    const selected = $('progTanggal').value;
    container.innerHTML = getQuickThursdays().map((tgl) => `<button type="button" class="chip ${tgl === selected ? 'active' : ''}" data-quick-thu="${tgl}">${formatShortLabel(tgl)}</button>`).join('');
    container.querySelectorAll('[data-quick-thu]').forEach((btn) => {
      btn.addEventListener('click', () => { $('progTanggal').value = btn.dataset.quickThu; validateProgramDate(); renderQuickThursdayChips(); });
    });
  }

  function validateProgramDate() {
    const input = $('progTanggal');
    const hint = $('progDateFeedback');
    const val = input.value;
    if (!val) { input.classList.remove('invalid'); hint.className = 'field-hint'; hint.textContent = 'Jadwal rutin wajib hari Kamis.'; return false; }
    if (isThursday(val)) { input.classList.remove('invalid'); hint.className = 'field-hint ok'; hint.textContent = `Valid: Kamis, ${formatIndoDate(val)}`; return true; }
    input.classList.add('invalid'); hint.className = 'field-hint error';
    hint.textContent = `Hari ${getDayName(val)}. Harus Kamis (terdekat: ${formatIndoDate(getNextThursday(val), true)}).`;
    return false;
  }

  function resetProgramForm() {
    $('progOriginalDate').value = ''; $('progTanggal').value = getNextThursday(); $('progJam').value = DEFAULT_JAM;
    $('progFokus').value = ''; $('progDetail').value = ''; $('progTarget').value = ''; $('progPelatih').value = ''; $('progCatatan').value = '';
    $('programFormTitle').textContent = 'Input Program Latihan Baru'; $('programEditBadge').classList.add('hidden');
    $('btnSaveProgram').textContent = 'Simpan Program Latihan';
    validateProgramDate(); renderQuickThursdayChips();
  }

  function editProgram(tanggal) {
    const p = state.data.program.find((x) => x.tanggal === tanggal);
    if (!p) return;
    $('progOriginalDate').value = p.tanggal; $('progTanggal').value = p.tanggal; $('progJam').value = p.jam || DEFAULT_JAM;
    $('progFokus').value = p.fokus || ''; $('progDetail').value = p.detail || ''; $('progTarget').value = p.target || '';
    $('progPelatih').value = p.pelatih || ''; $('progCatatan').value = p.catatan || '';
    $('programFormTitle').textContent = 'Edit Program Latihan'; $('programEditBadge').classList.remove('hidden');
    $('btnSaveProgram').textContent = 'Perbarui Program';
    validateProgramDate(); renderQuickThursdayChips();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function saveProgram(e) {
    e.preventDefault();
    const tanggal = $('progTanggal').value;
    if (!validateProgramDate()) { toast('Tanggal program wajib hari Kamis.', 'error'); return; }
    const fokus = $('progFokus').value.trim();
    if (!fokus) { toast('Fokus Latihan wajib diisi.', 'error'); return; }
    const record = {
      originalTanggal: $('progOriginalDate').value || tanggal,
      tanggal, jam: $('progJam').value.trim() || DEFAULT_JAM, fokus,
      detail: $('progDetail').value.trim(), target: $('progTarget').value.trim(),
      pelatih: $('progPelatih').value.trim(), catatan: $('progCatatan').value.trim(),
    };
    const btn = $('btnSaveProgram'); btn.disabled = true;
    try {
      if (state.cfg.webhookUrl) {
        const res = await apiPost({ action: 'saveProgram', data: record });
        state.data.program = res.program || state.data.program;
        state.connected = true; updateConnectionUI();
      } else {
        const idx = state.data.program.findIndex((x) => x.tanggal === record.originalTanggal || x.tanggal === record.tanggal);
        const { originalTanggal, ...clean } = record;
        if (idx >= 0) state.data.program[idx] = clean; else state.data.program.push(clean);
      }
      state.data.program.sort((a, b) => (a.tanggal < b.tanggal ? 1 : -1));
      saveDataLocal();
      toast(`Program ${formatIndoDate(tanggal, true)} tersimpan.`, 'success');
      resetProgramForm(); renderProgramView(); renderDashboard();
    } catch (err) { toast(`Gagal menyimpan: ${err.message}`, 'error'); } finally { btn.disabled = false; }
  }

  function confirmDeleteProgram(tanggal) {
    openConfirm('Hapus Program Latihan', `Hapus materi latihan Kamis, ${formatIndoDate(tanggal)}?`, async () => {
      try {
        if (state.cfg.webhookUrl) {
          const res = await apiPost({ action: 'deleteProgram', tanggal });
          state.data.program = res.program || state.data.program;
        } else {
          state.data.program = state.data.program.filter((x) => x.tanggal !== tanggal);
        }
        saveDataLocal(); toast('Program latihan dihapus.', 'success'); renderProgramView(); renderDashboard();
      } catch (err) { toast(`Gagal menghapus: ${err.message}`, 'error'); }
    });
  }

  function renderProgramView() {
    if (!$('progTanggal').value) { $('progTanggal').value = getNextThursday(); validateProgramDate(); }
    renderQuickThursdayChips();
    const q = ($('programSearch').value || '').trim().toLowerCase();
    const mf = $('programMonthFilter').value || '';
    const list = state.data.program.slice().sort((a, b) => (a.tanggal < b.tanggal ? 1 : -1)).filter((p) => {
      if (mf && !p.tanggal.startsWith(mf)) return false;
      if (q && !`${p.fokus} ${p.detail} ${p.pelatih} ${p.target} ${p.catatan}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const container = $('programList'); const empty = $('programEmpty');
    if (list.length === 0) { container.innerHTML = ''; empty.classList.remove('hidden'); return; }
    empty.classList.add('hidden');
    container.innerHTML = list.map((p) => {
      const absCount = state.data.absensi.filter((r) => r.tanggal === p.tanggal).length;
      const hadirCount = state.data.absensi.filter((r) => r.tanggal === p.tanggal && r.status === 'Hadir').length;
      const absBadge = absCount > 0 ? `<span class="badge badge-hadir">${hadirCount}/${absCount} Hadir</span>` : '<span class="badge">Belum diabsen</span>';
      return `
        <article class="session-card">
          <div class="sc-top">
            <div>
              <div class="sc-date"><span>Kamis, ${formatIndoDate(p.tanggal)}</span><span class="badge badge-teal">${esc(p.jam || DEFAULT_JAM)} WIB</span>${absBadge}</div>
              <h3 class="sc-title">${esc(p.fokus)}</h3>
            </div>
            <div class="sc-actions">
              <button type="button" class="btn btn-soft-green btn-sm" data-goto-abs="${esc(p.tanggal)}">Absensi</button>
              <button type="button" class="icon-btn" title="Edit" data-edit-prog="${esc(p.tanggal)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button>
              <button type="button" class="icon-btn danger" title="Hapus" data-del-prog="${esc(p.tanggal)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg></button>
            </div>
          </div>
          ${p.detail ? `<p class="sc-detail">${esc(p.detail)}</p>` : ''}
          <div class="sc-meta-grid">
            <div class="sc-meta-item"><strong>Target</strong><span>${esc(p.target || '-')}</span></div>
            <div class="sc-meta-item"><strong>Pelatih</strong><span>${esc(p.pelatih || '-')}</span></div>
          </div>
          ${p.catatan ? `<div class="sc-eval"><strong>Evaluasi:</strong> ${esc(p.catatan)}</div>` : ''}
        </article>`;
    }).join('');
    container.querySelectorAll('[data-edit-prog]').forEach((b) => b.addEventListener('click', () => editProgram(b.dataset.editProg)));
    container.querySelectorAll('[data-del-prog]').forEach((b) => b.addEventListener('click', () => confirmDeleteProgram(b.dataset.delProg)));
    container.querySelectorAll('[data-goto-abs]').forEach((b) => b.addEventListener('click', () => { loadAbsensiDraftForDate(b.dataset.gotoAbs, true); switchView('absensi'); }));
  }

  /* ===================== INPUT ABSENSI MASSAL (ADMIN) ===================== */
  function getDefaultAbsensiDate() {
    if (state.data.program.length > 0) return state.data.program.slice().sort((a, b) => (a.tanggal < b.tanggal ? 1 : -1))[0].tanggal;
    return getNextThursday();
  }

  function loadAbsensiDraftForDate(tanggal, force = false) {
    if (!tanggal || (!force && state.absDraft.tanggal === tanggal)) return;
    state.absDraft.tanggal = tanggal;
    state.absDraft.records = {};
    state.absDraft.selected.clear();
    state.data.absensi.filter((r) => r.tanggal === tanggal).forEach((r) => {
      state.absDraft.records[r.nama] = { ...r };
    });
  }

  function validateAbsensiDate() {
    const input = $('absTanggal'); const hint = $('absDateFeedback'); const val = input.value;
    if (!val) { input.classList.remove('invalid'); hint.className = 'field-hint'; hint.textContent = 'Jadwal rutin hari Kamis.'; return false; }
    if (isThursday(val) || !state.cfg.wajibKamis) {
      input.classList.remove('invalid'); hint.className = 'field-hint ok';
      hint.textContent = `${getDayName(val)}, ${formatIndoDate(val)}`;
      return true;
    }
    input.classList.add('invalid'); hint.className = 'field-hint error';
    hint.textContent = `Bukan hari Kamis (${getDayName(val)}).`;
    return false;
  }

  function getFilteredAbsensiAnggota() {
    const q = state.absDraft.search.trim().toLowerCase();
    const kls = state.absDraft.kelas;
    return state.data.anggota.filter((a) => (!kls || a.kelas === kls) && (!q || a.nama.toLowerCase().includes(q) || a.kelas.toLowerCase().includes(q)));
  }

  function updateAbsensiCounters() {
    const counts = { Hadir: 0, Izin: 0, Sakit: 0, Alpha: 0, empty: 0 };
    state.data.anggota.forEach((a) => {
      const rec = state.absDraft.records[a.nama];
      if (rec && STATUS_LIST.includes(rec.status)) counts[rec.status]++; else counts.empty++;
    });
    $('absCountTotal').textContent = state.data.anggota.length;
    $('absCountHadir').textContent = counts.Hadir;
    $('absCountIzin').textContent = counts.Izin;
    $('absCountSakit').textContent = counts.Sakit;
    $('absCountAlpha').textContent = counts.Alpha;
    $('absCountEmpty').textContent = counts.empty;
    $('bulkSelectionBar').classList.toggle('hidden', state.absDraft.selected.size === 0);
    $('bulkSelectedCount').textContent = `${state.absDraft.selected.size} anggota dicentang`;
  }

  function renderAbsensiView() {
    populateKelasFilters();
    if (!state.absDraft.tanggal) loadAbsensiDraftForDate(getDefaultAbsensiDate(), true);
    const progs = state.data.program.slice().sort((a, b) => (a.tanggal < b.tanggal ? 1 : -1));
    $('absSessionSelect').innerHTML = `<option value="">— Pilih sesi dari Program Latihan —</option>` + progs.map((p) => `<option value="${esc(p.tanggal)}">${formatIndoDate(p.tanggal, true)} — ${esc(p.fokus)}</option>`).join('');
    $('absSessionSelect').value = progs.some((p) => p.tanggal === state.absDraft.tanggal) ? state.absDraft.tanggal : '';
    $('absTanggal').value = state.absDraft.tanggal;
    validateAbsensiDate();
    const matched = state.data.program.find((p) => p.tanggal === state.absDraft.tanggal);
    $('absSessionTitle').textContent = matched ? matched.fokus : `Sesi ${formatIndoDate(state.absDraft.tanggal)}`;
    $('absSessionMeta').textContent = matched ? `Kamis, ${formatIndoDate(matched.tanggal)} • ${matched.jam || DEFAULT_JAM} WIB • ${matched.pelatih || ''}` : 'Belum ada catatan materi di Program_Latihan.';

    const visible = getFilteredAbsensiAnggota();
    const tbody = $('absTbody'); const empty = $('absEmpty');
    if (visible.length === 0) { tbody.innerHTML = ''; empty.classList.remove('hidden'); $('absCheckAll').checked = false; updateAbsensiCounters(); return; }
    empty.classList.add('hidden');

    tbody.innerHTML = visible.map((a) => {
      const rec = state.absDraft.records[a.nama] || { status: '', keterangan: '' };
      const checked = state.absDraft.selected.has(a.nama) ? 'checked' : '';
      const segs = STATUS_LIST.map((st) => `<button type="button" class="seg-btn ${rec.status === st ? 'active ' + st.toLowerCase() : ''}" data-nama="${esc(a.nama)}" data-status="${st}">${st}</button>`).join('');
      const metaBits = [];
      if (rec.waktu) metaBits.push(`${esc(rec.waktu)} WIB`);
      if (rec.jarak !== '' && rec.jarak !== undefined) metaBits.push(`${rec.jarak} m`);
      const proofHtml = `
        <div class="proof-cell">
          <span>${metaBits.length ? metaBits.join(' • ') : (rec.metode || '-')}</span>
          ${rec.selfie ? `<button type="button" class="proof-btn" data-admin-selfie="${esc(a.nama)}">Lihat Selfie</button>` : ''}
        </div>`;
      return `
        <tr>
          <td class="col-check"><input type="checkbox" class="abs-row-check" data-nama="${esc(a.nama)}" ${checked} /></td>
          <td><strong>${esc(a.nama)}</strong></td>
          <td><span class="badge">${esc(a.kelas || '-')}</span></td>
          <td><div class="status-segment">${segs}</div></td>
          <td><input type="text" class="input input-sm abs-ket-input" data-nama="${esc(a.nama)}" value="${esc(rec.keterangan || '')}" placeholder="Catatan..." style="width:100%;min-width:140px;" /></td>
          <td>${proofHtml}</td>
        </tr>`;
    }).join('');

    $('absCheckAll').checked = visible.length > 0 && visible.every((a) => state.absDraft.selected.has(a.nama));
    tbody.querySelectorAll('.seg-btn').forEach((btn) => btn.addEventListener('click', () => {
      const nama = btn.dataset.nama; const st = btn.dataset.status;
      if (!state.absDraft.records[nama]) state.absDraft.records[nama] = { tanggal: state.absDraft.tanggal, nama, status: '', keterangan: '' };
      state.absDraft.records[nama].status = st;
      btn.parentElement.querySelectorAll('.seg-btn').forEach((b) => { b.className = 'seg-btn'; });
      btn.classList.add('active', st.toLowerCase());
      updateAbsensiCounters();
    }));
    tbody.querySelectorAll('.abs-ket-input').forEach((inp) => inp.addEventListener('input', () => {
      const nama = inp.dataset.nama;
      if (!state.absDraft.records[nama]) state.absDraft.records[nama] = { tanggal: state.absDraft.tanggal, nama, status: '', keterangan: '' };
      state.absDraft.records[nama].keterangan = inp.value;
    }));
    tbody.querySelectorAll('.abs-row-check').forEach((chk) => chk.addEventListener('change', () => {
      if (chk.checked) state.absDraft.selected.add(chk.dataset.nama); else state.absDraft.selected.delete(chk.dataset.nama);
      $('absCheckAll').checked = visible.every((a) => state.absDraft.selected.has(a.nama));
      updateAbsensiCounters();
    }));
    tbody.querySelectorAll('[data-admin-selfie]').forEach((btn) => btn.addEventListener('click', () => {
      openSelfiePreview(state.absDraft.records[btn.dataset.adminSelfie]);
    }));
    updateAbsensiCounters();
  }

  function applyBulkStatus(names, status) {
    names.forEach((nama) => {
      if (!state.absDraft.records[nama]) state.absDraft.records[nama] = { tanggal: state.absDraft.tanggal, nama, status: '', keterangan: '' };
      state.absDraft.records[nama].status = status;
    });
    renderAbsensiView();
  }

  async function saveAbsensiBatch() {
    const tanggal = $('absTanggal').value;
    if (!validateAbsensiDate()) { toast('Tanggal absensi harus hari Kamis.', 'error'); return; }
    const records = [];
    state.data.anggota.forEach((a) => {
      const rec = state.absDraft.records[a.nama];
      if (rec && STATUS_LIST.includes(rec.status)) {
        records.push({
          tanggal, nama: a.nama, status: rec.status, keterangan: (rec.keterangan || '').trim(),
          waktu: rec.waktu || '', jarak: rec.jarak ?? '', koordinat: rec.koordinat || '',
          selfie: rec.selfie || '', metode: rec.metode || 'Manual Admin',
        });
      }
    });
    if (records.length === 0) { toast('Belum ada status kehadiran yang dipilih.', 'warn'); return; }
    $('btnSaveAbsensi').disabled = true; $('btnSaveAbsensiBottom').disabled = true;
    try {
      if (state.cfg.webhookUrl) {
        const res = await apiPost({ action: 'saveAbsensiBatch', tanggal, records });
        state.data.absensi = res.absensi || state.data.absensi;
        state.connected = true; updateConnectionUI();
      } else {
        state.data.absensi = state.data.absensi.filter((r) => r.tanggal !== tanggal).concat(records);
      }
      saveDataLocal();
      $('absLastSaved').textContent = `Tersimpan: ${records.length} anggota untuk ${formatIndoDate(tanggal)}.`;
      toast(`Absensi (${records.length} anggota) tersimpan.`, 'success');
      renderDashboard(); renderProgramView();
    } catch (err) { toast(`Gagal menyimpan absensi: ${err.message}`, 'error'); }
    finally { $('btnSaveAbsensi').disabled = false; $('btnSaveAbsensiBottom').disabled = false; }
  }

  /* ===================== MANAJEMEN ANGGOTA & PIN ===================== */
  async function persistAnggota(msg) {
    state.data.anggota.sort((a, b) => a.kelas.localeCompare(b.kelas) || a.nama.localeCompare(b.nama));
    saveDataLocal();
    if (state.cfg.webhookUrl) {
      const res = await apiPost({ action: 'saveAnggota', anggota: state.data.anggota });
      if (res.anggota) state.data.anggota = res.anggota;
      state.connected = true; updateConnectionUI();
      toast(`${msg} (tersinkron ke Sheets)`, 'success');
    } else toast(msg, 'success');
    populateKelasFilters(); populateLoginMemberSelect(); renderAnggotaView(); renderDashboard();
  }

  function renderAnggotaView() {
    const q = ($('anggotaSearch').value || '').trim().toLowerCase();
    const list = state.data.anggota.map((a, idx) => ({ ...a, idx })).filter((a) => !q || a.nama.toLowerCase().includes(q) || a.kelas.toLowerCase().includes(q));
    $('anggotaCountBadge').textContent = state.data.anggota.length;
    const tbody = $('anggotaTbody'); const empty = $('anggotaEmpty');
    if (list.length === 0) { tbody.innerHTML = ''; empty.classList.remove('hidden'); return; }
    empty.classList.add('hidden');
    tbody.innerHTML = list.map((a, i) => `
      <tr>
        <td style="color:#64748b">${i + 1}</td>
        <td><strong>${esc(a.nama)}</strong></td>
        <td><span class="badge">${esc(a.kelas || '-')}</span></td>
        <td><code>${esc(a.pin || '1234')}</code></td>
        <td><div class="row-actions">
          <button type="button" class="icon-btn" title="Edit" data-edit-ang="${a.idx}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button>
          <button type="button" class="icon-btn danger" title="Hapus" data-del-ang="${a.idx}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg></button>
        </div></td>
      </tr>`).join('');
    tbody.querySelectorAll('[data-edit-ang]').forEach((b) => b.addEventListener('click', () => {
      const idx = Number(b.dataset.editAng); const a = state.data.anggota[idx]; if (!a) return;
      $('editAnggotaIdx').value = idx; $('editAnggotaNama').value = a.nama; $('editAnggotaKelas').value = a.kelas; $('editAnggotaPin').value = a.pin || '1234';
      $('editAnggotaModal').classList.remove('hidden');
    }));
    tbody.querySelectorAll('[data-del-ang]').forEach((b) => b.addEventListener('click', () => {
      const idx = Number(b.dataset.delAng); const a = state.data.anggota[idx]; if (!a) return;
      openConfirm('Hapus Anggota', `Hapus "${a.nama}" (${a.kelas})?`, async () => {
        try { state.data.anggota.splice(idx, 1); await persistAnggota('Anggota dihapus'); }
        catch (err) { toast(`Gagal menghapus: ${err.message}`, 'error'); }
      });
    }));
  }

  /* ===================== PENGATURAN & GEOFENCING ===================== */
  function renderSetupView() {
    $('cfgWebhookUrl').value = state.cfg.webhookUrl || DEFAULT_WEBHOOK_URL;
    $('cfgSheetUrl').value = state.cfg.sheetUrl || DEFAULT_SHEET_URL;
    $('cfgAppTitle').value = state.cfg.appTitle || 'SAVOCS SMADA DEPOK 26/27';
    $('cfgVenueName').value = state.cfg.namaLokasi || 'Lapangan Utama Sekolah';
    $('cfgLat').value = state.cfg.latitude;
    $('cfgLng').value = state.cfg.longitude;
    $('cfgRadius').value = state.cfg.radiusMax || 50;
    $('cfgAdminPin').value = state.cfg.pinAdmin || '123456';
    $('cfgAllowNonThursday').checked = !state.cfg.wajibKamis;
    updateConnectionUI();
  }

  /* ===================== EVENTS ===================== */
  function bindEvents() {
    document.querySelectorAll('.login-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        const target = tab.dataset.loginTab;
        document.querySelectorAll('.login-tab').forEach((t) => t.classList.toggle('active', t === tab));
        $('memberLoginForm').classList.toggle('hidden', target !== 'member');
        $('adminLoginForm').classList.toggle('hidden', target !== 'admin');
      });
    });
    $('memberLoginForm').addEventListener('submit', handleMemberLogin);
    $('adminLoginForm').addEventListener('submit', handleAdminLogin);
    $('btnMemberLogout').addEventListener('click', logout);
    $('btnAdminLogout').addEventListener('click', logout);

    $('portalTanggal').addEventListener('change', updatePortalSessionCard);
    $('btnGetLocation').addEventListener('click', captureDeviceLocation);
    $('btnSimulateGps').addEventListener('click', simulateInsideLocation);
    $('btnStartCamera').addEventListener('click', startCamera);
    $('btnCaptureSelfie').addEventListener('click', captureFromVideo);
    $('btnRetakeSelfie').addEventListener('click', () => { resetSelfieUI(); startCamera(); });
    $('selfieFileInput').addEventListener('change', captureFromFileInput);
    document.querySelectorAll('[data-portal-status]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.portal.status = btn.dataset.portalStatus;
        document.querySelectorAll('[data-portal-status]').forEach((b) => {
          b.className = `portal-st-btn ${b.dataset.portalStatus.toLowerCase()}`;
        });
        btn.classList.add('active');
        updatePortalGuard();
      });
    });
    $('btnSubmitPortalAbsensi').addEventListener('click', submitPortalAbsensi);

    document.querySelectorAll('.nav-item').forEach((btn) => btn.addEventListener('click', () => switchView(btn.dataset.view)));
    $('btnQuickSetup').addEventListener('click', () => switchView('setup'));
    $('btnOpenSidebar').addEventListener('click', () => { $('sidebar').classList.add('open'); $('sidebarBackdrop').classList.add('open'); });
    $('sidebarBackdrop').addEventListener('click', () => { $('sidebar').classList.remove('open'); $('sidebarBackdrop').classList.remove('open'); });
    $('btnSyncNow').addEventListener('click', () => pullFromSheet(false));
    $('btnOpenSheet').addEventListener('click', () => {
      const url = state.cfg.sheetUrl || DEFAULT_SHEET_URL;
      window.open(url, '_blank', 'noopener');
    });

    document.querySelectorAll('#periodPresets .chip').forEach((chip) => chip.addEventListener('click', () => applyPeriodPreset(chip.dataset.preset)));
    const onRange = () => {
      state.filter.start = $('filterStart').value; state.filter.end = $('filterEnd').value; state.filter.preset = 'custom';
      document.querySelectorAll('#periodPresets .chip').forEach((c) => c.classList.toggle('active', c.dataset.preset === 'custom'));
      renderDashboard();
    };
    $('filterStart').addEventListener('change', onRange); $('filterEnd').addEventListener('change', onRange);
    $('filterKelas').addEventListener('change', (e) => { state.filter.kelas = e.target.value; renderDashboard(); });
    $('rekapSearch').addEventListener('input', (e) => { state.filter.search = e.target.value; renderDashboard(); });
    document.querySelectorAll('#rekapTable th.sortable').forEach((th) => th.addEventListener('click', () => {
      const key = th.dataset.sort;
      if (state.filter.sortKey === key) state.filter.sortDir = state.filter.sortDir === 'asc' ? 'desc' : 'asc';
      else { state.filter.sortKey = key; state.filter.sortDir = key === 'nama' || key === 'kelas' ? 'asc' : 'desc'; }
      renderDashboard();
    }));
    $('btnExportMenu').addEventListener('click', (e) => { e.stopPropagation(); $('exportDropdown').classList.toggle('hidden'); });
    document.querySelectorAll('#exportDropdown [data-export]').forEach((b) => b.addEventListener('click', () => handleExport(b.dataset.export)));
    document.addEventListener('click', () => $('exportDropdown').classList.add('hidden'));

    $('progTanggal').addEventListener('change', () => { validateProgramDate(); renderQuickThursdayChips(); });
    $('programForm').addEventListener('submit', saveProgram);
    $('btnCancelEditProgram').addEventListener('click', resetProgramForm);
    $('programSearch').addEventListener('input', renderProgramView);
    $('programMonthFilter').addEventListener('change', renderProgramView);

    $('absSessionSelect').addEventListener('change', (e) => { if (e.target.value) { loadAbsensiDraftForDate(e.target.value, true); renderAbsensiView(); } });
    $('absTanggal').addEventListener('change', (e) => { if (e.target.value) { loadAbsensiDraftForDate(e.target.value, true); renderAbsensiView(); } });
    $('absSearch').addEventListener('input', (e) => { state.absDraft.search = e.target.value; renderAbsensiView(); });
    $('absKelasFilter').addEventListener('change', (e) => { state.absDraft.kelas = e.target.value; renderAbsensiView(); });
    $('absCheckAll').addEventListener('change', (e) => {
      const vis = getFilteredAbsensiAnggota();
      if (e.target.checked) vis.forEach((a) => state.absDraft.selected.add(a.nama)); else vis.forEach((a) => state.absDraft.selected.delete(a.nama));
      renderAbsensiView();
    });
    $('btnAllHadir').addEventListener('click', () => { applyBulkStatus(getFilteredAbsensiAnggota().map((a) => a.nama), 'Hadir'); });
    $('btnBulkClear').addEventListener('click', () => { getFilteredAbsensiAnggota().forEach((a) => { if (state.absDraft.records[a.nama]) state.absDraft.records[a.nama].status = ''; }); renderAbsensiView(); });
    document.querySelectorAll('[data-bulk-status]').forEach((b) => b.addEventListener('click', () => applyBulkStatus(Array.from(state.absDraft.selected), b.dataset.bulkStatus)));
    $('btnSaveAbsensi').addEventListener('click', saveAbsensiBatch);
    $('btnSaveAbsensiBottom').addEventListener('click', saveAbsensiBatch);

    $('anggotaForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const nama = $('anggotaNama').value.trim(); const kelas = $('anggotaKelas').value.trim(); const pin = $('anggotaPin').value.trim() || '1234';
      if (!nama || !kelas) return;
      if (state.data.anggota.some((a) => a.nama.toLowerCase() === nama.toLowerCase())) { toast(`"${nama}" sudah terdaftar.`, 'warn'); return; }
      try { state.data.anggota.push({ nama, kelas, pin, role: 'Anggota' }); $('anggotaNama').value = ''; await persistAnggota(`Anggota "${nama}" ditambahkan`); }
      catch (err) { toast(`Gagal: ${err.message}`, 'error'); }
    });
    $('btnImportAnggota').addEventListener('click', async () => {
      const raw = $('bulkAnggotaText').value.trim(); if (!raw) { toast('Tempel daftar anggota dulu.', 'warn'); return; }
      const existing = new Set(state.data.anggota.map((a) => a.nama.toLowerCase())); let added = 0;
      raw.split(/\r?\n/).forEach((line) => {
        const t = line.trim(); if (!t) return;
        const p = t.includes('\t') ? t.split('\t') : t.split(',');
        const nama = (p[0] || '').trim(); const kelas = (p[1] || '').trim() || 'Umum'; const pin = (p[2] || '').trim() || '1234';
        if (nama && !existing.has(nama.toLowerCase())) { state.data.anggota.push({ nama, kelas, pin, role: 'Anggota' }); existing.add(nama.toLowerCase()); added++; }
      });
      if (!added) { toast('Tidak ada anggota baru yang valid.', 'warn'); return; }
      try { $('bulkAnggotaText').value = ''; await persistAnggota(`${added} anggota baru diimpor`); } catch (err) { toast(err.message, 'error'); }
    });
    $('anggotaSearch').addEventListener('input', renderAnggotaView);

    const closeEdit = () => $('editAnggotaModal').classList.add('hidden');
    $('closeEditAnggota').addEventListener('click', closeEdit); $('cancelEditAnggota').addEventListener('click', closeEdit);
    $('editAnggotaModal').querySelector('.modal-backdrop').addEventListener('click', closeEdit);
    $('editAnggotaForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const idx = Number($('editAnggotaIdx').value);
      const oldName = state.data.anggota[idx].nama;
      const newName = $('editAnggotaNama').value.trim();
      const newKelas = $('editAnggotaKelas').value.trim();
      const newPin = $('editAnggotaPin').value.trim() || '1234';
      state.data.anggota[idx] = { ...state.data.anggota[idx], nama: newName, kelas: newKelas, pin: newPin };
      if (oldName !== newName) state.data.absensi.forEach((r) => { if (r.nama === oldName) r.nama = newName; });
      closeEdit();
      try { await persistAnggota('Data & PIN anggota diperbarui'); } catch (err) { toast(err.message, 'error'); }
    });

    const closeSelfie = () => $('selfieModal').classList.add('hidden');
    $('closeSelfieModal').addEventListener('click', closeSelfie); $('btnCloseSelfieModal').addEventListener('click', closeSelfie);
    $('selfieModal').querySelector('.modal-backdrop').addEventListener('click', closeSelfie);

    $('confirmCancel').addEventListener('click', closeConfirm);
    $('confirmModal').querySelector('.modal-backdrop').addEventListener('click', closeConfirm);
    $('confirmOk').addEventListener('click', async () => { const cb = state.confirmCallback; closeConfirm(); if (cb) await cb(); });

    $('settingsForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const wh = $('cfgWebhookUrl').value.trim();
      state.cfg.webhookUrl = wh && wh.includes('/exec') ? wh : DEFAULT_WEBHOOK_URL;
      const sh = $('cfgSheetUrl').value.trim();
      state.cfg.sheetUrl = sh && sh.includes('/spreadsheets/') ? sh : DEFAULT_SHEET_URL;
      state.cfg.appTitle = $('cfgAppTitle').value.trim() || 'SAVOCS SMADA DEPOK 26/27';
      saveConfig(); updateConnectionUI(); toast('Pengaturan webhook disimpan.', 'success');
    });
    $('geoSettingsForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      state.cfg.namaLokasi = $('cfgVenueName').value.trim() || 'Lapangan Utama Sekolah';
      state.cfg.latitude = Number($('cfgLat').value);
      state.cfg.longitude = Number($('cfgLng').value);
      state.cfg.radiusMax = Math.max(10, Number($('cfgRadius').value) || 50);
      state.cfg.pinAdmin = $('cfgAdminPin').value.trim() || '123456';
      state.cfg.wajibKamis = !$('cfgAllowNonThursday').checked;
      saveConfig();
      try {
        if (state.cfg.webhookUrl) {
          await apiPost({ action: 'saveSettings', geo: state.cfg });
          toast('Pengaturan geofencing & PIN tersimpan ke Google Sheets!', 'success');
        } else {
          toast('Pengaturan geofencing & PIN tersimpan (Mode Demo).', 'success');
        }
      } catch (err) { toast(`Gagal simpan ke Sheets: ${err.message}`, 'error'); }
    });
    $('btnUseCurrentLocation').addEventListener('click', () => {
      if (!navigator.geolocation) { toast('Browser tidak mendukung GPS.', 'error'); return; }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          $('cfgLat').value = pos.coords.latitude.toFixed(6);
          $('cfgLng').value = pos.coords.longitude.toFixed(6);
          toast(`Titik lokasi terisi (${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}). Klik Simpan Geofencing.`, 'success');
        },
        (err) => toast(`Gagal mengambil GPS: ${err.message}`, 'error'),
        { enableHighAccuracy: true, timeout: 12000 }
      );
    });
    $('btnTestConn').addEventListener('click', async () => {
      state.cfg.webhookUrl = $('cfgWebhookUrl').value.trim() || DEFAULT_WEBHOOK_URL; saveConfig();
      if (!state.cfg.webhookUrl) { toast('Masukkan URL Web App Apps Script terlebih dahulu.', 'warn'); return; }
      try {
        const res = await apiGet('ping');
        state.connected = true;
        if (res.spreadsheetUrl && res.spreadsheetUrl.includes('/spreadsheets/')) {
          state.cfg.sheetUrl = res.spreadsheetUrl;
          $('cfgSheetUrl').value = res.spreadsheetUrl;
          saveConfig();
        }
        updateConnectionUI();
        toast(`Terhubung ke "${res.spreadsheetName || 'Google Sheets'}"!`, 'success');
      } catch (err) { state.connected = false; updateConnectionUI(); toast(`Koneksi gagal: ${err.message}`, 'error'); }
    });
    $('btnPullSheet').addEventListener('click', () => pullFromSheet(false));
    $('btnPushAllSheet').addEventListener('click', () => {
      if (!$('cfgWebhookUrl').value.trim()) { toast('Simpan URL Web App Apps Script terlebih dahulu.', 'warn'); return; }
      openConfirm('Kirim Semua Data ke Sheet', 'Ini akan merapikan 5 tab & formula Rekap lalu mengunggah seluruh data saat ini. Lanjutkan?', async () => {
        try {
          state.cfg.webhookUrl = $('cfgWebhookUrl').value.trim(); saveConfig();
          const res = await apiPost({ action: 'syncAll', anggota: state.data.anggota, program: state.data.program, absensi: state.data.absensi });
          state.connected = true; updateConnectionUI();
          toast(res.message || 'Semua data terkirim!', 'success');
        } catch (err) { toast(`Gagal mengirim: ${err.message}`, 'error'); }
      });
    });
    $('btnResetDemo').addEventListener('click', () => {
      openConfirm('Muat Ulang Data Demo', 'Kembalikan contoh 16 anggota (PIN 1234), 6 sesi Kamis, dan absensi lokal?', () => {
        state.data = createDemoData(); saveDataLocal(); refreshAllViews(); toast('Data demo dimuat ulang.', 'success');
      });
    });
  }

  /* ===================== INIT ===================== */
  function init() {
    bindEvents();
    resetProgramForm();
    loadAbsensiDraftForDate(getDefaultAbsensiDate(), true);
    applyAuthView();
    if (state.cfg.webhookUrl) {
      if (state.auth && state.auth.role === 'admin') pullFromSheet(true);
      else pullPublicInfo(true);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
