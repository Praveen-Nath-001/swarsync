/**
 * RiskBadge - Shows risk level with color coding
 */
import React from 'react';

const RISK_CONFIG = {
  LOW: { color: '#16a34a', bg: '#dcfce7', icon: '✅', label: 'Normal' },
  MEDIUM: { color: '#d97706', bg: '#fef3c7', icon: '⚠️', label: 'Dhyan dein' },
  HIGH: { color: '#dc2626', bg: '#fee2e2', icon: '🔴', label: 'Zyada BP' },
  SEVERE: { color: '#7c3aed', bg: '#ede9fe', icon: '🚨', label: 'BAHUT KHATARNAK' },
};

export default function RiskBadge({ level, large = false }) {
  if (!level) return null;
  const cfg = RISK_CONFIG[level] || RISK_CONFIG.LOW;

  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      padding: large ? '8px 20px' : '4px 12px',
      borderRadius: 999,
      background: cfg.bg,
      color: cfg.color,
      fontWeight: 700,
      fontSize: large ? 20 : 14,
      border: `2px solid ${cfg.color}`,
    }}>
      {cfg.icon} {cfg.label}
    </span>
  );
}
