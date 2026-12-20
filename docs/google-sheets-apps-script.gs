/**
 * ZentryX -> Google Sheets Webhook & Rekap Tagihan Otomatis
 * Tarif default: Rp 5.000 per pelanggan berstatus "GOL / Aktif"
 *
 * Cara pakai:
 * 1. Buka Google Sheet baru -> Extensions -> Apps Script.
 * 2. Paste seluruh kode ini ke Code.gs dan Save.
 * 3. Pilih fungsi `setupSheets` di toolbar atas -> klik Run (izinkan akses).
 * 4. Klik Deploy -> New deployment -> Web app:
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. Salin Web App URL lalu simpan sebagai env var `GOOGLE_SHEETS_WEBHOOK_URL` di ZentryX / Vercel.
 */

const LOG_SHEET_NAME = "Log_Generate";
const REKAP_SHEET_NAME = "Rekap_Tagihan";
const STATUS_OPTIONS = ["Pending", "GOL / Aktif", "Batal / Reject", "Duplikat / Revisi"];

function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. Setup Tab Log_Generate
  let logSheet = ss.getSheetByName(LOG_SHEET_NAME);
  if (!logSheet) {
    logSheet = ss.insertSheet(LOG_SHEET_NAME);
  }

  const headers = [
    "Waktu Generate",
    "Bulan",
    "Nama Lengkap",
    "Username",
    "Service",
    "NIK",
    "Tanggal Lahir",
    "Alamat",
    "No HP (62)",
    "Nama Sales",
    "Nama TL",
    "Status",
    "Submission ID",
    "Catatan",
  ];

  logSheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  logSheet.getRange(1, 1, 1, headers.length)
    .setBackground("#0F172A")
    .setFontColor("#FFFFFF")
    .setFontWeight("bold")
    .setHorizontalAlignment("center");
  logSheet.setFrozenRows(1);

  // Format kolom teks agar NIK, No HP, dan Waktu Generate tidak berubah menjadi notasi ilmiah
  logSheet.getRange("A2:B").setNumberFormat("@");
  logSheet.getRange("F2:G").setNumberFormat("@");
  logSheet.getRange("I2:I").setNumberFormat("@");

  // Dropdown Status di kolom L
  const statusRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(STATUS_OPTIONS, true)
    .setAllowInvalid(false)
    .build();
  logSheet.getRange("L2:L1000").setDataValidation(statusRule);

  // Conditional Formatting untuk Status & Deteksi NIK Ganda
  const rules = [
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo("GOL / Aktif")
      .setBackground("#DCFCE7")
      .setFontColor("#166534")
      .setRanges([logSheet.getRange("L2:L")])
      .build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo("Pending")
      .setBackground("#FEF9C3")
      .setFontColor("#854D0E")
      .setRanges([logSheet.getRange("L2:L")])
      .build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo("Batal / Reject")
      .setBackground("#FEE2E2")
      .setFontColor("#991B1B")
      .setRanges([logSheet.getRange("L2:L")])
      .build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo("Duplikat / Revisi")
      .setBackground("#E2E8F0")
      .setFontColor("#334155")
      .setRanges([logSheet.getRange("L2:L")])
      .build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenFormulaSatisfied('=AND(F2<>"", F2<>"-", COUNTIF($F$2:$F, F2)>1)')
      .setBackground("#FEF3C7")
      .setFontColor("#92400E")
      .setRanges([logSheet.getRange("F2:F")])
      .build(),
  ];
  logSheet.setConditionalFormatRules(rules);

  const colWidths = [135, 80, 190, 150, 140, 150, 105, 280, 130, 160, 170, 140, 220, 180];
  colWidths.forEach((w, idx) => logSheet.setColumnWidth(idx + 1, w));

  // 2. Setup Tab Rekap_Tagihan
  let rekapSheet = ss.getSheetByName(REKAP_SHEET_NAME);
  if (!rekapSheet) {
    rekapSheet = ss.insertSheet(REKAP_SHEET_NAME);
  }
  rekapSheet.clear();

  rekapSheet.getRange("A1:I1").merge();
  rekapSheet.getRange("A1").setValue("REKAP TAGIHAN ZENTRYX (PER PELANGGAN GOL / AKTIF)")
    .setFontSize(13)
    .setFontWeight("bold")
    .setBackground("#0F172A")
    .setFontColor("#FFFFFF")
    .setHorizontalAlignment("left");
  rekapSheet.setRowHeight(1, 34);

  // Pengaturan tarif & filter bulan
  rekapSheet.getRange("A3").setValue("Tarif per GOL / Aktif (Rp)").setFontWeight("bold");
  rekapSheet.getRange("B3").setValue(5000).setNumberFormat('"Rp "#,##0').setFontWeight("bold").setBackground("#F1F5F9");

  rekapSheet.getRange("A4").setValue("Filter Bulan (ALL / YYYY-MM)").setFontWeight("bold");
  rekapSheet.getRange("B4").setValue("ALL").setNumberFormat("@").setFontWeight("bold").setBackground("#F1F5F9");

  // Ringkasan Total
  rekapSheet.getRange("A6:B6").merge().setValue("RINGKASAN TAGIHAN")
    .setBackground("#1E293B").setFontColor("#FFFFFF").setFontWeight("bold");

  const summaryRows = [
    ["Total Form Ter-generate", '=IF($B$4="ALL", COUNTA(Log_Generate!C2:C), COUNTIF(Log_Generate!B2:B, $B$4))'],
    ["Total GOL / Aktif (Wajib Bayar)", '=IF($B$4="ALL", COUNTIF(Log_Generate!L2:L, "GOL / Aktif"), COUNTIFS(Log_Generate!B2:B, $B$4, Log_Generate!L2:L, "GOL / Aktif"))'],
    ["Total Pending", '=IF($B$4="ALL", COUNTIF(Log_Generate!L2:L, "Pending"), COUNTIFS(Log_Generate!B2:B, $B$4, Log_Generate!L2:L, "Pending"))'],
    ["Total Batal / Reject", '=IF($B$4="ALL", COUNTIF(Log_Generate!L2:L, "Batal / Reject"), COUNTIFS(Log_Generate!B2:B, $B$4, Log_Generate!L2:L, "Batal / Reject"))'],
    ["Total Duplikat / Revisi", '=IF($B$4="ALL", COUNTIF(Log_Generate!L2:L, "Duplikat / Revisi"), COUNTIFS(Log_Generate!B2:B, $B$4, Log_Generate!L2:L, "Duplikat / Revisi"))'],
    ["TOTAL TAGIHAN (Rp)", "=B8*B3"],
  ];

  summaryRows.forEach((row, i) => {
    const r = 7 + i;
    rekapSheet.getRange(r, 1).setValue(row[0]);
    rekapSheet.getRange(r, 2).setFormula(row[1]);
  });

  rekapSheet.getRange("B7:B11").setNumberFormat("#,##0");
  rekapSheet.getRange("A12:B12").setBackground("#DCFCE7").setFontColor("#166534").setFontWeight("bold").setFontSize(11);
  rekapSheet.getRange("B12").setNumberFormat('"Rp "#,##0');

  // Rekap per Team Leader (Kolom A-D, baris 15+)
  rekapSheet.getRange("A15:D15").setValues([["Nama Team Leader (TL)", "Total Generate", "GOL / Aktif", "Tagihan (Rp)"]])
    .setBackground("#1E293B").setFontColor("#FFFFFF").setFontWeight("bold");
  rekapSheet.getRange("A16").setFormula('=IFERROR(SORT(UNIQUE(FILTER(Log_Generate!K2:K, Log_Generate!K2:K<>"", Log_Generate!K2:K<>"-"))), "")');

  for (let r = 16; r <= 115; r++) {
    rekapSheet.getRange(r, 2).setFormula(`=IF(A${r}="","",IF($B$4="ALL",COUNTIF(Log_Generate!$K$2:$K,A${r}),COUNTIFS(Log_Generate!$B$2:$B,$B$4,Log_Generate!$K$2:$K,A${r})))`);
    rekapSheet.getRange(r, 3).setFormula(`=IF(A${r}="","",IF($B$4="ALL",COUNTIFS(Log_Generate!$K$2:$K,A${r},Log_Generate!$L$2:$L,"GOL / Aktif"),COUNTIFS(Log_Generate!$B$2:$B,$B$4,Log_Generate!$K$2:$K,A${r},Log_Generate!$L$2:$L,"GOL / Aktif")))`);
    rekapSheet.getRange(r, 4).setFormula(`=IF(A${r}="","",C${r}*$B$3)`);
  }
  rekapSheet.getRange("B16:C115").setNumberFormat("#,##0");
  rekapSheet.getRange("D16:D115").setNumberFormat('"Rp "#,##0');

  // Rekap per Sales (Kolom F-I, baris 15+)
  rekapSheet.getRange("F15:I15").setValues([["Nama Sales", "Total Generate", "GOL / Aktif", "Tagihan (Rp)"]])
    .setBackground("#1E293B").setFontColor("#FFFFFF").setFontWeight("bold");
  rekapSheet.getRange("F16").setFormula('=IFERROR(SORT(UNIQUE(FILTER(Log_Generate!J2:J, Log_Generate!J2:J<>"", Log_Generate!J2:J<>"-"))), "")');

  for (let r = 16; r <= 215; r++) {
    rekapSheet.getRange(r, 7).setFormula(`=IF(F${r}="","",IF($B$4="ALL",COUNTIF(Log_Generate!$J$2:$J,F${r}),COUNTIFS(Log_Generate!$B$2:$B,$B$4,Log_Generate!$J$2:$J,F${r})))`);
    rekapSheet.getRange(r, 8).setFormula(`=IF(F${r}="","",IF($B$4="ALL",COUNTIFS(Log_Generate!$J$2:$J,F${r},Log_Generate!$L$2:$L,"GOL / Aktif"),COUNTIFS(Log_Generate!$B$2:$B,$B$4,Log_Generate!$J$2:$J,F${r},Log_Generate!$L$2:$L,"GOL / Aktif")))`);
    rekapSheet.getRange(r, 9).setFormula(`=IF(F${r}="","",H${r}*$B$3)`);
  }
  rekapSheet.getRange("G16:H215").setNumberFormat("#,##0");
  rekapSheet.getRange("I16:I215").setNumberFormat('"Rp "#,##0');

  const rekapWidths = [230, 140, 110, 140, 30, 210, 120, 110, 140];
  rekapWidths.forEach((w, idx) => rekapSheet.setColumnWidth(idx + 1, w));
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(5000);

    const raw = e && e.postData && e.postData.contents ? e.postData.contents : "{}";
    const data = JSON.parse(raw);

    // Opsional: validasi secret jika Script Property WEBHOOK_SECRET diisi
    const expectedSecret = PropertiesService.getScriptProperties().getProperty("WEBHOOK_SECRET");
    if (expectedSecret && data.secret !== expectedSecret) {
      return ContentService.createTextOutput(JSON.stringify({ ok: false, error: "Forbidden" }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let logSheet = ss.getSheetByName(LOG_SHEET_NAME);
    if (!logSheet) {
      setupSheets();
      logSheet = ss.getSheetByName(LOG_SHEET_NAME);
    }

    const nextRow = Math.max(logSheet.getLastRow() + 1, 2);
    const values = [[
      data.waktuGenerate || "-",
      data.bulan || "-",
      data.namaLengkap || "-",
      data.username || "-",
      data.service || "-",
      data.nik || "-",
      data.tanggalLahir || "-",
      data.alamat || "-",
      data.noHp || "-",
      data.namaSales || "-",
      data.namaTl || "-",
      data.status || "Pending",
      data.submissionId || "-",
      "",
    ]];

    const targetRange = logSheet.getRange(nextRow, 1, 1, values[0].length);
    // Pastikan format sel teks sebelum menulis agar angka panjang (NIK / No HP) aman
    logSheet.getRange(nextRow, 1, 1, 2).setNumberFormat("@");
    logSheet.getRange(nextRow, 6, 1, 2).setNumberFormat("@");
    logSheet.getRange(nextRow, 9, 1, 1).setNumberFormat("@");
    targetRange.setValues(values);

    const statusRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(STATUS_OPTIONS, true)
      .setAllowInvalid(false)
      .build();
    logSheet.getRange(nextRow, 12).setDataValidation(statusRule);

    return ContentService.createTextOutput(JSON.stringify({ ok: true, row: nextRow }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, service: "ZentryX Google Sheets Sync" }))
    .setMimeType(ContentService.MimeType.JSON);
}
