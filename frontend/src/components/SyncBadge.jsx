/**
 * SyncBadge - Shows pending/synced count
 */
import React from 'react';

export default function SyncBadge({ pendingCount, onClick }) {
  const isPending = pendingCount > 0;
  return (
    <button
      onClick={onClick}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '6px 16px',
        borderRadius: 999,
        background: isPending ? '#fef3c7' : '#dcfce7',
        color: isPending ? '#92400e' : '#166534',
        border: `2px solid ${isPending ? '#f59e0b' : '#16a34a'}`,
        fontWeight: 700,
        fontSize: 15,
        cursor: 'pointer',
        transition: 'all 0.2s',
      }}
      title={isPending ? `${pendingCount} visits pending sync` : 'All synced'}
    >
      {isPending ? '🔄' : '✅'} {isPending ? `${pendingCount} Pending` : 'Synced'}
    </button>
  );
}
