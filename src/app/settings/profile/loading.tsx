export default function SettingsProfileLoading() {
  return (
    <div style={{ maxWidth: '640px', width: '100%', margin: '0 auto', padding: 'var(--spacing-xl)' }}>
      <div style={{ marginBottom: 'var(--spacing-xl)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div className="skeleton-shimmer" style={{ width: '210px', height: '28px' }} />
        <div className="skeleton-shimmer" style={{ width: '280px', height: '16px' }} />
      </div>

      {[1, 2].map((card) => (
        <div key={card} className="card" style={{ marginBottom: 'var(--spacing-lg)', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="skeleton-shimmer" style={{ width: '160px', height: '20px' }} />
          <div className="skeleton-shimmer" style={{ width: '100%', height: '36px' }} />
          <div className="skeleton-shimmer" style={{ width: '100%', height: '36px' }} />
          <div className="skeleton-shimmer" style={{ width: '65%', height: '36px' }} />
        </div>
      ))}
    </div>
  );
}
