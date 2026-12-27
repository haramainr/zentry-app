"use client";

import { useState } from "react";
import { Settings, Save, FileCode, CheckCircle, Package } from "lucide-react";

export default function PlatformConfigPage() {
  const [saving, setSaving] = useState(false);
  const [showToast, setShowToast] = useState(false);

  // Mock config state
  const [config, setConfig] = useState({
    ppnRate: 11,
    biayaTambahanDefault: 0,
    enableDrafts: true,
    maintenanceMode: false,
    pdfTemplateName: "CBN_Form_v2.pdf"
  });

  const handleSave = () => {
    setSaving(true);
    // Simulasi penyimpanan ke database
    setTimeout(() => {
      setSaving(false);
      setShowToast(true);
      setTimeout(() => setShowToast(false), 3000);
    }, 800);
  };

  return (
    <div className="animate-fade-in" style={{ padding: 'clamp(12px, 3vw, 28px)', flex: 1, position: 'relative', minWidth: 0 }}>
      
      {/* Toast Notification */}
      {showToast && (
        <div style={{
          position: 'fixed', bottom: '20px', right: '20px', left: 'auto', maxWidth: 'calc(100vw - 40px)',
          backgroundColor: '#10B981', color: 'white',
          padding: '12px 18px', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '8px',
          boxShadow: '0 10px 25px rgba(0, 0, 0, 0.35)', zIndex: 50, fontSize: '0.86rem', fontWeight: 600
        }}>
          <CheckCircle size={18} style={{ flexShrink: 0 }} /> Konfigurasi berhasil disimpan!
        </div>
      )}

      <header style={{ marginBottom: 'clamp(14px, 3vw, 24px)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 className="h2" style={{ color: '#FAFAFA', margin: 0, fontSize: 'clamp(1.25rem, 4vw, 1.75rem)' }}>Konfigurasi Platform</h1>
          <p style={{ color: '#A1A1AA', margin: '6px 0 0 0', fontSize: '0.86rem' }}>Atur variabel global, template PDF, dan pengaturan bisnis.</p>
        </div>
        <button 
          onClick={handleSave}
          disabled={saving}
          className="mobile-full-width"
          style={{ 
            padding: '10px 18px', borderRadius: '8px', border: 'none', backgroundColor: '#FAFAFA', 
            color: '#09090B', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', 
            fontWeight: 600, opacity: saving ? 0.7 : 1, fontSize: '0.875rem'
          }}
        >
          <Save size={16} /> {saving ? 'Menyimpan...' : 'Simpan Semua Konfigurasi'}
        </button>
      </header>

      {/* Cards Area */}
      <div className="grid-mobile-1" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'clamp(14px, 3vw, 24px)' }}>
        
        {/* Kolom Kiri */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'clamp(14px, 3vw, 24px)', minWidth: 0 }}>
          
          <div style={{ backgroundColor: '#111114', borderRadius: '10px', border: '1px solid #27272A', padding: 'clamp(14px, 3vw, 24px)' }}>
            <h3 style={{ margin: '0 0 16px 0', color: '#FAFAFA', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.02rem' }}>
              <Settings size={18} color="#A1A1AA" /> Variabel Bisnis &amp; Biaya
            </h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', margin: '0 0 6px 0', fontSize: '0.875rem', color: '#D4D4D8' }}>Tarif PPN (%)</label>
                <input 
                  type="number" 
                  value={config.ppnRate}
                  onChange={e => setConfig({...config, ppnRate: Number(e.target.value)})}
                  style={{ width: '100%', padding: '10px 14px', backgroundColor: '#09090B', color: '#FAFAFA', borderRadius: '6px', border: '1px solid #27272A', outline: 'none' }}
                />
              </div>
              
              <div>
                <label style={{ display: 'block', margin: '0 0 6px 0', fontSize: '0.875rem', color: '#D4D4D8' }}>Default Biaya Tambahan (Rp)</label>
                <input 
                  type="number" 
                  value={config.biayaTambahanDefault}
                  onChange={e => setConfig({...config, biayaTambahanDefault: Number(e.target.value)})}
                  style={{ width: '100%', padding: '10px 14px', backgroundColor: '#09090B', color: '#FAFAFA', borderRadius: '6px', border: '1px solid #27272A', outline: 'none' }}
                />
              </div>
            </div>
          </div>

          <div style={{ backgroundColor: '#111114', borderRadius: '10px', border: '1px solid #27272A', padding: 'clamp(14px, 3vw, 24px)' }}>
            <h3 style={{ margin: '0 0 16px 0', color: '#FAFAFA', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.02rem' }}>
              <Package size={18} color="#F59E0B" /> Manajemen Paket (Blueprint)
            </h3>
            <p style={{ fontSize: '0.875rem', color: '#A1A1AA', marginBottom: '16px', lineHeight: 1.5 }}>
              Fitur ini akan menghubungkan FormWizard dengan database tabel <code style={{ backgroundColor: '#09090B', border: '1px solid #27272A', padding: '2px 6px', borderRadius: '4px', color: '#E4E4E7' }}>packages</code> di masa mendatang, sehingga Anda dapat menambah/menghapus paket tanpa coding ulang.
            </p>
            <div style={{ padding: '12px', backgroundColor: '#09090B', borderRadius: '8px', border: '1px solid #27272A', opacity: 0.8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #27272A', paddingBottom: '8px', marginBottom: '8px' }}>
                <span style={{ color: '#D4D4D8' }}>Fiber 100Mbps</span>
                <span style={{ color: '#A1A1AA' }}>Rp 399.000</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #27272A', paddingBottom: '8px', marginBottom: '8px' }}>
                <span style={{ color: '#D4D4D8' }}>Safe 150Mbps</span>
                <span style={{ color: '#A1A1AA' }}>Rp 499.000</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#D4D4D8' }}>Pro 300Mbps</span>
                <span style={{ color: '#A1A1AA' }}>Rp 699.000</span>
              </div>
            </div>
            <button style={{ marginTop: '16px', padding: '8px 16px', borderRadius: '6px', border: '1px solid #27272A', backgroundColor: '#18181B', color: '#71717A', cursor: 'not-allowed', width: '100%' }}>
              + Tambah Paket Baru (Segera Hadir)
            </button>
          </div>
          
        </div>

        {/* Kolom Kanan */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'clamp(14px, 3vw, 24px)', minWidth: 0 }}>
          
          <div style={{ backgroundColor: '#111114', borderRadius: '10px', border: '1px solid #27272A', padding: 'clamp(14px, 3vw, 24px)' }}>
            <h3 style={{ margin: '0 0 16px 0', color: '#FAFAFA', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.02rem' }}>
              <FileCode size={18} color="#10B981" /> PDF Template &amp; AcroFields
            </h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', margin: '0 0 6px 0', fontSize: '0.875rem', color: '#D4D4D8' }}>File Template Aktif</label>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <input 
                    type="text" 
                    value={config.pdfTemplateName}
                    readOnly
                    style={{ flex: '1 1 180px', minWidth: 0, padding: '10px 14px', backgroundColor: '#09090B', color: '#71717A', borderRadius: '6px', border: '1px solid #27272A', outline: 'none' }}
                  />
                  <button style={{ padding: '10px 16px', borderRadius: '6px', backgroundColor: '#18181B', border: '1px solid #27272A', color: '#FAFAFA', cursor: 'pointer' }}>Upload</button>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', margin: '0 0 6px 0', fontSize: '0.875rem', color: '#D4D4D8' }}>AcroFields Mapping</label>
                <div style={{ padding: '14px', backgroundColor: '#09090B', borderRadius: '8px', border: '1px solid #27272A', fontFamily: 'monospace', fontSize: '0.82rem', color: '#34D399', whiteSpace: 'pre', overflowX: 'auto', maxWidth: '100%' }}>
{`{
  "namaLengkap": "Text1",
  "ktp": "Text2",
  "alamat": "Text3",
  "paketLayanan": "Dropdown1",
  "signature": "SigField"
}`}
                </div>
                <p style={{ fontSize: '0.8rem', color: '#71717A', marginTop: '8px' }}>Ubah mapping JSON di atas jika template PDF baru memiliki nama field yang berbeda.</p>
              </div>
            </div>
          </div>

          <div style={{ backgroundColor: '#111114', borderRadius: '10px', border: '1px solid #27272A', padding: 'clamp(14px, 3vw, 24px)' }}>
            <h3 style={{ margin: '0 0 16px 0', color: '#FAFAFA', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.02rem' }}>
              <Settings size={18} color="#EF4444" /> System Toggles
            </h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer', fontSize: '0.88rem' }}>
                <input 
                  type="checkbox" 
                  checked={config.enableDrafts}
                  onChange={e => setConfig({...config, enableDrafts: e.target.checked})}
                  style={{ width: '18px', height: '18px', accentColor: '#FAFAFA', flexShrink: 0 }}
                />
                <span style={{ color: '#D4D4D8' }}>Aktifkan Fitur Draft (Simpan Sementara)</span>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer', fontSize: '0.88rem' }}>
                <input 
                  type="checkbox" 
                  checked={config.maintenanceMode}
                  onChange={e => setConfig({...config, maintenanceMode: e.target.checked})}
                  style={{ width: '18px', height: '18px', accentColor: '#EF4444', flexShrink: 0 }}
                />
                <span style={{ color: '#FCA5A5' }}>Aktifkan Maintenance Mode (Kunci Akses Semua Sales)</span>
              </label>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
