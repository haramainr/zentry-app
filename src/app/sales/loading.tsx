export default function SalesDashboardLoading() {
  return (
    <div style={{ padding: 'clamp(14px, 3vw, 28px)', minHeight: '100vh', backgroundColor: '#F8FAFC' }}>
      {/* Header Skeleton */}
      <div style={{ marginBottom: '20px', paddingBottom: '18px', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: '1 1 220px' }}>
          <div className="skeleton-shimmer" style={{ width: 'min(240px, 80%)', height: '28px' }} />
          <div className="skeleton-shimmer" style={{ width: 'min(180px, 60%)', height: '16px' }} />
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <div className="skeleton-shimmer" style={{ width: '132px', height: '38px', borderRadius: '8px' }} />
          <div className="skeleton-shimmer" style={{ width: '146px', height: '38px', borderRadius: '8px' }} />
        </div>
      </div>

      {/* Toolbar Skeleton */}
      <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', gap: '10px', flexWrap: 'wrap' }}>
        <div className="skeleton-shimmer" style={{ width: '260px', height: '26px' }} />
        <div style={{ display: 'flex', gap: '8px' }}>
          <div className="skeleton-shimmer" style={{ width: '110px', height: '30px', borderRadius: '7px' }} />
          <div className="skeleton-shimmer" style={{ width: '110px', height: '30px', borderRadius: '7px' }} />
        </div>
      </div>

      {/* 4 KPI Cards Skeleton */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', marginBottom: '18px' }}>
        {[1, 2, 3, 4].map((i) => (
          <div key={i} style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div className="skeleton-shimmer" style={{ width: '120px', height: '13px' }} />
            <div className="skeleton-shimmer" style={{ width: '96px', height: '26px' }} />
            <div className="skeleton-shimmer" style={{ width: '140px', height: '12px' }} />
          </div>
        ))}
      </div>

      {/* Row 2 Charts Skeleton */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px', marginBottom: '18px' }}>
        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '16px', minHeight: '250px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="skeleton-shimmer" style={{ width: '160px', height: '18px' }} />
          <div className="skeleton-shimmer" style={{ width: '100%', flex: 1, minHeight: '180px', borderRadius: '8px' }} />
        </div>
        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '16px', minHeight: '250px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="skeleton-shimmer" style={{ width: '140px', height: '18px' }} />
          <div className="skeleton-shimmer" style={{ width: '132px', height: '132px', borderRadius: '99px', margin: '10px auto' }} />
        </div>
      </div>

      {/* Row 3 Table & Shortcuts Skeleton */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div className="skeleton-shimmer" style={{ width: '180px', height: '18px' }} />
          {[1, 2, 3, 4].map((r) => (
            <div key={r} className="skeleton-shimmer" style={{ width: '100%', height: '38px', borderRadius: '6px' }} />
          ))}
        </div>
        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div className="skeleton-shimmer" style={{ width: '140px', height: '18px' }} />
          {[1, 2, 3, 4].map((s) => (
            <div key={s} className="skeleton-shimmer" style={{ width: '100%', height: '52px', borderRadius: '8px' }} />
          ))}
        </div>
      </div>
    </div>
  );
}
