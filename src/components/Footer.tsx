"use client";

import React from 'react';

interface FooterProps {
  isDark?: boolean;
}

export default function Footer({ isDark = false }: FooterProps) {
  return (
    <footer style={{
      textAlign: 'center',
      padding: '18px 24px',
      fontSize: '0.8rem',
      color: isDark ? '#71717A' : '#64748B',
      borderTop: isDark ? '1px solid #27272A' : '1px solid #E2E8F0',
      marginTop: 'auto',
      backgroundColor: isDark ? '#09090B' : '#FFFFFF',
      boxShadow: isDark ? 'none' : '0 -2px 10px rgba(0,0,0,0.02)',
      transition: 'all 0.2s ease'
    }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
        <p style={{ margin: 0, fontWeight: 500 }}>
          &copy; {new Date().getFullYear()} <strong style={{ color: isDark ? '#E4E4E7' : '#0F172A' }}>ZentryX Database System</strong>. All rights reserved.
        </p>
        <p style={{ margin: 0, fontSize: '0.75rem', color: isDark ? '#52525B' : '#94A3B8' }}>
          Developed by{' '}
          <span style={{ fontWeight: 600, color: isDark ? '#A1A1AA' : '#334155' }}>Zyntaxera</span>
        </p>
      </div>
    </footer>
  );
}
