export default function GlobalLoading() {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        backgroundColor: '#F8FAFC',
        padding: '24px',
        gap: '18px',
      }}
    >
      <img
        src="/zentryx-logo.png"
        alt="ZentryX"
        style={{
          width: '148px',
          height: 'auto',
          objectFit: 'contain',
          display: 'block',
        }}
      />

      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '9px',
          color: '#64748B',
          fontSize: '0.84rem',
          fontWeight: 500,
        }}
      >
        <span
          aria-hidden="true"
          style={{
            width: '15px',
            height: '15px',
            borderRadius: '9999px',
            border: '2px solid #CBD5E1',
            borderTopColor: '#0F172A',
            display: 'inline-block',
            animation: 'zentry-spin 0.75s linear infinite',
          }}
        />
        <span>Memuat halaman...</span>
      </div>

      <style>{`
        @keyframes zentry-spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
