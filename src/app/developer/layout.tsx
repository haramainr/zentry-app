import Sidebar from "@/components/Sidebar";
import Footer from "@/components/Footer";

export default function DeveloperLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex stack-mobile app-layout-wrapper" style={{ height: '100vh', maxHeight: '100vh', overflow: 'hidden', backgroundColor: '#09090B' }}>
      <Sidebar role="Developer" />

      {/* Main Content Area */}
      <main style={{ flex: 1, minWidth: 0, width: '100%', height: '100%', overflowY: 'auto', overflowX: 'hidden', display: 'flex', flexDirection: 'column', backgroundColor: '#09090B' }}>
        {/* Developer Mode Top Status Strip */}
        <div style={{
          backgroundColor: '#0C0C0E',
          borderBottom: '1px solid #27272A',
          padding: '8px 14px',
          fontSize: '0.75rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexWrap: 'wrap',
          gap: '6px 8px',
          letterSpacing: '0.02em',
          textAlign: 'center',
        }}>
          <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#F59E0B', display: 'inline-block' }} />
          <span style={{ fontWeight: 600, color: '#E4E4E7', fontFamily: 'monospace' }}>DEVELOPER MODE</span>
          <span className="hidden-mobile" style={{ color: '#52525B' }}>|</span>
          <span className="hidden-mobile" style={{ color: '#A1A1AA', fontWeight: 500 }}>Elevated system privileges active</span>
        </div>
        
        <div style={{ flex: 1, color: '#FAFAFA' }}>
          {children}
        </div>
        
        <Footer isDark={true} />
      </main>
    </div>
  );
}
