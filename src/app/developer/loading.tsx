export default function DeveloperLoading() {
  return (
    <div style={{ padding: 'clamp(16px, 3vw, 28px)', backgroundColor: '#09090B', minHeight: '100%' }}>
      {/* Header Skeleton */}
      <div
        style={{
          marginBottom: '22px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div className="dev-skeleton" style={{ width: 'min(230px, 70vw)', height: '28px' }} />
          <div className="dev-skeleton" style={{ width: 'min(320px, 85vw)', height: '15px' }} />
        </div>
        <div className="dev-skeleton" style={{ width: '156px', height: '38px', borderRadius: '8px' }} />
      </div>

      {/* Top Cards Skeleton */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: '16px',
          marginBottom: '22px',
        }}
      >
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            style={{
              backgroundColor: '#111114',
              border: '1px solid #27272A',
              borderRadius: '10px',
              padding: '18px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            <div className="dev-skeleton" style={{ width: '110px', height: '14px' }} />
            <div className="dev-skeleton" style={{ width: '80px', height: '28px' }} />
            <div className="dev-skeleton" style={{ width: '130px', height: '12px' }} />
          </div>
        ))}
      </div>

      {/* Main Table / Panel Skeleton */}
      <div
        style={{
          backgroundColor: '#111114',
          border: '1px solid #27272A',
          borderRadius: '10px',
          padding: '18px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '4px' }}>
          <div className="dev-skeleton" style={{ width: '180px', height: '18px' }} />
          <div className="dev-skeleton" style={{ width: '120px', height: '14px' }} />
        </div>
        {[1, 2, 3, 4, 5].map((row) => (
          <div key={row} className="dev-skeleton" style={{ width: '100%', height: '42px', borderRadius: '6px' }} />
        ))}
      </div>

      <style>{`
        @keyframes devSkeletonShimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
        .dev-skeleton {
          background: linear-gradient(90deg, #18181B 25%, #232329 50%, #18181B 75%);
          background-size: 200% 100%;
          animation: devSkeletonShimmer 1.4s ease-in-out infinite;
          border-radius: 6px;
        }
      `}</style>
    </div>
  );
}
