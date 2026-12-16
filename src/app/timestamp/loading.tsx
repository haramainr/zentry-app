export default function TimestampLoading() {
  return (
    <div style={{ padding: 'clamp(12px, 3vw, 28px)', backgroundColor: '#F8FAFC', minHeight: '100vh' }}>
      {/* Header */}
      <div style={{ marginBottom: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div className="skeleton-shimmer" style={{ width: '210px', height: '26px' }} />
        <div className="skeleton-shimmer" style={{ width: 'min(380px, 90%)', height: '15px' }} />
      </div>

      {/* 2-Column Layout */}
      <div className="timestamp-layout" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.05fr) minmax(0, 0.95fr)', gap: '18px', alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {[1, 2, 3].map((card) => (
            <div key={card} style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div className="skeleton-shimmer" style={{ width: '160px', height: '18px' }} />
              <div className="skeleton-shimmer" style={{ width: '100%', height: '42px', borderRadius: '8px' }} />
              <div className="skeleton-shimmer" style={{ width: '80%', height: '38px', borderRadius: '8px' }} />
            </div>
          ))}
        </div>

        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="skeleton-shimmer" style={{ width: '140px', height: '18px' }} />
          <div className="skeleton-shimmer" style={{ width: '100%', height: '320px', borderRadius: '10px' }} />
        </div>
      </div>
    </div>
  );
}
