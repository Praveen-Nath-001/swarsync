/**
 * Register Preview - Government-register-style table with CSV export
 */
import React, { useState, useEffect } from 'react';
import { getAllVisits, exportToCSV, markSynced, getPendingCount } from '../utils/db';
import RiskBadge from '../components/RiskBadge';

export default function Register({ onNavigate }) {
  const [visits, setVisits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    loadVisits();
  }, []);

  const loadVisits = async () => {
    setLoading(true);
    const all = await getAllVisits();
    setVisits(all);
    setLoading(false);
  };

  const handleSync = async () => {
    setSyncing(true);
    const pendingIds = visits.filter(v => v.sync_status === 'pending').map(v => v.id);
    await new Promise(r => setTimeout(r, 1500)); // Simulate sync
    await markSynced(pendingIds);
    await loadVisits();
    setSyncing(false);
  };

  const handleCSVDownload = () => {
    const csv = exportToCSV(filteredVisits);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `swarsync_register_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredVisits = visits.filter(v => {
    if (filter === 'pending') return v.sync_status === 'pending';
    if (filter === 'high') return v.risk_level === 'HIGH' || v.risk_level === 'SEVERE';
    if (filter === 'today') return v.visit_date === new Date().toISOString().slice(0, 10);
    return true;
  });

  if (loading) {
    return (
      <div style={containerStyle}>
        <p style={{ color: 'white', textAlign: 'center', fontSize: 20 }}>Loading...</p>
      </div>
    );
  }

  return (
    <div style={containerStyle}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
        <button onClick={() => onNavigate('home')} style={backBtn}>← Wapas</button>
        <h2 style={{ color: 'white', fontSize: 22, fontWeight: 800, margin: 0, flex: 1 }}>
          📊 Pregnancy Visit Register
        </h2>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={handleSync} disabled={syncing} style={actionBtn('#f59e0b', '#78350f')}>
            {syncing ? 'Syncing...' : '🔄 Sync'}
          </button>
          <button onClick={handleCSVDownload} style={actionBtn('#16a34a', '#14532d')}>
            ⬇️ CSV
          </button>
        </div>
      </div>

      {/* Stats bar */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
        <StatChip label="Kul" value={visits.length} color="#60a5fa" />
        <StatChip label="Aaj" value={visits.filter(v => v.visit_date === new Date().toISOString().slice(0,10)).length} color="#34d399" />
        <StatChip label="High Risk" value={visits.filter(v => v.risk_level === 'HIGH' || v.risk_level === 'SEVERE').length} color="#f87171" />
        <StatChip label="Pending" value={visits.filter(v => v.sync_status === 'pending').length} color="#fbbf24" />
      </div>

      {/* Filter tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16, overflowX: 'auto' }}>
        {['all', 'today', 'high', 'pending'].map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            style={{
              padding: '6px 16px',
              borderRadius: 999,
              border: `2px solid ${filter === f ? '#3b82f6' : 'rgba(255,255,255,0.2)'}`,
              background: filter === f ? '#1d4ed8' : 'transparent',
              color: 'white',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {f === 'all' ? 'Sab' : f === 'today' ? 'Aaj' : f === 'high' ? '🔴 High Risk' : '🔄 Pending'}
          </button>
        ))}
      </div>

      {/* Table */}
      <div style={{ overflowX: 'auto', borderRadius: 16, border: '1px solid rgba(255,255,255,0.1)' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 700 }}>
          <thead>
            <tr style={{ background: 'rgba(29,78,216,0.5)' }}>
              {['Patient', 'Tarikh', 'Mahine', 'BP', 'Dawaiyaan', 'Khatarnak Signs', 'Agli Visit', 'Risk', 'Sync'].map(h => (
                <th key={h} style={thStyle}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filteredVisits.length === 0 ? (
              <tr>
                <td colSpan={9} style={{ textAlign: 'center', color: '#6b7280', padding: 32, fontSize: 16 }}>
                  Koi record nahi mila
                </td>
              </tr>
            ) : filteredVisits.map((visit, i) => (
              <tr key={visit.id} style={{
                background: i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'transparent',
                borderBottom: '1px solid rgba(255,255,255,0.05)',
              }}>
                <td style={tdStyle}>
                  <span style={{ fontWeight: 700, color: 'white' }}>
                    {visit.patient_name || '—'}
                  </span>
                </td>
                <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>{visit.visit_date || '—'}</td>
                <td style={{ ...tdStyle, textAlign: 'center' }}>
                  {visit.months_pregnant ? `${visit.months_pregnant}m` : '—'}
                </td>
                <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                  <span style={{
                    fontWeight: 700,
                    color: visit.risk_level === 'SEVERE' ? '#f87171' :
                           visit.risk_level === 'HIGH' ? '#fb923c' : '#86efac',
                  }}>
                    {visit.bp_systolic ? `${visit.bp_systolic}/${visit.bp_diastolic}` : '—'}
                  </span>
                </td>
                <td style={{ ...tdStyle, fontSize: 11, maxWidth: 120 }}>
                  {(visit.medicines_given || []).join(', ') || '—'}
                </td>
                <td style={{ ...tdStyle, fontSize: 11, color: '#fca5a5', maxWidth: 140 }}>
                  {(visit.danger_signs || []).join(', ') || '✓ None'}
                </td>
                <td style={{ ...tdStyle, whiteSpace: 'nowrap', fontSize: 12 }}>
                  {visit.next_visit_date || '—'}
                </td>
                <td style={{ ...tdStyle, textAlign: 'center' }}>
                  <RiskBadge level={visit.risk_level} />
                </td>
                <td style={{ ...tdStyle, textAlign: 'center' }}>
                  <span style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: visit.sync_status === 'synced' ? '#86efac' : '#fbbf24',
                  }}>
                    {visit.sync_status === 'synced' ? '✅' : '🔄'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Footer note */}
      <p style={{ color: '#374151', fontSize: 12, textAlign: 'center', marginTop: 16 }}>
        Government ASHA Health Record Register — SwarSync v1.0
      </p>
    </div>
  );
}

function StatChip({ label, value, color }) {
  return (
    <div style={{
      background: 'rgba(255,255,255,0.07)',
      borderRadius: 10,
      padding: '8px 14px',
      textAlign: 'center',
      minWidth: 70,
    }}>
      <p style={{ color, fontSize: 22, fontWeight: 900, margin: 0 }}>{value}</p>
      <p style={{ color: '#94a3b8', fontSize: 12, margin: 0 }}>{label}</p>
    </div>
  );
}

const containerStyle = {
  minHeight: '100vh',
  background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
  padding: '20px 16px',
  fontFamily: "'Segoe UI', system-ui, sans-serif",
};

const backBtn = {
  background: 'rgba(255,255,255,0.1)',
  color: 'white',
  border: '1px solid rgba(255,255,255,0.2)',
  borderRadius: 10,
  padding: '8px 16px',
  fontSize: 15,
  cursor: 'pointer',
  fontWeight: 600,
};

const actionBtn = (border, bg) => ({
  background: bg,
  color: 'white',
  border: `2px solid ${border}`,
  borderRadius: 10,
  padding: '8px 16px',
  fontSize: 14,
  fontWeight: 700,
  cursor: 'pointer',
});

const thStyle = {
  color: '#93c5fd',
  fontWeight: 700,
  fontSize: 13,
  padding: '12px 10px',
  textAlign: 'left',
  whiteSpace: 'nowrap',
  borderBottom: '2px solid rgba(255,255,255,0.1)',
};

const tdStyle = {
  color: '#d1d5db',
  fontSize: 13,
  padding: '10px 10px',
  verticalAlign: 'top',
};
