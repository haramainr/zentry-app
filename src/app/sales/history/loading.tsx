export default function SalesHistoryLoading() {
  return (
    <div style={{ padding: 'clamp(12px, 3vw, 32px)', backgroundColor: '#F8FAFC', minHeight: '100vh' }}>
      {/* Header */}
      <div style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div className="skeleton-shimmer" style={{ width: '220px', height: '28px' }} />
          <div className="skeleton-shimmer" style={{ width: 'min(360px, 90vw)', height: '15px' }} />
        </div>
        <div className="skeleton-shimmer" style={{ width: '150px', height: '40px', borderRadius: '12px' }} />
      </div>

      {/* Filter Box */}
      <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '16px', padding: '18px', marginBottom: '20px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
        {[1, 2, 3].map((f) => (
          <div key={f} className="skeleton-shimmer" style={{ width: '100%', height: '44px', borderRadius: '10px' }} />
        ))}
      </div>

      {/* Table Card */}
      <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '16px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', gap: '10px', marginBottom: '4px' }}>
          {[1, 2, 3].map((tab) => (
            <div key={tab} className="skeleton-shimmer" style={{ width: '96px', height: '34px', borderRadius: '99px' }} />
          ))}
        </div>
        {[1, 2, 3, 4, 5].map((row) => (
          <div key={row} className="skeleton-shimmer" style={{ width: '100%', height: '54px', borderRadius: '10px' }} />
        ))}
      </div>
    </div>
  );
}
