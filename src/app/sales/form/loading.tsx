export default function SalesFormLoading() {
  return (
    <div style={{ padding: 'clamp(12px, 3vw, 32px)', backgroundColor: '#F8FAFC', minHeight: '100vh' }}>
      {/* Header */}
      <div style={{ marginBottom: 'clamp(14px, 3vw, 32px)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div className="skeleton-shimmer" style={{ width: 'min(340px, 85%)', height: '30px' }} />
        <div className="skeleton-shimmer" style={{ width: 'min(480px, 95%)', height: '16px' }} />
      </div>

      {/* Stepper Bar */}
      <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '16px', marginBottom: '20px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        {[1, 2, 3, 4, 5, 6].map((step) => (
          <div key={step} className="skeleton-shimmer" style={{ flex: '1 1 90px', height: '36px', borderRadius: '10px' }} />
        ))}
      </div>

      {/* Form Card */}
      <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '16px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div className="skeleton-shimmer" style={{ width: '210px', height: '22px' }} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
          {[1, 2, 3, 4, 5, 6].map((field) => (
            <div key={field} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div className="skeleton-shimmer" style={{ width: '110px', height: '14px' }} />
              <div className="skeleton-shimmer" style={{ width: '100%', height: '42px', borderRadius: '10px' }} />
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', paddingTop: '10px' }}>
          <div className="skeleton-shimmer" style={{ width: '110px', height: '42px', borderRadius: '10px' }} />
          <div className="skeleton-shimmer" style={{ width: '130px', height: '42px', borderRadius: '10px' }} />
        </div>
      </div>
    </div>
  );
}
