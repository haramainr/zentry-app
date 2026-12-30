import { NextRequest, NextResponse } from 'next/server';
import { PDFDocument, StandardFonts, TextAlignment, PDFName, rgb, PDFTextField, PDFCheckBox } from 'pdf-lib';
import fs from 'fs';
import path from 'path';
import { createClient } from '@/lib/supabase/server';
import { DEA_SIGNATURE } from '@/lib/locked-signatures';
import { resolveTeamLeader } from '@/lib/tl-resolver';
import { syncGenerateToGoogleSheet } from '@/lib/google-sheets';
import { getVasSortPriority } from '@/lib/packagesData';

export async function POST(req: NextRequest) {
  try {
    const data = await req.json();
    
    // Fetch user signature from Supabase Vault
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    
      let salesSignatureBase64: string | null = null;
      let leaderSignatureBase64: string | null = null;
      let salesFullName = '';
      let leaderFullName = '';

      if (user) {
        // PURE MANUAL UNTUK SALES
        salesSignatureBase64 = null;
        salesFullName = '';
        
        if (data.signature) {
          salesSignatureBase64 = data.signature.replace(/^data:image\/\w+;base64,/, '');
        }
        if (data.salesNameManual) {
          salesFullName = data.salesNameManual;
        }
        
        const resolvedTl = await resolveTeamLeader(supabase, user, data);
        leaderFullName = resolvedTl.leaderFullName;
        leaderSignatureBase64 = resolvedTl.leaderSignatureBase64;
      }

    const templatePath = path.join(process.cwd(), 'public', 'templates', 'cbn-form-template.pdf');
    const existingPdfBytes = fs.readFileSync(templatePath);
    const pdfDoc = await PDFDocument.load(existingPdfBytes);
    
    // Embed font agar bisa resize ukuran dengan akurat
    const helveticaFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const helveticaBoldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const form = pdfDoc.getForm();
    const pages = pdfDoc.getPages();
    const firstPage = pages[0];

    const fillText = (fieldName: string, value: string, fontSize?: number, bold = true) => {
      try { 
        const field = form.getTextField(fieldName);
        
        // Hapus background color (MK dictionary) agar transparan
        const widgets = field.acroField.getWidgets();
        widgets.forEach(w => w.dict.delete(PDFName.of('MK')));

        if (!value) return;
          value = value.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, '-'); value = value.replace(/[^\x20-\x7E\n]/g, ' ');
          value = value.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, '-'); value = value.replace(/[^\x20-\x7E\n]/g, ' ');

        field.setText(value); 
        if (fontSize) {
          field.setFontSize(fontSize);
        }
        // Wajib panggil update agar font dan transparansi di-render
        field.defaultUpdateAppearances(bold ? helveticaBoldFont : helveticaFont);
      } catch (e) { console.error('Error drawing Text16:', fieldName, e); }
    };

    const drawCustomCombBox = (value: string, x: number, y: number, width: number, height: number, maxBoxes: number, fontSize: number = 10, label?: string) => {
      firstPage.drawRectangle({
        x, y, width, height,
        borderColor: rgb(0.2, 0.2, 0.2),
        borderWidth: 0.5
      });
      const boxWidth = width / maxBoxes;
      for (let i = 1; i < maxBoxes; i++) {
        firstPage.drawLine({
          start: { x: x + i * boxWidth, y },
          end: { x: x + i * boxWidth, y: y + height },
          thickness: 0.5,
          color: rgb(0.2, 0.2, 0.2)
        });
      }
      if (label) {
        firstPage.drawText(label, {
          x: x - 175,
          y: y + 4,
          size: 7.5,
          font: helveticaFont,
          color: rgb(0, 0, 0)
        });
      }
      if (value) {
        const cleanValue = value.replace(/\n/g, ' ').trim();
        const chars = cleanValue.split('').slice(0, maxBoxes);
        chars.forEach((char, i) => {
          const charWidth = helveticaFont.widthOfTextAtSize(char, fontSize);
          const charX = x + (boxWidth * i) + (boxWidth - charWidth) / 2;
          const charY = y + (height - fontSize) / 2 + 1.5; 
          firstPage.drawText(char, {
            x: charX,
            y: charY,
            size: fontSize,
            font: helveticaBoldFont,
            color: rgb(0, 0, 0)
          });
        });
      }
    };

    const fitFontSize = (text: string, font: any, targetSize: number, maxAllowedWidth: number) => {
      let fitted = targetSize;
      while (fitted > 4 && font.widthOfTextAtSize(text, fitted) > maxAllowedWidth) {
        fitted = Number((fitted - 0.25).toFixed(2));
      }
      return fitted;
    };

    const drawCustomFieldText = (fieldName: string, text: string, yOffset: number = 3, fontSize: number = 9, bold: boolean = true, xOffset: number = 0, maxWidth?: number) => {
      if (!text) return;
      try {
        const field = form.getTextField(fieldName);
        const widgets = field.acroField.getWidgets();
        widgets.forEach((w: any) => w.dict.delete(PDFName.of('MK')));
        field.defaultUpdateAppearances(helveticaFont);
        
        const rect = widgets[0].getRectangle();
        const chosenFont = bold ? helveticaBoldFont : helveticaFont;
        const startX = rect.x + 2 + xOffset;
        const pageLimitWidth = Math.max(20, width - 12 - startX);
        const effectiveMaxWidth = maxWidth ? Math.min(maxWidth, pageLimitWidth) : pageLimitWidth;
        const fittedSize = fitFontSize(text, chosenFont, fontSize, effectiveMaxWidth);

        firstPage.drawText(text, {
          x: startX,
          y: rect.y + yOffset,
          size: fittedSize,
          font: chosenFont,
          color: rgb(0, 0, 0)
        });
      } catch (e) {
        console.error(`Gagal menggambar custom text untuk ${fieldName}`, e);
      }
    };

    const drawCenteredText = (fieldName: string, value: string, fontSize: number = 9) => {
      try {
        const field = form.getTextField(fieldName);
        const widgets = field.acroField.getWidgets();
        if (widgets.length > 0 && value) {
          const cleanVal = value.toString().trim();
          const rect = widgets[0].getRectangle();
          const textWidth = helveticaBoldFont.widthOfTextAtSize(cleanVal, fontSize);
          const x = rect.x + (rect.width - textWidth) / 2;
          const y = rect.y + (rect.height - fontSize) / 2 + 1.5;

          firstPage.drawText(cleanVal, {
            x,
            y,
            size: fontSize,
            font: helveticaBoldFont,
            color: rgb(0, 0, 0)
          });
        }
        form.removeField(field);
      } catch (e) {
        console.error(`Gagal menggambar centered text untuk ${fieldName}`, e);
      }
    };

    const fillSignatureName = (fieldName: string, value: string, fontSize: number = 7) => {
      try {
        const field = form.getTextField(fieldName);
        const widgets = field.acroField.getWidgets();
        if (widgets.length > 0 && value) {
          value = value.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, '-'); value = value.replace(/[^\x20-\x7E\n]/g, ' ');
          value = value.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, '-'); value = value.replace(/[^\x20-\x7E\n]/g, ' ');
          const rect = widgets[0].getRectangle();
            if (fieldName === 'Text39') {
              rect.x = 190;
              rect.width = 140;
            } else if (fieldName === 'Text40') {
              rect.x = 360;
              rect.width = 140;
            }
            const textWidth = helveticaBoldFont.widthOfTextAtSize(value, fontSize);
          const xPos = rect.x + (rect.width - textWidth) / 2;
          
          firstPage.drawText(value, {
            x: xPos,
            y: rect.y + 4,
            size: fontSize,
            font: helveticaBoldFont,
            color: rgb(0, 0, 0)
          });
        }
        form.removeField(field);
      } catch (e) {}
    };

    // =========================================================================
    // MENGHAPUS SEMUA TEKS BAWAAN DI BAGIAN BAWAH KERTAS
    // =========================================================================
    // Daripada repot menebak kordinat kotor, kita blok putih seluruh area bawah halaman.
    // Ini akan menghapus semua "Tanda tangan..." yang berulang, sekaligus kode legal form-nya.
    const { width, height } = firstPage.getSize();
    firstPage.drawRectangle({
      x: 0,
      y: 0,
      width: width,
      height: 22, // Hapus bersih 22 piksel terbawah halaman
      color: rgb(1, 1, 1),
      borderWidth: 0
    });

    // Karena kode legal form ikut terhapus, kita tulis ulang secara manual di pojok kanan bawah
    const legalCode = 'F /CA-COMM/CBO-BDSA/IX/2025/';
    const legalFontSize = 5;
    const legalTextWidth = helveticaFont.widthOfTextAtSize(legalCode, legalFontSize);
    
    firstPage.drawText(legalCode, {
      x: 577 - legalTextWidth, // Sejajarkan ke kanan agar sama persis dengan aslinya
      y: 8,
      size: legalFontSize,
      font: helveticaFont, // Gunakan font normal, bukan bold
      color: rgb(0, 0, 0)
    });

    // Fungsi khusus untuk mengisi text pada comb box (kotak-kotak) secara presisi
        const fillCombText = (fieldName: string, value: string, maxBoxes: number, fontSize: number = 10, isMultiline: boolean = false, customWidth?: number, forceNormalText: boolean = false, bold: boolean = true) => {
      try {
        const field = form.getTextField(fieldName);
        const widgets = field.acroField.getWidgets();
        if (widgets.length > 0) {
          if (value) {
            const rect = widgets[0].getRectangle();
              if (fieldName === 'Text17') {
                rect.x += 0.5;
                  rect.y -= 6.0;
              }
              let numRows = 1;
            let totalWidth = customWidth || rect.width;
            let boxWidth = totalWidth / maxBoxes;
            let rowHeight = rect.height;
            
            if (isMultiline) {
              numRows = 2; // Khusus untuk alamat yang terdiri dari 2 baris
              rowHeight = rect.height / 2;
            }
            
            // Hapus spasi berlebih atau newline (kecuali untuk multiline yang sengaja pakai Enter)
            
              let cleanValue = value.trim();
              cleanValue = cleanValue.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, '-'); cleanValue = cleanValue.replace(/[^\x20-\x7E\n]/g, ' ');
              cleanValue = cleanValue.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, '-'); cleanValue = cleanValue.replace(/[^\x20-\x7E\n]/g, ' ');

            if (!isMultiline) {
              cleanValue = cleanValue.replace(/\n/g, ' ');
            }
            
            // Jika teks melebihi jumlah kotak yang tersedia, atau dipaksa normal text
            if (forceNormalText || cleanValue.length > maxBoxes * numRows) {
              // 1. Gambar kotak putih solid tanpa border untuk menghapus tuntas comb box bawaan
                if (fieldName === 'Text17') {
                  // KHUSUS USERNAME:
                  // rect.height untuk Text17 terlalu besar dan menutupi label "USERNAME"
                  // Kita hanya block bagian bawahnya saja (sekitar 15pt) dan jangan beri border hitam
                  firstPage.drawRectangle({
                    x: rect.x - 2,
                    y: rect.y,
                    width: totalWidth + 4,
                    height: 16,
                    color: rgb(1, 1, 1),
                    borderWidth: 0
                  });
                } else {
                  // Untuk field lain (seperti Alamat)
                  firstPage.drawRectangle({
                    x: rect.x - 4,
                    y: rect.y - 2,
                    width: totalWidth + 8,
                    height: rect.height + 6,
                    color: rgb(1, 1, 1),
                    borderWidth: 0
                  });
                  // 2. Gambar kotak bergaris yang posisinya digeser ke atas agar tidak menempel dengan RT/RW
                  firstPage.drawRectangle({
                    x: rect.x - 2,
                    y: rect.y + 3,
                    width: totalWidth + 4,
                    height: rect.height + 2,
                    borderColor: rgb(0.2, 0.2, 0.2),
                    borderWidth: 0.5
                  });
                }
                            const textToDraw = cleanValue;
                
                let customSize = fontSize + 1; // Default 11
                let customLineHeight = 15;
                let startYOffset = 10;
                
                // Hitung estimasi jumlah baris (mempertimbangkan enter & teks kepanjangan)
                const segments = cleanValue.split('\n');
                let estimatedLines = 0;
                segments.forEach(seg => {
                   if (!seg.trim()) {
                     estimatedLines += 1;
                   } else {
                     const textWidth = helveticaBoldFont.widthOfTextAtSize(seg, customSize);
                     estimatedLines += Math.max(1, Math.ceil(textWidth / (totalWidth - 8)));
                   }
                });
                
                // Sesuaikan font dan jarak baris agar muat di dalam kotak tanpa menabrak RT/RW
                if (estimatedLines === 2) {
                   customSize = 10;
                   customLineHeight = 14;
                   startYOffset = 8;
                } else if (estimatedLines === 3) {
                   customSize = 9;
                   customLineHeight = 11;
                   startYOffset = 6;
                } else if (estimatedLines >= 4) {
                   customSize = 7.5;
                   customLineHeight = 9.5;
                   startYOffset = 4;
                }
                
                
                  // Auto-shrink font size if a single word (like a long email or username) overflows the box width
                  while (customSize > 4) {
                    let tooWide = false;
                    const segmentsForWidth = textToDraw.split('\n');
                    for (const seg of segmentsForWidth) {
                      const words = seg.split(' ');
                      for (const word of words) {
                        if (helveticaBoldFont.widthOfTextAtSize(word, customSize) > totalWidth - 6) {
                          tooWide = true;
                          break;
                        }
                      }
                    }
                    if (!tooWide) break;
                    customSize -= 0.5;
                  }
                  
                  firstPage.drawText(textToDraw, {
                  x: rect.x + 4,
                  y: fieldName === 'Text17' ? rect.y + 4 : rect.y + rect.height - startYOffset,
                  size: customSize,
                  font: helveticaBoldFont,
                  color: rgb(0, 0, 0),
                  maxWidth: totalWidth - 8,
                  lineHeight: customLineHeight
                });            } else {
              const chars = cleanValue.split('').slice(0, maxBoxes * numRows);
              const selectedFont = bold ? helveticaBoldFont : helveticaFont;
              
              chars.forEach((char, i) => {
                const currentRow = Math.floor(i / maxBoxes);
                const currentCol = i % maxBoxes;
                
                const charWidth = selectedFont.widthOfTextAtSize(char, fontSize);
                
                // X position (Center text inside its specific box)
                const x = rect.x + (boxWidth * currentCol) + (boxWidth - charWidth) / 2;
                
                // Y position (PDF y-axis goes upwards. So row 0 is top)
                const boxY = rect.y + rect.height - (rowHeight * (currentRow + 1));
                const y = boxY + (rowHeight - fontSize) / 2 + 1.5; 
                
                firstPage.drawText(char, {
                  x,
                  y,
                  size: fontSize,
                  font: selectedFont,
                });
              });
            }
          }
          // Hapus text field agar form aslinya tidak menutupi kotak bawaan PDF (meskipun value kosong)
          form.removeField(field);
        }
      } catch (e) {
        console.error("Gagal menggambar comb text", fieldName, e);
      }
    };

        const checkBox = (fieldName: string, isChecked: boolean, drawBox: boolean = false) => {
      try {
        const field = form.getCheckBox(fieldName);
        if (isChecked) {
          const widgets = field.acroField.getWidgets();
          if (widgets.length > 0) {
            const rect = widgets[0].getRectangle();
            const cbnBlue = rgb(0, 87/255, 155/255);
            const w = rect.width;
            const h = rect.height;
            
            if (drawBox) {
              // Shrink the box slightly to match the native printed boxes
              firstPage.drawRectangle({
                x: rect.x + 0.5,
                y: rect.y + 0.5,
                width: w - 1.5,
                height: h - 1.5,
                borderColor: rgb(0.3, 0.3, 0.3), // Dark gray instead of pure black
                borderWidth: 0.5 // Thinner border
              });
            }
            
            firstPage.drawLine({
                start: { x: rect.x + w * 0.2, y: rect.y + h * 0.45 },
                end: { x: rect.x + w * 0.45, y: rect.y + h * 0.2 },
                thickness: 2,
                color: cbnBlue
            });
            firstPage.drawLine({
                start: { x: rect.x + w * 0.4, y: rect.y + h * 0.2 },
                end: { x: rect.x + w * 0.85, y: rect.y + h * 0.8 },
                thickness: 2,
                color: cbnBlue
            });
          }
        }
        form.removeField(field);
      } catch (e) {}
    };

    // Helper function to convert text to Title Case
    const toTitleCase = (str: string) => {
      if (!str) return '';
      return str.toLowerCase().replace(/\b\w/g, (s) => s.toUpperCase());
    };
    
    if (data.namaLengkap) {
      data.namaLengkap = toTitleCase(data.namaLengkap);
    }
    if (data.tempatLahir) {
      data.tempatLahir = toTitleCase(data.tempatLahir);
    }

    // 1. Data Pelanggan (Gunakan maxBoxes sesuai jumlah kotak di desain PDF)
    fillCombText('Text1', data.namaLengkap, 38, 10, false, undefined, false, true);
    fillCombText('Text7', data.tempatLahir, 14, 10, false, undefined, false, true);
    
    if (data.tanggalLahir) {
      const parts = data.tanggalLahir.split('-'); 
      if (parts.length === 3) {
        fillCombText('Text12', parts[2], 2, 10, false, undefined, false, true); // DD
        fillCombText('Text13', parts[1], 2, 10, false, undefined, false, true); // MM
        fillCombText('Text14', parts[0], 4, 10, false, undefined, false, true); // YYYY
      }
    }

    checkBox('Button5', data.jenisKelamin === 'Pria');
    checkBox('Button6', data.jenisKelamin === 'Wanita');

    fillCombText('Text9', data.ktp ? data.ktp.toUpperCase().replace(/[^A-Z0-9]/g, '') : '', 20); // Kotak identitas di form ada 20 (mendukung NIK & Paspor)
    fillCombText('Text10', data.telpSelular ? data.telpSelular.replace(/[^0-9]/g, '') : '', 13);
    
    try {
      form.removeField(form.getTextField('Text11'));
    } catch(e) {}

          const cleanTelpRumah = (data.telpRumah || '').replace(/[^0-9]/g, '');
      if (cleanTelpRumah.length > 0) {
        // Hapus teks disclaimer "Nomor telepon yang tercantum..." dengan blok putih
        firstPage.drawRectangle({
          x: 310,
          y: 659,
          width: 260,
          height: 18,
          color: rgb(1, 1, 1),
          borderWidth: 0
        });
        
        // Gambar kotak kedua di bawah telpSelular (y - 20) tanpa label tambahan
        drawCustomCombBox(cleanTelpRumah, 407.38, 660, 148.12, 15.15, 13, 10);
      }

    // 2. Alamat Pemasangan
    fillCombText('Text16', data.alamat, 38, 10, true, undefined, true); // 38 kotak per baris, 2 baris, force normal text
    fillCombText('Text43', data.rt, 3);
    fillCombText('Text44', data.rw, 3);
    fillCombText('Text25', data.kodePos, 6);
    
    checkBox('Button26', data.statusKepemilikan === 'Pemilik');
    checkBox('Button27', data.statusKepemilikan === 'Penyewa');
    
    fillCombText('Text15', data.email, 38);

    // 3. Paket Layanan & Perangkat
    const formatPaketText = (spec: string, area: string, promo: string) => {
      let text = spec || '';
      // Strip '+ DramaFlix', '+ STB V.3', and '+ STB Vision+' in any combination from the PDF package line
      text = text.replace(/\s*\+\s*(DramaFlix|STB V\.3|STB Vision\+)/g, '').trim();
      return text;
    };

    const fillPaketText = (fieldName: string, value: string) => {
      try {
        const field = form.getTextField(fieldName);
        const widgets = field.acroField.getWidgets();
        if (widgets.length > 0 && value) {
          const rect = widgets[0].getRectangle();

          // Tutup garis titik-titik bawaan PDF pada paket yang dipilih (sama seperti VAS)
          // Text4 (CBN Fiber Safe) punya garis titik-titik sedikit di bawah rect.y, di atas disclaimer x=29..164 (y_top<=463.16)
          const maskY = fieldName === 'Text4' ? 462.6 : rect.y + 1.0;
          const maskH = fieldName === 'Text4' ? 6.5 : 8.5;
          firstPage.drawRectangle({
            x: 72.5,
            y: maskY,
            width: 46,
            height: maskH,
            color: rgb(1, 1, 1),
          });

          const paketXMap: Record<string, number> = {
            Text3: 60.5,
            Text4: 73.5,
            Text5: 71.0,
          };
          const paketYMap: Record<string, number> = {
            Text3: 483.95,
            Text4: 463.89,
            Text5: 443.82,
          };

          firstPage.drawText(value, {
            x: paketXMap[fieldName] ?? rect.x + 2,
            y: paketYMap[fieldName] ?? rect.y + 3.2,
            size: 8.0,
            font: helveticaBoldFont,
            color: rgb(0, 0, 0)
          });
        }
        form.removeField(field);
      } catch (e) {}
    };

    checkBox('Button28', data.paketLayanan === 'Fiber');
    if (data.paketLayanan === 'Fiber') fillPaketText('Text3', formatPaketText(data.paketSpec, data.area, data.promoTerm));
    
    checkBox('Button29', data.paketLayanan === 'Safe');
    if (data.paketLayanan === 'Safe') fillPaketText('Text4', formatPaketText(data.paketSpec, data.area, data.promoTerm));
    
    const isProPackage = data.paketLayanan === 'Pro' || data.paketLayanan === 'Soho';
    checkBox('Button30', isProPackage);
    if (isProPackage) fillPaketText('Text5', formatPaketText(data.paketSpec, data.area, data.promoTerm));

    const drawDeviceRow = (fieldName: string, text: string) => {
      const fittedSize = fitFontSize(text, helveticaBoldFont, 8.5, 96);
      const textWidth = helveticaBoldFont.widthOfTextAtSize(text, fittedSize);
      // Tempatkan teks seimbang di atas garis titik-titik bawaan PDF tanpa menutup titik-titiknya
      const xOffset = fieldName === 'Text48'
        ? 8
        : Math.max(8, Math.min(40, Math.round((102 - textWidth) / 2)));
      const yOffset = fieldName === 'Text42' ? 3.0 : 3.5;
      drawCustomFieldText(fieldName, text, yOffset, 8.5, true, xOffset, 98);
    };

    const PIK_AREAS = ['PIK 1 JMS', 'PIK 2 JMS', 'Golf Island', 'SOHO'];
    const isPikArea = PIK_AREAS.includes(data.area);
    const effectiveRouterQty = isPikArea ? (data.routerQty?.toString().trim() || '1') : data.routerQty;
    const effectiveRouterText = isPikArea ? 'Huawei dari JMS' : data.routerText;

    if (effectiveRouterQty || effectiveRouterText) {
      checkBox('Button31', true);
      if (effectiveRouterQty) drawCenteredText('Text46', effectiveRouterQty.toString(), 9);
      if (effectiveRouterText) drawDeviceRow('Text41', effectiveRouterText);
    }
    if (data.smartboxQty || data.smartboxText) {
      checkBox('Button32', true);
      if (data.smartboxQty) drawCenteredText('Text47', data.smartboxQty.toString(), 9);
      if (data.smartboxText) {
        const smartboxLabel =
          data.smartboxText === 'DensTV' || data.smartboxText === 'STB Vision+' || data.smartboxText === 'Vision +'
            ? 'Vision +'
            : data.smartboxText.replace(' (Area JMS)', '').replace(' STB', '');
        drawDeviceRow('Text42', smartboxLabel);
      }
    }
    if (data.customQty || data.customText) {
      checkBox('Button33', true);
      if (data.customText) drawDeviceRow('Text48', data.customText);
    }
    
    // Paket Add-On & VAS -> 6 Slot Terurut:
    // Isi grid utama 2x2 dulu (Kiri Baris 1-2 -> Kanan Baris 1-2), baru lanjut ke Baris 3 (Kiri -> Kanan) bila > 4 item.
    // Setiap item menempati tepat 1 kotak tercentang; teks panjang dibungkus 2 baris rapi di slot yang sama.
    let vasArray: string[] = [];
    if (data.vas && Array.isArray(data.vas)) {
      vasArray = data.vas.filter((v: string) => v && v.trim() !== '');
    } else if (typeof data.vas === 'string' && data.vas.trim() !== '') {
      vasArray = [data.vas];
    }

    const addonItems: Array<{ label: string }> = [];
    const seenAddons = new Set<string>();
    const pushAddonItem = (raw?: string, allowBlankLabel: boolean = false) => {
      const cleaned = raw?.trim() || '';
      if (!cleaned) {
        if (allowBlankLabel) addonItems.push({ label: '' });
        return;
      }
      const key = cleaned.toLowerCase();
      if (seenAddons.has(key)) return;
      seenAddons.add(key);
      addonItems.push({ label: cleaned });
    };

    vasArray.forEach((v) => pushAddonItem(v));
    if (data.densTvCheck) pushAddonItem('Dens.TV+ Apps');
    if (data.visionTvCheck) pushAddonItem('Vision+ Premium Sports');
    const hasDramaFlixAddon = addonItems.some((item) => /dramaflix/i.test(item.label));
    const isDuplicateDramaFlixAddon = hasDramaFlixAddon && /dramaflix/i.test(data.addon1Text || '');
    if (!isDuplicateDramaFlixAddon && (data.addon1Check || data.addon1Text)) {
      pushAddonItem(data.addon1Text, Boolean(data.addon1Check));
    }

    const sortedAddonItems = addonItems
      .map((item, idx) => ({ item, idx }))
      .sort((a, b) => {
        const pa = getVasSortPriority(a.item.label);
        const pb = getVasSortPriority(b.item.label);
        if (pa !== pb) return pa - pb;
        return a.idx - b.idx;
      })
      .map((entry) => entry.item);

    const splitVasLine = (text: string, maxWidth: number, fontSize: number): [string, string] | null => {
      const pkgIdx = text.indexOf(' Package ');
      if (pkgIdx > 0) {
        const l1 = text.slice(0, pkgIdx).trim();
        const l2 = text.slice(pkgIdx + 1).trim();
        if (
          helveticaBoldFont.widthOfTextAtSize(l1, fontSize) <= maxWidth &&
          helveticaBoldFont.widthOfTextAtSize(l2, fontSize) <= maxWidth
        ) {
          return [l1, l2];
        }
      }
      const words = text.split(/\s+/);
      let best: [string, string] | null = null;
      let bestDiff = Infinity;
      for (let i = 1; i < words.length; i++) {
        const l1 = words.slice(0, i).join(' ');
        const l2 = words.slice(i).join(' ');
        const w1 = helveticaBoldFont.widthOfTextAtSize(l1, fontSize);
        const w2 = helveticaBoldFont.widthOfTextAtSize(l2, fontSize);
        if (w1 <= maxWidth && w2 <= maxWidth) {
          const diff = Math.abs(w1 - w2);
          if (diff < bestDiff) {
            bestDiff = diff;
            best = [l1, l2];
          }
        }
      }
      return best;
    };

    const addonSlots: Array<{ cb: string; textX: number; maxWidth: number; forceRemove?: boolean; maskDottedLine?: boolean }> = [
      { cb: 'Button37', textX: 312.6, maxWidth: 115, maskDottedLine: true }, // 1. Kiri Baris 1
      { cb: 'Button38', textX: 312.6, maxWidth: 115, maskDottedLine: true }, // 2. Kiri Baris 2
      { cb: 'Button49', textX: 454.5, maxWidth: 134, maskDottedLine: true }, // 3. Kanan Baris 1
      { cb: 'Button50', textX: 454.5, maxWidth: 134, maskDottedLine: true }, // 4. Kanan Baris 2
      { cb: 'Button51', textX: 312.6, maxWidth: 115, forceRemove: true },    // 5. Kiri Baris 3 (ekstra)
      { cb: 'Button1', textX: 454.5, maxWidth: 134, forceRemove: true },     // 6. Kanan Baris 3 (ekstra)
    ];

    const normalizedAddons = sortedAddonItems.length > addonSlots.length
      ? [
          ...sortedAddonItems.slice(0, addonSlots.length - 1),
          {
            label: sortedAddonItems
              .slice(addonSlots.length - 1)
              .map((item) => item.label)
              .filter(Boolean)
              .join(', '),
          },
        ]
      : sortedAddonItems;

    normalizedAddons.forEach((item, idx) => {
      const slot = addonSlots[idx];
      if (!slot) return;

      let cbRect: { x: number; y: number; width: number; height: number } | null = null;
      try {
        cbRect = form.getCheckBox(slot.cb).acroField.getWidgets()[0].getRectangle();
      } catch {}

      checkBox(slot.cb, true, slot.forceRemove);
      if (!item.label || !cbRect) return;

      const startX = slot.textX;
      const effectiveMaxWidth = Math.min(slot.maxWidth, Math.max(20, width - 6 - startX));

      // Tutup garis titik-titik bawaan PDF pada baris terisi agar teks 1-2 baris bersih dan tidak bertabrakan
      if (slot.maskDottedLine) {
        firstPage.drawRectangle({
          x: startX - 1,
          y: cbRect.y - 0.5,
          width: effectiveMaxWidth + 2,
          height: cbRect.height + 1.0,
          color: rgb(1, 1, 1),
        });
      }

      // Gunakan ukuran seragam 6pt (sama dengan label bawaan form CBN)
      const uniformSize = 6;
      if (helveticaBoldFont.widthOfTextAtSize(item.label, uniformSize) <= effectiveMaxWidth) {
        firstPage.drawText(item.label, {
          x: startX,
          y: cbRect.y + 3.6,
          size: uniformSize,
          font: helveticaBoldFont,
          color: rgb(0, 0, 0),
        });
        return;
      }

      const candidateSizes = [6.0, 5.6, 5.2, 4.8];
      for (const size of candidateSizes) {
        const split = splitVasLine(item.label, effectiveMaxWidth, size);
        if (split) {
          firstPage.drawText(split[0], {
            x: startX,
            y: cbRect.y + 6.8,
            size,
            font: helveticaBoldFont,
            color: rgb(0, 0, 0),
          });
          firstPage.drawText(split[1], {
            x: startX,
            y: cbRect.y + 1.2,
            size,
            font: helveticaBoldFont,
            color: rgb(0, 0, 0),
          });
          return;
        }
      }

      const fallbackSize = fitFontSize(item.label, helveticaBoldFont, uniformSize, effectiveMaxWidth);
      firstPage.drawText(item.label, {
        x: startX,
        y: cbRect.y + 3.6 + (uniformSize - fallbackSize) * 0.35,
        size: fallbackSize,
        font: helveticaBoldFont,
        color: rgb(0, 0, 0),
      });
    });

    // 4. Aktivasi, Jadwal & Catatan
    fillCombText('Text17', data.username, 14, 10, false, 157.5);
    if (data.tglPemasangan === 'Secepatnya') {
      try {
        // Ubah grid Hari-day (9 kotak -> 10 kotak bersih) agar 'Secepatnya' masuk 1 huruf per kotak
        const gridX0 = 327.58;
        const gridX1 = 429.62;
        const gridY0 = 155.66;
        const gridH = 14.18;
        const boxCount = 10;
        const boxW = (gridX1 - gridX0) / boxCount;
        const gridStroke = rgb(0.14, 0.12, 0.13);

        firstPage.drawRectangle({
          x: 327.0,
          y: 155.0,
          width: 103.3,
          height: 15.6,
          color: rgb(1, 1, 1),
        });

        firstPage.drawLine({ start: { x: gridX0, y: gridY0 }, end: { x: gridX1, y: gridY0 }, thickness: 0.45, color: gridStroke });
        firstPage.drawLine({ start: { x: gridX0, y: gridY0 + gridH }, end: { x: gridX1, y: gridY0 + gridH }, thickness: 0.45, color: gridStroke });
        for (let i = 0; i <= boxCount; i++) {
          const lineX = gridX0 + i * boxW;
          firstPage.drawLine({
            start: { x: lineX, y: gridY0 },
            end: { x: lineX, y: gridY0 + gridH },
            thickness: 0.45,
            color: gridStroke,
          });
        }

        const secepatnyaText = 'Secepatnya';
        const combFontSize = 9;
        secepatnyaText.split('').forEach((ch, idx) => {
          const chW = helveticaBoldFont.widthOfTextAtSize(ch, combFontSize);
          firstPage.drawText(ch, {
            x: gridX0 + idx * boxW + (boxW - chW) / 2,
            y: gridY0 + 3.8,
            size: combFontSize,
            font: helveticaBoldFont,
            color: rgb(0, 0, 0),
          });
        });

        form.removeField(form.getTextField('Text21'));
        form.removeField(form.getTextField('Text23'));
        form.removeField(form.getTextField('Text24'));
        form.removeField(form.getTextField('Text45'));
      } catch(e) {}
    } else {
      fillCombText('Text21', data.hariPemasangan, 9);
      if (data.tglPemasangan) {
        const parts = data.tglPemasangan.split('-');
        if (parts.length === 3) {
          fillCombText('Text23', parts[2], 2); 
          fillCombText('Text24', parts[1], 2); 
          fillCombText('Text45', parts[0], 4); 
        }
      }
    }

    checkBox('Button39', data.waktuPemasangan === '09.00-11.00');
    checkBox('Button40', data.waktuPemasangan === '11.00-13.00');
    checkBox('Button41', data.waktuPemasangan === '13.00-15.00');
    checkBox('Button42', data.waktuPemasangan === '15.00-17.00');

    // fillText('Text8', data.catatan, 6); 
    if (data.catatan) {
      const cleanCatatan = data.catatan.replace(/\n/g, ' ').trim();
      let notesStartX = 316.63;
      let maxNotesWidth = Math.max(100, width - 16 - notesStartX);
      try {
        // Hapus background color (MK dictionary) pada kolom Text8 agar tidak ada kotak abu-abu
        const field = form.getTextField('Text8');
        const widgets = field.acroField.getWidgets();
        widgets.forEach((w: any) => w.dict.delete(PDFName.of('MK')));
        field.defaultUpdateAppearances(helveticaFont);
        if (widgets.length > 0) {
          const rect = widgets[0].getRectangle();
          notesStartX = rect.x + 1;
          maxNotesWidth = Math.min(rect.width - 4, width - 16 - notesStartX);
        }
      } catch (e) {
        console.error("Gagal menghapus background Text8", e);
      }

      const singleSize = fitFontSize(cleanCatatan, helveticaBoldFont, 8, maxNotesWidth);
      if (singleSize >= 6.5) {
        firstPage.drawText(cleanCatatan, {
          x: notesStartX,
          y: 92,
          size: singleSize,
          font: helveticaBoldFont,
          color: rgb(0, 0, 0)
        });
      } else {
        const split = splitVasLine(cleanCatatan, maxNotesWidth, 7.2);
        if (split) {
          firstPage.drawText(split[0], {
            x: notesStartX,
            y: 92,
            size: 7.2,
            font: helveticaBoldFont,
            color: rgb(0, 0, 0)
          });
          firstPage.drawText(split[1], {
            x: notesStartX,
            y: 81.5,
            size: 7.2,
            font: helveticaBoldFont,
            color: rgb(0, 0, 0)
          });
        } else {
          firstPage.drawText(cleanCatatan, {
            x: notesStartX,
            y: 92,
            size: singleSize,
            font: helveticaBoldFont,
            color: rgb(0, 0, 0)
          });
        }
      }
    }

    // 5. Pembayaran Via Kartu Kredit (Ubah font ke 6 agar super pas!)
    fillText('Text35', data.ccNama, 6);
    fillText('Text36', data.ccNomor, 6);
    fillText('Text38', data.ccBerlaku, 6);
    fillText('Text37', data.ccBank, 6);
    checkBox('Button43', data.ccWewenang);

    // 6. Rincian Biaya
    fillText('Text26', data.biayaPemasangan, 8);
    fillText('Text27', data.biayaPaket, 8);
    fillText('Text28', data.biayaTambahan, 8);
    fillText('Text29', data.biayaServices, 8);
    fillText('Text30', data.biayaAddons, 8);
    fillText('Text31', data.biayaPerangkat, 8);
    const parseRupiahDigits = (val: unknown): number => {
      if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
      if (!val) return 0;
      const digits = String(val).replace(/[^\d]/g, '');
      return digits ? Number(digits) : 0;
    };
    const serverArpu = Math.max(
      0,
      parseRupiahDigits(data.biayaPaket) +
        parseRupiahDigits(data.biayaServices) +
        (data.promo === 'Free Instalasi' ? 0 : parseRupiahDigits(data.biayaPemasangan)) +
        parseRupiahDigits(data.biayaTambahan) +
        parseRupiahDigits(data.biayaAddons) +
        parseRupiahDigits(data.biayaPerangkat) -
        (data.promo === 'Diskon 50K' ? 50000 : 0)
    );
    const hasClientMaterai = Boolean(data.biayaMaterai && data.biayaMaterai !== 'Rp 0');
    const hasMaterai = hasClientMaterai || serverArpu >= 5000000;
    const materaiValueText = hasClientMaterai ? String(data.biayaMaterai) : 'Rp 10.000';
    const biayaLainnyaText = hasMaterai
      ? (data.biayaLainnya && data.biayaLainnya !== 'Rp 0'
          ? `${data.biayaLainnya} + Materai ${materaiValueText}`
          : `Materai ${materaiValueText}`)
      : data.biayaLainnya;
    fillText('Text32', biayaLainnyaText, 8);
    fillText('Text33', data.biayaPpn && data.biayaPpn !== 'Rp 0' ? 'PPN 11%' : '', 8);
    fillText('Text22', data.biayaTotal, 11, true); // TOTAL DIBUAT BESAR DAN BOLD

    const today = new Date();
    const formattedDate = `${today.getDate().toString().padStart(2, '0')}/${(today.getMonth() + 1).toString().padStart(2, '0')}/${today.getFullYear()}`;
    fillText('Text2', formattedDate, 8);

    // =========================================================================
    // KOORDINAT KOTAK TANDA TANGAN 
    // =========================================================================
    let sigBoxRect: any = null;
    try {
      const sigField = form.getTextField('Text18');
      const widgets = sigField.acroField.getWidgets();
      if(widgets.length > 0) {
        sigBoxRect = widgets[0].getRectangle();
      }
      form.removeField(sigField);
    } catch(e) {}

    let ccSigBoxRect: any = null;
    try {
      const ccSigField = form.getTextField('Text34'); 
      const widgets = ccSigField.acroField.getWidgets();
      if(widgets.length > 0) {
        ccSigBoxRect = widgets[0].getRectangle();
      }
      form.removeField(ccSigField);
    } catch(e) {}

    let salesSigBoxRect: any = null;
    try {
      const salesSigField = form.getTextField('Text19'); 
      const widgets = salesSigField.acroField.getWidgets();
      if(widgets.length > 0) {
        salesSigBoxRect = widgets[0].getRectangle();
          // Adjust for new CBN PDF layout
          salesSigBoxRect.x = 190;
          salesSigBoxRect.width = 140;
      }
      form.removeField(salesSigField);
    } catch(e) {}

    let leaderSigBoxRect: any = null;
    try {
      const leaderSigField = form.getTextField('Text20'); 
      const widgets = leaderSigField.acroField.getWidgets();
      if(widgets.length > 0) {
        leaderSigBoxRect = widgets[0].getRectangle();
          // Adjust for new CBN PDF layout
          leaderSigBoxRect.x = 360;
          leaderSigBoxRect.width = 140;
      }
      form.removeField(leaderSigField);
    } catch(e) {}

    // =========================================================================
    // NAMA DI BAWAH TANDA TANGAN (MENGGUNAKAN BOX BARU)
    // =========================================================================
    fillSignatureName('Text6', data.namaLengkap, 9);
    fillSignatureName('Text39', salesFullName, 9);
    fillSignatureName('Text40', leaderFullName, 9);

    // Hapus SEMUA text field dan checkbox yang kosong (tidak terisi) sebelum form di-flatten.
    // Ini menjamin kotak bawaan dari PDF tidak akan tercetak.
    const allFields = form.getFields();
    allFields.forEach(f => {
      try {
        if (f instanceof PDFTextField) {
          const val = f.getText();
          if (!val || val.trim() === '') {
            form.removeField(f);
          }
        } else if (f instanceof PDFCheckBox) {
          if (!f.isChecked()) {
            form.removeField(f);
          }
        }
      } catch (e) {}
    });

    // Flatten form sebelum menggambar tanda tangan (ini yang akan apply semua appearance)
    form.flatten();



    // =========================================================================
    // MENGGAMBAR TANDA TANGAN 
    // =========================================================================
    // Helper function untuk menggambar tanda tangan lebih tebal (dengan menumpuk gambar)
    // dan menggeser posisinya sedikit ke atas agar tidak menabrak garis
    const drawThickSignature = (pngImage: any, boxRect: any, isCC: boolean = false) => {
      const imgDims = pngImage.scale(1);
      const scaleX = boxRect.width / imgDims.width;
      const scaleY = boxRect.height / imgDims.height;
      const scaleToFit = Math.min(scaleX, scaleY); 
      
      const finalWidth = imgDims.width * scaleToFit;
      const finalHeight = imgDims.height * scaleToFit;
      
      const centerX = boxRect.x + (boxRect.width - finalWidth) / 2;
      // Geser posisi Y ke atas sebesar 8 piksel agar mengambang indah di atas garis
      const centerY = boxRect.y + (boxRect.height - finalHeight) / 2 + (isCC ? 0 : 8);

      // Gambar 4 kali dengan offset sangat kecil (0.5 pixel) ke berbagai arah
      // Ini akan memberikan efek "bold" / lebih tebal pada coretan tanda tangan
      const offsets = [
        { dx: 0, dy: 0 },
        { dx: 0.5, dy: 0 },
        { dx: 0, dy: 0.5 },
        { dx: 0.5, dy: 0.5 },
        { dx: -0.5, dy: 0 },
        { dx: 0, dy: -0.5 },
      ];

      offsets.forEach(offset => {
        firstPage.drawImage(pngImage, { 
          x: centerX + offset.dx, 
          y: centerY + offset.dy, 
          width: finalWidth, 
          height: finalHeight 
        });
      });
    };

    // Pelanggan tidak tanda tangan secara digital, dibiarkan kosong untuk ttd basah.

    if (data.ccSignature) {
      try {
        const base64Data = data.ccSignature.replace(/^data:image\/png;base64,/, "");
        const pngImage = await pdfDoc.embedPng(Buffer.from(base64Data, 'base64'));
        
        if (ccSigBoxRect) {
          drawThickSignature(pngImage, ccSigBoxRect, true); // true = no Y offset for CC
        } else {
          // Fallback manual 
          const pngDims = pngImage.scale(0.3); // agak besar sedikit
          firstPage.drawImage(pngImage, { 
            x: 160, 
            y: 283, 
            width: pngDims.width, 
            height: pngDims.height 
          });
        }
      } catch (e) {
        console.error("Gagal menggambar tanda tangan CC", e);
      }
    }

    // Menggambar Tanda Tangan Sales dari Vault
    if (salesSignatureBase64) {
      try {
        const pngImage = await pdfDoc.embedPng(Buffer.from(salesSignatureBase64, 'base64'));
        if (salesSigBoxRect) drawThickSignature(pngImage, salesSigBoxRect);
      } catch (e) {
        console.error("Gagal menggambar tanda tangan Sales", e);
      }
    }

    // Menggambar Tanda Tangan Leader/Supervisor dari Vault
    if (leaderSignatureBase64) {
      try {
        const pngImage = await pdfDoc.embedPng(Buffer.from(leaderSignatureBase64, 'base64'));
        if (leaderSigBoxRect) drawThickSignature(pngImage, leaderSigBoxRect);
      } catch (e) {
        console.error("Gagal menggambar tanda tangan Leader", e);
      }
    }
    // ----------------------------------
    
    const pdfBytes = await pdfDoc.save();

    await syncGenerateToGoogleSheet({
      submissionId: data.id || null,
      namaLengkap: data.namaLengkap,
      username: data.username,
      paketLayanan: data.paketLayanan,
      paketSpec: data.paketSpec,
      area: data.area,
      ktp: data.ktp,
      tanggalLahir: data.tanggalLahir,
      alamat: data.alamat,
      telpSelular: data.telpSelular,
      namaSales: salesFullName || data.salesNameManual,
      namaTl: leaderFullName || data.leaderNameManual,
    });

    // Workaround for TypeScript error: Cast to 'any' or 'unknown as BodyInit'
    return new NextResponse(pdfBytes as any, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="form_pendaftaran_filled.pdf"',
      },
    });
  } catch (error: any) {
    console.error('Error generating PDF:', error);
    return NextResponse.json({ error: 'Failed to generate PDF', details: error.message || String(error) }, { status: 500 });
  }
}























