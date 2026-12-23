/**
 * ZentryX -> Google Sheets Webhook & Rekap Tagihan Otomatis
 * Tarif default: Rp 5.000 per pelanggan berstatus "GOL / Aktif"
 *
 * Cara pakai:
 * 1. Buka Google Sheet baru -> Extensions -> Apps Script.
 * 2. Paste seluruh kode ini ke Code.gs dan Save.
 * 3. Pilih fungsi `setupSheets` di toolbar atas -> klik Run (izinkan akses).
 * 4. Klik Deploy -> New deployment (atau Kelola deployment -> Edit -> Versi baru) -> Web app:
 *    - Execute as: Me (Saya)
 *    - Who has access: Anyone (Siapa saja)
 * 5. Salin Web App URL lalu simpan sebagai env var `GOOGLE_SHEETS_WEBHOOK_URL` di ZentryX / Vercel.
 */

const LOG_SHEET_NAME = "Log_Generate";
const REKAP_SHEET_NAME = "Rekap_Tagihan";
const STATUS_OPTIONS = ["Pending", "GOL / Aktif", "Batal / Reject", "Duplikat / Revisi"];

function detectFormulaSeparator_(sheet) {
  const testCell = sheet.getRange("Z1");
  testCell.setFormula("=IF(1=1,1,0)");
  SpreadsheetApp.flush();
  const val = testCell.getDisplayValue();
  testCell.clearContent();
  return val === "1" ? "," : ";";
}

function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. Setup Tab Log_Generate
  let logSheet = ss.getSheetByName(LOG_SHEET_NAME);
  if (!logSheet) {
    logSheet = ss.insertSheet(LOG_SHEET_NAME);
  }

  const sep = detectFormulaSeparator_(logSheet);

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
      .whenFormulaSatisfied(`=AND(F2<>""${sep} F2<>"-"${sep} COUNTIF($F$2:$F${sep} F2)>1)`)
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
    ["Total Form Ter-generate", `=IF($B$4="ALL"${sep} COUNTA(Log_Generate!C2:C)${sep} COUNTIF(Log_Generate!B2:B${sep} $B$4))`],
    ["Total GOL / Aktif (Wajib Bayar)", `=IF($B$4="ALL"${sep} COUNTIF(Log_Generate!L2:L${sep} "GOL / Aktif")${sep} COUNTIFS(Log_Generate!B2:B${sep} $B$4${sep} Log_Generate!L2:L${sep} "GOL / Aktif"))`],
    ["Total Pending", `=IF($B$4="ALL"${sep} COUNTIF(Log_Generate!L2:L${sep} "Pending")${sep} COUNTIFS(Log_Generate!B2:B${sep} $B$4${sep} Log_Generate!L2:L${sep} "Pending"))`],
    ["Total Batal / Reject", `=IF($B$4="ALL"${sep} COUNTIF(Log_Generate!L2:L${sep} "Batal / Reject")${sep} COUNTIFS(Log_Generate!B2:B${sep} $B$4${sep} Log_Generate!L2:L${sep} "Batal / Reject"))`],
    ["Total Duplikat / Revisi", `=IF($B$4="ALL"${sep} COUNTIF(Log_Generate!L2:L${sep} "Duplikat / Revisi")${sep} COUNTIFS(Log_Generate!B2:B${sep} $B$4${sep} Log_Generate!L2:L${sep} "Duplikat / Revisi"))`],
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
  rekapSheet.getRange("A16").setFormula(`=IFERROR(SORT(UNIQUE(FILTER(Log_Generate!K2:K${sep} Log_Generate!K2:K<>""${sep} Log_Generate!K2:K<>"-")))${sep} "")`);

  const tlFormulas = [];
  for (let r = 16; r <= 115; r++) {
    tlFormulas.push([
      `=IF(A${r}=""${sep}""${sep}IF($B$4="ALL"${sep}COUNTIF(Log_Generate!$K$2:$K${sep}A${r})${sep}COUNTIFS(Log_Generate!$B$2:$B${sep}$B$4${sep}Log_Generate!$K$2:$K${sep}A${r})))`,
      `=IF(A${r}=""${sep}""${sep}IF($B$4="ALL"${sep}COUNTIFS(Log_Generate!$K$2:$K${sep}A${r}${sep}Log_Generate!$L$2:$L${sep}"GOL / Aktif")${sep}COUNTIFS(Log_Generate!$B$2:$B${sep}$B$4${sep}Log_Generate!$K$2:$K${sep}A${r}${sep}Log_Generate!$L$2:$L${sep}"GOL / Aktif")))`,
      `=IF(A${r}=""${sep}""${sep}C${r}*$B$3)`,
    ]);
  }
  rekapSheet.getRange(16, 2, tlFormulas.length, 3).setFormulas(tlFormulas);
  rekapSheet.getRange("B16:C115").setNumberFormat("#,##0");
  rekapSheet.getRange("D16:D115").setNumberFormat('"Rp "#,##0');

  // Rekap per Sales (Kolom F-I, baris 15+)
  rekapSheet.getRange("F15:I15").setValues([["Nama Sales", "Total Generate", "GOL / Aktif", "Tagihan (Rp)"]])
    .setBackground("#1E293B").setFontColor("#FFFFFF").setFontWeight("bold");
  rekapSheet.getRange("F16").setFormula(`=IFERROR(SORT(UNIQUE(FILTER(Log_Generate!J2:J${sep} Log_Generate!J2:J<>""${sep} Log_Generate!J2:J<>"-")))${sep} "")`);

  const salesFormulas = [];
  for (let r = 16; r <= 215; r++) {
    salesFormulas.push([
      `=IF(F${r}=""${sep}""${sep}IF($B$4="ALL"${sep}COUNTIF(Log_Generate!$J$2:$J${sep}F${r})${sep}COUNTIFS(Log_Generate!$B$2:$B${sep}$B$4${sep}Log_Generate!$J$2:$J${sep}F${r})))`,
      `=IF(F${r}=""${sep}""${sep}IF($B$4="ALL"${sep}COUNTIFS(Log_Generate!$J$2:$J${sep}F${r}${sep}Log_Generate!$L$2:$L${sep}"GOL / Aktif")${sep}COUNTIFS(Log_Generate!$B$2:$B${sep}$B$4${sep}Log_Generate!$J$2:$J${sep}F${r}${sep}Log_Generate!$L$2:$L${sep}"GOL / Aktif")))`,
      `=IF(F${r}=""${sep}""${sep}H${r}*$B$3)`,
    ]);
  }
  rekapSheet.getRange(16, 7, salesFormulas.length, 3).setFormulas(salesFormulas);
  rekapSheet.getRange("G16:H215").setNumberFormat("#,##0");
  rekapSheet.getRange("I16:I215").setNumberFormat('"Rp "#,##0');

  const rekapWidths = [230, 140, 110, 140, 30, 210, 120, 110, 140];
  rekapWidths.forEach((w, idx) => rekapSheet.setColumnWidth(idx + 1, w));
}

function buildSheetRow_(item) {
  return [
    item.waktuGenerate || "-",
    item.bulan || "-",
    item.namaLengkap || "-",
    item.username || "-",
    item.service || "-",
    item.nik || "-",
    item.tanggalLahir || "-",
    item.alamat || "-",
    item.noHp || "-",
    item.namaSales || "-",
    item.namaTl || "-",
    item.status || "Pending",
    item.submissionId || "-",
    "",
  ];
}

function appendRowsWithFormat_(logSheet, rowObjects) {
  if (!rowObjects || rowObjects.length === 0) {
    return { added: 0, skipped: 0 };
  }

  // Ambil daftar Submission ID yang sudah ada di kolom M agar sinkronisasi ulang tidak duplikat
  const lastRow = logSheet.getLastRow();
  const existingIds = {};
  if (lastRow >= 2) {
    const idValues = logSheet.getRange(2, 13, lastRow - 1, 1).getValues();
    for (let i = 0; i < idValues.length; i++) {
      const idStr = String(idValues[i][0] || "").trim();
      if (idStr && idStr !== "-") {
        existingIds[idStr] = true;
      }
    }
  }

  const valuesToInsert = [];
  let skipped = 0;
  for (let i = 0; i < rowObjects.length; i++) {
    const item = rowObjects[i];
    const subId = String(item.submissionId || "").trim();
    if (subId && subId !== "-" && existingIds[subId]) {
      skipped++;
      continue;
    }
    if (subId && subId !== "-") {
      existingIds[subId] = true;
    }
    valuesToInsert.push(buildSheetRow_(item));
  }

  if (valuesToInsert.length === 0) {
    return { added: 0, skipped: skipped };
  }

  const startRow = Math.max(lastRow + 1, 2);
  const numRows = valuesToInsert.length;

  // Set format sel teks sebelum menulis agar angka panjang (NIK / No HP) tetap aman
  logSheet.getRange(startRow, 1, numRows, 2).setNumberFormat("@");
  logSheet.getRange(startRow, 6, numRows, 2).setNumberFormat("@");
  logSheet.getRange(startRow, 9, numRows, 1).setNumberFormat("@");

  logSheet.getRange(startRow, 1, numRows, 14).setValues(valuesToInsert);

  const statusRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(STATUS_OPTIONS, true)
    .setAllowInvalid(false)
    .build();
  logSheet.getRange(startRow, 12, numRows, 1).setDataValidation(statusRule);

  return { added: numRows, skipped: skipped };
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(8000);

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

    if (data.action === "bulkSync" && Array.isArray(data.rows)) {
      const result = appendRowsWithFormat_(logSheet, data.rows);
      return ContentService.createTextOutput(
        JSON.stringify({ ok: true, added: result.added, skipped: result.skipped })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    const singleResult = appendRowsWithFormat_(logSheet, [data]);
    return ContentService.createTextOutput(
      JSON.stringify({ ok: true, added: singleResult.added, skipped: singleResult.skipped })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return ContentService.createTextOutput(
    JSON.stringify({
      ok: true,
      service: "ZentryX Google Sheets Sync",
      supportsBulk: true,
      version: 2,
    })
  ).setMimeType(ContentService.MimeType.JSON);
}
