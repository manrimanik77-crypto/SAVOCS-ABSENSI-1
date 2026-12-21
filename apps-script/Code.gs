/**
 * =========================================================================
 * GOOGLE APPS SCRIPT WEBHOOK & AUTO-SETUP (v2: Login, GPS 50m, Selfie Drive)
 * Dashboard Rekap Absensi & Program Latihan (Jadwal Rutin: Kamis 15.00–17.00 WIB)
 * =========================================================================
 *
 * Struktur Tab Spreadsheet (5 Tab):
 * 1. Anggota         : Nama | Kelas | PIN | Role
 * 2. Program_Latihan : Tanggal | Jam | Fokus Latihan | Detail Program/Drill | Target | Pelatih | Catatan Evaluasi
 * 3. Absensi         : Tanggal | Nama Anggota | Status | Keterangan | Waktu Absen | Jarak (m) | Koordinat | Link Selfie | Metode
 * 4. Rekap           : Formula otomatis per anggota & ringkasan jumlah sesi latihan
 * 5. Pengaturan      : Kunci | Nilai | Keterangan (Lokasi GPS, Radius 50m, PIN Admin, Folder Drive, Wajib Kamis)
 */

const SHEETS = {
  ANGGOTA: 'Anggota',
  PROGRAM: 'Program_Latihan',
  ABSENSI: 'Absensi',
  REKAP: 'Rekap',
  PENGATURAN: 'Pengaturan',
};

const HEADERS = {
  ANGGOTA: ['Nama', 'Kelas', 'PIN', 'Role'],
  PROGRAM: [
    'Tanggal',
    'Jam',
    'Fokus Latihan',
    'Detail Program/Drill',
    'Target',
    'Pelatih',
    'Catatan Evaluasi',
  ],
  ABSENSI: [
    'Tanggal',
    'Nama Anggota',
    'Status',
    'Keterangan',
    'Waktu Absen',
    'Jarak (m)',
    'Koordinat',
    'Link Selfie',
    'Metode',
  ],
  PENGATURAN: ['Kunci', 'Nilai', 'Keterangan'],
};

const VALID_STATUS = ['Hadir', 'Izin', 'Sakit', 'Alpha'];
const DEFAULT_JAM = '15.00-17.00';
const DEFAULT_SELFIE_FOLDER_NAME = 'Foto_Absensi_Latihan_Kamis';

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Latihan Kamis')
    .addItem('Setup / Rapikan Struktur 5 Tab', 'setupSpreadsheet')
    .addItem('Bangun Ulang Formula Rekap', 'buildRekapSheet')
    .addItem('Isi Data Contoh (Demo)', 'seedSampleData')
    .addToUi();
}

function setupSpreadsheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. Tab Anggota
  const shAnggota = getOrCreateSheet_(ss, SHEETS.ANGGOTA);
  styleHeader_(shAnggota, HEADERS.ANGGOTA, '#0f766e');
  shAnggota.setColumnWidth(1, 230);
  shAnggota.setColumnWidth(2, 120);
  shAnggota.setColumnWidth(3, 100);
  shAnggota.setColumnWidth(4, 110);
  shAnggota.setFrozenRows(1);

  // 2. Tab Program_Latihan
  const shProgram = getOrCreateSheet_(ss, SHEETS.PROGRAM);
  styleHeader_(shProgram, HEADERS.PROGRAM, '#0f766e');
  shProgram.setColumnWidths(1, 1, 125);
  shProgram.setColumnWidths(2, 1, 115);
  shProgram.setColumnWidths(3, 1, 200);
  shProgram.setColumnWidths(4, 1, 330);
  shProgram.setColumnWidths(5, 1, 210);
  shProgram.setColumnWidths(6, 1, 160);
  shProgram.setColumnWidths(7, 1, 260);
  shProgram.setFrozenRows(1);
  shProgram.getRange('A2:A500').setNumberFormat('yyyy-mm-dd');
  shProgram.getRange('A2:A500').setDataValidation(
    SpreadsheetApp.newDataValidation()
      .requireFormulaSatisfied('=OR(ISBLANK(A2),WEEKDAY(A2,2)=4)')
      .setAllowInvalid(false)
      .setHelpText('Tanggal latihan harus hari Kamis (jadwal rutin 15.00–17.00 WIB).')
      .build()
  );
  shProgram.getRange('C2:G500').setWrap(true);

  // 3. Tab Absensi (9 kolom: bukti waktu, jarak GPS, koordinat, link selfie, metode)
  const shAbsensi = getOrCreateSheet_(ss, SHEETS.ABSENSI);
  styleHeader_(shAbsensi, HEADERS.ABSENSI, '#0f766e');
  shAbsensi.setColumnWidth(1, 120);
  shAbsensi.setColumnWidth(2, 220);
  shAbsensi.setColumnWidth(3, 105);
  shAbsensi.setColumnWidth(4, 210);
  shAbsensi.setColumnWidth(5, 110);
  shAbsensi.setColumnWidth(6, 95);
  shAbsensi.setColumnWidth(7, 175);
  shAbsensi.setColumnWidth(8, 220);
  shAbsensi.setColumnWidth(9, 120);
  shAbsensi.setFrozenRows(1);
  shAbsensi.getRange('A2:A2000').setNumberFormat('yyyy-mm-dd');

  shAbsensi.getRange('C2:C2000').setDataValidation(
    SpreadsheetApp.newDataValidation()
      .requireValueInList(VALID_STATUS, true)
      .setAllowInvalid(false)
      .build()
  );
  shAbsensi.getRange('B2:B2000').setDataValidation(
    SpreadsheetApp.newDataValidation()
      .requireValueInRange(shAnggota.getRange('A2:A500'), true)
      .setAllowInvalid(true)
      .build()
  );

  const statusRange = shAbsensi.getRange('C2:C2000');
  shAbsensi.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Hadir').setBackground('#d1fae5').setFontColor('#065f46').setRanges([statusRange]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Izin').setBackground('#dbeafe').setFontColor('#1e40af').setRanges([statusRange]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Sakit').setBackground('#fef3c7').setFontColor('#92400e').setRanges([statusRange]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Alpha').setBackground('#fee2e2').setFontColor('#991b1b').setRanges([statusRange]).build(),
  ]);

  // 4. Tab Rekap
  buildRekapSheet();

  // 5. Tab Pengaturan (Geofencing 50m & Login Admin)
  const shSet = getOrCreateSheet_(ss, SHEETS.PENGATURAN);
  styleHeader_(shSet, HEADERS.PENGATURAN, '#0f766e');
  if (shSet.getLastRow() <= 1) {
    shSet.getRange(2, 1, 7, 3).setValues([
      ['nama_lokasi', 'Lapangan Utama Sekolah', 'Nama titik lokasi latihan rutin Kamis'],
      ['latitude', -6.200000, 'Koordinat Latitude lokasi latihan'],
      ['longitude', 106.816666, 'Koordinat Longitude lokasi latihan'],
      ['radius_max_m', 50, 'Batas jarak maksimal absen Hadir (meter) dari titik lokasi'],
      ['pin_admin', '123456', 'PIN login Pelatih / Admin (segera ganti untuk keamanan)'],
      ['drive_folder_id', '', 'Opsional: ID folder Drive untuk foto selfie (kosong = buat otomatis)'],
      ['wajib_kamis', 'Ya', 'Ya = wajib hari Kamis; Tidak = izinkan absen di luar Kamis untuk testing'],
    ]);
  }
  shSet.setColumnWidth(1, 175);
  shSet.setColumnWidth(2, 220);
  shSet.setColumnWidth(3, 430);
  shSet.setFrozenRows(1);

  const defaultSheet = ss.getSheetByName('Sheet1');
  if (defaultSheet && ss.getSheets().length > 1 && defaultSheet.getLastRow() === 0) {
    ss.deleteSheet(defaultSheet);
  }
}

function buildRekapSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = getOrCreateSheet_(ss, SHEETS.REKAP);
  sh.clear();

  sh.getRange('A1:H1').merge()
    .setValue('REKAP KEHADIRAN & RINGKASAN SESI LATIHAN (KAMIS 15.00–17.00 WIB)')
    .setBackground('#115e59').setFontColor('#ffffff').setFontWeight('bold').setFontSize(12)
    .setVerticalAlignment('middle');
  sh.setRowHeight(1, 36);

  const leftLabels = [
    ['Total Anggota', '=COUNTA(Anggota!A2:A500)'],
    ['Total Sesi Program', '=COUNTA(Program_Latihan!A2:A500)'],
    ['Total Sesi Tercatat Absensi', '=IFERROR(COUNTA(UNIQUE(FILTER(Absensi!A2:A2000,Absensi!A2:A2000<>""))),0)'],
    ['Rata-rata Kehadiran', '=IFERROR(AVERAGE(H8:H207),0)'],
  ];
  sh.getRange('A3:A6').setValues(leftLabels.map((r) => [r[0]])).setFontWeight('bold').setBackground('#f0fdfa').setFontColor('#134e4a');
  sh.getRange('B3:B6').setFormulas(leftLabels.map((r) => [r[1]])).setFontWeight('bold').setBackground('#f0fdfa').setHorizontalAlignment('center');
  sh.getRange('B6').setNumberFormat('0.0%');

  const rightLabels = [
    ['Total Hadir', '=COUNTIF(Absensi!C2:C2000,"Hadir")'],
    ['Total Izin', '=COUNTIF(Absensi!C2:C2000,"Izin")'],
    ['Total Sakit', '=COUNTIF(Absensi!C2:C2000,"Sakit")'],
    ['Total Alpha', '=COUNTIF(Absensi!C2:C2000,"Alpha")'],
  ];
  sh.getRange('D3:D6').setValues(rightLabels.map((r) => [r[0]])).setFontWeight('bold').setBackground('#f8fafc');
  sh.getRange('E3:E6').setFormulas(rightLabels.map((r) => [r[1]])).setFontWeight('bold').setBackground('#f8fafc').setHorizontalAlignment('center');

  const rekapHeaders = ['Nama', 'Kelas', 'Hadir', 'Izin', 'Sakit', 'Alpha', 'Total Tercatat', 'Persentase Kehadiran'];
  sh.getRange(7, 1, 1, 8).setValues([rekapHeaders]).setBackground('#0f766e').setFontColor('#ffffff').setFontWeight('bold').setHorizontalAlignment('center');
  sh.setRowHeight(7, 30);

  const rows = [];
  for (let i = 0; i < 200; i++) {
    const ar = i + 2;
    const r = i + 8;
    rows.push([
      `=IF(Anggota!A${ar}="","",Anggota!A${ar})`,
      `=IF(A${r}="","",Anggota!B${ar})`,
      `=IF(A${r}="","",COUNTIFS(Absensi!$B$2:$B$2000,A${r},Absensi!$C$2:$C$2000,"Hadir"))`,
      `=IF(A${r}="","",COUNTIFS(Absensi!$B$2:$B$2000,A${r},Absensi!$C$2:$C$2000,"Izin"))`,
      `=IF(A${r}="","",COUNTIFS(Absensi!$B$2:$B$2000,A${r},Absensi!$C$2:$C$2000,"Sakit"))`,
      `=IF(A${r}="","",COUNTIFS(Absensi!$B$2:$B$2000,A${r},Absensi!$C$2:$C$2000,"Alpha"))`,
      `=IF(A${r}="","",SUM(C${r}:F${r}))`,
      `=IF(A${r}="","",IFERROR(C${r}/G${r},0))`,
    ]);
  }
  sh.getRange(8, 1, rows.length, 8).setFormulas(rows);
  sh.getRange('C8:G207').setHorizontalAlignment('center');
  sh.getRange('H8:H207').setNumberFormat('0.0%').setHorizontalAlignment('center');
  sh.setColumnWidth(1, 230);
  sh.setColumnWidth(2, 110);
  sh.setColumnWidths(3, 5, 105);
  sh.setColumnWidth(8, 165);
  sh.setFrozenRows(7);
}

function seedSampleData() {
  setupSpreadsheet();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const shAnggota = ss.getSheetByName(SHEETS.ANGGOTA);
  if (shAnggota.getLastRow() <= 1) {
    shAnggota.getRange(2, 1, 8, 4).setValues([
      ['Alya Putri Rahmadani', 'X-A', '1234', 'Anggota'],
      ['Bima Sakti Nugraha', 'X-A', '1234', 'Anggota'],
      ['Citra Lestari Dewi', 'X-B', '1234', 'Anggota'],
      ['Dimas Pratama Putra', 'X-B', '1234', 'Anggota'],
      ['Eka Wulandari', 'XI-IPA-1', '1234', 'Anggota'],
      ['Fajar Hidayatullah', 'XI-IPA-1', '1234', 'Anggota'],
      ['Gita Permata Sari', 'XI-IPS-2', '1234', 'Anggota'],
      ['Hendra Wijaya', 'XI-IPS-2', '1234', 'Anggota'],
    ]);
  }
}

/* ==================== HTTP GET ==================== */
function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || 'getPublicInfo';
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const settings = readSettings_(ss);

    if (action === 'ping') {
      return jsonOut_({
        ok: true,
        message: 'Terhubung ke Google Sheets',
        spreadsheetName: ss.getName(),
        spreadsheetUrl: ss.getUrl(),
        timestamp: new Date().toISOString(),
      });
    }

    if (action === 'getPublicInfo') {
      // Aman untuk halaman login anggota: PIN tidak dikirim keluar!
      const anggotaPublic = readAnggota_(ss).map((a) => ({ nama: a.nama, kelas: a.kelas }));
      return jsonOut_({
        ok: true,
        spreadsheetName: ss.getName(),
        spreadsheetUrl: ss.getUrl(),
        anggota: anggotaPublic,
        program: readProgram_(ss),
        geo: publicGeo_(settings),
      });
    }

    if (action === 'getAll') {
      return jsonOut_({
        ok: true,
        spreadsheetName: ss.getName(),
        spreadsheetUrl: ss.getUrl(),
        anggota: readAnggota_(ss),
        program: readProgram_(ss),
        absensi: readAbsensi_(ss),
        rekap: computeRekapSummary_(ss),
        geo: publicGeo_(settings),
        timestamp: new Date().toISOString(),
      });
    }

    return jsonOut_({ ok: false, error: 'Action GET tidak dikenal: ' + action });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}

/* ==================== HTTP POST ==================== */
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const raw = (e && e.postData && e.postData.contents) || '{}';
    const body = JSON.parse(raw);
    const action = body.action || '';
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const settings = readSettings_(ss);

    switch (action) {
      case 'ping':
        return jsonOut_({ ok: true, spreadsheetName: ss.getName(), spreadsheetUrl: ss.getUrl() });

      case 'setup':
        setupSpreadsheet();
        return jsonOut_({ ok: true, message: 'Struktur 5 tab berhasil disiapkan.', spreadsheetUrl: ss.getUrl() });

      case 'loginAnggota': {
        const nama = String(body.nama || '').trim();
        const pin = String(body.pin || '').trim();
        const member = readAnggota_(ss).find((a) => a.nama.toLowerCase() === nama.toLowerCase());
        if (!member) return jsonOut_({ ok: false, error: 'Nama anggota tidak ditemukan.' });
        const expectedPin = String(member.pin || '1234').trim();
        if (pin !== expectedPin) return jsonOut_({ ok: false, error: 'PIN salah. Hubungi pelatih jika lupa PIN.' });

        const history = readAbsensi_(ss).filter((r) => r.nama.toLowerCase() === member.nama.toLowerCase());
        return jsonOut_({
          ok: true,
          member: { nama: member.nama, kelas: member.kelas, role: member.role || 'Anggota' },
          history,
          program: readProgram_(ss),
          geo: publicGeo_(settings),
        });
      }

      case 'loginAdmin': {
        const pin = String(body.pin || '').trim();
        const expectedAdminPin = String(settings.pin_admin || '123456').trim();
        if (pin !== expectedAdminPin) return jsonOut_({ ok: false, error: 'PIN Admin / Pelatih salah.' });
        return jsonOut_({
          ok: true,
          spreadsheetName: ss.getName(),
          spreadsheetUrl: ss.getUrl(),
          anggota: readAnggota_(ss),
          program: readProgram_(ss),
          absensi: readAbsensi_(ss),
          rekap: computeRekapSummary_(ss),
          geo: publicGeo_(settings),
        });
      }

      case 'submitSelfieAbsensi': {
        const nama = String(body.nama || '').trim();
        const pin = String(body.pin || '').trim();
        const tanggal = normalizeDateStr_(body.tanggal);
        const status = String(body.status || 'Hadir').trim();
        const keterangan = String(body.keterangan || '').trim();
        const lat = Number(body.lat);
        const lng = Number(body.lng);
        const selfieDataUrl = String(body.selfie || '');

        if (!nama) return jsonOut_({ ok: false, error: 'Nama anggota wajib diisi.' });
        if (VALID_STATUS.indexOf(status) === -1) return jsonOut_({ ok: false, error: 'Status kehadiran tidak valid.' });

        // Verifikasi PIN anggota jika dikirim
        const member = readAnggota_(ss).find((a) => a.nama.toLowerCase() === nama.toLowerCase());
        if (!member) return jsonOut_({ ok: false, error: 'Anggota tidak terdaftar.' });
        if (pin && pin !== String(member.pin || '1234').trim()) {
          return jsonOut_({ ok: false, error: 'Verifikasi PIN anggota gagal.' });
        }

        // Validasi hari Kamis (bisa dilewati admin jika wajib_kamis = Tidak)
        if (String(settings.wajib_kamis || 'Ya').toLowerCase() !== 'tidak') {
          validateThursday_(tanggal);
        }

        const venueLat = Number(settings.latitude);
        const venueLng = Number(settings.longitude);
        const maxRadius = Number(settings.radius_max_m || 50);

        let jarak = '';
        let koordinat = '';
        if (!isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0) {
          koordinat = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
          if (!isNaN(venueLat) && !isNaN(venueLng)) {
            jarak = Math.round(calcDistanceMeters_(lat, lng, venueLat, venueLng));
          }
        }

        // Untuk status Hadir wajib berada dalam radius maksimal (default 50 m)
        if (status === 'Hadir') {
          if (jarak === '' || isNaN(jarak)) {
            return jsonOut_({ ok: false, error: 'Koordinat GPS wajib dikirim untuk absen Hadir.' });
          }
          if (jarak > maxRadius) {
            return jsonOut_({
              ok: false,
              error: `Jarak Anda ${jarak} m dari lokasi latihan (batas maksimal ${maxRadius} m).`,
            });
          }
          if (!selfieDataUrl || !selfieDataUrl.startsWith('data:image/')) {
            return jsonOut_({ ok: false, error: 'Foto selfie wajib diambil untuk absen Hadir.' });
          }
        }

        const tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
        const waktuAbsen = Utilities.formatDate(new Date(), tz, 'HH:mm:ss');

        let selfieUrl = '';
        if (selfieDataUrl && selfieDataUrl.startsWith('data:image/')) {
          selfieUrl = saveSelfieToDrive_(selfieDataUrl, tanggal, member.nama, waktuAbsen, settings.drive_folder_id);
        }

        const sh = getOrCreateSheet_(ss, SHEETS.ABSENSI);
        ensureHeader_(sh, HEADERS.ABSENSI);

        // Upsert baris berdasarkan (tanggal, nama)
        const newRow = [
          tanggal,
          member.nama,
          status,
          keterangan,
          waktuAbsen,
          jarak,
          koordinat,
          selfieUrl,
          selfieUrl ? 'Selfie+GPS' : 'GPS/Mandiri',
        ];
        const existingRow = findAbsensiRow_(sh, tanggal, member.nama);
        if (existingRow > 0) {
          sh.getRange(existingRow, 1, 1, HEADERS.ABSENSI.length).setValues([newRow]);
        } else {
          sh.appendRow(newRow);
        }

        const history = readAbsensi_(ss).filter((r) => r.nama.toLowerCase() === member.nama.toLowerCase());
        return jsonOut_({
          ok: true,
          message: `Absensi ${status} tersimpan (${waktuAbsen} WIB${jarak !== '' ? ', jarak ' + jarak + ' m' : ''}).`,
          record: {
            tanggal,
            nama: member.nama,
            status,
            keterangan,
            waktu: waktuAbsen,
            jarak,
            koordinat,
            selfie: selfieUrl,
            metode: newRow[8],
          },
          history,
        });
      }

      case 'saveSettings': {
        const s = body.geo || {};
        const sh = getOrCreateSheet_(ss, SHEETS.PENGATURAN);
        ensureHeader_(sh, HEADERS.PENGATURAN);
        const rows = [
          ['nama_lokasi', String(s.namaLokasi || 'Lapangan Utama Sekolah').trim(), 'Nama titik lokasi latihan rutin Kamis'],
          ['latitude', Number(s.latitude || 0), 'Koordinat Latitude lokasi latihan'],
          ['longitude', Number(s.longitude || 0), 'Koordinat Longitude lokasi latihan'],
          ['radius_max_m', Number(s.radiusMax || 50), 'Batas jarak maksimal absen Hadir (meter) dari titik lokasi'],
          ['pin_admin', String(s.pinAdmin || settings.pin_admin || '123456').trim(), 'PIN login Pelatih / Admin'],
          ['drive_folder_id', String(s.driveFolderId || settings.drive_folder_id || '').trim(), 'Opsional: ID folder Drive untuk foto selfie'],
          ['wajib_kamis', s.wajibKamis === false ? 'Tidak' : 'Ya', 'Ya = wajib hari Kamis; Tidak = izinkan di luar Kamis untuk testing'],
        ];
        if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 3).clearContent();
        sh.getRange(2, 1, rows.length, 3).setValues(rows);
        return jsonOut_({
          ok: true,
          message: 'Pengaturan geofencing & login tersimpan.',
          geo: publicGeo_(readSettings_(ss)),
        });
      }

      case 'saveProgram': {
        const p = body.data || {};
        validateThursday_(p.tanggal);
        const sh = getOrCreateSheet_(ss, SHEETS.PROGRAM);
        ensureHeader_(sh, HEADERS.PROGRAM);
        const rowValues = [
          normalizeDateStr_(p.tanggal),
          String(p.jam || DEFAULT_JAM).trim() || DEFAULT_JAM,
          String(p.fokus || '').trim(),
          String(p.detail || '').trim(),
          String(p.target || '').trim(),
          String(p.pelatih || '').trim(),
          String(p.catatan || '').trim(),
        ];
        const originalDate = p.originalTanggal ? normalizeDateStr_(p.originalTanggal) : rowValues[0];
        const existingRow = findProgramRow_(sh, originalDate);
        if (existingRow > 0) sh.getRange(existingRow, 1, 1, HEADERS.PROGRAM.length).setValues([rowValues]);
        else sh.appendRow(rowValues);
        return jsonOut_({ ok: true, message: 'Program latihan tersimpan.', program: readProgram_(ss) });
      }

      case 'deleteProgram': {
        const tanggal = normalizeDateStr_(body.tanggal);
        const sh = ss.getSheetByName(SHEETS.PROGRAM);
        if (sh) {
          const row = findProgramRow_(sh, tanggal);
          if (row > 0) sh.deleteRow(row);
        }
        return jsonOut_({ ok: true, message: 'Program latihan dihapus.', program: readProgram_(ss) });
      }

      case 'saveAbsensiBatch': {
        const tanggal = normalizeDateStr_(body.tanggal);
        if (String(settings.wajib_kamis || 'Ya').toLowerCase() !== 'tidak') {
          validateThursday_(tanggal);
        }
        const records = Array.isArray(body.records) ? body.records : [];
        const sh = getOrCreateSheet_(ss, SHEETS.ABSENSI);
        ensureHeader_(sh, HEADERS.ABSENSI);

        // Simpan ulang dengan mempertahankan bukti selfie/GPS jika record lama sudah punya
        const lastRow = sh.getLastRow();
        const keptRows = [];
        const existingMeta = {};
        if (lastRow > 1) {
          const existing = sh.getRange(2, 1, lastRow - 1, HEADERS.ABSENSI.length).getValues();
          for (let i = 0; i < existing.length; i++) {
            const d = normalizeDateStr_(existing[i][0]);
            const nm = String(existing[i][1] || '').trim();
            if (!d || !nm) continue;
            if (d === tanggal) {
              existingMeta[nm] = existing[i];
            } else {
              keptRows.push([
                d, nm, String(existing[i][2] || '').trim(), String(existing[i][3] || '').trim(),
                String(existing[i][4] || '').trim(), existing[i][5] === '' ? '' : Number(existing[i][5]),
                String(existing[i][6] || '').trim(), String(existing[i][7] || '').trim(),
                String(existing[i][8] || '').trim(),
              ]);
            }
          }
        }

        const newRows = records
          .filter((r) => r && r.nama && VALID_STATUS.indexOf(r.status) !== -1)
          .map((r) => {
            const prev = existingMeta[String(r.nama).trim()] || [];
            return [
              tanggal,
              String(r.nama).trim(),
              String(r.status).trim(),
              String(r.keterangan || '').trim(),
              r.waktu !== undefined ? String(r.waktu || '') : String(prev[4] || ''),
              r.jarak !== undefined && r.jarak !== '' ? Number(r.jarak) : (prev[5] !== undefined ? prev[5] : ''),
              r.koordinat !== undefined ? String(r.koordinat || '') : String(prev[6] || ''),
              r.selfie !== undefined ? String(r.selfie || '') : String(prev[7] || ''),
              r.metode !== undefined ? String(r.metode || 'Manual Admin') : String(prev[8] || 'Manual Admin'),
            ];
          });

        const merged = keptRows.concat(newRows);
        merged.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1].localeCompare(b[1])));

        if (lastRow > 1) sh.getRange(2, 1, lastRow - 1, HEADERS.ABSENSI.length).clearContent();
        if (merged.length > 0) sh.getRange(2, 1, merged.length, HEADERS.ABSENSI.length).setValues(merged);

        return jsonOut_({
          ok: true,
          message: `Absensi ${tanggal} tersimpan (${newRows.length} anggota).`,
          absensi: readAbsensi_(ss),
          rekap: computeRekapSummary_(ss),
        });
      }

      case 'saveAnggota': {
        const list = Array.isArray(body.anggota) ? body.anggota : [];
        const sh = getOrCreateSheet_(ss, SHEETS.ANGGOTA);
        ensureHeader_(sh, HEADERS.ANGGOTA);
        if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 4).clearContent();
        const rows = list
          .filter((a) => a && String(a.nama || '').trim())
          .map((a) => [
            String(a.nama).trim(),
            String(a.kelas || '').trim(),
            String(a.pin || '1234').trim(),
            String(a.role || 'Anggota').trim(),
          ]);
        if (rows.length > 0) sh.getRange(2, 1, rows.length, 4).setValues(rows);
        return jsonOut_({ ok: true, message: 'Daftar anggota tersimpan.', anggota: readAnggota_(ss) });
      }

      case 'syncAll': {
        setupSpreadsheet();
        const anggota = Array.isArray(body.anggota) ? body.anggota : [];
        const program = Array.isArray(body.program) ? body.program : [];
        const absensi = Array.isArray(body.absensi) ? body.absensi : [];

        const shA = ss.getSheetByName(SHEETS.ANGGOTA);
        if (shA.getLastRow() > 1) shA.getRange(2, 1, shA.getLastRow() - 1, 4).clearContent();
        if (anggota.length > 0) {
          shA.getRange(2, 1, anggota.length, 4).setValues(
            anggota.map((x) => [String(x.nama || '').trim(), String(x.kelas || '').trim(), String(x.pin || '1234').trim(), String(x.role || 'Anggota')])
          );
        }

        const shP = ss.getSheetByName(SHEETS.PROGRAM);
        if (shP.getLastRow() > 1) shP.getRange(2, 1, shP.getLastRow() - 1, HEADERS.PROGRAM.length).clearContent();
        if (program.length > 0) {
          shP.getRange(2, 1, program.length, HEADERS.PROGRAM.length).setValues(
            program.map((p) => [
              normalizeDateStr_(p.tanggal), String(p.jam || DEFAULT_JAM), String(p.fokus || ''),
              String(p.detail || ''), String(p.target || ''), String(p.pelatih || ''), String(p.catatan || ''),
            ])
          );
        }

        const shAbs = ss.getSheetByName(SHEETS.ABSENSI);
        if (shAbs.getLastRow() > 1) shAbs.getRange(2, 1, shAbs.getLastRow() - 1, HEADERS.ABSENSI.length).clearContent();
        if (absensi.length > 0) {
          shAbs.getRange(2, 1, absensi.length, HEADERS.ABSENSI.length).setValues(
            absensi.map((r) => [
              normalizeDateStr_(r.tanggal), String(r.nama || ''), String(r.status || 'Hadir'), String(r.keterangan || ''),
              String(r.waktu || ''), r.jarak === '' || r.jarak === undefined ? '' : Number(r.jarak),
              String(r.koordinat || ''), String(r.selfie || ''), String(r.metode || 'Manual Admin'),
            ])
          );
        }

        buildRekapSheet();
        return jsonOut_({ ok: true, message: 'Seluruh data berhasil dikirim ke Google Sheets.', spreadsheetUrl: ss.getUrl() });
      }

      default:
        return jsonOut_({ ok: false, error: 'Action POST tidak dikenal: ' + action });
    }
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

/* ==================== HELPER FUNCTIONS ==================== */

function getOrCreateSheet_(ss, name) {
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  return sh;
}

function styleHeader_(sh, headers, bgColor) {
  sh.getRange(1, 1, 1, headers.length)
    .setValues([headers])
    .setBackground(bgColor)
    .setFontColor('#ffffff')
    .setFontWeight('bold')
    .setVerticalAlignment('middle');
  sh.setRowHeight(1, 30);
}

function ensureHeader_(sh, headers) {
  if (sh.getLastRow() === 0) styleHeader_(sh, headers, '#0f766e');
  else if (sh.getLastColumn() < headers.length) styleHeader_(sh, headers, '#0f766e');
}

function normalizeDateStr_(val) {
  if (!val) return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, Session.getScriptTimeZone() || 'Asia/Jakarta', 'yyyy-MM-dd');
  }
  const s = String(val).trim();
  const match = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : s;
}

function validateThursday_(dateStr) {
  const norm = normalizeDateStr_(dateStr);
  const parts = norm.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) throw new Error('Format tanggal tidak valid (YYYY-MM-DD).');
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  if (d.getUTCDay() !== 4) {
    throw new Error(`Tanggal ${norm} bukan hari Kamis. Jadwal rutin latihan adalah setiap hari Kamis.`);
  }
}

function calcDistanceMeters_(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function saveSelfieToDrive_(dataUrl, tanggal, nama, waktu, folderId) {
  const parts = dataUrl.split(',');
  if (parts.length < 2) return '';
  const mimeMatch = parts[0].match(/data:(image\/[a-zA-Z0-9+.-]+);base64/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const ext = mime.indexOf('png') !== -1 ? 'png' : 'jpg';
  const decoded = Utilities.base64Decode(parts[1]);
  const safeName = nama.replace(/[^a-zA-Z0-9]/g, '_');
  const safeTime = waktu.replace(/:/g, '');
  const blob = Utilities.newBlob(decoded, mime, `Selfie_${tanggal}_${safeName}_${safeTime}.${ext}`);

  let folder;
  if (folderId && String(folderId).trim()) {
    try {
      folder = DriveApp.getFolderById(String(folderId).trim());
    } catch (e) {
      folder = null;
    }
  }
  if (!folder) {
    const found = DriveApp.getFoldersByName(DEFAULT_SELFIE_FOLDER_NAME);
    folder = found.hasNext() ? found.next() : DriveApp.createFolder(DEFAULT_SELFIE_FOLDER_NAME);
  }
  const file = folder.createFile(blob);
  // Catatan privasi: file disimpan dengan izin default milik pemilik Drive.
  // Jika pelatih/anggota perlu membuka link dari browser lain, atur izin folder secara manual di Google Drive.
  return file.getUrl();
}

function findProgramRow_(sh, dateStr) {
  const lastRow = sh.getLastRow();
  if (lastRow <= 1) return -1;
  const dates = sh.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < dates.length; i++) {
    if (normalizeDateStr_(dates[i][0]) === dateStr) return i + 2;
  }
  return -1;
}

function findAbsensiRow_(sh, dateStr, nama) {
  const lastRow = sh.getLastRow();
  if (lastRow <= 1) return -1;
  const rows = sh.getRange(2, 1, lastRow - 1, 2).getValues();
  for (let i = 0; i < rows.length; i++) {
    if (normalizeDateStr_(rows[i][0]) === dateStr && String(rows[i][1] || '').trim().toLowerCase() === nama.toLowerCase()) {
      return i + 2;
    }
  }
  return -1;
}

function readSettings_(ss) {
  const defaults = {
    nama_lokasi: 'Lapangan Utama Sekolah',
    latitude: -6.200000,
    longitude: 106.816666,
    radius_max_m: 50,
    pin_admin: '123456',
    drive_folder_id: '',
    wajib_kamis: 'Ya',
  };
  const sh = ss.getSheetByName(SHEETS.PENGATURAN);
  if (!sh || sh.getLastRow() <= 1) return defaults;
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues();
  rows.forEach((r) => {
    const k = String(r[0] || '').trim();
    if (k) defaults[k] = r[1];
  });
  return defaults;
}

function publicGeo_(settings) {
  return {
    namaLokasi: String(settings.nama_lokasi || 'Lapangan Utama Sekolah'),
    latitude: Number(settings.latitude || -6.200000),
    longitude: Number(settings.longitude || 106.816666),
    radiusMax: Number(settings.radius_max_m || 50),
    wajibKamis: String(settings.wajib_kamis || 'Ya').toLowerCase() !== 'tidak',
  };
}

function readAnggota_(ss) {
  const sh = ss.getSheetByName(SHEETS.ANGGOTA);
  if (!sh || sh.getLastRow() <= 1) return [];
  const cols = Math.max(2, Math.min(4, sh.getLastColumn()));
  return sh.getRange(2, 1, sh.getLastRow() - 1, cols).getValues()
    .filter((r) => String(r[0] || '').trim() !== '')
    .map((r) => ({
      nama: String(r[0]).trim(),
      kelas: String(r[1] || '').trim(),
      pin: String(r[2] || '1234').trim(),
      role: String(r[3] || 'Anggota').trim(),
    }));
}

function readProgram_(ss) {
  const sh = ss.getSheetByName(SHEETS.PROGRAM);
  if (!sh || sh.getLastRow() <= 1) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 7).getValues()
    .filter((r) => r[0])
    .map((r) => ({
      tanggal: normalizeDateStr_(r[0]),
      jam: String(r[1] || DEFAULT_JAM).trim(),
      fokus: String(r[2] || '').trim(),
      detail: String(r[3] || '').trim(),
      target: String(r[4] || '').trim(),
      pelatih: String(r[5] || '').trim(),
      catatan: String(r[6] || '').trim(),
    }))
    .sort((a, b) => (a.tanggal < b.tanggal ? 1 : -1));
}

function readAbsensi_(ss) {
  const sh = ss.getSheetByName(SHEETS.ABSENSI);
  if (!sh || sh.getLastRow() <= 1) return [];
  const cols = Math.max(4, Math.min(HEADERS.ABSENSI.length, sh.getLastColumn()));
  return sh.getRange(2, 1, sh.getLastRow() - 1, cols).getValues()
    .filter((r) => r[0] && r[1])
    .map((r) => ({
      tanggal: normalizeDateStr_(r[0]),
      nama: String(r[1]).trim(),
      status: String(r[2] || '').trim(),
      keterangan: String(r[3] || '').trim(),
      waktu: String(r[4] || '').trim(),
      jarak: r[5] === '' || r[5] === undefined ? '' : Number(r[5]),
      koordinat: String(r[6] || '').trim(),
      selfie: String(r[7] || '').trim(),
      metode: String(r[8] || '').trim(),
    }));
}

function computeRekapSummary_(ss) {
  const anggota = readAnggota_(ss);
  const absensi = readAbsensi_(ss);
  const map = {};
  anggota.forEach((a) => {
    map[a.nama] = { nama: a.nama, kelas: a.kelas, hadir: 0, izin: 0, sakit: 0, alpha: 0, total: 0, persentase: 0 };
  });
  const sessions = {};
  absensi.forEach((r) => {
    sessions[r.tanggal] = true;
    if (!map[r.nama]) return;
    const st = r.status.toLowerCase();
    if (st === 'hadir' || st === 'izin' || st === 'sakit' || st === 'alpha') {
      map[r.nama][st]++;
      map[r.nama].total++;
    }
  });
  const perAnggota = Object.keys(map).map((k) => {
    const item = map[k];
    item.persentase = item.total > 0 ? Math.round((item.hadir / item.total) * 1000) / 10 : 0;
    return item;
  });
  return { totalSesiAbsensi: Object.keys(sessions).length, perAnggota };
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
