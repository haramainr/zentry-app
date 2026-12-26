import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from 'pdf-lib';
import fs from 'fs';
import path from 'path';

const sanitizePdfText = (val: string): string =>
  val
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[^\x20-\x7E\n]/g, ' ');

const drawCombDigits = (
  page: PDFPage,
  digits: string,
  startX: number,
  y: number,
  stepX: number,
  font: PDFFont,
  size: number
) => {
  for (let i = 0; i < digits.length; i++) {
    const ch = digits[i];
    const chWidth = font.widthOfTextAtSize(ch, size);
    const cellCenterX = startX + i * stepX + stepX / 2;
    page.drawText(ch, {
      x: cellCenterX - chWidth / 2,
      y,
      size,
      font,
      color: rgb(0.05, 0.05, 0.05),
    });
  }
};

const drawCheckmarkInBox = (
  page: PDFPage,
  box: { x0: number; y0: number; x1: number; y1: number }
) => {
  // Pure vector checkmark (no OS/PDFJS font substitution differences across devices).
  // Coordinates are in a normalized 16x16 top-left SVG space, centered cleanly in the box.
  const svgCheckPath =
    'M 2.4 8.6 C 2.0 8.2 2.0 7.6 2.5 7.2 C 2.9 6.8 3.6 6.9 4.0 7.3 L 6.3 10.1 L 12.1 3.3 C 12.5 2.8 13.2 2.8 13.6 3.2 C 14.0 3.6 14.0 4.2 13.6 4.7 L 7.1 12.7 C 6.7 13.2 5.9 13.2 5.5 12.7 Z';
  const targetSize = Math.min(box.x1 - box.x0, box.y1 - box.y0) * 0.78;
  const scale = targetSize / 16;
  const cx = (box.x0 + box.x1) / 2;
  const cy = (box.y0 + box.y1) / 2;

  page.drawSvgPath(svgCheckPath, {
    x: cx - targetSize / 2,
    y: cy + targetSize / 2,
    scale,
    color: rgb(0, 0, 0),
  });
};

const formatRfsDate = (raw: string): string => {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [yyyy, mm, dd] = trimmed.split('-');
    return `${dd}-${mm}-${yyyy}`;
  }
  return trimmed;
};

const extractSpeedInfo = (
  paketSpec: string,
  paketLayanan: string
): { value: string; unit: 'Mbps' | 'Gbps' } => {
  const combined = `${paketSpec} ${paketLayanan}`;
  const match = combined.match(/(\d+(?:[.,]\d+)?)\s*(Gbps|Mbps)/i);
  if (!match) {
    return { value: '', unit: 'Mbps' };
  }
  return {
    value: match[1],
    unit: match[2].toLowerCase() === 'gbps' ? 'Gbps' : 'Mbps',
  };
};

const wrapTextLines = (
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number
): string[] => {
  const paragraphs = text
    .split(/\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
};

export async function renderJmsPdf(
  data: Record<string, any>,
  leaderFullName: string,
  leaderSignatureBase64: string | null
): Promise<Uint8Array> {
  const jmsPath = path.join(process.cwd(), 'public', 'templates', 'JMS_Form.pdf');
  if (!fs.existsSync(jmsPath)) {
    throw new Error('Template JMS_Form.pdf tidak ditemukan');
  }

  const templateBytes = fs.readFileSync(jmsPath);
  const pdfDoc = await PDFDocument.load(templateBytes);
  const helvetica = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const helveticaRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const page = pdfDoc.getPages()[0];
  const black = rgb(0, 0, 0);

  // --- 1. INFORMASI PERUSAHAAN (FIXED - PT. CYBERINDO ADITAMA) ---
  page.drawText('PT. CYBERINDO ADITAMA', { x: 139, y: 705.2, size: 6.7, font: helvetica, color: black });
  page.drawText('ISP', { x: 139, y: 679.3, size: 6.7, font: helvetica, color: black });
  page.drawText('CYBER 2 TOWER 33rd FLOOR', { x: 139, y: 654.8, size: 6.4, font: helvetica, color: black });
  page.drawText('JL. HR RASUNA SAID X5 NO.13, JAKARTA SELATAN', { x: 139, y: 645.4, size: 6.4, font: helvetica, color: black });

  // Template grid for Company Info right section has 14 boxes (x: 351.43..550.92),
  // whereas Indonesian NPWP requires 15 boxes. Rebuild this sub-grid cleanly into 15 equal boxes
  // so every digit aligns 1-per-box without cramming or overflowing.
  const gridLeft = 351.43;
  const gridRight = 550.92;
  const gridWidth = gridRight - gridLeft;
  const boxStep15 = gridWidth / 15;
  const pureBlack = rgb(0, 0, 0);

  page.drawRectangle({ x: 352.0, y: 664.2, width: 198.9, height: 51.0, color: rgb(1, 1, 1) });
  page.drawRectangle({ x: 352.0, y: 651.4, width: 86.5, height: 13.0, color: rgb(1, 1, 1) });

  for (const rowY of [701.14, 688.3, 676.18, 664.06]) {
    page.drawRectangle({ x: gridLeft, y: rowY, width: gridWidth, height: 0.84, color: pureBlack });
  }
  page.drawRectangle({ x: gridLeft, y: 651.46, width: 6 * boxStep15 + 0.84, height: 0.84, color: pureBlack });

  for (let i = 0; i <= 14; i++) {
    const lineX = gridLeft + i * boxStep15;
    if (i <= 6) {
      page.drawRectangle({ x: lineX, y: 651.46, width: 0.84, height: 63.84, color: pureBlack });
    } else {
      page.drawRectangle({ x: lineX, y: 664.06, width: 0.84, height: 51.24, color: pureBlack });
    }
  }

  drawCombDigits(page, '017398686073000', gridLeft + 0.42, 705.8, boxStep15, helvetica, 6.8);
  drawCombDigits(page, '02129964900', gridLeft + 0.42, 679.8, boxStep15, helvetica, 6.8);
  drawCombDigits(page, '12950', gridLeft + 0.42, 655.2, boxStep15, helvetica, 6.8);

  const combStep = 14.28;

  // --- 2. PENANGGUNG JAWAB PERUSAHAAN (FIXED) ---
  page.drawText('DEDY ISKANDAR HANDOKO', { x: 139, y: 615.2, size: 6.7, font: helvetica, color: black });
  drawCheckmarkInBox(page, { x0: 209.42, y0: 593.14, x1: 222.89, y1: 604.42 });
  page.drawText('CHIEF BROADBAND OFFICER', { x: 139, y: 582.3, size: 6.7, font: helvetica, color: black });
  drawCombDigits(page, '29964900', 138.02, 569.2, combStep, helvetica, 7);

  // --- 3. PENANGGUNG JAWAB KEUANGAN (FIXED) ---
  page.drawText('SUI HAN', { x: 139, y: 544.1, size: 6.7, font: helvetica, color: black });
  page.drawText('MANAGER', { x: 353, y: 544.1, size: 6.7, font: helvetica, color: black });
  page.drawText('FINANCE & ACCOUNTING', { x: 139, y: 527.6, size: 6.7, font: helvetica, color: black });
  drawCombDigits(page, '29964900', 138.02, 512.8, combStep, helvetica, 7);

  // --- 4. PENANGGUNG JAWAB TEKNIS (FIXED) ---
  page.drawText('YOSY DAYAN', { x: 139, y: 489.6, size: 6.7, font: helvetica, color: black });
  page.drawText('MANAGER', { x: 353, y: 489.9, size: 6.7, font: helvetica, color: black });
  const techDept = 'NETWORK & INFRASTRUCTURE DEVELOPMENT';
  let techDeptSize = 6.5;
  const techDeptWidth = helvetica.widthOfTextAtSize(techDept, techDeptSize);
  if (techDeptWidth > 123) {
    techDeptSize = (123 / techDeptWidth) * techDeptSize;
  }
  page.drawText(techDept, { x: 139, y: 477.2, size: techDeptSize, font: helvetica, color: black });
  drawCombDigits(page, '29964900', 138.02, 461.6, combStep, helvetica, 7);

  // --- 5. INFORMASI LAYANAN / SERVICE INFORMATION ---
  drawCheckmarkInBox(page, { x0: 138.02, y0: 421.27, x1: 151.46, y1: 433.99 });

  const paketLayanan = typeof data.paketLayanan === 'string' ? data.paketLayanan : '';
  const paketSpec = typeof data.paketSpec === 'string' ? data.paketSpec : '';
  const isBusiness = ['soho', 'pro'].includes(paketLayanan.trim().toLowerCase());
  const speed = extractSpeedInfo(paketSpec, paketLayanan);

  const serviceBox = isBusiness
    ? { x0: 138.02, y0: 384.43, x1: 151.46, y1: 396.19 }
    : { x0: 138.02, y0: 397.03, x1: 151.46, y1: 407.59 };
  const rowTextY = isBusiness ? 387.4 : 399.4;
  const strikeY = isBusiness ? 389.6 : 401.6;

  drawCheckmarkInBox(page, serviceBox);

  if (speed.value) {
    let speedSize = 7.4;
    let speedWidth = helvetica.widthOfTextAtSize(speed.value, speedSize);
    if (speedWidth > 18) {
      speedSize = 6.8;
      speedWidth = helvetica.widthOfTextAtSize(speed.value, speedSize);
    }
    page.drawText(speed.value, {
      x: 273.3 - speedWidth / 2,
      y: rowTextY,
      size: speedSize,
      font: helvetica,
      color: black,
    });
    const strikeRange =
      speed.unit === 'Gbps' ? { x0: 287.2, x1: 303.6 } : { x0: 301.8, x1: 317.2 };
    page.drawLine({
      start: { x: strikeRange.x0, y: strikeY },
      end: { x: strikeRange.x1, y: strikeY },
      thickness: 0.9,
      color: black,
    });
  }

  // Right side "Lainnya" (Router): ALWAYS checked + "(Router) Dari JMS"
  drawCheckmarkInBox(page, { x0: 337.99, y0: 384.43, x1: 351.43, y1: 396.19 });
  page.drawText('(Router) Dari JMS', {
    x: 374.5,
    y: 387.3,
    size: 7.2,
    font: helvetica,
    color: black,
  });

  // 2nd "Lainnya" row directly below Router (same box size & 0.84pt border),
  // checked + "(STB) DensTV V.3" when customer adds STB (never touching Local Loop).
  const rawSmartbox = sanitizePdfText(
    typeof data.smartboxText === 'string' ? data.smartboxText.trim() : ''
  );
  const hasStbInSpec = /\+\s*stb/i.test(paketSpec);
  const stbQty = parseInt(String(data.smartboxQty || ''), 10) || 0;
  const stbBox = { x0: 337.99, y0: 371.83, x1: 351.43, y1: 383.59 };
  const borderColor = rgb(0, 0, 0);
  // Left vertical, right vertical, bottom horizontal (top shares Lainnya bottom border at y=383.59)
  page.drawRectangle({ x: 337.15, y: 371.83, width: 0.84, height: 12.6, color: borderColor });
  page.drawRectangle({ x: 351.43, y: 371.83, width: 0.84, height: 12.6, color: borderColor });
  page.drawRectangle({ x: 337.15, y: 371.83, width: 15.12, height: 0.84, color: borderColor });
  page.drawText('Lainnya', {
    x: 352.99,
    y: 374.7,
    size: 5.64,
    font: helveticaRegular,
    color: black,
  });

  if (rawSmartbox || hasStbInSpec || stbQty > 0) {
    const cleanStbName =
      rawSmartbox === 'DensTV'
        ? 'STB Vision+'
        : (rawSmartbox.replace(' (Area JMS)', '').replace(' STB', '').trim() || 'DensTV V.3');
    const stbLabel = stbQty > 1 ? `(STB) ${cleanStbName} (${stbQty} Unit)` : `(STB) ${cleanStbName}`;
    drawCheckmarkInBox(page, stbBox);
    page.drawText(stbLabel, {
      x: 374.5,
      y: 374.9,
      size: 7.2,
      font: helvetica,
      color: black,
    });
  }

  // Tanggal RFS / Date of RFS (manual date, aligned cleanly with label baseline)
  const formattedRfs = formatRfsDate(typeof data.rfsDate === 'string' ? data.rfsDate : '');
  if (formattedRfs) {
    page.drawText(sanitizePdfText(formattedRfs), {
      x: 139,
      y: 374.4,
      size: 7.4,
      font: helvetica,
      color: black,
    });
  }

  // Special Requirement: CID CBN (kosong), Username, Password (opsional)
  const username = sanitizePdfText(typeof data.username === 'string' ? data.username.trim() : '');
  const jmsPassword = sanitizePdfText(
    typeof data.jmsPassword === 'string' ? data.jmsPassword.trim() : ''
  );

  const srLabelSize = 6.8;
  const srValSize = 7.4;
  const srY = 336.7;
  const cidLabel = 'CID CBN :';
  const userLabel = 'Username :';
  const passLabel = 'Password :';

  page.drawText(cidLabel, { x: 139, y: srY, size: srLabelSize, font: helvetica, color: black });
  page.drawText(userLabel, { x: 267.29, y: srY, size: srLabelSize, font: helvetica, color: black });
  if (username) {
    const userValX = 267.29 + helvetica.widthOfTextAtSize(userLabel, srLabelSize) + 5;
    page.drawText(username, { x: userValX, y: srY, size: srValSize, font: helvetica, color: black });
  }
  page.drawText(passLabel, { x: 410.11, y: srY, size: srLabelSize, font: helvetica, color: black });
  if (jmsPassword) {
    const passValX = 410.11 + helvetica.widthOfTextAtSize(passLabel, srLabelSize) + 5;
    page.drawText(jmsPassword, { x: passValX, y: srY, size: srValSize, font: helvetica, color: black });
  }

  // --- 6. ALAMAT SITE / SITE ADDRESS ---
  // Left column ends before "Site Status / Interface Type / Paraf Pelanggan" at x = 267.29
  // Align precisely with template rows:
  //   - Alamat Asal (y=311.48): blank
  //   - Nama User (y=298.76): Customer Name
  //   - Alamat Tujuan (y=286.04 down to border y=270.77): Customer Address
  const maxSiteWidth = 125;
  const namaLengkap = sanitizePdfText(
    typeof data.namaLengkap === 'string' ? data.namaLengkap.trim() : ''
  );
  const alamat = sanitizePdfText(typeof data.alamat === 'string' ? data.alamat.trim() : '');

  if (namaLengkap) {
    let nameSize = 7.6;
    const w = helvetica.widthOfTextAtSize(namaLengkap, nameSize);
    if (w > maxSiteWidth) {
      nameSize = Math.max(5.6, (maxSiteWidth / w) * nameSize);
    }
    page.drawText(namaLengkap, {
      x: 139,
      y: 298.8,
      size: nameSize,
      font: helvetica,
      color: black,
    });
  }

  if (alamat) {
    let addrSize = 7.0;
    let addrLines = wrapTextLines(alamat, helvetica, addrSize, maxSiteWidth);
    if (addrLines.length > 2) {
      addrSize = 6.0;
      addrLines = wrapTextLines(alamat, helvetica, addrSize, maxSiteWidth);
    }
    if (addrLines.length > 3) {
      addrSize = 5.3;
      addrLines = wrapTextLines(alamat, helvetica, addrSize, maxSiteWidth);
    }
    const startY = addrLines.length >= 3 ? 286.6 : 286.0;
    const lineStep = addrLines.length >= 3 ? addrSize + 1.0 : addrSize + 1.6;
    addrLines.slice(0, 3).forEach((line, idx) => {
      page.drawText(line, {
        x: 139,
        y: startY - idx * lineStep,
        size: addrSize,
        font: helvetica,
        color: black,
      });
    });
  }

  // --- 7. SIGNATURE, NAMA & JABATAN TEAM LEADER (<Nama Perusahaan> bottom right) ---
  // Signature box bounds: x=295.13..550.92 (center ~423), y=68.66..88.70
  // Footer detail rows: Nama (y=62.09), Jabatan (y=56.09), Tanggal (y=50.33 -> kept blank)
  if (leaderSignatureBase64) {
    try {
      const imgBytes = Buffer.from(leaderSignatureBase64, 'base64');
      let sigImg;
      try {
        sigImg = await pdfDoc.embedPng(imgBytes);
      } catch {
        sigImg = await pdfDoc.embedJpg(imgBytes);
      }
      const maxSigW = 80;
      const maxSigH = 19;
      const dims = sigImg.scaleToFit(maxSigW, maxSigH);
      page.drawImage(sigImg, {
        x: 423 - dims.width / 2,
        y: 68.8 + (maxSigH - dims.height) / 2,
        width: dims.width,
        height: dims.height,
      });
    } catch (e) {
      console.error('Error embedding TL signature in JMS form:', e);
    }
  }

  const cleanLeaderName = sanitizePdfText(leaderFullName.trim());
  const footerTextSize = 6.2;
  const footerValueX = 323.5;

  if (cleanLeaderName) {
    let tlSize = footerTextSize;
    const maxTlWidth = 220;
    const w = helvetica.widthOfTextAtSize(cleanLeaderName, tlSize);
    if (w > maxTlWidth) {
      tlSize = Math.max(4.8, (maxTlWidth / w) * tlSize);
    }
    page.drawText(cleanLeaderName, {
      x: footerValueX,
      y: 62.1,
      size: tlSize,
      font: helvetica,
      color: black,
    });
  }

  page.drawText('Team Leader', {
    x: footerValueX,
    y: 56.1,
    size: footerTextSize,
    font: helvetica,
    color: black,
  });

  return await pdfDoc.save();
}
