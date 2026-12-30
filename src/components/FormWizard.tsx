"use client";
import { createPortal } from 'react-dom';

import React, { useState, useRef, useEffect } from "react";
import { CheckCircle, ChevronRight, ChevronLeft, Save, Calendar, Upload, Plus, Minus, Scan, Receipt, FileText, Camera, Copy, Check, Info, Loader2, AlertCircle, AlertTriangle, Lock, Unlock, ChevronDown, ChevronUp, User, MapPin, Package, CheckSquare, FileCheck2, X } from "lucide-react";
import SignaturePadCanvas, { normalizeSignatureSrc, readSignatureFileAsDataUrl } from '@/components/SignaturePadCanvas';
import Select from 'react-select';
import { createClient } from "@/lib/supabase/client";
import { generateWaTemplate } from "@/lib/waGenerator";
import { PACKAGES_DATA, VAS_DATA, SMARTBOX_PRICES, sortVasList } from '@/lib/packagesData';

const JMS_AREAS = ['PIK 1 JMS', 'PIK 2 JMS', 'Golf Island', 'SOHO'];

const getFixedAreaSetupFee = (area: string, promoTerm: string, paketSpec?: string): string | null => {
  if (JMS_AREAS.includes(area) && /\b1\s*Gbps\b/i.test(paketSpec || '')) return '0';
  if (area === 'Golf Island') return '0';
  if (area === 'PIK 1 JMS') return promoTerm?.includes('Advance Pay') ? '0' : '250000';
  if (area === 'PIK 2 JMS') return promoTerm?.includes('Advance Pay') ? '0' : '200000';
  return null;
};

export default function FormWizard({ initialData, caeName, tlName, isManualTl = false, isJmsMode = false }: { initialData?: any, caeName?: string, tlName?: string, isManualTl?: boolean, isJmsMode?: boolean }) {
  const supabase = createClient();
  const [currentStep, setCurrentStep] = useState(1);
  const totalSteps = 6;
  const formTopRef = useRef<HTMLDivElement>(null);
  const [stepError, setStepError] = useState<string | null>(null);
  const [showMobileCreditCard, setShowMobileCreditCard] = useState<boolean>(
    Boolean(initialData?.cc_nama || initialData?.cc_nomor || initialData?.cc_signature_base64)
  );
  const [showMobileAddressRules, setShowMobileAddressRules] = useState(false);
  const [showMobileExtraVas, setShowMobileExtraVas] = useState(false);
  const [isVasLocked, setIsVasLocked] = useState(true);
  const [showMobileDevicesAddons, setShowMobileDevicesAddons] = useState(false);
  const [showNotesSection, setShowNotesSection] = useState(false);
  
  const sigFileInputRef = useRef<HTMLInputElement>(null);
  const leaderSigFileInputRef = useRef<HTMLInputElement>(null);

  const handleSigImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const pngUrl = await readSignatureFileAsDataUrl(file);
      setSignatureData(pngUrl);
    } catch (err: any) {
      alert(err?.message || 'Gagal memuat gambar tanda tangan.');
    } finally {
      e.target.value = '';
    }
  };

  const handleLeaderSigImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const pngUrl = await readSignatureFileAsDataUrl(file);
      setLeaderSignatureData(pngUrl);
    } catch (err: any) {
      alert(err?.message || 'Gagal memuat gambar tanda tangan TL.');
    } finally {
      e.target.value = '';
    }
  };
  
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [jmsBlobUrl, setJmsBlobUrl] = useState<string | null>(null);
  const [isConvertingToJpg, setIsConvertingToJpg] = useState(false);
  const [isWaCopied, setIsWaCopied] = useState(false);
  
  let parsedVas: string[] = [];
  let parsedExtras: any = {};
  if (initialData?.vas) {
    try {
      const decoded = JSON.parse(initialData.vas);
      if (Array.isArray(decoded)) {
        if (decoded.length === 1 && typeof decoded[0] === 'string' && decoded[0].startsWith('[')) {
          parsedVas = JSON.parse(decoded[0]);
        } else {
          parsedVas = decoded;
        }
      } else if (typeof decoded === 'object' && decoded !== null) {
        parsedVas = decoded.vas || [];
        parsedExtras = decoded;
      } else {
        parsedVas = initialData.vas.split(', ').filter(Boolean);
      }
    } catch (e) {
      parsedVas = initialData.vas.split(', ').filter(Boolean);
    }
  }

  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Preload PDF.js di background saat user masuk ke langkah 3 (Rangkuman)
  // Ini memangkas waktu loading 2-4 detik saat menekan tombol Terbitkan JPG!
  useEffect(() => {
    if (currentStep === 3) {
      import('pdfjs-dist').then(pdfjsLib => {
        pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;
        // Opsional: pre-fetch file mjs-nya agar masuk cache browser
        fetch(pdfjsLib.GlobalWorkerOptions.workerSrc, { mode: 'no-cors' }).catch(() => {});
      }).catch(e => console.error('Gagal preload pdf.js', e));
    }
  }, [currentStep]);

  // Simpan data Tanda Tangan ke state agar tidak hilang saat unmount
  const [signatureData, setSignatureData] = useState<string | null>(initialData?.signature_base64 || parsedExtras?.signature_base64 || null);
  const [ccSignatureData, setCcSignatureData] = useState<string | null>(initialData?.cc_signature_base64 || parsedExtras?.cc_signature_base64 || null);
  const [salesSignatureData, setSalesSignatureData] = useState<string | null>(null);
  const [salesNameInput, setSalesNameInput] = useState<string>(parsedExtras?.salesNameManual || caeName || '');
  const [leaderNameInput, setLeaderNameInput] = useState<string>(parsedExtras?.leaderNameManual || '');
  const [leaderSignatureData, setLeaderSignatureData] = useState<string | null>(parsedExtras?.leader_signature_base64 || null);

  // Auto load sales signature & default name from DB if not yet set
  useEffect(() => {
    async function initSalesData() {
      if (!salesNameInput && caeName) {
        setSalesNameInput(caeName);
      }
      if (!signatureData) {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { data: sig } = await supabase.from('signatures').select('signature_url').eq('user_id', user.id).maybeSingle();
          const normalizedSig = normalizeSignatureSrc(sig?.signature_url);
          if (normalizedSig) {
            setSignatureData(normalizedSig);
          }
        }
      }
    }
    initSalesData();
  }, [caeName]);
  
  
  // State untuk ID draft agar auto-save tidak membuat draft baru berkali-kali
  const [draftId, setDraftId] = useState(initialData?.id || null);
  const [isCurrentlyDraft, setIsCurrentlyDraft] = useState<boolean>(
    initialData ? Boolean(initialData.is_draft) : true
  );
  const currentStepRef = useRef(currentStep);
  currentStepRef.current = currentStep;
  const skipNextPopRef = useRef(false);

  const buildStepUrl = (step: number) => {
    const url = new URL(window.location.href);
    url.searchParams.set('step', step.toString());
    return url;
  };

  useEffect(() => {
    const url = new URL(window.location.href);
    const parsed = parseInt(url.searchParams.get('step') || '1', 10);
    const initialUrlStep = Number.isFinite(parsed) ? Math.min(totalSteps, Math.max(1, parsed)) : 1;

    // Pastikan history punya 1 base entry (step 1) dan maksimal 1 active entry (step > 1),
    // sehingga tombol Back di HP maupun form selalu mundur berurutan (2 -> 1), tidak lompat ke step lama.
    url.searchParams.set('step', '1');
    window.history.replaceState({ zentryFormBase: true }, '', url);

    if (initialUrlStep > 1) {
      setCurrentStep(initialUrlStep);
      currentStepRef.current = initialUrlStep;
      window.history.pushState({ zentryFormActive: true }, '', buildStepUrl(initialUrlStep));
    }

    const handlePopState = () => {
      if (skipNextPopRef.current) {
        skipNextPopRef.current = false;
        return;
      }
      const prevStep = currentStepRef.current - 1;
      if (prevStep >= 1) {
        setStepError(null);
        setCurrentStep(prevStep);
        currentStepRef.current = prevStep;
        if (prevStep > 1) {
          window.history.pushState({ zentryFormActive: true }, '', buildStepUrl(prevStep));
        } else {
          window.history.replaceState({ zentryFormBase: true }, '', buildStepUrl(1));
        }
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    setStepError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [currentStep]);

  const goToStep = (step: number) => {
    if (step < 1 || step > totalSteps || step === currentStepRef.current) return;
    setStepError(null);
    setCurrentStep(step);
    currentStepRef.current = step;

    if (step === 1) {
      if (window.history.state?.zentryFormActive) {
        skipNextPopRef.current = true;
        window.history.back();
      } else {
        window.history.replaceState({ zentryFormBase: true }, '', buildStepUrl(1));
      }
      return;
    }

    if (window.history.state?.zentryFormActive) {
      window.history.replaceState({ zentryFormActive: true }, '', buildStepUrl(step));
    } else {
      window.history.pushState({ zentryFormActive: true }, '', buildStepUrl(step));
    }
  };

  const LOYALTY_PROMO = 'Promo Loyalty Akhir Tahun 2026 - Discount 6 Months';
  const CATEGORY_MAP: Record<string, string> = { 'Fiber': 'Fiber Reguler', 'Safe': 'Fiber Safe', 'Soho': 'Fiber Soho' };

  const getAutoNotes = (area: string, cat: string, term: string) => {
    if (area === 'Regular FS') {
      if (term === LOYALTY_PROMO) return LOYALTY_PROMO;
      if (term === 'Advance Pay 5 Get 6') return "Regular Promo July 2026 - Bill in Advance Pay 5 Get 6 - NAB";
      if (term === 'Advance Pay 9 Get 12') return "Regular Promo July 2026 - Bill in Advance Pay 9 Get 12 - NAB";
      return "Regular Promo July 2026 - NAB";
    }
    if (area === 'Pro') {
      if (term === 'Advance Pay 6 Get 7') return "Regular Promo Juli 2025 - SOHO PRO - Bill in Advance Pay 6 Get 7";
      if (term === 'Advance Pay 12 Get 15') return "Regular Promo Juli 2025 - SOHO PRO - Bill in Advance Pay 12 Get 15";
      return "Regular Promo Juli 2025 - SOHO PRO";
    }
    if (area === 'PIK 1 JMS') {
      if (cat === 'Fiber Soho') {
        if (term === 'Advance Pay 6 Get 7') return "Fiber SOHO Promo - PIK 1 Area - Bill in Advance Pay 6 Get 7 June 2024";
        if (term === 'Advance Pay 12 Get 14') return "Fiber SOHO Promo - PIK 1 Area - Bill in Advance Pay 12 Get 14 June 2024";
        return "Fiber SOHO Promo - PIK 1 Area June 2024";
      }
      if (term === 'Advance Pay 6 Get 7') return "Regular Promo June 2024 - PIK 1 JMS Area - Bill in Advance Pay 6 Get 7";
      if (term === 'Advance Pay 12 Get 14') return "Regular Promo June 2024 - PIK 1 JMS Area - Bill in Advance Pay 12 Get 14";
      return "Regular Promo June 2024 - PIK 1 JMS Area";
    }
    if (area === 'PIK 2 JMS') {
      if (cat === 'Fiber Soho') {
        if (term === 'Advance Pay 6 Get 7') return "Fiber SOHO Promo - PIK 2 Area - Bill in Advance Pay 6 Get 7 June 2024";
        if (term === 'Advance Pay 12 Get 14') return "Fiber SOHO Promo - PIK 2 Area - Bill in Advance Pay 12 Get 14 June 2024";
        return "Fiber SOHO Promo - PIK 2 Area May 2024";
      }
      if (term === 'Advance Pay 6 Get 7') return "Regular Promo July 2024 - PIK 2 JMS Area - Bill in Advance Pay 6 Get 7";
      if (term === 'Advance Pay 12 Get 14') return "Regular Promo July 2024 - PIK 2 JMS Area - Bill in Advance Pay 12 Get 14";
      return "Regular Promo July 2024 - PIK 2 JMS Area";
    }
    if (area === 'Golf Island') {
      if (cat === 'Fiber Soho') {
        if (term === 'Advance Pay 6 Get 7') return "Fiber SOHO Promo - Golf Island Area - Bill in Advance Pay 6 Get 7 May 2024";
        if (term === 'Advance Pay 12 Get 14') return "Fiber SOHO Promo - Golf Island Area - Bill in Advance Pay 12 Get 14 May 2024";
        return "Fiber SOHO Promo - Golf Island Area May 2024";
      }
      if (term === 'Advance Pay 6 Get 7') return "Regular Promo Maret 2025 - Golf Island Area - Bill in Advance Pay 6 Get 7";
      if (term === 'Advance Pay 12 Get 14') return "Regular Promo Maret 2025 - Golf Island Area - Bill in Advance Pay 12 Get 14";
      return "Regular Promo Maret 2025 - Golf Island Area";
    }
    if (area === 'SOHO') {
      if (term === 'GI Advance Pay 6 Get 7') return "Fiber SOHO Promo - Golf Island Area - Bill in Advance Pay 6 Get 7 May 2024";
      if (term === 'GI Advance Pay 12 Get 14') return "Fiber SOHO Promo - Golf Island Area - Bill in Advance Pay 12 Get 14 May 2024";
      if (term === 'GI Bulanan (Regular)') return "Fiber SOHO Promo - Golf Island Area May 2024";
      if (term === 'PIK 2 Advance Pay 6 Get 7' || term === 'Advance Pay 6 Get 7') return "Fiber SOHO Promo - PIK 2 Area - Bill in Advance Pay 6 Get 7 June 2024";
      if (term === 'PIK 2 Advance Pay 12 Get 14' || term === 'Advance Pay 12 Get 14') return "Fiber SOHO Promo - PIK 2 Area - Bill in Advance Pay 12 Get 14 June 2024";
      if (term === 'PIK 2 Bulanan (Regular)') return "Fiber SOHO Promo - PIK 2 Area May 2024";
      return "Fiber SOHO Promo - Golf Island Area May 2024";
    }
    return "";
  };

  const getStbMonthMultiplier = (term: string) => {
    if (!term) return 1;
    if (term.includes('Get 6')) return 6;
    if (term.includes('Get 7')) return 7;
    if (term.includes('Get 12')) return 12;
    if (term.includes('Get 14')) return 14;
    if (term.includes('Get 15')) return 15;
    return 1;
  };

  const calculatePerangkatTotal = (
    sBox: string,
    sQtyRaw: string,
    rPriceRaw: string,
    rQtyRaw: string,
    cPriceRaw: string,
    cQtyRaw: string,
    promoTerm: string,
    area?: string
  ) => {
    let total = 0;
    const qtySBox = parseInt(sQtyRaw) || 0;
    if (sBox && SMARTBOX_PRICES[sBox]) {
      const unitQty = qtySBox > 0 ? qtySBox : 1;
      const unitPrice = sBox === 'DensTV V.3' && JMS_AREAS.includes(area || '') ? 60000 : SMARTBOX_PRICES[sBox];
      total += unitPrice * unitQty * getStbMonthMultiplier(promoTerm);
    }
    const rPrice = parseInt(rPriceRaw) || 0;
    const rQty = parseInt(rQtyRaw) || 0;
    if (rPrice > 0) total += rPrice * (rQty > 0 ? rQty : 1);

    const cPrice = parseInt(cPriceRaw) || 0;
    const cQty = parseInt(cQtyRaw) || 0;
    if (cPrice > 0) total += cPrice * (cQty > 0 ? cQty : 1);

    return total;
  };

  useEffect(() => {
    setFormData(prev => {
      let updated = { ...prev };
      let changed = false;

      // Fix DramaFlix first
      if (updated.vas && Array.isArray(updated.vas) && updated.vas.some(v => v && v.toLowerCase().includes('dramaflix'))) {
        const m = getPromoMultiplier(updated.promoTerm);
        const expectedTambahan = (15000 * m).toString();
        
        if (updated.biayaLainnya === '15000' || updated.biayaLainnya === expectedTambahan) {
          updated.biayaLainnya = '0';
          updated.biayaTambahan = expectedTambahan;
          changed = true;
        } else if ((updated.biayaServices === '15000' || updated.biayaServices === expectedTambahan) && !updated.vas.some(v => v && (v.toLowerCase().includes('stream') || v.toLowerCase().includes('gamers')))) {
          updated.biayaServices = '0';
          updated.biayaTambahan = expectedTambahan;
          changed = true;
        }
        
        // Ensure DramaFlix multiplier is correct in current biayaTambahan
        if (updated.biayaTambahan === '15000' && m > 1) {
          updated.biayaTambahan = expectedTambahan;
          changed = true;
        }
      }

      // Consolidate admin fee (5000) into biayaLainnya
      if (updated.biayaPerangkat === '5000' && !updated.smartboxText && !updated.routerPrice && !updated.customPrice) {
        updated.biayaPerangkat = '0';
        updated.biayaLainnya = '5000';
        changed = true;
      }
      if (updated.biayaAddons === '5000') {
        updated.biayaAddons = '0';
        updated.biayaLainnya = '5000';
        changed = true;
      }

      // If biayaLainnya is 0 for regular promos, force it to 5000
      if (updated.biayaLainnya === '0' && updated.area === 'Regular FS' && ['Fiber', 'Safe'].includes(updated.paketLayanan) && PACKAGES_DATA['Regular FS']?.[CATEGORY_MAP[updated.paketLayanan]]?.speeds?.includes(updated.paketSpec)) {
         updated.biayaLainnya = '5000';
         changed = true;
      }

      // Ensure biayaPaket and STB perangkat multiplier are synced for Advance Pay
      if (updated.promoTerm && updated.promoTerm.includes('Advance Pay')) {
         const areaData = PACKAGES_DATA[updated.area];
         const categoryMap: Record<string, string> = { 'Fiber': 'Fiber Reguler', 'Safe': 'Fiber Safe', 'Soho': 'Fiber Soho' };
         const category = categoryMap[updated.paketLayanan];
         if (areaData && areaData[category] && updated.paketSpec) {
            const prices = areaData[category].prices?.[updated.promoTerm];
            if (prices && prices[updated.paketSpec] !== undefined) {
               const expectedPaket = prices[updated.paketSpec].toString();
               if (updated.biayaPaket !== expectedPaket) {
                  updated.biayaPaket = expectedPaket;
                  changed = true;
               }
            }
         }
         if (updated.smartboxText && SMARTBOX_PRICES[updated.smartboxText]) {
            const expectedPerangkat = calculatePerangkatTotal(
              updated.smartboxText,
              updated.smartboxQty,
              updated.routerPrice,
              updated.routerQty,
              updated.customPrice,
              updated.customQty,
              updated.promoTerm,
              updated.area
            ).toString();
            if (updated.biayaPerangkat !== expectedPerangkat) {
              updated.biayaPerangkat = expectedPerangkat;
              changed = true;
            }
         }
      } else if (updated.smartboxText && SMARTBOX_PRICES[updated.smartboxText] && JMS_AREAS.includes(updated.area)) {
         const expectedPerangkat = calculatePerangkatTotal(
           updated.smartboxText,
           updated.smartboxQty,
           updated.routerPrice,
           updated.routerQty,
           updated.customPrice,
           updated.customQty,
           updated.promoTerm,
           updated.area
         ).toString();
         if (updated.biayaPerangkat !== expectedPerangkat) {
           updated.biayaPerangkat = expectedPerangkat;
           changed = true;
         }
      }

      return changed ? updated : prev;
    });
  }, []);

  const [isDrafting, setIsDrafting] = useState(false);
  const [isOcring, setIsOcring] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const compressImage = async (file: File): Promise<Blob> => {
    const MAX_EDGE = 1200;

    const toCompressedJpegBlob = (source: CanvasImageSource, rawW: number, rawH: number): Promise<Blob> => {
      const ratio = Math.max(rawW, rawH) > MAX_EDGE ? MAX_EDGE / Math.max(rawW, rawH) : 1;
      const width = Math.max(1, Math.round(rawW * ratio));
      const height = Math.max(1, Math.round(rawH * ratio));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(source, 0, 0, width, height);
      return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Gagal mengompresi foto KTP.'));
        }, 'image/jpeg', 0.78);
      });
    };

    if (typeof createImageBitmap === 'function') {
      try {
        const bmp =
          file.size > 1_200_000
            ? await createImageBitmap(file, { resizeWidth: MAX_EDGE, resizeQuality: 'high' }).catch(() =>
                createImageBitmap(file)
              )
            : await createImageBitmap(file);
        try {
          return await toCompressedJpegBlob(bmp, bmp.width, bmp.height);
        } finally {
          bmp.close?.();
        }
      } catch {
        // Fallback ke Image / FileReader
      }
    }

    return new Promise((resolve, reject) => {
      const img = new Image();
      const objectUrl = URL.createObjectURL(file);
      img.onload = async () => {
        URL.revokeObjectURL(objectUrl);
        try {
          resolve(await toCompressedJpegBlob(img, img.naturalWidth || img.width, img.naturalHeight || img.height));
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = (error) => {
        URL.revokeObjectURL(objectUrl);
        reject(error);
      };
      img.src = objectUrl;
    });
  };

  const handleOcrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setIsOcring(true);
      const allowPassport = isJmsMode || isJmsArea;
      try {
        const compressedBlob = await compressImage(e.target.files[0]);
        const apiFormData = new FormData();
        apiFormData.append('ktp', compressedBlob, 'ktp-compressed.jpg');
        if (allowPassport) {
          apiFormData.append('allowPassport', 'true');
        }

        const response = await fetch('/api/extract-ktp', {
          method: 'POST',
          body: apiFormData,
        });

        const ocrData = await response.json();
        
        if (response.ok && ocrData) {
          const detectedType: 'KTP' | 'Paspor' =
            allowPassport &&
            (ocrData.docType === 'Paspor' || (typeof ocrData.nik === 'string' && ocrData.nik !== '' && !/^\d{16}$/.test(ocrData.nik)))
              ? 'Paspor'
              : 'KTP';

          setFormData(prev => ({
            ...prev,
            idType: allowPassport ? detectedType : 'KTP',
            ktp: ocrData.nik || prev.ktp,
            namaLengkap: ocrData.nama || prev.namaLengkap,
            tempatLahir: ocrData.tempatLahir || prev.tempatLahir,
            tanggalLahir: ocrData.tglLahir || prev.tanggalLahir,
            jenisKelamin: ocrData.jenisKelamin || prev.jenisKelamin,
          }));
          alert(
            detectedType === 'Paspor'
              ? "Beberapa data berhasil diisi dari Paspor. Silakan periksa kembali ketepatannya."
              : "Beberapa data berhasil diisi dari KTP. Silakan periksa kembali ketepatannya."
          );
        } else {
          alert(ocrData.error || (allowPassport ? "Gagal membaca identitas. Silakan isi manual." : "Gagal membaca KTP. Silakan isi manual."));
        }
      } catch (err) {
        alert(allowPassport ? "Error memindai dokumen identitas." : "Error memindai KTP.");
      } finally {
        setIsOcring(false);
        // Reset file input so user can select the same file again if needed
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
        if (cameraInputRef.current) {
          cameraInputRef.current.value = '';
        }
      }
    }
  };

  const initialArea = parsedExtras.area || (isJmsMode ? 'PIK 1 JMS' : 'Regular FS');
  const initialPromoTerm = parsedExtras.promoTerm || 'Bulanan (Regular)';
  const isInitialPik = JMS_AREAS.includes(initialArea);
  const fixedInitialSetupFee = initialData?.paket_spec ? getFixedAreaSetupFee(initialArea, initialPromoTerm, initialData.paket_spec) : null;
  const initialVas = parsedVas.length > 0
    ? sortVasList(parsedVas)
    : (isInitialPik ? ['Dens Go Premium (Free)', 'Drama Hits (Free)'] : []);

  const initialIdType: 'KTP' | 'Paspor' =
    parsedExtras.idType === 'Paspor' ||
    ((isJmsMode || isInitialPik) && initialData?.ktp && !/^\d{16}$/.test(initialData.ktp))
      ? 'Paspor'
      : 'KTP';

  const [formData, setFormData] = useState({
    namaLengkap: initialData?.nama_lengkap || '',
    tempatLahir: initialData?.tempat_lahir || '',
    tanggalLahir: initialData?.tanggal_lahir || '',
    idType: initialIdType,
    ktp: initialData?.ktp || '',
    jenisKelamin: initialData?.jenis_kelamin || '',
    telpSelular: initialData?.telp_selular || '',
    telpRumah: initialData?.telp_rumah || '',
    alamat: initialData?.alamat || '',
    rt: initialData?.rt || '',
    rw: initialData?.rw || '',
    kodePos: initialData?.kode_pos || '',
    statusKepemilikan: initialData?.status_kepemilikan || '',
    email: initialData?.email || '',
    area: initialArea,
    promoTerm: initialPromoTerm,
    paketLayanan: initialData?.paket_layanan || 'Fiber',
    paketSpec: initialData?.paket_spec || '',
    vas: initialVas,
    promo: parsedExtras.promo || initialData?.promo || '',
    routerQty: initialData?.router_qty ? initialData.router_qty.toString() : (parsedExtras.routerQty || (isInitialPik ? '1' : '')),
    routerText: isInitialPik ? 'Huawei dari JMS' : (parsedExtras.routerText || ''),
    routerPrice: parsedExtras.routerPrice || '',
    smartboxQty: initialData?.smartbox_qty ? initialData.smartbox_qty.toString() : (parsedExtras.smartboxQty || ''),
    smartboxText: (() => {
      const normalized = (parsedExtras.smartboxText || '').replace(' (Area JMS)', '').replace(' STB', '');
      return normalized === 'DensTV' ? 'STB Vision+' : normalized;
    })(),
    customQty: parsedExtras.customQty || '',
    customText: parsedExtras.customText || '',
    customPrice: parsedExtras.customPrice || '',
    densTvCheck: parsedExtras.densTvCheck || false,
    visionTvCheck: parsedExtras.visionTvCheck || false,
    addon1Check: parsedExtras.addon1Check || false,
    addon1Text: parsedExtras.addon1Text || '',
    addon2Check: false,
    addon2Text: '',
    username: initialData?.username_zentry || '',
    rfsDate: parsedExtras.rfsDate || '',
    jmsPassword: parsedExtras.jmsPassword || '',
    tglPemasangan: initialData?.waktu_pemasangan === 'Secepatnya' ? 'Secepatnya' : (initialData?.tgl_pemasangan || 'Secepatnya'),
    waktuPemasangan: initialData?.waktu_pemasangan === 'Secepatnya' ? '' : (initialData?.waktu_pemasangan || ''),
    catatan: initialData?.catatan || '',
    homepassId: initialData?.homepass_id || '',
    titikKoordinat: initialData?.titik_koordinat || '',
    
    ccNama: initialData?.cc_nama || '',
    ccNomor: initialData?.cc_nomor || '',
    ccBerlaku: initialData?.cc_berlaku || '',
    ccBank: initialData?.cc_bank || '',
    ccWewenang: initialData?.cc_wewenang || false,
    
    biayaPemasangan: fixedInitialSetupFee ?? (initialData?.biaya_pemasangan ? initialData.biaya_pemasangan.toString() : '0'),
    biayaPemasanganDropdown: fixedInitialSetupFee ?? (initialData?.biaya_pemasangan ? initialData.biaya_pemasangan.toString() : '0'),
    biayaPaket: initialData?.biaya_paket ? initialData.biaya_paket.toString() : '0',
    biayaTambahan: initialData?.biaya_tambahan ? initialData.biaya_tambahan.toString() : '0',
    biayaServices: initialData?.biaya_services ? initialData.biaya_services.toString() : '0',
    biayaAddons: initialData?.biaya_addons ? initialData.biaya_addons.toString() : '0',
    biayaPerangkat: initialData?.biaya_perangkat ? initialData.biaya_perangkat.toString() : '0',
    biayaLainnya: initialData?.biaya_lainnya ? initialData.biaya_lainnya.toString() : '5000',
    caeName: caeName || '',
    tlName: tlName || '',
    waAccountNote: parsedExtras.waAccountNote || '',
    waAccountNoteCustom: parsedExtras.waAccountNoteCustom || '',
  });

  const [kalkulasi, setKalkulasi] = useState({
    arpu: 0,
    materai: 0,
    ppn: 0,
    total: 0
  });

  const applyFieldChange = (name: string, value: string, type: string = 'text', checked: boolean = false) => {
    if (['area', 'paketLayanan', 'promoTerm', 'paketSpec'].includes(name)) {
      setIsVasLocked(true);
    }

    setFormData(prev => {
        let actualValue: string | boolean = type === 'checkbox' ? checked : value;
        if (name === 'username' || name === 'email') {
          actualValue = typeof actualValue === 'string' ? actualValue.toLowerCase() : actualValue;
        }
        if (name === 'routerText' && JMS_AREAS.includes(prev.area)) {
          return prev;
        }
        let newData = { ...prev, [name]: actualValue };
      
      // Auto-check custom add-on TV if text is typed
      if (name === 'addon1Text' && value.trim() !== '') {
        newData.addon1Check = true;
      }
      
      // Auto-fill biaya jika dropdown berubah
      if (name === 'area') {
        const newAreaData = PACKAGES_DATA[newData.area] || {};
        const categoryMap: Record<string, string> = { 'Fiber': 'Fiber Reguler', 'Safe': 'Fiber Safe', 'Soho': 'Fiber Soho' };
        
        let newPaketLayanan = newData.paketLayanan;
        if (!newAreaData[categoryMap[newPaketLayanan]]) {
          const availableCats = Object.keys(newAreaData);
          if (availableCats.length > 0) {
            const reverseMap: Record<string, string> = { 'Fiber Reguler': 'Fiber', 'Fiber Safe': 'Safe', 'Fiber Soho': 'Soho' };
            newPaketLayanan = reverseMap[availableCats[0]] || 'Fiber';
          }
        }
        newData.paketLayanan = newPaketLayanan;
        
        const terms = (newAreaData[categoryMap[newPaketLayanan]]?.terms) || [];
        newData.promoTerm = terms.length > 0 ? terms[0] : 'Bulanan (Regular)';
        
        newData.paketSpec = '';
        newData.biayaPaket = '0';
        newData.biayaPemasangan = '0';
        newData.biayaTambahan = '0';
        newData.biayaServices = '0';
        newData.biayaAddons = '0';
        newData.biayaPerangkat = '0';
        newData.vas = [];
        newData.routerText = '';
        newData.routerQty = '';
        if (JMS_AREAS.includes(newData.area) && newData.smartboxText === 'STB Vision+') {
          newData.smartboxText = '';
          newData.smartboxQty = '';
          newData.biayaPerangkat = '0';
        }
      } else if (name === 'paketLayanan') {
        const areaData = PACKAGES_DATA[newData.area] || {};
        const categoryMap: Record<string, string> = { 'Fiber': 'Fiber Reguler', 'Safe': 'Fiber Safe', 'Soho': 'Fiber Soho' };
        const categoryName = categoryMap[newData.paketLayanan];
        const newTerms = (areaData[categoryName]?.terms) || [];
        
        if (!newTerms.includes(newData.promoTerm) && newTerms.length > 0) {
          newData.promoTerm = newTerms[0];
        }
        
        newData.paketSpec = '';
        newData.biayaPaket = '0';
      }
      
      if (['area', 'paketLayanan', 'promoTerm', 'paketSpec'].includes(name)) {
        const areaData = PACKAGES_DATA[newData.area];
        const category = CATEGORY_MAP[newData.paketLayanan];
        const isRegularFs = newData.area === 'Regular FS';
        const isLoyaltyPromo = newData.promoTerm === LOYALTY_PROMO;
        const resolveOverridePrice = (fallbackBasic: number) => {
          if (isLoyaltyPromo) {
            const promoPrice = areaData?.[category]?.prices?.[LOYALTY_PROMO]?.[newData.paketSpec];
            if (promoPrice !== undefined) return promoPrice.toString();
          }
          return (fallbackBasic * getPromoMultiplier(newData.promoTerm)).toString();
        };
        
        const hasBundledStb = (spec?: string) => Boolean(spec?.includes('+ STB V.3') || spec?.includes('+ STB Vision+'));
        if (hasBundledStb(prev.paketSpec) && !hasBundledStb(newData.paketSpec)) {
          newData.smartboxText = '';
          newData.smartboxQty = '';
          newData.biayaPerangkat = '0';
        }

        if (isRegularFs && newData.paketLayanan === 'Fiber' && ['100 Mbps', '150 Mbps', '200 Mbps'].includes(newData.paketSpec)) {
          // OVERRIDE FOR FIBER 100, 150, 200 Mbps
          newData.vas = [
            'CBN Fiber July 2026 Package 2 (100, 150, & 200 Mbps)',
            'Trend Micro Maximum Security 1 Months - 1 Device (Free)'
          ];
          
          let basicPrice = 199000;
          if (newData.paketSpec === '150 Mbps') basicPrice = 229000;
          if (newData.paketSpec === '200 Mbps') basicPrice = 339000;
          
          newData.biayaPaket = resolveOverridePrice(basicPrice);
          newData.biayaPemasangan = '0';
          newData.biayaPerangkat = '0';
          newData.biayaAddons = '0';
            newData.biayaLainnya = '5000';
          newData.biayaServices = '0';
          newData.routerText = 'ZTE';
          newData.routerQty = '1';
          newData.catatan = isLoyaltyPromo ? LOYALTY_PROMO : 'REGULER PROMO JULY 2026 - NAB';
        } else if (isRegularFs && newData.paketLayanan === 'Fiber' && ['100 Mbps + DramaFlix', '150 Mbps + DramaFlix', '200 Mbps + DramaFlix'].includes(newData.paketSpec)) {
          // OVERRIDE FOR FIBER 100, 150, 200 Mbps + DramaFlix
          newData.vas = [
            'DramaFlix +50Mbps',
            'CBN Fiber July 2026 Package 2 (100, 150, & 200 Mbps)',
            'Trend Micro Maximum Security 1 Months - 1 Device (Free)'
          ];
          
          let basicPrice = 199000;
          if (newData.paketSpec === '150 Mbps + DramaFlix') basicPrice = 229000;
          if (newData.paketSpec === '200 Mbps + DramaFlix') basicPrice = 339000;
          
          newData.biayaPaket = resolveOverridePrice(basicPrice);
          newData.biayaPemasangan = '0';
          newData.biayaPerangkat = '0';
          newData.biayaAddons = '0';
            newData.biayaLainnya = '5000';
          newData.biayaServices = '0';
          newData.biayaTambahan = (15000 * getPromoMultiplier(newData.promoTerm)).toString();
          newData.routerText = 'ZTE';
          newData.routerQty = '1';
          newData.catatan = isLoyaltyPromo ? LOYALTY_PROMO : 'Regular Promo July 2026 - NAB';
        } else if (isRegularFs && newData.paketLayanan === 'Fiber' && ['100 Mbps + STB V.3', '150 Mbps + STB V.3', '200 Mbps + STB V.3', '100 Mbps + STB Vision+', '150 Mbps + STB Vision+', '200 Mbps + STB Vision+'].includes(newData.paketSpec)) {
          // OVERRIDE FOR FIBER 100, 150, 200 Mbps + STB V.3 / STB Vision+
          newData.vas = [
            'CBN Fiber July 2026 Package 2 (100, 150, & 200 Mbps)',
            'Speedboost +50Mbps',
            'Trend Micro Maximum Security 1 Months - 1 Device (Free)'
          ];

          let basicPrice = 199000;
          if (newData.paketSpec.startsWith('150 Mbps')) basicPrice = 229000;
          if (newData.paketSpec.startsWith('200 Mbps')) basicPrice = 339000;

          const isVisionPlusBundle = newData.paketSpec.includes('+ STB Vision+');
          const selectedSmartbox = isVisionPlusBundle ? 'STB Vision+' : 'DensTV V.3';
          const selectedQty = parseInt(newData.smartboxQty) > 0 ? newData.smartboxQty : '1';

          newData.biayaPaket = resolveOverridePrice(basicPrice);
          newData.biayaPemasangan = '0';
          newData.smartboxText = selectedSmartbox;
          newData.smartboxQty = selectedQty;
          newData.biayaPerangkat = calculatePerangkatTotal(
            selectedSmartbox,
            selectedQty,
            newData.routerPrice,
            newData.routerQty,
            newData.customPrice,
            newData.customQty,
            newData.promoTerm,
            newData.area
          ).toString();
          newData.biayaAddons = '0';
          newData.biayaLainnya = '5000';
          newData.biayaTambahan = '0';
          newData.biayaServices = '0';
          newData.routerText = 'ZTE';
          newData.routerQty = '1';
          newData.catatan = isLoyaltyPromo ? LOYALTY_PROMO : 'REGULER PROMO JULY 2026 - NAB';
        } else if (isRegularFs && newData.paketLayanan === 'Fiber' && ['100 Mbps + STB V.3 + DramaFlix', '150 Mbps + STB V.3 + DramaFlix', '200 Mbps + STB V.3 + DramaFlix', '100 Mbps + STB Vision+ + DramaFlix', '150 Mbps + STB Vision+ + DramaFlix', '200 Mbps + STB Vision+ + DramaFlix'].includes(newData.paketSpec)) {
          // OVERRIDE FOR FIBER 100, 150, 200 Mbps + STB + DramaFlix
          newData.vas = [
            'DramaFlix +50Mbps',
            'Speedboost +50Mbps',
            'CBN Fiber July 2026 Package 2 (100, 150, & 200 Mbps)',
            'Trend Micro Maximum Security 1 Months - 1 Device (Free)'
          ];

          let basicPrice = 199000;
          if (newData.paketSpec.startsWith('150 Mbps')) basicPrice = 229000;
          if (newData.paketSpec.startsWith('200 Mbps')) basicPrice = 339000;

          const isVisionPlusBundle = newData.paketSpec.includes('+ STB Vision+');
          const selectedSmartbox = isVisionPlusBundle ? 'STB Vision+' : 'DensTV V.3';
          const selectedQty = parseInt(newData.smartboxQty) > 0 ? newData.smartboxQty : '1';

          newData.biayaPaket = resolveOverridePrice(basicPrice);
          newData.biayaPemasangan = '0';
          newData.smartboxText = selectedSmartbox;
          newData.smartboxQty = selectedQty;
          newData.biayaPerangkat = calculatePerangkatTotal(
            selectedSmartbox,
            selectedQty,
            newData.routerPrice,
            newData.routerQty,
            newData.customPrice,
            newData.customQty,
            newData.promoTerm,
            newData.area
          ).toString();
          newData.biayaAddons = '0';
          newData.biayaLainnya = '5000';
          newData.biayaTambahan = (15000 * getPromoMultiplier(newData.promoTerm)).toString();
          newData.biayaServices = '0';
          newData.routerText = 'ZTE';
          newData.routerQty = '1';
          newData.catatan = isLoyaltyPromo ? LOYALTY_PROMO : 'REGULER PROMO JULY 2026 - NAB';
        } else if (isRegularFs && newData.paketLayanan === 'Safe' && newData.paketSpec === '20 Mbps') {
          // OVERRIDE FOR FIBER SAFE 20 Mbps
          newData.vas = [
            'CBN Fiber Safe July 2026 Package 1 (15 & 20 Mbps)'
          ];
          newData.biayaPaket = resolveOverridePrice(189000);
          newData.biayaPemasangan = '0';
          newData.biayaPerangkat = '0';
          newData.biayaAddons = '0';
          newData.biayaLainnya = '5000';
          newData.biayaTambahan = '0';
          newData.biayaServices = '0';
          newData.routerText = 'ZTE';
          newData.routerQty = '1';
          newData.catatan = isLoyaltyPromo ? LOYALTY_PROMO : 'Reguler Promo July 2026 - NAB';
        } else if (isRegularFs && newData.paketLayanan === 'Safe' && newData.paketSpec === '20 Mbps + DramaFlix') {
          // OVERRIDE FOR FIBER SAFE 20 Mbps + DramaFlix
          newData.vas = [
            'DramaFlix +50Mbps',
            'CBN Fiber Safe July 2026 Package 1 (15 & 20 Mbps)'
          ];
          newData.biayaPaket = resolveOverridePrice(189000);
          newData.biayaPemasangan = '0';
          newData.biayaPerangkat = '0';
          newData.biayaAddons = '0';
          newData.biayaLainnya = '5000';
          newData.biayaTambahan = (15000 * getPromoMultiplier(newData.promoTerm)).toString();
          newData.biayaServices = '0';
          newData.routerText = 'ZTE';
          newData.routerQty = '1';
          newData.catatan = isLoyaltyPromo ? LOYALTY_PROMO : 'Reguler Promo July 2026 - NAB';
        } else if (isRegularFs && newData.paketLayanan === 'Safe' && ['20 Mbps + STB V.3', '20 Mbps + STB Vision+'].includes(newData.paketSpec)) {
          // OVERRIDE FOR FIBER SAFE 20 Mbps + STB V.3 / STB Vision+
          newData.vas = [
            'Genflix Premium (Free)',
            'Speedboost +50Mbps',
            'CBN Fiber Safe July 2026 Package 1 (15 & 20 Mbps)'
          ];
          const isVisionPlusBundle = newData.paketSpec.includes('+ STB Vision+');
          const selectedSmartbox = isVisionPlusBundle ? 'STB Vision+' : 'DensTV V.3';
          const selectedQty = parseInt(newData.smartboxQty) > 0 ? newData.smartboxQty : '1';
          newData.biayaPaket = resolveOverridePrice(189000);
          newData.biayaPemasangan = '0';
          newData.smartboxText = selectedSmartbox;
          newData.smartboxQty = selectedQty;
          newData.biayaPerangkat = calculatePerangkatTotal(
            selectedSmartbox,
            selectedQty,
            newData.routerPrice,
            newData.routerQty,
            newData.customPrice,
            newData.customQty,
            newData.promoTerm,
            newData.area
          ).toString();
          newData.biayaAddons = '0';
          newData.biayaLainnya = '5000';
          newData.biayaTambahan = '0';
          newData.biayaServices = '0';
          newData.routerText = 'ZTE';
          newData.routerQty = '1';
          newData.catatan = isLoyaltyPromo ? LOYALTY_PROMO : 'Reguler Promo July 2026 - NAB';
        } else if (isRegularFs && newData.paketLayanan === 'Safe' && ['100 Mbps', '150 Mbps', '200 Mbps'].includes(newData.paketSpec)) {
          // OVERRIDE FOR FIBER SAFE 100, 150, 200 Mbps
          newData.vas = [
            'CBN Fiber Safe July 2026 Package 2 (100, 150 & 200 Mbps)',
            'Trend Micro Maximum Security 1 Months - 1 Device (Free)'
          ];
          
          let basicPrice = 219000;
          if (newData.paketSpec === '150 Mbps') basicPrice = 249000;
          if (newData.paketSpec === '200 Mbps') basicPrice = 359000;
          
          newData.biayaPaket = resolveOverridePrice(basicPrice);
          newData.biayaPemasangan = '0';
          newData.biayaPerangkat = '0';
          newData.biayaAddons = '0';
          newData.biayaLainnya = '5000';
          newData.biayaTambahan = '0';
          newData.biayaServices = '0';
          newData.routerText = 'ZTE';
          newData.routerQty = '1';
          newData.catatan = isLoyaltyPromo ? LOYALTY_PROMO : 'Reguler Promo July 2026 - NAB';
        } else if (isRegularFs && newData.paketLayanan === 'Safe' && ['100 Mbps + DramaFlix', '150 Mbps + DramaFlix', '200 Mbps + DramaFlix'].includes(newData.paketSpec)) {
          // OVERRIDE FOR FIBER SAFE 100, 150, 200 Mbps + DramaFlix
          newData.vas = [
            'DramaFlix +50Mbps',
            'CBN Fiber Safe July 2026 Package 2 (100, 150 & 200 Mbps)',
            'Trend Micro Maximum Security 1 Months - 1 Device (Free)'
          ];

          let basicPrice = 219000;
          if (newData.paketSpec.startsWith('150 Mbps')) basicPrice = 249000;
          if (newData.paketSpec.startsWith('200 Mbps')) basicPrice = 359000;

          newData.biayaPaket = resolveOverridePrice(basicPrice);
          newData.biayaPemasangan = '0';
          newData.biayaPerangkat = '0';
          newData.biayaAddons = '0';
          newData.biayaLainnya = '5000';
          newData.biayaTambahan = (15000 * getPromoMultiplier(newData.promoTerm)).toString();
          newData.biayaServices = '0';
          newData.routerText = 'ZTE';
          newData.routerQty = '1';
          newData.catatan = isLoyaltyPromo ? LOYALTY_PROMO : 'Reguler Promo July 2026 - NAB';
        } else if (isRegularFs && newData.paketLayanan === 'Safe' && ['100 Mbps + STB V.3', '150 Mbps + STB V.3', '200 Mbps + STB V.3', '100 Mbps + STB Vision+', '150 Mbps + STB Vision+', '200 Mbps + STB Vision+'].includes(newData.paketSpec)) {
          // OVERRIDE FOR FIBER SAFE 100, 150, 200 Mbps + STB V.3 / STB Vision+
          newData.vas = [
            'Speedboost +50Mbps',
            'CBN Fiber Safe July 2026 Package 2 (100, 150 & 200 Mbps)',
            'Trend Micro Maximum Security 1 Months - 1 Device (Free)'
          ];

          let basicPrice = 219000;
          if (newData.paketSpec.startsWith('150 Mbps')) basicPrice = 249000;
          if (newData.paketSpec.startsWith('200 Mbps')) basicPrice = 359000;

          const isVisionPlusBundle = newData.paketSpec.includes('+ STB Vision+');
          const selectedSmartbox = isVisionPlusBundle ? 'STB Vision+' : 'DensTV V.3';
          const selectedQty = parseInt(newData.smartboxQty) > 0 ? newData.smartboxQty : '1';

          newData.biayaPaket = resolveOverridePrice(basicPrice);
          newData.biayaPemasangan = '0';
          newData.smartboxText = selectedSmartbox;
          newData.smartboxQty = selectedQty;
          newData.biayaPerangkat = calculatePerangkatTotal(
            selectedSmartbox,
            selectedQty,
            newData.routerPrice,
            newData.routerQty,
            newData.customPrice,
            newData.customQty,
            newData.promoTerm,
            newData.area
          ).toString();
          newData.biayaAddons = '0';
          newData.biayaLainnya = '5000';
          newData.biayaTambahan = '0';
          newData.biayaServices = '0';
          newData.routerText = 'ZTE';
          newData.routerQty = '1';
          newData.catatan = isLoyaltyPromo ? LOYALTY_PROMO : 'Reguler Promo July 2026 - NAB';
        } else if (isRegularFs && newData.paketLayanan === 'Safe' && ['100 Mbps + STB V.3 + DramaFlix', '150 Mbps + STB V.3 + DramaFlix', '200 Mbps + STB V.3 + DramaFlix', '100 Mbps + STB Vision+ + DramaFlix', '150 Mbps + STB Vision+ + DramaFlix', '200 Mbps + STB Vision+ + DramaFlix'].includes(newData.paketSpec)) {
          // OVERRIDE FOR FIBER SAFE 100, 150, 200 Mbps + STB + DramaFlix
          newData.vas = [
            'DramaFlix +50Mbps',
            'Speedboost +50Mbps',
            'CBN Fiber Safe July 2026 Package 2 (100, 150 & 200 Mbps)',
            'Trend Micro Maximum Security 1 Months - 1 Device (Free)'
          ];

          let basicPrice = 219000;
          if (newData.paketSpec.startsWith('150 Mbps')) basicPrice = 249000;
          if (newData.paketSpec.startsWith('200 Mbps')) basicPrice = 359000;

          const isVisionPlusBundle = newData.paketSpec.includes('+ STB Vision+');
          const selectedSmartbox = isVisionPlusBundle ? 'STB Vision+' : 'DensTV V.3';
          const selectedQty = parseInt(newData.smartboxQty) > 0 ? newData.smartboxQty : '1';

          newData.biayaPaket = resolveOverridePrice(basicPrice);
          newData.biayaPemasangan = '0';
          newData.smartboxText = selectedSmartbox;
          newData.smartboxQty = selectedQty;
          newData.biayaPerangkat = calculatePerangkatTotal(
            selectedSmartbox,
            selectedQty,
            newData.routerPrice,
            newData.routerQty,
            newData.customPrice,
            newData.customQty,
            newData.promoTerm,
            newData.area
          ).toString();
          newData.biayaAddons = '0';
          newData.biayaLainnya = '5000';
          newData.biayaTambahan = (15000 * getPromoMultiplier(newData.promoTerm)).toString();
          newData.biayaServices = '0';
          newData.routerText = 'ZTE';
          newData.routerQty = '1';
          newData.catatan = isLoyaltyPromo ? LOYALTY_PROMO : 'Reguler Promo July 2026 - NAB';
        } else if (isRegularFs && newData.paketLayanan === 'Fiber' && newData.paketSpec === '20 Mbps') {
          // OVERRIDE FOR FIBER 20 Mbps
          newData.vas = [
            'CBN Fiber July 2026 Package 1 (15 & 20 Mbps)'
          ];
          newData.biayaPaket = resolveOverridePrice(169000);
          newData.biayaPemasangan = '0';
          newData.biayaPerangkat = '0';
          newData.biayaAddons = '0';
            newData.biayaLainnya = '5000';
          newData.biayaServices = '0';
          newData.routerText = 'ZTE';
          newData.routerQty = '1';
          newData.catatan = isLoyaltyPromo ? LOYALTY_PROMO : 'REGULER PROMO JULY 2026 - NAB';
        } else if (isRegularFs && newData.paketLayanan === 'Fiber' && newData.paketSpec === '20 Mbps + DramaFlix') {
          // OVERRIDE FOR FIBER 20 Mbps + DramaFlix
          newData.vas = [
            'DramaFlix +50Mbps',
            'CBN Fiber July 2026 Package 1 (15 & 20 Mbps)'
          ];
          newData.biayaPaket = resolveOverridePrice(169000);
          newData.biayaPemasangan = '0';
          newData.biayaPerangkat = '0';
          newData.biayaAddons = '0';
            newData.biayaLainnya = '5000';
          newData.biayaTambahan = (15000 * getPromoMultiplier(newData.promoTerm)).toString();
          newData.biayaServices = '0';
          newData.routerText = 'ZTE';
          newData.routerQty = '1';
          newData.catatan = isLoyaltyPromo ? LOYALTY_PROMO : 'REGULER PROMO JULY 2026 - NAB';
        } else if (isRegularFs && newData.paketLayanan === 'Fiber' && ['20 Mbps + STB V.3', '20 Mbps + STB Vision+'].includes(newData.paketSpec)) {
          // OVERRIDE FOR FIBER 20 Mbps + STB V.3 / STB Vision+
          newData.vas = [
            'Genflix Premium (Free)',
            'Speedboost +50Mbps',
            'CBN Fiber July 2026 Package 1 (15 & 20 Mbps)'
          ];
          const isVisionPlusBundle = newData.paketSpec.includes('+ STB Vision+');
          const selectedSmartbox = isVisionPlusBundle ? 'STB Vision+' : 'DensTV V.3';
          const selectedQty = parseInt(newData.smartboxQty) > 0 ? newData.smartboxQty : '1';
          newData.biayaPaket = resolveOverridePrice(169000);
          newData.biayaPemasangan = '0';
          newData.smartboxText = selectedSmartbox;
          newData.smartboxQty = selectedQty;
          newData.biayaPerangkat = calculatePerangkatTotal(
            selectedSmartbox,
            selectedQty,
            newData.routerPrice,
            newData.routerQty,
            newData.customPrice,
            newData.customQty,
            newData.promoTerm,
            newData.area
          ).toString();
          newData.biayaAddons = '0';
          newData.biayaLainnya = '5000';
          newData.biayaTambahan = '0';
          newData.biayaServices = '0';
          newData.routerText = 'ZTE';
          newData.routerQty = '1';
          newData.catatan = isLoyaltyPromo ? LOYALTY_PROMO : 'REGULER PROMO JULY 2026 - NAB';
        } else if (isRegularFs && newData.paketLayanan === 'Fiber' && newData.paketSpec === '300 Mbps') {
          // OVERRIDE FOR FIBER 300 Mbps
          newData.vas = [
            'CBN Fiber July 2026 Package 3 (300 Mbps)',
            'Trend Micro Maximum Security 1 Months - 1 Device (Free)'
          ];
          newData.biayaPaket = resolveOverridePrice(429000);
          newData.biayaPemasangan = '0';
          newData.biayaPerangkat = '0';
          newData.biayaAddons = '0';
            newData.biayaLainnya = '5000';
          newData.biayaServices = '0';
          newData.routerText = 'ZTE';
          newData.routerQty = '1';
          newData.catatan = isLoyaltyPromo ? LOYALTY_PROMO : 'REGULER PROMO JULY 2026 - NAB';
        } else if (isRegularFs && newData.paketLayanan === 'Fiber' && newData.paketSpec === '300 Mbps + DramaFlix') {
          // OVERRIDE FOR FIBER 300 Mbps + DramaFlix
          newData.vas = [
            'DramaFlix +50Mbps',
            'CBN Fiber July 2026 Package 3 (300 Mbps)',
            'Trend Micro Maximum Security 1 Months - 1 Device (Free)'
          ];
          newData.biayaPaket = resolveOverridePrice(429000);
          newData.biayaPemasangan = '0';
          newData.biayaPerangkat = '0';
          newData.biayaAddons = '0';
            newData.biayaLainnya = '5000';
          newData.biayaServices = '0';
          newData.biayaTambahan = (15000 * getPromoMultiplier(newData.promoTerm)).toString();
          newData.routerText = 'ZTE';
          newData.routerQty = '1';
          newData.catatan = isLoyaltyPromo ? LOYALTY_PROMO : 'Regular Promo July 2026 - NAB';
        } else if (isRegularFs && newData.paketLayanan === 'Fiber' && ['300 Mbps + STB V.3', '300 Mbps + STB Vision+'].includes(newData.paketSpec)) {
          // OVERRIDE FOR FIBER 300 Mbps + STB V.3 / STB Vision+
          newData.vas = [
            'Speedboost +50Mbps',
            'CBN Fiber July 2026 Package 3 (300 Mbps)',
            'Trend Micro Maximum Security 1 Months - 1 Device (Free)'
          ];
          const isVisionPlusBundle = newData.paketSpec.includes('+ STB Vision+');
          const selectedSmartbox = isVisionPlusBundle ? 'STB Vision+' : 'DensTV V.3';
          const selectedQty = parseInt(newData.smartboxQty) > 0 ? newData.smartboxQty : '1';
          newData.biayaPaket = resolveOverridePrice(429000);
          newData.biayaPemasangan = '0';
          newData.smartboxText = selectedSmartbox;
          newData.smartboxQty = selectedQty;
          newData.biayaPerangkat = calculatePerangkatTotal(
            selectedSmartbox,
            selectedQty,
            newData.routerPrice,
            newData.routerQty,
            newData.customPrice,
            newData.customQty,
            newData.promoTerm,
            newData.area
          ).toString();
          newData.biayaAddons = '0';
          newData.biayaLainnya = '5000';
          newData.biayaTambahan = '0';
          newData.biayaServices = '0';
          newData.routerText = 'ZTE';
          newData.routerQty = '1';
          newData.catatan = isLoyaltyPromo ? LOYALTY_PROMO : 'REGULER PROMO JULY 2026 - NAB';
        } else if (isRegularFs && newData.paketLayanan === 'Safe' && newData.paketSpec === '300 Mbps') {
          // OVERRIDE FOR FIBER SAFE 300 Mbps
          newData.vas = [
            'CBN Fiber Safe July 2026 Package 3 (300 Mbps)',
            'Trend Micro Maximum Security 1 Months - 1 Device (Free)'
          ];
          newData.biayaPaket = resolveOverridePrice(449000);
          newData.biayaPemasangan = '0';
          newData.biayaPerangkat = '0';
          newData.biayaAddons = '0';
          newData.biayaLainnya = '5000';
          newData.biayaTambahan = '0';
          newData.biayaServices = '0';
          newData.routerText = 'ZTE';
          newData.routerQty = '1';
          newData.catatan = isLoyaltyPromo ? LOYALTY_PROMO : 'Reguler Promo July 2026 - NAB';
        } else if (isRegularFs && newData.paketLayanan === 'Safe' && newData.paketSpec === '300 Mbps + DramaFlix') {
          // OVERRIDE FOR FIBER SAFE 300 Mbps + DramaFlix
          newData.vas = [
            'DramaFlix +50Mbps',
            'CBN Fiber Safe July 2026 Package 3 (300 Mbps)',
            'Trend Micro Maximum Security 1 Months - 1 Device (Free)'
          ];
          newData.biayaPaket = resolveOverridePrice(449000);
          newData.biayaPemasangan = '0';
          newData.biayaPerangkat = '0';
          newData.biayaAddons = '0';
          newData.biayaLainnya = '5000';
          newData.biayaTambahan = (15000 * getPromoMultiplier(newData.promoTerm)).toString();
          newData.biayaServices = '0';
          newData.routerText = 'ZTE';
          newData.routerQty = '1';
          newData.catatan = isLoyaltyPromo ? LOYALTY_PROMO : 'Reguler Promo July 2026 - NAB';
        } else if (isRegularFs && newData.paketLayanan === 'Safe' && ['300 Mbps + STB V.3', '300 Mbps + STB Vision+'].includes(newData.paketSpec)) {
          // OVERRIDE FOR FIBER SAFE 300 Mbps + STB V.3 / STB Vision+
          newData.vas = [
            'Speedboost +50Mbps',
            'CBN Fiber Safe July 2026 Package 3 (300 Mbps)',
            'Trend Micro Maximum Security 1 Months - 1 Device (Free)'
          ];
          const isVisionPlusBundle = newData.paketSpec.includes('+ STB Vision+');
          const selectedSmartbox = isVisionPlusBundle ? 'STB Vision+' : 'DensTV V.3';
          const selectedQty = parseInt(newData.smartboxQty) > 0 ? newData.smartboxQty : '1';
          newData.biayaPaket = resolveOverridePrice(449000);
          newData.biayaPemasangan = '0';
          newData.smartboxText = selectedSmartbox;
          newData.smartboxQty = selectedQty;
          newData.biayaPerangkat = calculatePerangkatTotal(
            selectedSmartbox,
            selectedQty,
            newData.routerPrice,
            newData.routerQty,
            newData.customPrice,
            newData.customQty,
            newData.promoTerm,
            newData.area
          ).toString();
          newData.biayaAddons = '0';
          newData.biayaLainnya = '5000';
          newData.biayaTambahan = '0';
          newData.biayaServices = '0';
          newData.routerText = 'ZTE';
          newData.routerQty = '1';
          newData.catatan = isLoyaltyPromo ? LOYALTY_PROMO : 'Reguler Promo July 2026 - NAB';
        } else if (isRegularFs && newData.paketLayanan === 'Safe' && ['500 Mbps', '1 Gbps'].includes(newData.paketSpec)) {
          // OVERRIDE FOR FIBER SAFE 500 Mbps & 1 Gbps
          newData.vas = [
            'CBN Fiber Safe July 2026 Package 4 Vision+ (500Mbps & 1Gbps)',
            'Trend Micro Maximum Security 1 Months - 1 Device (Free)'
          ];
          const isOneGbps = newData.paketSpec === '1 Gbps';
          const basicPrice = isOneGbps ? 1399000 : 799000;
          const isAdvancePay = Boolean(newData.promoTerm && newData.promoTerm.includes('Advance Pay'));
          newData.biayaPaket = resolveOverridePrice(basicPrice);
          newData.biayaPemasangan = isOneGbps && !isAdvancePay ? '1500000' : '0';
          newData.biayaPerangkat = '0';
          newData.biayaAddons = '0';
          newData.biayaLainnya = '5000';
          newData.biayaTambahan = '0';
          newData.biayaServices = '0';
          newData.routerText = 'ZTE';
          newData.routerQty = '1';
          newData.catatan = isLoyaltyPromo ? LOYALTY_PROMO : 'Reguler Promo July 2026 - NAB';
        } else {
          if (areaData && areaData[category] && newData.paketSpec) {
            if (newData.promoTerm?.includes('Bulanan') && areaData[category].monthlyPrices?.[newData.paketSpec]) {
              newData.biayaPaket = areaData[category].monthlyPrices[newData.paketSpec].basicPrice.toString();
              newData.biayaPemasangan = areaData[category].monthlyPrices[newData.paketSpec].setupFee.toString();
            } else {
              const prices = areaData[category].prices?.[newData.promoTerm];
              if (prices && prices[newData.paketSpec] !== undefined) {
                newData.biayaPaket = prices[newData.paketSpec].toString();
              } else {
                newData.biayaPaket = '0';
              }
              if (newData.promoTerm && newData.promoTerm.includes('Advance Pay')) {
                newData.biayaPemasangan = '0';
              } else if (areaData[category].monthlyPrices?.[newData.paketSpec]) {
                newData.biayaPemasangan = areaData[category].monthlyPrices[newData.paketSpec].setupFee.toString();
              }
            }
            newData.biayaLainnya = '5000';
            const fixedSetupFee = getFixedAreaSetupFee(newData.area, newData.promoTerm, newData.paketSpec);
            if (fixedSetupFee !== null) {
              newData.biayaPemasangan = fixedSetupFee;
            }
          } else if (name === 'paketSpec' && !newData.paketSpec) {
            newData.biayaPaket = '0';
          }
        }

        // Seluruh service & promo di area PIK (PIK 1 JMS, PIK 2 JMS, Golf Island) menggunakan VAS dan router yang sama:
        // VAS: Dens Go Premium (Free) & Drama Hits (Free), Router: Huawei dari JMS (1 Unit)
        if (JMS_AREAS.includes(newData.area)) {
          newData.vas = ['Dens Go Premium (Free)', 'Drama Hits (Free)'];
          newData.biayaTambahan = '0';
          newData.biayaServices = '0';
          newData.biayaAddons = '0';
          newData.routerText = 'Huawei dari JMS';
          newData.routerQty = newData.routerQty && Number(newData.routerQty) > 0 ? newData.routerQty : '1';
        }

        const autoNotes = getAutoNotes(newData.area, category, newData.promoTerm);
        if (autoNotes) {
          newData.catatan = autoNotes;
        }
        
        // Recalculate VAS & STB device total based on promo term
        if (!hasBundledStb(newData.paketSpec) && newData.smartboxText && SMARTBOX_PRICES[newData.smartboxText]) {
          newData.biayaPerangkat = calculatePerangkatTotal(
            newData.smartboxText,
            newData.smartboxQty,
            newData.routerPrice,
            newData.routerQty,
            newData.customPrice,
            newData.customQty,
            newData.promoTerm,
            newData.area
          ).toString();
        }

        if (newData.vas && Array.isArray(newData.vas)) {
          const m = getPromoMultiplier(newData.promoTerm);
          let totalServices = 0;
          let totalTambahanFromVas = 0;
          newData.vas.forEach((val: string) => {
            if (!val) return;
            const vasItem = VAS_DATA.find(v => v.name === val);
            if (vasItem) {
              if (val.toLowerCase().includes('dramaflix')) {
                totalTambahanFromVas += (vasItem.price * m);
              } else {
                totalServices += (vasItem.price * m);
              }
            }
          });
          newData.biayaServices = totalServices.toString();
          newData.biayaTambahan = totalTambahanFromVas.toString();
        }
      }
      
      if (['smartboxText', 'smartboxQty', 'routerQty', 'customQty', 'routerPrice', 'customPrice'].includes(name)) {
        const sBox = name === 'smartboxText' ? value : newData.smartboxText;
        if (sBox && SMARTBOX_PRICES[sBox] && name === 'smartboxText' && !newData.smartboxQty) {
          newData.smartboxQty = '1';
        }
        newData.biayaPerangkat = calculatePerangkatTotal(
          sBox,
          name === 'smartboxQty' ? value : newData.smartboxQty,
          name === 'routerPrice' ? value : newData.routerPrice,
          name === 'routerQty' ? value : newData.routerQty,
          name === 'customPrice' ? value : newData.customPrice,
          name === 'customQty' ? value : newData.customQty,
          newData.promoTerm,
          newData.area
        ).toString();
      }
      
      return newData;
    });
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const target = e.target as HTMLInputElement;
    applyFieldChange(target.name, target.value, target.type, target.checked);
  };

  const handlePackageCardSelect = (cat: 'Fiber' | 'Safe' | 'Soho') => {
    setIsVasLocked(true);
    setFormData(prev => {
      const inJms = JMS_AREAS.includes(prev.area) || isJmsMode;
      const nextArea = inJms ? prev.area : (cat === 'Soho' ? 'Pro' : 'Regular FS');
      if (prev.paketLayanan === cat && prev.area === nextArea) {
        return prev;
      }

      const nextAreaData = PACKAGES_DATA[nextArea] || {};
      const nextCategory = CATEGORY_MAP[cat];
      const newTerms = (nextAreaData[nextCategory]?.terms) || [];
      const nextTerm = newTerms.includes(prev.promoTerm)
        ? prev.promoTerm
        : (newTerms[0] || 'Bulanan (Regular)');

      const nextData = {
        ...prev,
        area: nextArea,
        paketLayanan: cat,
        promoTerm: nextTerm,
        paketSpec: '',
        biayaPaket: '0',
        biayaPemasangan: '0',
        biayaTambahan: '0',
        biayaServices: '0',
        biayaAddons: '0',
        biayaPerangkat: '0',
        ...(inJms
          ? {
              vas: ['Dens Go Premium (Free)', 'Drama Hits (Free)'],
              routerText: 'Huawei dari JMS',
              routerQty: prev.routerQty && Number(prev.routerQty) > 0 ? prev.routerQty : '1',
            }
          : {
              vas: [],
              routerText: '',
              routerQty: '',
              smartboxText: '',
              smartboxQty: '',
            }),
      };

      const autoNotes = getAutoNotes(nextArea, nextCategory, nextTerm);
      if (autoNotes) {
        nextData.catatan = autoNotes;
      }

      return nextData;
    });
  };

  const handleNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    const numericValue = value.replace(/[^0-9]/g, '');
    setFormData(prev => ({ ...prev, [name]: numericValue }));
  };

  const handleIdNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { value } = e.target;
    setFormData(prev => {
      if (prev.idType === 'Paspor') {
        const cleanPassport = value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);
        return { ...prev, ktp: cleanPassport };
      }
      const cleanKtp = value.replace(/[^0-9]/g, '').slice(0, 16);
      return { ...prev, ktp: cleanKtp };
    });
  };

  useEffect(() => {
    const hargaPaket = Number(formData.biayaPaket) || 0;
    const hargaVas = Number(formData.biayaServices) || 0;
    const hargaInstalasi = Number(formData.biayaPemasangan) || 0;
    const hargaTambahan = Number(formData.biayaTambahan) || 0;
    const hargaAddons = Number(formData.biayaAddons) || 0;
    const hargaPerangkat = Number(formData.biayaPerangkat) || 0;
    const hargaLainnya = Number(formData.biayaLainnya) || 0;

    let diskonPromo = 0;
    if (formData.promo === 'Diskon 50K') diskonPromo = 50000;
    
    let instalasiAkhir = hargaInstalasi;
    if (formData.promo === 'Free Instalasi') {
      instalasiAkhir = 0; 
    }

    const arpu = Math.max(0, hargaPaket + hargaVas + instalasiAkhir + hargaTambahan + hargaAddons + hargaPerangkat - diskonPromo);
    const subtotalPpn = arpu + hargaLainnya;
    const ppn = Math.max(0, Math.round(subtotalPpn * 0.11));
    const materai = arpu >= 5000000 ? 10000 : 0;
    const total = Math.max(0, subtotalPpn + ppn + materai);

    setKalkulasi({ arpu, materai, ppn, total });
  }, [formData.biayaPaket, formData.biayaServices, formData.biayaPemasangan, formData.biayaTambahan, formData.biayaAddons, formData.biayaPerangkat, formData.biayaLainnya, formData.promo]);



  const getPromoMultiplier = (term: string) => {
    if (!term) return 1;
    if (term.includes('Advance Pay 5')) return 5;
    if (term.includes('Advance Pay 6')) return 6;
    if (term.includes('Advance Pay 9')) return 9;
    if (term.includes('Advance Pay 12')) return 12;
    return 1;
  };

  const formatRupiah = (angka: number | string) => {
    if (angka === 0 || angka === '0') return 'Rp 0';
    if (!angka) return '';
    return 'Rp ' + angka.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  };

  const getHari = (dateString: string) => {
    if (!dateString) return '';
    const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const d = new Date(dateString);
    return days[d.getDay()];
  };

  const handleSingleVasChange = (index: number, selectedOption: any) => {
    const selectedValue = selectedOption ? selectedOption.value : '';
    
    setFormData(prev => {
      const rawVas = [...prev.vas];
      while (rawVas.length <= Math.max(3, index)) rawVas.push(''); // Ensure array covers all visible slots
      rawVas[index] = selectedValue;
      const newVas = sortVasList(rawVas);
      
      const m = getPromoMultiplier(prev.promoTerm);
        let totalServices = 0;
      let totalTambahanFromVas = 0;
      newVas.forEach((val: string) => {
        if (!val) return;
        const vasItem = VAS_DATA.find(v => v.name === val);
        if (vasItem) {
          if (val.toLowerCase().includes('dramaflix')) {
              totalTambahanFromVas += (vasItem.price * m);
            } else {
            totalServices += (vasItem.price * m);
          }
        }
      });
      
      const perangkatTotal = calculatePerangkatTotal(
        prev.smartboxText,
        prev.smartboxQty,
        prev.routerPrice,
        prev.routerQty,
        prev.customPrice,
        prev.customQty,
        prev.promoTerm,
        prev.area
      );
      
      const baseLainnya = 5000;
      
      const hasDramaFlixInSpec = Boolean(prev.paketSpec?.includes('+ DramaFlix'));
      const nextBiayaTambahan = totalTambahanFromVas > 0
        ? totalTambahanFromVas.toString()
        : (hasDramaFlixInSpec ? (15000 * m).toString() : '0');

      return {
        ...prev,
        vas: newVas,
        biayaServices: totalServices.toString(),
        biayaTambahan: nextBiayaTambahan,
        biayaLainnya: baseLainnya.toString(),
        biayaPerangkat: perangkatTotal.toString()
      };
    });
  };

  const failValidation = (message: string, fieldName?: string) => {
    setStepError(message);
    if (fieldName && typeof document !== 'undefined') {
      const el = document.querySelector(`[name="${fieldName}"]`) as HTMLElement | null;
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => el.focus({ preventScroll: true }), 250);
        return;
      }
    }
    formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleNext = () => {
    setStepError(null);
    if (currentStep === 1) {
        if (!formData.namaLengkap || formData.namaLengkap.trim() === '') {
          failValidation("Nama Lengkap wajib diisi.", "namaLengkap");
          return;
        }
        if (!formData.tempatLahir || formData.tempatLahir.trim() === '') {
          failValidation("Tempat Lahir wajib diisi.", "tempatLahir");
          return;
        }
        if (!formData.tanggalLahir || formData.tanggalLahir.trim() === '') {
          failValidation("Tanggal Lahir wajib diisi.", "tanggalLahir");
          return;
        }
        if (!formData.jenisKelamin || formData.jenisKelamin === '') {
          failValidation("Jenis Kelamin wajib dipilih.", "jenisKelamin");
          return;
        }
        if ((isJmsMode || isJmsArea) && formData.idType === 'Paspor') {
          if (!formData.ktp || formData.ktp.trim().length < 5) {
            failValidation("Nomor Paspor wajib diisi (minimal 5 karakter).", "ktp");
            return;
          }
        } else if (!formData.ktp || formData.ktp.length !== 16) {
          failValidation("Nomor Identitas (KTP) harus diisi dan berjumlah tepat 16 digit angka.", "ktp");
          return;
        }
        if (!formData.telpSelular || formData.telpSelular.trim() === '') {
          failValidation("Telepon Selular wajib diisi.", "telpSelular");
          return;
        }
    }
    if (currentStep === 2) {
        if (!formData.alamat || formData.alamat.trim() === '') {
          failValidation("Alamat Lengkap wajib diisi.", "alamat");
          return;
        }
        if (!formData.statusKepemilikan || formData.statusKepemilikan.trim() === '') {
          failValidation("Status Kepemilikan (Pemilik/Penyewa) wajib dipilih.", "statusKepemilikan");
          return;
        }
        if (!formData.email || formData.email.trim() === '') {
          failValidation("Alamat Email Pelanggan wajib diisi.", "email");
          return;
        }
      }
      if (currentStep === 3) {
      if (!formData.paketSpec || formData.paketSpec.trim() === '') {
        failValidation("Kecepatan paket layanan wajib dipilih.", "paketSpec");
        return;
      }
      const rPrice = parseInt(formData.routerPrice) || 0;
      const rQty = parseInt(formData.routerQty) || 0;
      if ((formData.routerText || rPrice > 0) && rQty <= 0) {
        failValidation("Unit (Qty) untuk Wireless Router harus diisi minimal 1.", "routerQty");
        return;
      }
      
      const sQty = parseInt(formData.smartboxQty) || 0;
      if (formData.smartboxText && sQty <= 0) {
        failValidation("Unit (Qty) untuk Smartbox harus diisi minimal 1.", "smartboxQty");
        return;
      }
      
      const cPrice = parseInt(formData.customPrice) || 0;
      const cQty = parseInt(formData.customQty) || 0;
      if ((formData.customText || cPrice > 0) && cQty <= 0) {
        failValidation("Unit (Qty) untuk Custom Perangkat harus diisi minimal 1.", "customQty");
        return;
      }
    }
    if (currentStep === 4) {
        if (!formData.username || formData.username.trim() === '') {
          failValidation("Username wajib diisi.", "username");
          return;
        }
        if (!formData.titikKoordinat || formData.titikKoordinat.trim() === '') {
          failValidation("Titik Koordinat (Tikor) wajib diisi.", "titikKoordinat");
          return;
      }
    }
    if (currentStep < totalSteps) {
      const nextStep = currentStep + 1;
      
      // Auto-save silently if we have at least some basic data
      if (currentStep >= 1 && (formData.namaLengkap || formData.ktp)) {
        handleSaveDraft(true);
      }
      
      goToStep(nextStep);
    }
  };

  const handlePrev = () => {
    if (currentStep > 1) {
      goToStep(currentStep - 1);
    }
  };

  const clearSignature = () => {
    setSignatureData(null);
  };

  const clearCCSignature = () => {
    setCcSignatureData(null);
  };

  const clearLeaderSignature = () => {
    setLeaderSignatureData(null);
  };

  const handleSaveDraft = async (isSilent: boolean | React.MouseEvent = false, isFinal: boolean = false) => {
    const silent = typeof isSilent === 'boolean' ? isSilent : false;
    
    if (!silent) setIsDrafting(true);
    try {
      const nextIsDraft = isFinal ? false : isCurrentlyDraft;
      const payload = {
        id: draftId,
        is_draft: nextIsDraft,
        nama_lengkap: formData.namaLengkap,
        tempat_lahir: formData.tempatLahir,
        tanggal_lahir: formData.tanggalLahir,
        ktp: formData.ktp,
        jenis_kelamin: formData.jenisKelamin,
        telp_selular: formData.telpSelular,
        telp_rumah: formData.telpRumah,
        alamat: formData.alamat,
        rt: formData.rt,
        rw: formData.rw,
        kode_pos: formData.kodePos,
        status_kepemilikan: formData.statusKepemilikan,
        email: formData.email,
        paket_layanan: formData.paketLayanan,
        paket_spec: formData.paketSpec,
        vas: JSON.stringify({
          vas: formData.vas,
          routerText: formData.routerText,
          routerPrice: formData.routerPrice,
          routerQty: formData.routerQty,
          smartboxText: formData.smartboxText,
          smartboxQty: formData.smartboxQty,
          customText: formData.customText,
          customPrice: formData.customPrice,
          customQty: formData.customQty,
          densTvCheck: formData.densTvCheck,
          visionTvCheck: formData.visionTvCheck,
          addon1Check: formData.addon1Check,
          addon1Text: formData.addon1Text,
          area: formData.area,
          promoTerm: formData.promoTerm,
          promo: formData.promo,
          signature_base64: signatureData,
          cc_signature_base64: ccSignatureData,
          salesNameManual: salesNameInput,
          waAccountNote: formData.waAccountNote,
          waAccountNoteCustom: formData.waAccountNoteCustom,
          idType: formData.idType,
          rfsDate: formData.rfsDate,
          jmsPassword: formData.jmsPassword,
          ...(isManualTl ? {
            leaderNameManual: leaderNameInput,
            leader_signature_base64: leaderSignatureData,
          } : {})
        }),
        promo: formData.promoTerm || formData.promo || null,
        router_qty: Number(formData.routerQty) || 0,
        smartbox_qty: Number(formData.smartboxQty) || 0,
        username_zentry: formData.username,
        tgl_pemasangan: formData.tglPemasangan,
        waktu_pemasangan: formData.waktuPemasangan,
        homepass_id: formData.homepassId,
        titik_koordinat: formData.titikKoordinat,
        catatan: formData.catatan,
        cc_nama: formData.ccNama,
        cc_nomor: formData.ccNomor,
        cc_berlaku: formData.ccBerlaku,
        cc_bank: formData.ccBank,
        cc_wewenang: formData.ccWewenang,
        biaya_pemasangan: isFinal && formData.promo === 'Free Instalasi' ? 0 : (Number(formData.biayaPemasangan) || 0),
        biaya_paket: Number(formData.biayaPaket) || 0,
        biaya_tambahan: Number(formData.biayaTambahan) || 0,
        biaya_services: Number(formData.biayaServices) || 0,
        biaya_addons: Number(formData.biayaAddons) || 0,
        biaya_perangkat: Number(formData.biayaPerangkat) || 0,
        biaya_lainnya: Number(formData.biayaLainnya) || 0,
        biaya_administrasi: 5000,
        biaya_ppn: kalkulasi.ppn,
        biaya_total: kalkulasi.total
      };

      const res = await fetch('/api/save-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        let errMsg = "Gagal menyimpan draft";
        try {
          const errData = await res.json();
          errMsg = errData.error || errMsg;
        } catch (e) {}
        if (!silent) throw new Error(errMsg);
        else console.error(errMsg);
      }
      
      const result = await res.json();
      
      if (!silent) {
        alert("Draft berhasil disimpan! Anda bisa melanjutkannya nanti di menu Riwayat.");
      }
      
      let resolvedId: string | null = draftId || null;
      if (!draftId && result.draftId) {
        resolvedId = result.draftId;
        setDraftId(result.draftId);
        const url = new URL(window.location.href);
        url.searchParams.set('draft_id', result.draftId);
        window.history.replaceState(window.history.state || {}, '', url);
      }
      if (isFinal) {
        setIsCurrentlyDraft(false);
      }
      return resolvedId;
    } catch (e: any) {
      if (!silent) alert("Error: " + e.message);
      return draftId || null;
    } finally {
      if (!silent) setIsDrafting(false);
    }
  };

  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => window.URL.revokeObjectURL(url), 1500);
  };

  const convertPdfBlobToJpgBlob = async (pdfBlob: Blob): Promise<Blob> => {
    const pdfjsLib = await import('pdfjs-dist');
    pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;
    const arrayBuffer = await pdfBlob.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;
    const page = await pdf.getPage(1);

    const scale = 2;
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas context null');

    canvas.height = viewport.height;
    canvas.width = viewport.width;
    await page.render({ canvasContext: context, viewport } as any).promise;

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (jpgBlob) => {
          if (jpgBlob) resolve(jpgBlob);
          else reject(new Error('Gagal mengonversi PDF ke JPG'));
        },
        'image/jpeg',
        0.9
      );
    });
  };

  const buildJmsPayload = () => ({
    ...formData,
    signature: signatureData,
    ...(isManualTl
      ? {
          leaderNameManual: leaderNameInput,
          leaderSignatureManual: leaderSignatureData,
        }
      : {}),
  });

  const fetchJmsPdfBlob = async (): Promise<Blob> => {
    const response = await fetch('/api/generate-jms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildJmsPayload()),
    });
    if (!response.ok) throw new Error('Gagal generate Form JMS');
    return await response.blob();
  };

  const [isGeneratingCbn, setIsGeneratingCbn] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState('Menyiapkan dokumen...');

  const fetchCbnPdfUrl = async (overrides?: {
    savedDraftId?: string | null;
    effectiveSalesName?: string;
    effectiveSignature?: string | null;
    effectiveLeaderName?: string;
    effectiveLeaderSignature?: string | null;
  }): Promise<string> => {
    const resolvedSalesName = overrides?.effectiveSalesName ?? (salesNameInput.trim() || (caeName ? caeName.trim() : ''));
    const resolvedSignature = overrides?.effectiveSignature ?? signatureData;
    const resolvedLeaderName = overrides?.effectiveLeaderName ?? (isManualTl ? leaderNameInput.trim() : '');
    const resolvedLeaderSig = overrides?.effectiveLeaderSignature ?? (isManualTl ? leaderSignatureData : null);
    const effectiveBiayaPemasangan = formData.promo === 'Free Instalasi' ? '0' : formData.biayaPemasangan;

    const { data: { user } } = await supabase.auth.getUser();
    let salesSignatureBase64 = null;
    let leaderSignatureBase64 = null;

    if (user) {
      const { data: salesSig } = await supabase.from('signatures').select('signature_url').eq('user_id', user.id).maybeSingle();
      if (salesSig && salesSig.signature_url) salesSignatureBase64 = salesSig.signature_url;

      const { data: profile } = await supabase.from('users').select('supervisor_id').eq('id', user.id).maybeSingle();
      if (profile && profile.supervisor_id) {
        const { data: leaderSig } = await supabase.from('signatures').select('signature_url').eq('user_id', profile.supervisor_id).maybeSingle();
        if (leaderSig && leaderSig.signature_url) leaderSignatureBase64 = leaderSig.signature_url;
      }
    }

    const payload = {
      ...formData,
      id: overrides?.savedDraftId || draftId,
      signature: resolvedSignature,
      ccSignature: ccSignatureData,
      hariPemasangan: getHari(formData.tglPemasangan),
      biayaPemasangan: formatRupiah(effectiveBiayaPemasangan),
      biayaPaket: formatRupiah(formData.biayaPaket),
      biayaTambahan: formatRupiah(formData.biayaTambahan),
      biayaServices: formatRupiah(formData.biayaServices),
      biayaAddons: formatRupiah(formData.biayaAddons),
      biayaPerangkat: formatRupiah(formData.biayaPerangkat),
      biayaLainnya: formatRupiah(formData.biayaLainnya),
      biayaMaterai: kalkulasi.materai > 0 ? formatRupiah(kalkulasi.materai) : '',
      biayaPpn: formatRupiah(kalkulasi.ppn),
      biayaTotal: formatRupiah(kalkulasi.total),
      // Signatures fetched from client-side for dummy DB compatibility
      salesSignatureBase64: salesSignatureBase64 || resolvedSignature,
      leaderSignatureBase64: isManualTl ? resolvedLeaderSig : leaderSignatureBase64,
      salesNameManual: resolvedSalesName,
      ...(isManualTl ? {
        leaderNameManual: resolvedLeaderName,
        leaderSignatureManual: resolvedLeaderSig,
      } : {}),
    };

    const response = await fetch('/api/generate-pdf', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      let errDetails = 'Gagal generate PDF';
      try {
        const errBody = await response.json();
        if (errBody.details) errDetails = errBody.details;
      } catch {}
      throw new Error(errDetails);
    }

    const blob = await response.blob();
    const cachedCbnUrl = window.URL.createObjectURL(blob);
    setPdfBlobUrl(cachedCbnUrl);
    return cachedCbnUrl;
  };

  const handleSubmit = async (
    format: 'pdf' | 'jpg' = 'pdf',
    downloadMode?: 'both' | 'cbn' | 'jms'
  ) => {
    const effectiveSalesName = salesNameInput.trim() || (caeName ? caeName.trim() : '');
    if (!effectiveSalesName) {
      alert("Peringatan: Nama Lengkap Sales wajib diisi!");
      return;
    }
    let effectiveSignature = signatureData;
    if (!effectiveSignature) {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: salesSig } = await supabase.from('signatures').select('signature_url').eq('user_id', user.id).maybeSingle();
        if (salesSig && salesSig.signature_url) {
          effectiveSignature = salesSig.signature_url;
          setSignatureData(salesSig.signature_url);
        }
      }
    }
    if (!effectiveSignature || effectiveSignature.trim() === '') {
      alert("Peringatan: Tanda Tangan Sales wajib diisi!");
      return;
    }
    const effectiveLeaderName = isManualTl ? leaderNameInput.trim() : '';
    const effectiveLeaderSignature = isManualTl ? leaderSignatureData : null;
    if (isManualTl && !effectiveLeaderName) {
      alert("Peringatan: Nama Lengkap Team Leader wajib diisi!");
      return;
    }
    if (isManualTl && (!effectiveLeaderSignature || effectiveLeaderSignature.trim() === '')) {
      alert("Peringatan: Tanda Tangan Team Leader wajib diisi!");
      return;
    }

    if (isJmsArea && !downloadMode) {
      setPendingJmsExportFormat(format);
      return;
    }

    const effectiveMode = downloadMode || 'both';
    setLoadingStatus('Menyimpan data pendaftaran...');
    setIsSubmitting(true);
    try {
      const savedDraftId = await handleSaveDraft(true, true);
      const customerName = formData.namaLengkap || 'Pelanggan';
      const shouldDownloadCbn = !isJmsArea || effectiveMode === 'both' || effectiveMode === 'cbn';
      const shouldDownloadJms = isJmsArea && (effectiveMode === 'both' || effectiveMode === 'jms');

      if (shouldDownloadCbn) {
        setLoadingStatus('Menyusun Formulir CBN...');
        const cachedCbnUrl = await fetchCbnPdfUrl({
          savedDraftId,
          effectiveSalesName,
          effectiveSignature,
          effectiveLeaderName,
          effectiveLeaderSignature,
        });
        if (format === 'jpg') {
          setLoadingStatus('Mengonversi Formulir CBN ke JPG...');
          setIsConvertingToJpg(true);
          try {
            const pdfBlob = await (await fetch(cachedCbnUrl)).blob();
            const jpgBlob = await convertPdfBlobToJpgBlob(pdfBlob);
            triggerBlobDownload(jpgBlob, `Form_ZEntry_${customerName}.jpg`);
          } finally {
            setIsConvertingToJpg(false);
          }
        } else {
          const a = document.createElement('a');
          a.href = cachedCbnUrl;
          a.download = `Form_ZEntry_${customerName}.pdf`;
          document.body.appendChild(a);
          a.click();
          a.remove();
        }
      }

      if (shouldDownloadJms) {
        if (shouldDownloadCbn) {
          // Beri jeda singkat agar browser tidak memblokir unduhan ke-2 secara bersamaan
          await new Promise((resolve) => setTimeout(resolve, 450));
        }
        setLoadingStatus('Menyusun Formulir JMS...');
        const jmsBlob = await fetchJmsPdfBlob();
        const cachedJmsUrl = window.URL.createObjectURL(jmsBlob);
        setJmsBlobUrl(cachedJmsUrl);

        if (format === 'jpg') {
          setLoadingStatus('Mengonversi Formulir JMS ke JPG...');
          const jmsJpgBlob = await convertPdfBlobToJpgBlob(jmsBlob);
          triggerBlobDownload(jmsJpgBlob, `Form_JMS_${customerName}.jpg`);
        } else {
          triggerBlobDownload(jmsBlob, `Form_JMS_${customerName}.pdf`);
        }
      }

      // Langsung tampilkan halaman Pendaftaran Tersimpan tanpa browser alert popup
      setIsSubmitted(true);
      setTimeout(() => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }, 100);
      
    } catch (error: any) {
      console.error(error);
      alert(`Terjadi kesalahan saat generate PDF: ${error.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isJmsArea = JMS_AREAS.includes(formData.area);

  const [isGeneratingSppb, setIsGeneratingSppb] = useState(false);
  const [showSppbDropdown, setShowSppbDropdown] = useState(false);
  const sppbDropdownRef = useRef<HTMLDivElement>(null);

  const [isGeneratingJms, setIsGeneratingJms] = useState(false);
  const [pendingJmsExportFormat, setPendingJmsExportFormat] = useState<'pdf' | 'jpg' | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (sppbDropdownRef.current && !sppbDropdownRef.current.contains(e.target as Node)) {
        setShowSppbDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const downloadSupplementaryForm = async (
    endpoint: string,
    filePrefix: string,
    errorLabel: string,
    format: 'pdf' | 'jpg',
    setBusy: (busy: boolean) => void,
    cachedBlobUrl?: string | null,
    onCacheBlobUrl?: (url: string) => void
  ) => {
    try {
      setBusy(true);
      let blob: Blob;
      if (cachedBlobUrl) {
        const cachedRes = await fetch(cachedBlobUrl);
        blob = await cachedRes.blob();
      } else {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(buildJmsPayload()),
        });

        if (!response.ok) throw new Error(`Gagal generate ${errorLabel}`);
        blob = await response.blob();
        if (onCacheBlobUrl) {
          onCacheBlobUrl(window.URL.createObjectURL(blob));
        }
      }

      const customerName = formData.namaLengkap || 'Pelanggan';
      if (format === 'pdf') {
        triggerBlobDownload(blob, `${filePrefix}_${customerName}.pdf`);
      } else {
        const jpgBlob = await convertPdfBlobToJpgBlob(blob);
        triggerBlobDownload(jpgBlob, `${filePrefix}_${customerName}.jpg`);
      }
    } catch (error: any) {
      console.error(error);
      alert(`Terjadi kesalahan saat generate ${errorLabel}.`);
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadSppb = (format: 'pdf' | 'jpg') =>
    downloadSupplementaryForm('/api/generate-sppb', 'Form_SPPB', 'SPPB', format, setIsGeneratingSppb);

  const handleDownloadJms = (format: 'pdf' | 'jpg') =>
    downloadSupplementaryForm(
      '/api/generate-jms',
      'Form_JMS',
      'Form JMS',
      format,
      setIsGeneratingJms,
      isSubmitted ? jmsBlobUrl : null,
      setJmsBlobUrl
    );

  const handleDownloadBothFromCache = async (format: 'pdf' | 'jpg') => {
    if (format === 'jpg') {
      await handleDownloadJpg();
    } else {
      await handleDownloadPdf();
    }
    await new Promise((resolve) => setTimeout(resolve, 450));
    await handleDownloadJms(format);
  };

  const getOrFetchCbnPdfUrl = async (): Promise<string | null> => {
    if (pdfBlobUrl) return pdfBlobUrl;
    setIsGeneratingCbn(true);
    try {
      return await fetchCbnPdfUrl();
    } catch (e: any) {
      console.error("Gagal generate Form CBN", e);
      alert(`Gagal generate Formulir CBN: ${e.message || 'Terjadi kesalahan'}`);
      return null;
    } finally {
      setIsGeneratingCbn(false);
    }
  };

  const handleDownloadJpg = async (directUrl?: string) => {
    const urlToUse = directUrl || (await getOrFetchCbnPdfUrl());
    if (!urlToUse) return;
    try {
      setIsConvertingToJpg(true);
      const fetchRes = await fetch(urlToUse);
      const pdfBlob = await fetchRes.blob();
      const jpgBlob = await convertPdfBlobToJpgBlob(pdfBlob);
      triggerBlobDownload(jpgBlob, `Form_ZEntry_${formData.namaLengkap || 'Pelanggan'}.jpg`);
    } catch (e) {
      console.error("Gagal convert JPG", e);
      alert('Gagal mengonversi PDF ke JPG.');
    } finally {
      setIsConvertingToJpg(false);
    }
  };

  const handleDownloadPdf = async () => {
    const urlToUse = await getOrFetchCbnPdfUrl();
    if (!urlToUse) return;
    const a = document.createElement('a');
    a.href = urlToUse;
    a.download = `Form_ZEntry_${formData.namaLengkap || 'Pelanggan'}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleCopyText = async () => {
    const { generateWaTemplate } = await import("@/lib/waGenerator");
    const template = generateWaTemplate({ ...formData, salesNameManual: salesNameInput, ...(isManualTl ? { tlName: leaderNameInput.trim() } : {}) });
    try {
      await navigator.clipboard.writeText(template);
      setIsWaCopied(true);
      setTimeout(() => setIsWaCopied(false), 2500);
    } catch(e) {
      alert('Gagal menyalin teks. Pastikan browser Anda mengizinkan akses Clipboard.');
    }
  };

  if (isSubmitted) {
    const docBtnStyle: React.CSSProperties = {
      padding: '6px 12px',
      borderRadius: '6px',
      border: '1px solid #CBD5E1',
      backgroundColor: '#FFFFFF',
      color: '#334155',
      fontSize: '0.78rem',
      fontWeight: 600,
      cursor: 'pointer',
      whiteSpace: 'nowrap',
    };

    const docRowStyle: React.CSSProperties = {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '12px',
      padding: '10px 12px',
      border: '1px solid #E2E8F0',
      borderRadius: '8px',
      backgroundColor: '#FFFFFF',
      flexWrap: 'wrap',
    };

    return (
      <div className="animate-fade-in" style={{ maxWidth: '620px', margin: '12px auto', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', paddingBottom: '16px', borderBottom: '1px solid #E2E8F0', marginBottom: '18px' }}>
          <CheckCircle size={20} color="#059669" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: '#0F172A' }}>
              Pendaftaran Tersimpan
            </h2>
            <p style={{ margin: '4px 0 0 0', fontSize: '0.83rem', color: '#64748B', lineHeight: 1.45 }}>
              Dokumen telah diterbitkan dan data pelanggan berhasil masuk ke riwayat.
            </p>
          </div>
        </div>

        {/* Ringkasan Teks (Salin Saja) */}
        <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '12px', marginBottom: '18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '8px' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0F172A' }}>
              Format Teks Laporan
            </span>
            <button
              type="button"
              onClick={handleCopyText}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                borderRadius: '6px',
                border: isWaCopied ? '1px solid #059669' : '1px solid #0F172A',
                backgroundColor: isWaCopied ? '#ECFDF5' : '#0F172A',
                color: isWaCopied ? '#059669' : '#FFFFFF',
                fontSize: '0.78rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {isWaCopied ? <Check size={14} /> : <Copy size={14} />}
              <span>{isWaCopied ? 'Tersalin' : 'Salin Teks'}</span>
            </button>
          </div>
          <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: '12px', color: '#334155', fontFamily: 'inherit', maxHeight: '190px', overflowY: 'auto', backgroundColor: '#FFFFFF', padding: '10px 12px', borderRadius: '6px', border: '1px solid #E2E8F0', lineHeight: 1.5, textAlign: 'left' }}>
            {generateWaTemplate({ ...formData, salesNameManual: salesNameInput, ...(isManualTl ? { tlName: leaderNameInput.trim() } : {}) })}
          </pre>
        </div>

        {/* Unduh Dokumen */}
        <div style={{ marginBottom: '20px' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0F172A', marginBottom: '8px' }}>
            Unduh Dokumen
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={docRowStyle}>
              <span style={{ fontSize: '0.84rem', fontWeight: 600, color: '#1E293B' }}>Formulir CBN</span>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button type="button" onClick={() => handleDownloadJpg()} disabled={isGeneratingCbn || isConvertingToJpg} style={docBtnStyle}>
                  {isGeneratingCbn || isConvertingToJpg ? 'Memproses...' : 'JPG'}
                </button>
                <button type="button" onClick={handleDownloadPdf} disabled={isGeneratingCbn} style={docBtnStyle}>
                  {isGeneratingCbn ? 'Memproses...' : 'PDF'}
                </button>
              </div>
            </div>

            {isJmsArea && (
              <>
                <div style={docRowStyle}>
                  <span style={{ fontSize: '0.84rem', fontWeight: 600, color: '#1E293B' }}>
                    Formulir JMS ({formData.area})
                  </span>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button type="button" onClick={() => handleDownloadJms('jpg')} disabled={isGeneratingJms} style={docBtnStyle}>
                      {isGeneratingJms ? 'Memproses...' : 'JPG'}
                    </button>
                    <button type="button" onClick={() => handleDownloadJms('pdf')} disabled={isGeneratingJms} style={docBtnStyle}>
                      {isGeneratingJms ? 'Memproses...' : 'PDF'}
                    </button>
                  </div>
                </div>

                <div style={{ ...docRowStyle, backgroundColor: '#F8FAFC' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#475569' }}>
                    Unduh Semua (CBN &amp; JMS)
                  </span>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button type="button" onClick={() => handleDownloadBothFromCache('jpg')} disabled={isGeneratingCbn || isGeneratingJms || isConvertingToJpg} style={docBtnStyle}>
                      JPG
                    </button>
                    <button type="button" onClick={() => handleDownloadBothFromCache('pdf')} disabled={isGeneratingCbn || isGeneratingJms} style={docBtnStyle}>
                      PDF
                    </button>
                  </div>
                </div>
              </>
            )}

            <div style={docRowStyle}>
              <span style={{ fontSize: '0.84rem', fontWeight: 500, color: '#475569' }}>Formulir SPPB (Opsional)</span>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button type="button" onClick={() => handleDownloadSppb('jpg')} disabled={isGeneratingSppb} style={docBtnStyle}>
                  {isGeneratingSppb ? 'Memproses...' : 'JPG'}
                </button>
                <button type="button" onClick={() => handleDownloadSppb('pdf')} disabled={isGeneratingSppb} style={docBtnStyle}>
                  {isGeneratingSppb ? 'Memproses...' : 'PDF'}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <a
            href="/sales/history"
            style={{
              flex: 1,
              textAlign: 'center',
              padding: '10px 14px',
              borderRadius: '7px',
              border: '1px solid #CBD5E1',
              backgroundColor: '#FFFFFF',
              color: '#0F172A',
              fontWeight: 600,
              fontSize: '0.84rem',
              textDecoration: 'none',
            }}
          >
            Kembali ke Riwayat
          </a>
          <a
            href={isJmsMode ? '/sales/jms' : '/sales/form'}
            style={{
              flex: 1,
              textAlign: 'center',
              padding: '10px 14px',
              borderRadius: '7px',
              border: 'none',
              backgroundColor: '#0F172A',
              color: '#FFFFFF',
              fontWeight: 600,
              fontSize: '0.84rem',
              textDecoration: 'none',
            }}
          >
            Buat Pendaftaran Baru
          </a>
        </div>
      </div>
    );
  }

  const STEP_TITLES = ['Data Pelanggan', 'Data Alamat', 'Service dan Promo', 'HID dan Tikor', 'Rincian Harga', 'Finalisasi'];
  const STEP_ICON_COMPONENTS = [User, MapPin, Package, FileText, CheckSquare, FileCheck2];
  const StepIcon = STEP_ICON_COMPONENTS[currentStep - 1] || User;
  const formatFreeVasLabel = (name: string) => (/\bfree\b/i.test(name) ? name : `${name} (Free)`);

  return (
    <div className="grid-mobile-1 wizard-layout-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 320px', gap: '28px', alignItems: 'start' }}>
      
      {/* Left Column: Progress Bar + Form Card */}
      <div ref={formTopRef} style={{ minWidth: 0, scrollMarginTop: '72px' }}>
        
        {/* Mobile Compact Progress Indicator (Fit 100% on phone screens) */}
        <div className="hidden-desktop" style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '12px 14px', marginBottom: '14px', boxShadow: '0 1px 2px rgba(0, 0, 0, 0.03)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0F172A' }}>
              Langkah {currentStep} dari {totalSteps} <span style={{ color: '#64748B', fontWeight: 500 }}>• {STEP_TITLES[currentStep - 1]}</span>
            </span>
            <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#0284C7', background: '#F0F9FF', padding: '2px 8px', borderRadius: '9999px' }}>
              {Math.round((currentStep / totalSteps) * 100)}%
            </span>
          </div>
          <div style={{ width: '100%', height: '5px', backgroundColor: '#F1F5F9', borderRadius: '9999px', overflow: 'hidden', marginBottom: '10px' }}>
            <div style={{ width: `${(currentStep / totalSteps) * 100}%`, height: '100%', backgroundColor: '#0F172A', borderRadius: '9999px', transition: 'width 0.3s ease' }} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '6px' }}>
            {[1, 2, 3, 4, 5, 6].map((step) => {
              const isActive = step === currentStep;
              const isDone = step < currentStep;
              return (
                <button
                  key={step}
                  type="button"
                  onClick={() => goToStep(step)}
                  style={{
                    height: '28px',
                    borderRadius: '6px',
                    border: isActive ? '1px solid #0F172A' : isDone ? '1px solid #10B981' : '1px solid #E2E8F0',
                    backgroundColor: isActive ? '#0F172A' : isDone ? '#ECFDF5' : '#F8FAFC',
                    color: isActive ? '#FFFFFF' : isDone ? '#059669' : '#64748B',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  {isDone ? <Check size={14} strokeWidth={2.5} /> : step}
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop Progress Indicator */}
        <div className="hidden-mobile wizard-stepper-desktop" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '28px', overflowX: 'auto', paddingBottom: '12px', gap: '8px' }}>
          {[1, 2, 3, 4, 5, 6].map((step, idx) => {
            const isActive = step === currentStep;
            const isDone = step < currentStep;
            return (
              <React.Fragment key={step}>
                <div 
                  onClick={() => goToStep(step)}
                  style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '10px', 
                    cursor: 'pointer',
                    flexShrink: 0
                  }}
                >
                  <div style={{
                    width: '32px', height: '32px', borderRadius: '50%',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    backgroundColor: isDone ? '#10B981' : isActive ? '#0F172A' : '#F1F5F9',
                    color: isDone || isActive ? 'white' : '#94A3B8',
                    fontWeight: 700, fontSize: '0.85rem',
                    border: isDone || isActive ? 'none' : '1px solid #CBD5E1',
                    transition: 'all 0.2s ease'
                  }}>
                    {isDone ? <CheckCircle size={16} /> : step}
                  </div>
                  <span style={{
                    fontSize: '0.85rem',
                    fontWeight: isActive || isDone ? 700 : 500,
                    color: isActive ? '#0F172A' : isDone ? '#0F172A' : '#94A3B8',
                    whiteSpace: 'nowrap'
                  }}>
                    {STEP_TITLES[idx]}
                  </span>
                </div>
                {step < 6 && (
                  <div className="wizard-stepper-line" style={{ flex: 1, minWidth: '15px', height: '2px', backgroundColor: isDone ? '#10B981' : '#E2E8F0', margin: '0 6px' }} />
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* White Card for Current Step Form */}
        <div className="form-compact-mobile" style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '10px', padding: 'clamp(12px, 3.5vw, 28px)', boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)' }}>
          
          {/* Step Header */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: 'clamp(14px, 3vw, 22px)', borderBottom: '1px solid #E2E8F0', paddingBottom: 'clamp(10px, 2vw, 14px)' }}>
            <div style={{ width: '34px', height: '34px', borderRadius: '8px', background: '#F8FAFC', border: '1px solid #E2E8F0', color: '#0F172A', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <StepIcon size={17} strokeWidth={2} />
            </div>
            <h2 style={{ margin: 0, fontSize: 'clamp(1.05rem, 3.5vw, 1.2rem)', fontWeight: 700, color: '#0F172A', lineHeight: 1.2 }}>
              {STEP_TITLES[currentStep - 1]}
            </h2>
          </div>

          {/* Form Content Area */}
          <div>
            
            {/* STEP 1 */}
            {currentStep === 1 && (
              <div className="animate-fade-in">
                {/* Compact e-KTP Autofill Strip */}
                <div style={{ 
                  background: '#F8FAFC', 
                  border: '1px solid #E2E8F0', 
                  borderRadius: '8px', 
                  padding: '12px 14px', 
                  marginBottom: 'clamp(14px, 3vw, 22px)', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'space-between', 
                  flexWrap: 'wrap', 
                  gap: '12px' 
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: '1 1 240px' }}>
                    <div style={{ 
                      width: '32px', height: '32px', borderRadius: '7px', 
                      backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', color: '#0F172A', 
                      display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                    }}>
                      <Scan size={16} strokeWidth={2} />
                    </div>
                    <div>
                      <div style={{ fontWeight: 600, color: '#0F172A', fontSize: '0.86rem' }}>
                        {(isJmsMode || isJmsArea) ? 'Isi Otomatis dari e-KTP / Paspor' : 'Isi Otomatis dari e-KTP'}
                      </div>
                      <div className="hidden-mobile" style={{ fontSize: '0.76rem', color: '#64748B', marginTop: '1px' }}>
                        {(isJmsMode || isJmsArea)
                          ? 'Upload foto KTP atau Paspor untuk mengisi nomor identitas, nama, dan TTL otomatis.'
                          : 'Upload foto KTP untuk mengisi NIK, nama, dan TTL otomatis.'}
                      </div>
                    </div>
                  </div>

                  <div className="mobile-grid-2" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
                    <button 
                      type="button" 
                      onClick={() => cameraInputRef.current?.click()} 
                      disabled={isOcring} 
                      style={{ 
                        background: '#0F172A', 
                        border: '1px solid #0F172A', 
                        color: '#FFFFFF', 
                        padding: '7px 12px', 
                        borderRadius: '6px', 
                        fontWeight: 600, 
                        fontSize: '0.8rem', 
                        display: 'inline-flex', 
                        alignItems: 'center', 
                        justifyContent: 'center',
                        gap: '6px', 
                        cursor: isOcring ? 'not-allowed' : 'pointer', 
                        transition: 'all 0.15s ease' 
                      }}
                      onMouseEnter={(e) => { if (!isOcring) e.currentTarget.style.backgroundColor = '#1E293B'; }}
                      onMouseLeave={(e) => { if (!isOcring) e.currentTarget.style.backgroundColor = '#0F172A'; }}
                    >
                      <Camera size={14} strokeWidth={2} /> 
                      <span>{isOcring ? 'Memindai...' : 'Kamera'}</span>
                    </button>

                    <button 
                      type="button" 
                      onClick={() => fileInputRef.current?.click()} 
                      disabled={isOcring} 
                      style={{ 
                        background: '#FFFFFF', 
                        border: '1px solid #CBD5E1', 
                        color: '#334155', 
                        padding: '7px 12px', 
                        borderRadius: '6px', 
                        fontWeight: 600, 
                        fontSize: '0.8rem', 
                        display: 'inline-flex', 
                        alignItems: 'center', 
                        justifyContent: 'center',
                        gap: '6px', 
                        cursor: isOcring ? 'not-allowed' : 'pointer', 
                        transition: 'all 0.15s ease' 
                      }}
                      onMouseEnter={(e) => { if (!isOcring) e.currentTarget.style.backgroundColor = '#F1F5F9'; }}
                      onMouseLeave={(e) => { if (!isOcring) e.currentTarget.style.backgroundColor = '#FFFFFF'; }}
                    >
                      <Upload size={14} strokeWidth={2} /> 
                      <span>{isOcring ? 'Memindai...' : 'Galeri'}</span>
                    </button>

                    <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" onChange={handleOcrUpload} disabled={isOcring} style={{ display: 'none' }} />
                    <input ref={fileInputRef} type="file" accept="image/*" onChange={handleOcrUpload} disabled={isOcring} style={{ display: 'none' }} />
                  </div>

                  <div
                    style={{
                      width: '100%',
                      paddingTop: '10px',
                      borderTop: '1px solid #E2E8F0',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '7px',
                      fontSize: '0.76rem',
                      color: '#B45309',
                      lineHeight: 1.4,
                    }}
                  >
                    <AlertCircle size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
                    <span>
                      {(isJmsMode || isJmsArea) ? (
                        <>
                          <strong>Perhatian:</strong> Pastikan bagian <strong>Nomor Identitas (NIK/Paspor)</strong>, <strong>Nama</strong>, dan <strong>Tanggal Lahir</strong> terlihat jelas agar tidak terjadi kesalahan data.
                        </>
                      ) : (
                        <>
                          <strong>Perhatian:</strong> Pastikan bagian <strong>NIK</strong>, <strong>Nama</strong>, dan <strong>Tanggal Lahir</strong> pada KTP terlihat jelas dan tidak rusak/terkelupas agar tidak terjadi kesalahan data.
                        </>
                      )}
                    </span>
                  </div>
                </div>

            <div className="input-group">
              <label className="input-label">Nama Lengkap <span style={{color: 'red'}}>*</span></label>
              <input type="text" name="namaLengkap" className="input-field" value={formData.namaLengkap} onChange={handleChange} />
            </div>
            
            <div className="flex stack-mobile gap-md">
              <div className="input-group" style={{ flex: 1 }}>
                <label className="input-label">Tempat Lahir <span style={{color: 'red'}}>*</span></label>
                <input type="text" name="tempatLahir" className="input-field" value={formData.tempatLahir} onChange={handleChange} />
              </div>
              <div className="input-group" style={{ flex: 1 }}>
                <label className="input-label">Tanggal Lahir <span style={{color: 'red'}}>*</span></label>
                <input type="date" name="tanggalLahir" className="input-field" value={formData.tanggalLahir} onChange={handleChange} />
              </div>
            </div>

            <div className="flex stack-mobile gap-md">
              <div className="input-group" style={{ flex: 2 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                  <label className="input-label" style={{ margin: 0 }}>
                    {(isJmsMode || isJmsArea) && formData.idType === 'Paspor' ? 'Nomor Paspor' : 'Nomor Identitas (KTP)'} <span style={{color: 'red'}}>*</span>
                  </label>
                  {(isJmsMode || isJmsArea) && (
                    <div style={{ display: 'inline-flex', border: '1px solid #CBD5E1', borderRadius: '6px', overflow: 'hidden', backgroundColor: '#F8FAFC' }}>
                      {(['KTP', 'Paspor'] as const).map((typeOpt) => {
                        const active = formData.idType === typeOpt;
                        return (
                          <button
                            key={typeOpt}
                            type="button"
                            onClick={() => {
                              setFormData(prev => ({
                                ...prev,
                                idType: typeOpt,
                                ktp: typeOpt === 'KTP' ? prev.ktp.replace(/[^0-9]/g, '').slice(0, 16) : prev.ktp,
                              }));
                            }}
                            style={{
                              padding: '3px 10px',
                              fontSize: '0.73rem',
                              fontWeight: 600,
                              border: 'none',
                              cursor: 'pointer',
                              backgroundColor: active ? '#0F172A' : 'transparent',
                              color: active ? '#FFFFFF' : '#475569',
                            }}
                          >
                            {typeOpt === 'KTP' ? 'e-KTP' : 'Paspor'}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                <input
                  type="text"
                  inputMode={(isJmsMode || isJmsArea) && formData.idType === 'Paspor' ? 'text' : 'numeric'}
                  name="ktp"
                  className="input-field"
                  maxLength={(isJmsMode || isJmsArea) && formData.idType === 'Paspor' ? 20 : 16}
                  value={formData.ktp}
                  onChange={(isJmsMode || isJmsArea) ? handleIdNumberChange : handleNumberChange}
                  placeholder={(isJmsMode || isJmsArea) && formData.idType === 'Paspor' ? 'Nomor paspor (contoh: X1234567)' : 'Harus 16 Digit Angka'}
                />
                {(isJmsMode || isJmsArea) && formData.idType === 'Paspor' ? (
                  formData.ktp.length > 0 && formData.ktp.length < 5 && (
                    <span style={{ color: 'red', fontSize: '12px' }}>Nomor paspor minimal 5 karakter</span>
                  )
                ) : (
                  formData.ktp.length > 0 && formData.ktp.length !== 16 && (
                    <span style={{ color: 'red', fontSize: '12px' }}>KTP harus 16 digit angka ({formData.ktp.length}/16)</span>
                  )
                )}
              </div>
              <div className="input-group" style={{ flex: 1 }}>
                <label className="input-label">Jenis Kelamin <span style={{color: 'red'}}>*</span></label>
                <select name="jenisKelamin" className="input-field" value={formData.jenisKelamin} onChange={handleChange}>
                  <option value="">Pilih...</option>
                  <option value="Pria">Pria</option>
                  <option value="Wanita">Wanita</option>
                </select>
              </div>
            </div>

            <div className="flex stack-mobile gap-md">
              <div className="input-group" style={{ flex: 1 }}>
                <label className="input-label">Telepon Selular <span style={{color: 'red'}}>*</span></label>
                <input type="tel" name="telpSelular" className="input-field" value={formData.telpSelular} onChange={handleChange} />
              </div>
              <div className="input-group" style={{ flex: 1 }}>
                <label className="input-label">Telepon Selular 2 (Opsional)</label>
                <input type="tel" name="telpRumah" className="input-field" value={formData.telpRumah} onChange={handleChange} />
              </div>
            </div>
          </div>
        )}

        {/* STEP 2 */}
          {currentStep === 2 && (
          <div className="animate-fade-in">
            <div className="input-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <label className="input-label" style={{ fontWeight: 600, color: '#0F172A', margin: 0 }}>Alamat Lengkap <span style={{color: 'red'}}>*</span></label>
                <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#0284C7', backgroundColor: '#F0F9FF', border: '1px solid #BAE6FD', padding: '2px 8px', borderRadius: '4px' }}>
                  Wajib Sesuai Home ID
                </span>
              </div>
              <textarea 
                name="alamat" 
                className="input-field" 
                rows={3} 
                value={formData.alamat} 
                onChange={handleChange}
                placeholder="Baris 1: Nama perumahan (Enter)&#10;Baris 2: Nama jalan &amp; no rumah (Enter)&#10;Baris 3: KELURAHAN - KECAMATAN"
                style={{ resize: 'vertical', minHeight: '78px', lineHeight: '1.45' }}
              />
              
              {/* Mobile Toggle untuk Panduan Format Alamat */}
              <button
                type="button"
                className="hidden-desktop"
                onClick={() => setShowMobileAddressRules(prev => !prev)}
                style={{
                  marginTop: '6px',
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8px 10px',
                  borderRadius: '7px',
                  border: '1px solid #E2E8F0',
                  backgroundColor: '#F8FAFC',
                  color: '#334155',
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Info size={14} color="#0284C7" />
                  <span>Lihat Aturan Format 3 Baris Alamat</span>
                </span>
                {showMobileAddressRules ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>

              {/* Petunjuk / Note Alamat */}
              <div className={showMobileAddressRules ? '' : 'hidden-mobile'} style={{
                marginTop: '8px',
                padding: '12px 14px',
                borderRadius: '8px',
                backgroundColor: '#F8FAFC',
                border: '1px solid #E2E8F0',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px'
              }}>
                <Info size={16} color="#0284C7" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div style={{ fontSize: '0.785rem', lineHeight: '1.5', color: '#475569' }}>
                  <div style={{ fontWeight: 600, color: '#0F172A', marginBottom: '4px' }}>
                    Ketentuan Format Alamat (Wajib Dienter Per Baris & Sesuai Home ID):
                  </div>
                  <div>
                    • <strong>Wajib Sesuai Home ID:</strong> Alamat harus sama persis dengan yang tertera pada <em>Home ID</em> agar tidak terkena revisi saat diserahkan ke pihak admin untuk pembuatan CID.
                  </div>
                  <div style={{ marginTop: '5px' }}>
                    • <strong>Wajib Dienter Sesuai Format 3 Baris:</strong>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', marginTop: '4px', paddingLeft: '8px', borderLeft: '2px solid #BAE6FD' }}>
                      <div>
                        <strong>Baris 1:</strong> Nama perumahan (jika lokasi pelanggan di dalam perumahan) &rarr; lalu tekan <kbd style={{ padding: '1px 5px', fontSize: '0.7rem', backgroundColor: '#EDE9FE', color: '#6D28D9', borderRadius: '4px', border: '1px solid #DDD6FE', fontWeight: 600 }}>Enter</kbd>
                      </div>
                      <div>
                        <strong>Baris 2:</strong> Nama jalan, RT/RW, dan nomor rumah (Contoh: <em>Jl. Maluku 14 RT009/009 No. 122</em>) &rarr; lalu tekan <kbd style={{ padding: '1px 5px', fontSize: '0.7rem', backgroundColor: '#EDE9FE', color: '#6D28D9', borderRadius: '4px', border: '1px solid #DDD6FE', fontWeight: 600 }}>Enter</kbd>
                      </div>
                      <div>
                        <strong>Baris 3:</strong> Kelurahan/Desa - Kecamatan dengan pemisah strip (Contoh: <strong>AREN JAYA - BEKASI TIMUR</strong>)
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="input-group">
              <label className="input-label" style={{ marginBottom: '6px' }}>Status Kepemilikan <span style={{color: 'red'}}>*</span></label>
              <div className="flex gap-lg" style={{ flexWrap: 'wrap' }}>
                <label className="flex items-center gap-sm" style={{ cursor: 'pointer', fontSize: '0.9rem' }}>
                  <input type="radio" name="statusKepemilikan" value="Pemilik" checked={formData.statusKepemilikan === 'Pemilik'} onChange={handleChange} /> Pemilik
                </label>
                <label className="flex items-center gap-sm" style={{ cursor: 'pointer', fontSize: '0.9rem' }}>
                  <input type="radio" name="statusKepemilikan" value="Penyewa" checked={formData.statusKepemilikan === 'Penyewa'} onChange={handleChange} /> Penyewa
                </label>
              </div>
            </div>

            <div className="input-group">
              <label className="input-label">Alamat Email Pelanggan <span style={{color: 'red'}}>*</span></label>
              <input type="email" name="email" className="input-field" value={formData.email} onChange={handleChange} />
            </div>
          </div>
        )}
          {/* STEP 3 */}
          {currentStep === 3 && (
            <div className="animate-fade-in">
              {(() => {
                const showAreaSelector = isJmsMode || isJmsArea;
                const getCardArea = (cat: string) =>
                  showAreaSelector ? formData.area : (cat === 'Soho' ? 'Pro' : 'Regular FS');

                const activeArea = getCardArea(formData.paketLayanan);
                const activeAreaData = PACKAGES_DATA[activeArea] || {};
                const selectedCategoryName = CATEGORY_MAP[formData.paketLayanan];

                let availableTerms: string[] = [];
                if (activeAreaData[selectedCategoryName]) {
                  availableTerms = activeAreaData[selectedCategoryName].terms || [];
                } else {
                  availableTerms = Array.from(new Set(Object.values(activeAreaData).flatMap((cat: any) => cat.terms || []))) as string[];
                }

                const packageMeta: Record<'Fiber' | 'Safe' | 'Soho', { title: string; subtitle: string }> = {
                  Fiber: {
                    title: 'CBN Fiber Home',
                    subtitle: 'Paket internet rumahan (termasuk opsi DramaFlix & STB)',
                  },
                  Safe: {
                    title: 'CBN Fiber Safe',
                    subtitle: 'Paket internet + Personal Cyber Insurance (AON & Chubb)',
                  },
                  Soho: {
                    title: formData.area === 'SOHO' ? 'CBN Fiber SOHO' : 'CBN Fiber Pro',
                    subtitle: 'Paket bisnis / kantor dengan prioritas layanan SOHO',
                  },
                };

                const selectStyles = {
                  control: (base: any, state: any) => ({
                    ...base,
                    minHeight: '42px',
                    borderRadius: '10px',
                    borderColor: state.isFocused ? 'var(--solasi-blue)' : 'var(--border-color)',
                    boxShadow: state.isFocused ? '0 0 0 3px rgba(37, 99, 235, 0.1)' : 'none',
                    backgroundColor: '#FFFFFF',
                    fontSize: '0.88rem',
                    cursor: 'pointer',
                  }),
                  menu: (base: any) => ({
                    ...base,
                    borderRadius: '10px',
                    overflow: 'hidden',
                    border: '1px solid #E2E8F0',
                    boxShadow: '0 10px 25px rgba(15, 23, 42, 0.1)',
                    zIndex: 40,
                  }),
                  menuList: (base: any) => ({
                    ...base,
                    padding: '6px',
                  }),
                  option: (base: any, state: any) => ({
                    ...base,
                    borderRadius: '7px',
                    padding: '9px 12px',
                    fontSize: '0.85rem',
                    lineHeight: 1.35,
                    whiteSpace: 'normal',
                    backgroundColor: state.isSelected ? '#0F172A' : state.isFocused ? '#F1F5F9' : 'transparent',
                    color: state.isSelected ? '#FFFFFF' : '#0F172A',
                    fontWeight: state.isSelected ? 600 : 500,
                    cursor: 'pointer',
                  }),
                  singleValue: (base: any) => ({
                    ...base,
                    whiteSpace: 'normal',
                    lineHeight: 1.35,
                    color: '#0F172A',
                    fontWeight: 500,
                  }),
                };

                const promoOptions = availableTerms.map(t => ({
                  value: t,
                  label: getAutoNotes(activeArea, selectedCategoryName, t) || t,
                }));

                const renderPromoSelect = () => (
                  <div className="input-group" style={{ flex: 1 }}>
                    <label className="input-label">Promo</label>
                    <Select
                      instanceId="step3-promo-select"
                      name="promoTerm"
                      isSearchable={false}
                      options={promoOptions}
                      value={promoOptions.find(opt => opt.value === formData.promoTerm) || null}
                      onChange={(opt: any) => opt && applyFieldChange('promoTerm', opt.value)}
                      styles={selectStyles}
                    />
                  </div>
                );

                return (
                  <>
                    {showAreaSelector && (
                      <div className="flex stack-mobile gap-md" style={{ marginBottom: 'var(--spacing-md)' }}>
                        <div className="input-group" style={{ flex: 1 }}>
                          <label className="input-label">Area PIK / JMS</label>
                          <Select
                            instanceId="step3-area-select"
                            name="area"
                            isSearchable={false}
                            options={JMS_AREAS.map(a => ({ value: a, label: a }))}
                            value={{ value: formData.area, label: formData.area }}
                            onChange={(opt: any) => opt && applyFieldChange('area', opt.value)}
                            styles={selectStyles}
                          />
                          <div style={{ marginTop: '5px', fontSize: '0.74rem', color: '#0369A1', fontWeight: 500 }}>
                            Otomatis menyertakan Form JMS ({formData.area}) untuk diunduh di langkah akhir.
                          </div>
                        </div>
                        {renderPromoSelect()}
                      </div>
                    )}

                    <div className="input-group">
                      <label className="input-label" style={{ marginBottom: 'var(--spacing-sm)' }}>Paket Layanan Utama</label>
                      <div className="flex-col gap-sm">
                        {(['Fiber', 'Safe', 'Soho'] as const).map((cat) => {
                          const categoryName = CATEGORY_MAP[cat];
                          const cardArea = getCardArea(cat);
                          const cardAreaData = PACKAGES_DATA[cardArea] || {};
                          const categoryConfig = cardAreaData[categoryName];

                          if (!categoryConfig) return null;

                          const isSelected = formData.paketLayanan === cat;
                          const meta = packageMeta[cat];
                          const speedOptions = (categoryConfig.speeds || []).map((speed: string) => ({
                            value: speed,
                            label: speed,
                          }));

                          return (
                            <div
                              key={cat}
                              role="button"
                              tabIndex={0}
                              onClick={() => handlePackageCardSelect(cat)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  handlePackageCardSelect(cat);
                                }
                              }}
                              className="card flex gap-md"
                              style={{
                                padding: 'var(--spacing-md)',
                                cursor: 'pointer',
                                borderWidth: isSelected ? '1.5px' : '1px',
                                borderColor: isSelected ? 'var(--solasi-blue)' : 'var(--border-color)',
                                backgroundColor: isSelected ? '#F8FAFC' : '#FFFFFF',
                                flexWrap: 'wrap',
                                alignItems: 'center',
                                transition: 'border-color 0.15s ease, background-color 0.15s ease',
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', minWidth: '180px', flex: '1 1 200px' }}>
                                <input
                                  type="radio"
                                  name="paketLayanan"
                                  value={cat}
                                  checked={isSelected}
                                  onChange={() => handlePackageCardSelect(cat)}
                                  style={{ flexShrink: 0, marginTop: '4px', cursor: 'pointer' }}
                                />
                                <div>
                                  <div style={{ fontWeight: 700, color: '#0F172A' }}>{meta.title}</div>
                                  <div style={{ fontSize: '0.74rem', color: '#64748B', marginTop: '2px', lineHeight: 1.35 }}>
                                    {meta.subtitle}
                                  </div>
                                </div>
                              </div>
                              {isSelected && (
                                <div onClick={(e) => e.stopPropagation()} style={{ flex: '1 1 230px', minWidth: '210px' }}>
                                  <Select
                                    instanceId={`paket-spec-select-${cat}`}
                                    name="paketSpec"
                                    options={speedOptions}
                                    value={speedOptions.find((opt: any) => opt.value === formData.paketSpec) || null}
                                    onChange={(opt: any) => applyFieldChange('paketSpec', opt ? opt.value : '')}
                                    placeholder="-- Pilih atau ketik kecepatan --"
                                    menuPlacement="auto"
                                    maxMenuHeight={280}
                                    styles={selectStyles}
                                  />
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {!showAreaSelector && (
                      <div style={{ marginTop: 'var(--spacing-md)' }}>
                        {renderPromoSelect()}
                      </div>
                    )}
                  </>
                );
              })()}

            {(() => {
              const effectiveVasLocked = isVasLocked || isJmsArea;
              const activeVasItems = formData.vas.filter((v: string) => v && v.trim() !== '');
              return (
                <div className="input-group" style={{ marginTop: 'clamp(12px, 3vw, 24px)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                    <label className="input-label" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <Lock size={14} color={effectiveVasLocked ? '#B45309' : '#64748B'} />
                      <span>VAS (Value Added Service)</span>
                    </label>

                    {isJmsArea ? (
                      <span style={{
                        display: 'inline-flex', alignItems: 'center', gap: '5px',
                        padding: '4px 10px', borderRadius: '6px',
                        backgroundColor: '#EFF6FF', border: '1px solid #BFDBFE', color: '#1D4ED8',
                        fontSize: '0.73rem', fontWeight: 700,
                      }}>
                        <Lock size={12} />
                        <span>Terkunci Area PIK</span>
                      </span>
                    ) : effectiveVasLocked ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm('VAS sudah terisi otomatis sesuai paket. Buka kunci hanya jika ada permintaan VAS khusus/tambahan di luar paket agar urutan dan harga tidak salah. Lanjutkan buka kunci?')) {
                            setIsVasLocked(false);
                          }
                        }}
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: '5px',
                          padding: '5px 10px', borderRadius: '6px',
                          backgroundColor: '#FFFFFF', border: '1px solid #CBD5E1', color: '#334155',
                          fontSize: '0.74rem', fontWeight: 600, cursor: 'pointer',
                        }}
                      >
                        <Unlock size={13} />
                        <span>Buka Kunci (Khusus)</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setIsVasLocked(true)}
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: '5px',
                          padding: '5px 10px', borderRadius: '6px',
                          backgroundColor: '#0F172A', border: '1px solid #0F172A', color: '#FFFFFF',
                          fontSize: '0.74rem', fontWeight: 600, cursor: 'pointer',
                        }}
                      >
                        <Lock size={13} />
                        <span>Kunci Kembali</span>
                      </button>
                    )}
                  </div>

                  {/* Peringatan VAS */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '8px',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    marginBottom: '10px',
                    backgroundColor: effectiveVasLocked ? '#FFFBEB' : '#FEF2F2',
                    border: `1px solid ${effectiveVasLocked ? '#FDE68A' : '#FECACA'}`,
                    color: effectiveVasLocked ? '#92400E' : '#991B1B',
                    fontSize: '0.76rem',
                    lineHeight: 1.45,
                  }}>
                    <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: '1px' }} />
                    <div>
                      {isJmsArea ? (
                        <><strong>Perhatian:</strong> VAS khusus area PIK dikunci otomatis (<strong>Dens Go Premium</strong> &amp; <strong>Drama Hits</strong>) untuk semua paket dan promo agar seragam.</>
                      ) : effectiveVasLocked ? (
                        <><strong>Perhatian:</strong> VAS sudah terisi otomatis sesuai paket layanan yang dipilih dan dikunci agar urutan serta biaya tidak salah. Jangan ubah manual kecuali ada permintaan khusus.</>
                      ) : (
                        <><strong>Mode Edit Manual Aktif:</strong> Harap berhati-hati agar tidak menghapus atau salah memilih VAS paket. DramaFlix dan VAS berbayar akan otomatis diprioritaskan ke urutan atas.</>
                      )}
                    </div>
                  </div>

                  {effectiveVasLocked ? (
                    <div style={{
                      backgroundColor: '#F8FAFC',
                      border: '1px solid #E2E8F0',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                    }}>
                      {activeVasItems.length === 0 ? (
                        <div style={{ fontSize: '0.82rem', color: '#64748B', fontStyle: 'italic' }}>
                          Pilih kecepatan pada Paket Layanan Utama di atas terlebih dahulu agar VAS terisi otomatis.
                        </div>
                      ) : (
                        activeVasItems.map((vasName: string, idx: number) => {
                          const matched = VAS_DATA.find(v => v.name === vasName);
                          const isPaid = Boolean(matched && (matched.category === 'Berbayar' || matched.price > 0));
                          const displayLabel = matched?.category === 'Free' ? formatFreeVasLabel(vasName) : vasName;
                          return (
                            <div
                              key={`${vasName}-${idx}`}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '8px',
                                padding: '7px 10px',
                                borderRadius: '6px',
                                backgroundColor: '#FFFFFF',
                                border: '1px solid #E2E8F0',
                                fontSize: '0.82rem',
                                color: '#0F172A',
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
                                <span style={{ fontSize: '0.73rem', fontWeight: 700, color: '#64748B', minWidth: '18px' }}>
                                  {idx + 1}.
                                </span>
                                <span style={{ fontWeight: isPaid ? 700 : 500, wordBreak: 'break-word' }}>
                                  {displayLabel}
                                </span>
                              </div>
                              {isPaid && matched && (
                                <span style={{
                                  flexShrink: 0,
                                  fontSize: '0.73rem',
                                  fontWeight: 700,
                                  color: '#B45309',
                                  backgroundColor: '#FEF3C7',
                                  padding: '2px 7px',
                                  borderRadius: '5px',
                                  whiteSpace: 'nowrap',
                                }}>
                                  +Rp {matched.price.toLocaleString('id-ID')}
                                </span>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  ) : (
                    <>
                      {Array.from({ length: Math.max(4, formData.vas.length) }, (_, index) => index).map(index => {
                        const isExtraSlot = index > 0;
                        const hasExtraVas = formData.vas.slice(1).some(Boolean);
                        const shouldHideOnMobile = isExtraSlot && !showMobileExtraVas && !hasExtraVas;
                        return (
                        <div key={index} className={shouldHideOnMobile ? 'hidden-mobile' : ''} style={{ marginBottom: '8px' }}>
                          <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)', display: 'block', marginBottom: '3px' }}>VAS {index + 1}</label>
                          <Select
                            instanceId={`vas-select-${index}`}
                            name={`vas-${index}`}
                            options={[
                              {
                                label: 'VAS Berbayar',
                                options: VAS_DATA.filter(v => v.category === 'Berbayar').map(v => ({ value: v.name, label: `${v.name} (+Rp ${v.price.toLocaleString('id-ID')})` }))
                              },
                              {
                                label: 'VAS Free',
                                options: VAS_DATA.filter(v => v.category === 'Free').map(v => ({ value: v.name, label: formatFreeVasLabel(v.name) }))
                              }
                            ]}
                            className="basic-single-select"
                            classNamePrefix="select"
                            value={
                              formData.vas[index] ? {
                                value: formData.vas[index],
                                label: VAS_DATA.find(v => v.name === formData.vas[index])?.category === 'Free' 
                                  ? formatFreeVasLabel(formData.vas[index]) 
                                  : `${formData.vas[index]} (+Rp ${(VAS_DATA.find(v => v.name === formData.vas[index])?.price || 0).toLocaleString('id-ID')})`
                              } : null
                            }
                            onChange={(selected) => handleSingleVasChange(index, selected)}
                            placeholder={`Pilih VAS ${index + 1}...`}
                            isClearable
                            styles={{
                              control: (base) => ({
                                ...base,
                                borderColor: 'var(--border-color)',
                                minHeight: '40px',
                                padding: '1px',
                                borderRadius: '8px'
                              }),
                              singleValue: (base) => ({
                                ...base,
                                whiteSpace: 'normal',
                                lineHeight: 1.35,
                              }),
                              option: (base) => ({
                                ...base,
                                whiteSpace: 'normal',
                                lineHeight: 1.35,
                                fontSize: '0.88rem',
                              })
                            }}
                          />
                        </div>
                        );
                      })}

                      {!formData.vas.slice(1).some(Boolean) && (
                        <button
                          type="button"
                          className="hidden-desktop"
                          onClick={() => setShowMobileExtraVas(prev => !prev)}
                          style={{
                            marginTop: '2px',
                            padding: '7px 10px',
                            borderRadius: '7px',
                            border: '1px dashed #CBD5E1',
                            backgroundColor: '#F8FAFC',
                            color: '#334155',
                            fontSize: '0.76rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                          }}
                        >
                          {showMobileExtraVas ? <ChevronUp size={14} /> : <Plus size={14} />}
                          <span>{showMobileExtraVas ? 'Sembunyikan VAS Tambahan' : 'Tambah VAS Tambahan (Opsional)'}</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              );
            })()}

            {(() => {
              const hasFilledDevices = Boolean(
                formData.routerText ||
                Number(formData.routerPrice) > 0 ||
                Number(formData.routerQty) > 0 ||
                formData.smartboxText ||
                Number(formData.smartboxQty) > 0
              );
              const showOptionalOnMobile = showMobileDevicesAddons || hasFilledDevices;
              return (
                <>
                  <button
                    type="button"
                    className="hidden-desktop"
                    onClick={() => setShowMobileDevicesAddons(prev => !prev)}
                    style={{
                      marginTop: '12px',
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: '1px solid #CBD5E1',
                      backgroundColor: '#F8FAFC',
                      color: '#0F172A',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <span>
                      Perangkat (Router &amp; STB) {hasFilledDevices ? '• Terisi' : '(Opsional)'}
                    </span>
                    {showOptionalOnMobile ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                  </button>

                  <div className={showOptionalOnMobile ? '' : 'hidden-mobile'}>

            <div className="input-group" style={{ marginTop: 'var(--spacing-xl)' }}>
              <label className="input-label" style={{ marginBottom: 'var(--spacing-sm)' }}>Perangkat Tambahan (Opsional)</label>
              
              {/* Wireless Router */}
              <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '12px', marginBottom: '10px' }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0F172A', marginBottom: '8px' }}>Wireless Router</div>
                <div className="flex stack-mobile gap-sm" style={{ alignItems: 'flex-end' }}>
                  <div style={{ flex: 1, width: '100%' }}>
                    <label style={{ display: 'block', fontSize: '0.72rem', color: '#64748B', marginBottom: '4px' }}>
                      Merek / Tipe {isJmsArea && <span style={{ color: '#0369A1', fontWeight: 600 }}>(Otomatis area PIK)</span>}
                    </label>
                    <input
                      type="text"
                      name="routerText"
                      className="input-field"
                      placeholder={isJmsArea ? 'Huawei dari JMS' : 'Contoh: ZTE / TP-Link'}
                      value={formData.routerText}
                      onChange={handleChange}
                      readOnly={isJmsArea}
                      style={{
                        width: '100%',
                        fontSize: '0.85rem',
                        ...(isJmsArea ? { backgroundColor: '#F1F5F9', color: '#334155', cursor: 'not-allowed' } : {}),
                      }}
                    />
                  </div>
                  <div className="device-price-qty-grid" style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.72rem', color: '#64748B', marginBottom: '4px' }}>Harga (Rp)</label>
                      <input type="text" inputMode="numeric" name="routerPrice" className="input-field" placeholder="0" style={{ width: '120px', fontSize: '0.85rem' }} value={formData.routerPrice} onChange={handleNumberChange} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.72rem', color: '#64748B', marginBottom: '4px' }}>Unit</label>
                      <input type="number" inputMode="numeric" name="routerQty" className="input-field" placeholder="0" style={{ width: '74px', fontSize: '0.85rem' }} value={formData.routerQty} onChange={handleChange} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Smartbox */}
              <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '12px' }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0F172A', marginBottom: '8px' }}>Smartbox (STB)</div>
                <div className="device-price-qty-grid" style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}>
                  <div style={{ flex: 1 }}>
                    <label style={{ display: 'block', fontSize: '0.72rem', color: '#64748B', marginBottom: '4px' }}>Pilihan Perangkat</label>
                    <select name="smartboxText" className="input-field" value={formData.smartboxText} onChange={handleChange} style={{ width: '100%', fontSize: '0.85rem' }}>
                      <option value="">-- Pilih --</option>
                      {!isJmsArea && <option value="STB Vision+">STB Vision+ (Rp 45.000)</option>}
                      <option value="DensTV V.3">DensTV V.3 ({isJmsArea ? 'Rp 60.000' : 'Rp 55.000'})</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.72rem', color: '#64748B', marginBottom: '4px' }}>Unit</label>
                    <input type="number" inputMode="numeric" name="smartboxQty" className="input-field" placeholder="0" style={{ width: '74px', fontSize: '0.85rem' }} value={formData.smartboxQty} onChange={handleChange} />
                  </div>
                </div>
              </div>
            </div>
                  </div>
                </>
              );
            })()}

            {/* Mobile Compact Live Estimation Strip */}
            <div className="hidden-desktop" style={{ marginTop: '20px', background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '10px', padding: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.4px' }}>Estimasi Tagihan Pertama</span>
                <span style={{ fontSize: '0.7rem', fontWeight: 600, color: '#059669', background: '#ECFDF5', padding: '2px 7px', borderRadius: '5px' }}>Auto</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '4px' }}>
                <span style={{ fontSize: '0.75rem', color: '#64748B' }}>ARPU (Sebelum Admin &amp; PPN)</span>
                <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155' }}>{formatRupiah(kalkulasi.arpu)}</span>
              </div>
              {kalkulasi.materai > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '4px' }}>
                  <span style={{ fontSize: '0.75rem', color: '#B45309', fontWeight: 600 }}>Biaya Materai (ARPU ≥ Rp 5 Jt)</span>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#B45309' }}>{formatRupiah(kalkulasi.materai)}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontSize: '0.78rem', color: '#64748B' }}>
                  Termasuk PPN 11%{Number(formData.biayaLainnya) > 0 ? ` + Admin ${formatRupiah(formData.biayaLainnya)}` : ''}{kalkulasi.materai > 0 ? ` + Materai ${formatRupiah(kalkulasi.materai)}` : ''}
                </span>
                <span style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0F172A' }}>{formatRupiah(kalkulasi.total)}</span>
              </div>
            </div>
          </div>
        )}

        {/* STEP 4 */}
        {currentStep === 4 && (
          <div className="animate-fade-in">
            <div className="input-group">
              <label className="input-label">Username <span style={{color: 'red'}}>*</span></label>
              <div className="flex items-center">
                <input type="text" name="username" className="input-field" style={{ flex: 1 }} value={formData.username} onChange={handleChange} />
              </div>
              <div
                style={{
                  marginTop: '6px',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '6px',
                  fontSize: '0.76rem',
                  color: '#B45309',
                  lineHeight: 1.4,
                }}
              >
                <AlertCircle size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>
                  Buat username yang <strong>unik</strong> (misal kombinasi nama &amp; angka acak) agar tidak terjadi revisi karena <em>username already exist</em>.
                </span>
              </div>
            </div>

            <div className="flex stack-mobile gap-md">
              <div className="input-group" style={{ flex: 1 }}>
                <label className="input-label">Homepass ID</label>
                <input type="text" name="homepassId" className="input-field" value={formData.homepassId} onChange={handleChange} placeholder="Contoh: 11830H000.1.00104 / REQHID" />
              </div>
              <div className="input-group" style={{ flex: 1 }}>
                <label className="input-label">Titik Koordinat (Lat, Long) <span style={{color: 'red'}}>*</span></label>
                <input type="text" name="titikKoordinat" className="input-field" value={formData.titikKoordinat} onChange={handleChange} placeholder="-6.2088, 106.8456" />
              </div>
            </div>

            {isJmsArea && (
              <div
                style={{
                  marginTop: 'var(--spacing-md)',
                  padding: '14px 16px',
                  borderRadius: '8px',
                  backgroundColor: '#F8FAFC',
                  border: '1px solid #E2E8F0',
                }}
              >
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0F172A', marginBottom: '10px' }}>
                  Kelengkapan Form JMS ({formData.area})
                </div>
                <div className="flex stack-mobile gap-md">
                  <div className="input-group" style={{ flex: 1, marginBottom: 0 }}>
                    <label className="input-label">Tanggal RFS / Date of RFS</label>
                    <input
                      type="date"
                      name="rfsDate"
                      className="input-field"
                      value={formData.rfsDate}
                      onChange={handleChange}
                    />
                  </div>
                  <div className="input-group" style={{ flex: 1, marginBottom: 0 }}>
                    <label className="input-label">Password (Opsional - Khusus Form JMS)</label>
                    <input
                      type="text"
                      name="jmsPassword"
                      className="input-field"
                      value={formData.jmsPassword}
                      onChange={handleChange}
                      placeholder="Kosongkan jika tidak diisi"
                    />
                  </div>
                </div>
              </div>
            )}

            <div style={{ marginTop: 'var(--spacing-lg)' }}>
              <label className="flex items-center gap-sm cursor-pointer" style={{ marginBottom: 'var(--spacing-md)' }}>
                <input 
                  type="checkbox" 
                  checked={formData.tglPemasangan === 'Secepatnya'} 
                  onChange={(e) => {
                    if (e.target.checked) {
                      setFormData(prev => ({ ...prev, tglPemasangan: 'Secepatnya', waktuPemasangan: '' }));
                    } else {
                      setFormData(prev => ({ ...prev, tglPemasangan: '' }));
                    }
                  }} 
                  style={{ width: '18px', height: '18px' }}
                />
                <span style={{ fontWeight: 600, color: 'var(--solasi-blue)', fontSize: '1rem' }}>Pemasangan Secepatnya (ASAP)</span>
              </label>

              {formData.tglPemasangan !== 'Secepatnya' && (
                <div className="flex stack-mobile gap-md">
                  <div className="input-group" style={{ flex: 1 }}>
                    <label className="input-label">Tanggal Pemasangan</label>
                    <input type="date" name="tglPemasangan" className="input-field" value={formData.tglPemasangan} onChange={handleChange} />
                  </div>
                  <div className="input-group" style={{ flex: 1 }}>
                    <label className="input-label">Hari (Otomatis)</label>
                    <input type="text" className="input-field" value={getHari(formData.tglPemasangan)} readOnly style={{ backgroundColor: '#f0f0f0' }} />
                  </div>
                  <div className="input-group" style={{ flex: 1 }}>
                    <label className="input-label">Waktu Pemasangan</label>
                    <select name="waktuPemasangan" className="input-field" value={formData.waktuPemasangan} onChange={handleChange}>
                      <option value="">Pilih...</option>
                      <option value="09.00-11.00">09.00 - 11.00</option>
                      <option value="11.00-13.00">11.00 - 13.00</option>
                      <option value="13.00-15.00">13.00 - 15.00</option>
                      <option value="15.00-17.00">15.00 - 17.00</option>
                    </select>
                  </div>
                </div>
              )}
            </div>

            <div className="input-group" style={{ marginTop: 'var(--spacing-md)' }}>
              <button
                type="button"
                onClick={() => setShowNotesSection(prev => !prev)}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: '1px solid #E2E8F0',
                  backgroundColor: '#F8FAFC',
                  color: '#0F172A',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div>Catatan (Notes) / Promo Tertulis</div>
                  {!showNotesSection && (
                    <div style={{ fontSize: '0.74rem', color: '#64748B', fontWeight: 500, marginTop: '2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {formData.catatan ? formData.catatan : 'Otomatis terisi sesuai promo terpilih'}
                    </div>
                  )}
                </div>
                {showNotesSection ? <ChevronUp size={16} color="#64748B" /> : <ChevronDown size={16} color="#64748B" />}
              </button>

              {showNotesSection && (
                <div style={{ marginTop: '8px' }}>
                  <textarea
                    name="catatan"
                    className="input-field"
                    rows={3}
                    value={formData.catatan}
                    onChange={handleChange}
                    placeholder="Otomatis terisi dari promo terpilih..."
                    style={{ width: '100%', lineHeight: 1.45 }}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* STEP 5 */}
        {currentStep === 5 && (
          <div className="animate-fade-in">
            <div className="flex step5-mobile-order gap-lg">
              <div style={{ flex: 1, minWidth: 0 }}>
                {/* Mobile Accordion Toggle for Optional Credit Card */}
                <button
                  type="button"
                  className="hidden-desktop"
                  onClick={() => setShowMobileCreditCard(prev => !prev)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 14px',
                    background: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                    borderRadius: '10px',
                    marginBottom: showMobileCreditCard ? '14px' : '0',
                    cursor: 'pointer',
                    color: '#0F172A',
                    fontWeight: 700,
                    fontSize: '0.875rem',
                    textAlign: 'left'
                  }}
                >
                  <span>Pembayaran Kartu Kredit <span style={{ color: '#64748B', fontWeight: 500, fontSize: '0.78rem' }}>(Opsional)</span></span>
                  {showMobileCreditCard ? <ChevronUp size={18} color="#475569" /> : <ChevronDown size={18} color="#475569" />}
                </button>

                <div className={!showMobileCreditCard ? 'hidden-mobile' : ''}>
                  <h4 className="text-large hidden-mobile" style={{ marginBottom: 'var(--spacing-md)', color: 'var(--solasi-blue)' }}>Kartu Kredit (Opsional)</h4>
                  
                  <div className="input-group">
                    <label className="input-label">Nama Pada Kartu</label>
                    <input type="text" name="ccNama" className="input-field" value={formData.ccNama} onChange={handleChange} />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Nomor Kartu</label>
                    <input type="text" inputMode="numeric" name="ccNomor" className="input-field" value={formData.ccNomor} onChange={handleChange} />
                  </div>
                  <div className="flex stack-mobile gap-md">
                    <div className="input-group" style={{ flex: 1, minWidth: 0 }}>
                      <label className="input-label">Masa Berlaku (MM/YYYY)</label>
                      <input type="text" name="ccBerlaku" className="input-field" placeholder="01/2028" value={formData.ccBerlaku} onChange={handleChange} />
                    </div>
                    <div className="input-group" style={{ flex: 1, minWidth: 0 }}>
                      <label className="input-label">Nama Bank</label>
                      <input type="text" name="ccBank" className="input-field" value={formData.ccBank} onChange={handleChange} />
                    </div>
                  </div>
                  
                  <label className="flex items-start gap-sm mt-md" style={{ cursor: 'pointer', fontSize: '13px', lineHeight: '1.4' }}>
                    <input type="checkbox" name="ccWewenang" checked={formData.ccWewenang} onChange={handleChange} style={{ marginTop: '3px', flexShrink: 0 }} />
                    <span style={{ wordBreak: 'break-word' }}>
                      Saya memberikan wewenang kepada PT. Cyberindo Aditama untuk melakukan penagihan melalui kartu kredit saya untuk segala biaya CBN yang saya gunakan selama masa berlangganan.
                      <br/><i style={{ color: 'var(--text-muted)' }}>I authorize PT. Cyberindo Aditama to debit my credit card for all my CBN expenses during subscription period.</i>
                    </span>
                  </label>

                  {/* TANDA TANGAN KARTU KREDIT */}
                  <div style={{ marginTop: 'var(--spacing-lg)' }}>
                    <label className="input-label">Tanda Tangan Pemegang Kartu</label>
                    <div style={{ border: '2px dashed var(--border-color)', borderRadius: 'var(--radius-lg)', backgroundColor: '#FFFFFF', overflow: 'hidden' }}>
                      <SignaturePadCanvas
                        value={ccSignatureData}
                        onChange={setCcSignatureData}
                        height={120}
                        strokeWidth={2.5}
                      />
                    </div>
                    <div className="flex justify-end" style={{ marginTop: '8px' }}>
                      <button type="button" className="btn" style={{ padding: '4px 8px', fontSize: '12px', border: '1px solid var(--border-color)' }} onClick={clearCCSignature}>Hapus Tanda Tangan CC</button>
                    </div>
                    {ccSignatureData && <span style={{fontSize: '12px', color: 'green', display: 'block', textAlign: 'right', marginTop: '4px'}}>✓ Tersimpan</span>}
                  </div>
                </div>
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <h4 className="text-large" style={{ marginBottom: 'var(--spacing-md)', color: 'var(--solasi-blue)' }}>Rincian Biaya (Auto-Kalkulasi)</h4>
                
                <div className="flex flex-col gap-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-small">Biaya Pemasangan</span>
                    <div className="flex items-center gap-sm">
                      <span className="text-muted">Rp</span>
                      <input type="text" inputMode="numeric" name="biayaPemasangan" className="input-field" style={{ width: '120px', padding: '6px 8px', textAlign: 'right', transition: 'all 0.2s' }} value={formatRupiah(formData.biayaPemasangan).replace('Rp ', '')} onChange={handleNumberChange} placeholder="0" />
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-small">Biaya Paket</span>
                    <div className="flex items-center gap-sm">
                      <span className="text-muted">Rp</span>
                      <input type="text" inputMode="numeric" name="biayaPaket" className="input-field" style={{ width: '120px', padding: '6px 8px', textAlign: 'right', transition: 'all 0.2s' }} value={formatRupiah(formData.biayaPaket).replace('Rp ', '')} onChange={handleNumberChange} placeholder="0" />
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-small">Biaya Tambahan</span>
                    <div className="flex items-center gap-sm">
                      <span className="text-muted">Rp</span>
                      <input type="text" inputMode="numeric" name="biayaTambahan" className="input-field" style={{ width: '120px', padding: '6px 8px', textAlign: 'right', transition: 'all 0.2s' }} value={formatRupiah(formData.biayaTambahan).replace('Rp ', '')} onChange={handleNumberChange} placeholder="0" />
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-small">Biaya Services (VAS)</span>
                    <div className="flex items-center gap-sm">
                      <span className="text-muted">Rp</span>
                      <input type="text" inputMode="numeric" name="biayaServices" className="input-field" style={{ width: '120px', padding: '6px 8px', textAlign: 'right', transition: 'all 0.2s' }} value={formatRupiah(formData.biayaServices).replace('Rp ', '')} onChange={handleNumberChange} placeholder="0" />
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-small">Biaya Add Ons</span>
                    <div className="flex items-center gap-sm">
                      <span className="text-muted">Rp</span>
                      <input type="text" inputMode="numeric" name="biayaAddons" className="input-field" style={{ width: '120px', padding: '6px 8px', textAlign: 'right', transition: 'all 0.2s' }} value={formatRupiah(formData.biayaAddons).replace('Rp ', '')} onChange={handleNumberChange} placeholder="0" />
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-small">Biaya Perangkat</span>
                    <div className="flex items-center gap-sm">
                      <span className="text-muted">Rp</span>
                      <input type="text" inputMode="numeric" name="biayaPerangkat" className="input-field" style={{ width: '120px', padding: '6px 8px', textAlign: 'right', transition: 'all 0.2s' }} value={formatRupiah(formData.biayaPerangkat).replace('Rp ', '')} onChange={handleNumberChange} placeholder="0" />
                    </div>
                  </div>
                  <hr style={{ margin: '6px 0', borderColor: 'var(--border-color)' }} />
                  <div className="flex items-center justify-between">
                    <span className="text-small" style={{ fontWeight: 600 }}>ARPU (Sebelum Admin &amp; PPN)</span>
                    <div className="flex items-center gap-sm">
                      <span className="text-muted">Rp</span>
                      <input type="text" className="input-field" style={{ width: '120px', padding: '6px 8px', textAlign: 'right', fontWeight: 600, backgroundColor: '#f8fafc' }} value={formatRupiah(kalkulasi.arpu).replace('Rp ', '')} readOnly />
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-small">Biaya Lainnya</span>
                    <div className="flex items-center gap-sm">
                      <span className="text-muted">Rp</span>
                      <input type="text" name="biayaLainnya" className="input-field" style={{ width: '120px', padding: '6px 8px', textAlign: 'right', transition: 'all 0.2s', backgroundColor: '#f0f0f0' }} value={formatRupiah(formData.biayaLainnya).replace('Rp ', '')} readOnly />
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-small">PPN (Auto)</span>
                    <div className="flex items-center gap-sm">
                      <span className="text-muted">Rp</span>
                      <input type="text" className="input-field" style={{ width: '120px', padding: '6px 8px', textAlign: 'right', backgroundColor: '#f0f0f0' }} value={formatRupiah(kalkulasi.ppn).replace('Rp ', '')} readOnly />
                    </div>
                  </div>
                  {kalkulasi.materai > 0 && (
                    <div className="flex items-center justify-between">
                      <span className="text-small">Biaya Materai <span style={{ fontSize: '0.72rem', color: '#64748B' }}>(ARPU ≥ 5 Jt)</span></span>
                      <div className="flex items-center gap-sm">
                        <span className="text-muted">Rp</span>
                        <input type="text" className="input-field" style={{ width: '120px', padding: '6px 8px', textAlign: 'right', backgroundColor: '#f0f0f0' }} value={formatRupiah(kalkulasi.materai).replace('Rp ', '')} readOnly />
                      </div>
                    </div>
                  )}
                  <hr style={{ margin: '8px 0', borderColor: 'var(--border-color)' }} />
                  <div className="flex items-center justify-between" style={{ fontWeight: 'bold' }}>
                    <span>TOTAL (Auto)</span>
                    <div className="flex items-center gap-sm">
                      <span className="text-muted" style={{ fontWeight: 'bold' }}>Rp</span>
                      <input type="text" className="input-field" style={{ width: '120px', padding: '6px 8px', textAlign: 'right', fontWeight: 'bold', backgroundColor: '#e6f7ff', borderColor: 'var(--solasi-blue)', color: 'var(--solasi-blue)' }} value={formatRupiah(kalkulasi.total).replace('Rp ', '')} readOnly />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 6 */}
        {currentStep === 6 && (
          <div className="animate-fade-in">
            <h3 className="text-lg font-semibold mb-2">Nama & Tanda Tangan Sales</h3>
            <p className="text-muted" style={{ marginBottom: 'var(--spacing-sm)' }}>Silakan masukkan nama dan tanda tangan Sales. (Kotak TTD Pelanggan dibiarkan kosong untuk tanda tangan basah).</p>
            
            <div className="input-group" style={{ marginBottom: '16px', width: '100%' }}>
              <label className="input-label">
                Catatan Akun Tambahan <span style={{ color: '#64748B', fontWeight: 400 }}>(Khusus Format WA, tidak masuk ke PDF)</span>
              </label>
              <select
                name="waAccountNote"
                className="input-field"
                style={{ width: '100%' }}
                value={formData.waAccountNote}
                onChange={handleChange}
              >
                <option value="">Pemasangan Baru (Akun Pertama) — Tanpa Note</option>
                <option value="Pemasangan Akun Kedua Di Alamat Berbeda">Pemasangan Akun Kedua Di Alamat Berbeda</option>
                <option value="Pemasangan Akun Kedua Di Alamat Yang Sama">Pemasangan Akun Kedua Di Alamat Yang Sama</option>
                <option value="Pemasangan Akun Ketiga Di Alamat Berbeda">Pemasangan Akun Ketiga Di Alamat Berbeda</option>
                <option value="Pemasangan Akun Ketiga Di Alamat Yang Sama">Pemasangan Akun Ketiga Di Alamat Yang Sama</option>
                <option value="Pemasangan Akun Keempat Di Alamat Berbeda">Pemasangan Akun Keempat Di Alamat Berbeda</option>
                <option value="Pemasangan Akun Keempat Di Alamat Yang Sama">Pemasangan Akun Keempat Di Alamat Yang Sama</option>
                <option value="__CUSTOM__">Lainnya (Tulis Manual)...</option>
              </select>
              {formData.waAccountNote === '__CUSTOM__' && (
                <input
                  type="text"
                  name="waAccountNoteCustom"
                  className="input-field"
                  style={{ width: '100%', marginTop: '8px' }}
                  placeholder="Contoh: Pemasangan Akun Kelima Di Alamat Berbeda"
                  value={formData.waAccountNoteCustom}
                  onChange={handleChange}
                />
              )}
            </div>

            <div className="input-group" style={{ marginBottom: '16px', width: '100%' }}>
                <label className="input-label">Nama Lengkap Sales <span style={{color: 'red'}}>*</span></label>
                <input type="text" className="input-field" style={{ width: '100%' }} placeholder="Ketik nama lengkap Sales..." value={salesNameInput} onChange={(e) => setSalesNameInput(e.target.value)} />
              </div>
            <label className="input-label">Tanda Tangan Sales <span style={{color: 'red'}}>*</span></label>

              <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', padding: '12px', borderRadius: '8px', marginBottom: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                  <Upload size={18} color="#475569" style={{ marginTop: '2px' }} />
                  <div>
                    <span style={{ fontSize: '0.85rem', color: '#0F172A', fontWeight: 600, display: 'block' }}>Import dari Galeri (Disarankan)</span>
                    <span style={{ fontSize: '0.8rem', color: '#64748B' }}>Gunakan gambar tanda tangan berlatar transparan agar menyatu dengan dokumen PDF.</span>
                  </div>
                </div>
                <button type="button" onClick={() => sigFileInputRef.current?.click()} style={{ background: 'white', border: '1px solid #CBD5E1', color: '#334155', padding: '6px 12px', borderRadius: '6px', fontSize: '0.8rem', fontWeight: 600, marginTop: '10px', cursor: 'pointer', transition: 'all 0.2s' }}>
                  Pilih Gambar Tanda Tangan
                </button>
                <input ref={sigFileInputRef} type="file" accept="image/*" onChange={handleSigImageUpload} style={{ display: 'none' }} />
              </div>

              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '8px', fontWeight: 500 }}>Atau gambar manual di bawah ini:</div>
              <div style={{ border: '2px dashed var(--border-color)', borderRadius: 'var(--radius-lg)', backgroundColor: '#FFFFFF', overflow: 'hidden' }}>
                <SignaturePadCanvas
                  value={signatureData}
                  onChange={setSignatureData}
                  height={200}
                  strokeWidth={2.8}
                />
              </div>
            <div className="flex justify-end" style={{ marginTop: 'var(--spacing-sm)' }}>
              <button type="button" className="btn btn-secondary" onClick={clearSignature}>Hapus &amp; Ulangi</button>
            </div>
            {signatureData && <span style={{fontSize: '12px', color: 'green', display: 'block', textAlign: 'right'}}>✓ Tersimpan</span>}

            {isManualTl && (
              <div style={{ marginTop: '28px', paddingTop: '24px', borderTop: '1px solid #E2E8F0' }}>
                <h3 className="text-lg font-semibold mb-2">Nama &amp; Tanda Tangan Team Leader / SPV</h3>
                <p className="text-muted" style={{ marginBottom: 'var(--spacing-sm)' }}>
                  Akun khusus: silakan isi nama dan tanda tangan Team Leader secara manual atau unggah dari file gambar.
                </p>

                <div className="input-group" style={{ marginBottom: '16px', width: '100%' }}>
                  <label className="input-label">Nama Lengkap Team Leader <span style={{ color: 'red' }}>*</span></label>
                  <input
                    type="text"
                    className="input-field"
                    style={{ width: '100%' }}
                    placeholder="Ketik nama lengkap Team Leader..."
                    value={leaderNameInput}
                    onChange={(e) => setLeaderNameInput(e.target.value)}
                  />
                </div>

                <label className="input-label">Tanda Tangan Team Leader <span style={{ color: 'red' }}>*</span></label>

                <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', padding: '12px', borderRadius: '8px', marginBottom: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                    <Upload size={18} color="#475569" style={{ marginTop: '2px' }} />
                    <div>
                      <span style={{ fontSize: '0.85rem', color: '#0F172A', fontWeight: 600, display: 'block' }}>Import dari Galeri / File</span>
                      <span style={{ fontSize: '0.8rem', color: '#64748B' }}>Pilih file gambar tanda tangan Team Leader (disarankan berlatar transparan).</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => leaderSigFileInputRef.current?.click()}
                    style={{ background: 'white', border: '1px solid #CBD5E1', color: '#334155', padding: '6px 12px', borderRadius: '6px', fontSize: '0.8rem', fontWeight: 600, marginTop: '10px', cursor: 'pointer', transition: 'all 0.2s' }}
                  >
                    Pilih File Tanda Tangan TL
                  </button>
                  <input ref={leaderSigFileInputRef} type="file" accept="image/*" onChange={handleLeaderSigImageUpload} style={{ display: 'none' }} />
                </div>

                <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '8px', fontWeight: 500 }}>Atau gambar manual di bawah ini:</div>
                <div style={{ border: '2px dashed var(--border-color)', borderRadius: 'var(--radius-lg)', backgroundColor: '#FFFFFF', overflow: 'hidden' }}>
                  <SignaturePadCanvas
                    value={leaderSignatureData}
                    onChange={setLeaderSignatureData}
                    height={200}
                    strokeWidth={2.8}
                  />
                </div>
                <div className="flex justify-end" style={{ marginTop: 'var(--spacing-sm)' }}>
                  <button type="button" className="btn btn-secondary" onClick={clearLeaderSignature}>Hapus &amp; Ulangi TTD TL</button>
                </div>
                {leaderSignatureData && <span style={{ fontSize: '12px', color: 'green', display: 'block', textAlign: 'right' }}>✓ Tersimpan</span>}
              </div>
            )}
          </div>
        )}
          </div>

          {stepError && (
            <div style={{ marginTop: '20px', background: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C', padding: '10px 14px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', fontSize: '0.85rem', fontWeight: 600 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertCircle size={16} style={{ flexShrink: 0 }} />
                <span>{stepError}</span>
              </div>
              <button type="button" onClick={() => setStepError(null)} style={{ background: 'none', border: 'none', color: '#B91C1C', cursor: 'pointer', fontWeight: 700, padding: '2px 6px' }}>×</button>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: stepError ? '16px' : '32px', paddingTop: '20px', borderTop: '1px solid #E2E8F0', flexWrap: 'wrap', gap: '12px' }} className="btn-group-mobile">
            <div style={{ display: 'flex', gap: '10px' }} className="mobile-grid-2">
              <button 
                type="button" 
                onClick={handlePrev} 
                disabled={currentStep === 1 || isSubmitting || isDrafting} 
                style={{ 
                  background: 'white', 
                  border: '1px solid #CBD5E1', 
                  padding: '10px 16px', 
                  borderRadius: '8px', 
                  fontWeight: 600, 
                  fontSize: '0.85rem', 
                  color: '#475569', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  gap: '6px', 
                  cursor: currentStep === 1 ? 'not-allowed' : 'pointer', 
                  opacity: currentStep === 1 ? 0.5 : 1, 
                  transition: 'all 0.15s ease' 
                }}
              >
                <ChevronLeft size={15} />
                <span>Kembali</span>
              </button>
              <button 
                type="button" 
                onClick={handleSaveDraft} 
                disabled={isSubmitting || isDrafting} 
                style={{ 
                  background: '#F8FAFC',
                  border: '1px solid #CBD5E1',
                  padding: '10px 16px',
                  borderRadius: '8px',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  color: '#334155', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  gap: '6px', 
                  cursor: 'pointer', 
                  transition: 'all 0.15s ease' 
                }}
              >
                {isDrafting ? (
                  'Menyimpan...'
                ) : (
                  <>
                    <Save size={14} strokeWidth={2} />
                    <span>Simpan Draft</span>
                  </>
                )}
              </button>
            </div>
            {currentStep < totalSteps ? (
              <button 
                type="button" 
                onClick={handleNext} 
                disabled={isSubmitting || isDrafting} 
                style={{ 
                  background: '#0F172A', 
                  border: 'none', 
                  padding: '10px 20px', 
                  borderRadius: '8px', 
                  fontWeight: 600, 
                  fontSize: '0.88rem', 
                  color: 'white', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  gap: '6px', 
                  cursor: 'pointer', 
                  transition: 'all 0.15s ease' 
                }}
              >
                <span>Selanjutnya</span>
                <ChevronRight size={15} />
              </button>
            ) : (
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center' }} className="btn-group-mobile">
                
                {/* Secondary Export Buttons Row */}
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }} className="mobile-grid-2">
                  {/* Salin Format WA Button */}
                  <button
                    type="button"
                    onClick={handleCopyText}
                    disabled={isSubmitting || isGeneratingSppb || isDrafting}
                    style={{
                      background: isWaCopied ? '#ECFDF5' : '#FFFFFF',
                      border: `1px solid ${isWaCopied ? '#10B981' : '#CBD5E1'}`,
                      padding: '10px 12px',
                      borderRadius: '8px',
                      fontWeight: 600,
                      fontSize: '0.82rem',
                      color: isWaCopied ? '#059669' : '#334155',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      transition: 'all 0.15s ease'
                    }}
                    title="Salin ringkasan data formulir dalam format teks WhatsApp"
                    onMouseEnter={(e) => {
                      if (!isWaCopied) e.currentTarget.style.backgroundColor = '#F8FAFC';
                    }}
                    onMouseLeave={(e) => {
                      if (!isWaCopied) e.currentTarget.style.backgroundColor = '#FFFFFF';
                    }}
                  >
                    {isWaCopied ? <Check size={14} color="#059669" strokeWidth={2.5} /> : <Copy size={14} color="#059669" />}
                    <span>{isWaCopied ? 'Tersalin!' : 'Salin WA'}</span>
                  </button>

                  {/* Secondary Action: Unduh PDF */}
                  <button 
                    type="button" 
                    onClick={() => handleSubmit('pdf')} 
                    disabled={isSubmitting || isGeneratingSppb || isGeneratingJms || isDrafting} 
                    style={{ 
                      background: '#FFFFFF', 
                      border: '1px solid #CBD5E1', 
                      padding: '10px 12px', 
                      borderRadius: '8px', 
                      fontWeight: 600, 
                      fontSize: '0.82rem', 
                      color: '#334155', 
                      cursor: 'pointer', 
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'center',
                      gap: '6px',
                      transition: 'all 0.15s ease'
                    }}
                    title="Simpan formulir dan unduh dalam format dokumen PDF"
                  >
                    <FileText size={14} color="#64748B" />
                    <span>{isSubmitting ? 'Proses...' : 'Unduh PDF'}</span>
                  </button>
                </div>

                {/* SPPB Options Dropdown */}
                <div ref={sppbDropdownRef} className="mobile-full-width" style={{ position: 'relative' }}>
                  <button 
                    type="button" 
                    onClick={() => setShowSppbDropdown(!showSppbDropdown)} 
                    disabled={isGeneratingSppb || isSubmitting || isDrafting} 
                    style={{ 
                      width: '100%',
                      background: '#FFFFFF', 
                      border: '1px solid #CBD5E1', 
                      padding: '10px 14px', 
                      borderRadius: '8px', 
                      fontWeight: 600, 
                      fontSize: '0.85rem', 
                      color: '#475569', 
                      cursor: 'pointer', 
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'center',
                      gap: '6px',
                      transition: 'all 0.15s ease'
                    }}
                    title="Cetak Surat Permintaan Pemasangan Baru (SPPB)"
                  >
                    <FileText size={15} color="#D97706" />
                    <span>{isGeneratingSppb ? 'Memproses...' : 'SPPB (Opsional)'}</span>
                    <span style={{ fontSize: '0.7rem', color: '#94A3B8' }}>▾</span>
                  </button>

                  {showSppbDropdown && (
                    <div style={{ 
                      position: 'absolute', 
                      bottom: 'calc(100% + 8px)', 
                      right: 0, 
                      background: '#FFFFFF', 
                      border: '1px solid #E2E8F0', 
                      borderRadius: '8px', 
                      boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1)', 
                      padding: '6px', 
                      display: 'flex', 
                      flexDirection: 'column', 
                      gap: '4px',
                      minWidth: '185px',
                      zIndex: 50
                    }}>
                      <div style={{ padding: '6px 10px', fontSize: '0.7rem', fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                        Format SPPB
                      </div>
                      <button 
                        type="button"
                        onClick={() => { setShowSppbDropdown(false); handleDownloadSppb('jpg'); }}
                        disabled={isGeneratingSppb}
                        style={{
                          background: 'none', border: 'none', textAlign: 'left',
                          padding: '8px 10px', borderRadius: '6px', fontSize: '0.825rem',
                          color: '#0F172A', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px',
                          fontWeight: 500, transition: 'background-color 0.15s ease'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#F8FAFC'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                      >
                        <FileText size={14} color="#64748B" />
                        <span>Unduh SPPB (JPG)</span>
                      </button>
                      <button 
                        type="button"
                        onClick={() => { setShowSppbDropdown(false); handleDownloadSppb('pdf'); }}
                        disabled={isGeneratingSppb}
                        style={{
                          background: 'none', border: 'none', textAlign: 'left',
                          padding: '8px 10px', borderRadius: '6px', fontSize: '0.825rem',
                          color: '#0F172A', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px',
                          fontWeight: 500, transition: 'background-color 0.15s ease'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#F8FAFC'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                      >
                        <FileText size={14} color="#64748B" />
                        <span>Unduh SPPB (PDF)</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Primary Action: Simpan & Generate JPG */}
                <button 
                  type="button" 
                  onClick={() => handleSubmit('jpg')} 
                  disabled={isSubmitting || isGeneratingSppb || isGeneratingJms || isDrafting} 
                  style={{ 
                    background: '#10B981', 
                    border: 'none', 
                    padding: '12px 22px', 
                    borderRadius: '8px', 
                    fontWeight: 700, 
                    fontSize: '0.92rem', 
                    color: 'white', 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center',
                    gap: '8px', 
                    cursor: isSubmitting ? 'not-allowed' : 'pointer', 
                    boxShadow: '0 2px 8px rgba(16, 185, 129, 0.25)', 
                    transition: 'all 0.15s ease' 
                  }}
                  title="Simpan pendaftaran dan terbitkan gambar formulir JPG siap kirim ke WhatsApp"
                >
                  {isSubmitting ? 'Memproses Dokumen...' : 'Simpan & Terbitkan (JPG) →'}
                </button>
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Right Column: Live Order Summary */}
      <div className="hidden-mobile wizard-summary-col" style={{ display: 'flex', flexDirection: 'column', gap: '16px', position: 'sticky', top: '24px' }}>
        
        {/* RINGKASAN TAGIHAN */}
        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '18px', boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px', borderBottom: '1px solid #E2E8F0', paddingBottom: '10px' }}>
            <Receipt size={15} color="#0F172A" />
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0F172A' }}>Ringkasan Tagihan</span>
          </div>

          {/* Info Pelanggan & Paket Ringkas */}
          <div style={{ marginBottom: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div>
              <div style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: 500 }}>Calon Pelanggan</div>
              <div style={{ fontSize: '0.875rem', fontWeight: 600, color: '#0F172A', marginTop: '2px', wordBreak: 'break-word' }}>
                {formData.namaLengkap ? formData.namaLengkap : <span style={{ color: '#94A3B8', fontWeight: 400 }}>—</span>}
              </div>
            </div>

            <div style={{ paddingTop: '10px', borderTop: '1px solid #F1F5F9' }}>
              <div style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: 500 }}>Paket Layanan</div>
              <div style={{ fontSize: '0.875rem', fontWeight: 600, color: '#0F172A', marginTop: '2px' }}>
                {formData.paketSpec ? (
                  `${formData.paketLayanan === 'Fiber' ? 'CBN Fiber' : formData.paketLayanan === 'Safe' ? 'CBN Fiber Safe' : formData.paketLayanan === 'Soho' ? (formData.area === 'SOHO' ? 'CBN Fiber SOHO' : 'CBN Fiber Pro') : formData.paketLayanan} ${formData.paketSpec}`
                ) : (
                  <span style={{ color: '#94A3B8', fontWeight: 400 }}>—</span>
                )}
              </div>
              {formData.paketSpec && (
                <div style={{ fontSize: '0.74rem', color: '#64748B', marginTop: '2px' }}>
                  {formData.area || 'Regular FS'} • {getAutoNotes(formData.area, CATEGORY_MAP[formData.paketLayanan], formData.promoTerm) || formData.promoTerm || 'Bulanan'}
                </div>
              )}
            </div>
          </div>

          {formData.paketSpec || Number(formData.biayaPaket) > 0 ? (
            <>
              {/* Breakdown Biaya Table */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.8rem', color: '#475569', paddingTop: '12px', borderTop: '1px solid #E2E8F0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Biaya Paket</span>
                  <span style={{ fontWeight: 600, color: '#0F172A' }}>{formatRupiah(formData.biayaPaket || 0)}</span>
                </div>

                {Number(formData.biayaPemasangan) > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>Biaya Pemasangan</span>
                    <span style={{ fontWeight: 600, color: formData.promo === 'Free Instalasi' ? '#059669' : '#0F172A' }}>
                      {formData.promo === 'Free Instalasi' ? 'Rp 0 (Promo)' : formatRupiah(formData.biayaPemasangan)}
                    </span>
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '6px', borderTop: '1px dashed #E2E8F0' }}>
                  <span style={{ color: '#475569', fontWeight: 600 }}>ARPU</span>
                  <span style={{ fontWeight: 700, color: '#0F172A' }}>{formatRupiah(kalkulasi.arpu)}</span>
                </div>
                {Number(formData.biayaLainnya) > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>Biaya Admin / Lainnya</span>
                    <span style={{ fontWeight: 600, color: '#0F172A' }}>{formatRupiah(formData.biayaLainnya)}</span>
                  </div>
                )}

                {(Number(formData.biayaTambahan) > 0 || Number(formData.biayaServices) > 0) && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>Layanan Tambahan (VAS)</span>
                    <span style={{ fontWeight: 600, color: '#0F172A' }}>
                      {formatRupiah((Number(formData.biayaTambahan) || 0) + (Number(formData.biayaServices) || 0))}
                    </span>
                  </div>
                )}

                {(Number(formData.biayaPerangkat) > 0 || Number(formData.biayaAddons) > 0) && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>Perangkat & Add-ons</span>
                    <span style={{ fontWeight: 600, color: '#0F172A' }}>
                      {formatRupiah((Number(formData.biayaPerangkat) || 0) + (Number(formData.biayaAddons) || 0))}
                    </span>
                  </div>
                )}

                {formData.promo === 'Diskon 50K' && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#059669' }}>
                    <span>Diskon Promo</span>
                    <span style={{ fontWeight: 600 }}>- Rp 50.000</span>
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>PPN</span>
                  <span style={{ fontWeight: 600, color: '#0F172A' }}>{formatRupiah(kalkulasi.ppn)}</span>
                </div>
                {kalkulasi.materai > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>Biaya Materai</span>
                    <span style={{ fontWeight: 600, color: '#0F172A' }}>{formatRupiah(kalkulasi.materai)}</span>
                  </div>
                )}
              </div>

              {/* Total Highlight Box */}
              <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0F172A' }}>Total Tagihan</span>
                  <span style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0F172A', letterSpacing: '-0.3px', fontVariantNumeric: 'tabular-nums' }}>
                    {formatRupiah(kalkulasi.total)}
                  </span>
                </div>
                <div style={{ fontSize: '0.72rem', color: '#94A3B8', textAlign: 'right' }}>
                  Estimasi tagihan pertama
                </div>
              </div>
            </>
          ) : (
            <div style={{ paddingTop: '12px', borderTop: '1px solid #E2E8F0', fontSize: '0.78rem', color: '#94A3B8', lineHeight: 1.45 }}>
              Rincian biaya akan tampil setelah paket dipilih.
            </div>
          )}
        </div>
      </div>


      {/* OCR Processing Overlay */}
      {isOcring && typeof document !== 'undefined' && createPortal(
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.55)',
          backdropFilter: 'blur(3px)',
          zIndex: 99999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '16px',
        }}>
          <div style={{
            background: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: '12px',
            padding: '24px',
            width: '100%',
            maxWidth: '320px',
            boxShadow: '0 16px 36px rgba(15, 23, 42, 0.2)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            gap: '14px',
          }}>
            <div style={{
              width: '44px',
              height: '44px',
              borderRadius: '10px',
              backgroundColor: '#F1F5F9',
              border: '1px solid #E2E8F0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <Loader2 size={22} color="#0F172A" className="animate-spin" />
            </div>

            <div>
              <h3 style={{ margin: '0 0 4px 0', fontSize: '1rem', fontWeight: 700, color: '#0F172A' }}>
                {(isJmsMode || isJmsArea) ? 'Memproses Dokumen Identitas' : 'Memproses e-KTP'}
              </h3>
              <p style={{ margin: 0, fontSize: '0.82rem', color: '#64748B', lineHeight: 1.45 }}>
                {(isJmsMode || isJmsArea)
                  ? 'Membaca nomor identitas, nama, dan tanggal lahir...'
                  : 'Membaca NIK, nama, dan tanggal lahir...'}
              </p>
            </div>
          </div>
        </div>,
        document.body
      )}
  
      {/* MODAL PILIH MODE UNDUHAN AREA JMS */}
      {pendingJmsExportFormat && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.45)',
            zIndex: 9998,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
          onClick={() => setPendingJmsExportFormat(null)}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '10px',
              width: '100%',
              maxWidth: '370px',
              padding: '20px',
              boxShadow: '0 12px 28px rgba(15, 23, 42, 0.14)',
              border: '1px solid #E2E8F0',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
              <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 700, color: '#0F172A' }}>
                Opsi Unduhan Dokumen ({pendingJmsExportFormat.toUpperCase()})
              </h3>
              <button
                type="button"
                onClick={() => setPendingJmsExportFormat(null)}
                aria-label="Tutup"
                style={{
                  background: 'none',
                  border: 'none',
                  padding: '4px',
                  cursor: 'pointer',
                  color: '#64748B',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: '6px',
                }}
              >
                <X size={16} />
              </button>
            </div>

            <p style={{ margin: '0 0 16px 0', fontSize: '0.81rem', color: '#64748B', lineHeight: 1.45 }}>
              Area layanan {formData.area} memerlukan Formulir CBN dan Formulir JMS. Silakan pilih metode unduhan.
            </p>

            <button
              type="button"
              onClick={() => {
                const fmt = pendingJmsExportFormat;
                setPendingJmsExportFormat(null);
                handleSubmit(fmt, 'both');
              }}
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: '7px',
                border: 'none',
                backgroundColor: '#0F172A',
                color: '#FFFFFF',
                fontWeight: 600,
                fontSize: '0.85rem',
                cursor: 'pointer',
              }}
            >
              Unduh Semua Dokumen (CBN &amp; JMS)
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '12px 0' }}>
              <div style={{ flex: 1, height: '1px', backgroundColor: '#E2E8F0' }} />
              <span style={{ fontSize: '0.73rem', color: '#94A3B8' }}>Atau unduh secara terpisah</span>
              <div style={{ flex: 1, height: '1px', backgroundColor: '#E2E8F0' }} />
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={() => {
                  const fmt = pendingJmsExportFormat;
                  setPendingJmsExportFormat(null);
                  handleSubmit(fmt, 'cbn');
                }}
                style={{
                  flex: 1,
                  padding: '9px 10px',
                  borderRadius: '7px',
                  border: '1px solid #CBD5E1',
                  backgroundColor: '#FFFFFF',
                  color: '#334155',
                  fontWeight: 600,
                  fontSize: '0.81rem',
                  cursor: 'pointer',
                }}
              >
                Formulir CBN
              </button>
              <button
                type="button"
                onClick={() => {
                  const fmt = pendingJmsExportFormat;
                  setPendingJmsExportFormat(null);
                  handleSubmit(fmt, 'jms');
                }}
                style={{
                  flex: 1,
                  padding: '9px 10px',
                  borderRadius: '7px',
                  border: '1px solid #CBD5E1',
                  backgroundColor: '#FFFFFF',
                  color: '#334155',
                  fontWeight: 600,
                  fontSize: '0.81rem',
                  cursor: 'pointer',
                }}
              >
                Formulir JMS
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GLOBAL LOADING OVERLAY */}
      {isSubmitting && typeof document !== 'undefined' && createPortal(
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.55)',
          backdropFilter: 'blur(3px)',
          zIndex: 99999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '16px',
        }}>
          <div style={{
            background: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: '14px',
            padding: '26px 28px 24px',
            width: '100%',
            maxWidth: '340px',
            boxShadow: '0 20px 40px rgba(15, 23, 42, 0.18)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
          }}>
            <img
              src="/zentryx-logo.png"
              alt="ZentryX"
              style={{
                width: '116px',
                height: 'auto',
                objectFit: 'contain',
                marginBottom: '18px',
                display: 'block',
              }}
            />

            <div style={{
              width: '100%',
              height: '4px',
              borderRadius: '9999px',
              backgroundColor: '#E2E8F0',
              overflow: 'hidden',
              marginBottom: '16px',
              position: 'relative',
            }}>
              <div style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                width: '42%',
                borderRadius: '9999px',
                backgroundColor: '#0F172A',
                animation: 'zentryDocProgress 1.25s cubic-bezier(0.4, 0, 0.2, 1) infinite',
              }} />
            </div>

            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '4px',
            }}>
              <span
                aria-hidden="true"
                style={{
                  width: '14px',
                  height: '14px',
                  borderRadius: '9999px',
                  border: '2px solid #CBD5E1',
                  borderTopColor: '#0F172A',
                  display: 'inline-block',
                  flexShrink: 0,
                  animation: 'zentryDocSpin 0.75s linear infinite',
                }}
              />
              <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 700, color: '#0F172A' }}>
                Memproses Dokumen
              </h3>
            </div>
            <p style={{ margin: 0, color: '#64748B', fontSize: '0.8rem', lineHeight: 1.45 }}>
              {loadingStatus}
            </p>
          </div>
          <style>{`
            @keyframes zentryDocSpin {
              to { transform: rotate(360deg); }
            }
            @keyframes zentryDocProgress {
              0% { left: -42%; }
              100% { left: 100%; }
            }
          `}</style>
        </div>,
        document.body
      )}
    </div>
  );
}

