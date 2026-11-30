/**
 * Aaj ki Visits - Today's follow-ups page
 */
import React, { useState, useEffect } from 'react';
import { getTodaysVisits, getFollowUpsDueToday } from '../utils/db';
import RiskBadge from '../components/RiskBadge';

export default function AajKiVisits({ onNavigate, speak }) {
  const [todayVisits, setTodayVisits] = useState([]);
  const [followUps, setFollowUps] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    const [visits, fups] = await Promise.all([getTodaysVisits(), getFollowUpsDueToday()]);
    setTodayVisits(visits);
    setFollowUps(fups);
    setLoading(false);

    // Read out follow-ups
    if (fups.length > 0) {
      const names = fups.map(f => f.patient_name).filter(Boolean).join(', ');
      speak?.(`Aaj ${fups.length} follow-up hain: ${names}`);
    } else {
      speak?.('Aaj koi follow-up nahi hai.');
    }
  };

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
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
        <button onClick={() => onNavigate('home')} style={backBtn}>← Wapas</button>
        <h2 style={{ color: 'white', fontSize: 24, fontWeight: 800, margin: 0 }}>
          📋 Aaj ki Visits
        </h2>
      </div>

      {/* Follow-ups due today */}
      <Section title="🔔 Aaj ke Follow-ups" color="#fbbf24">
        {followUps.length === 0 ? (
          <EmptyState message="Aaj koi follow-up nahi hai ✅" />
        ) : (
          followUps.map(v => <VisitCard key={v.id} visit={v} highlight />)
        )}
      </Section>

      {/* Today's recorded visits */}
      <Section title="📝 Aaj ki Recorded Visits" color="#60a5fa">
        {todayVisits.length === 0 ? (
          <EmptyState message="Aaj abhi tak koi visit record nahi hui" />
        ) : (
          todayVisits.map(v => <VisitCard key={v.id} visit={v} />)
        )}
      </Section>
    </div>
  );
}

function Section({ title, color, children }) {
  return (
    <div style={{ marginBottom: 28 }}>
      <h3 style={{ color, fontSize: 18, fontWeight: 700, marginBottom: 12 }}>{title}</h3>
      {children}
    </div>
  );
}

function VisitCard({ visit, highlight }) {
  return (
    <div style={{
      background: highlight ? 'rgba(251,191,36,0.15)' : 'rgba(255,255,255,0.07)',
      border: `2px solid ${highlight ? '#f59e0b' : 'rgba(255,255,255,0.1)'}`,
      borderRadius: 16,
      padding: '14px 18px',
      marginBottom: 10,
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <p style={{ color: 'white', fontSize: 18, fontWeight: 800, margin: 0 }}>
            👩 {visit.patient_name || 'Anjaan'}
          </p>
          {visit.months_pregnant && (
            <p style={{ color: '#93c5fd', fontSize: 14, margin: '4px 0 0' }}>
              🤰 {visit.months_pregnant} mahine
            </p>
          )}
          {visit.bp_systolic && (
            <p style={{ color: visit.risk_level === 'HIGH' || visit.risk_level === 'SEVERE' ? '#fca5a5' : '#86efac', fontSize: 16, fontWeight: 700, margin: '4px 0 0' }}>
              💉 BP: {visit.bp_systolic}/{visit.bp_diastolic}
            </p>
          )}
          {visit.danger_signs?.length > 0 && (
            <p style={{ color: '#fca5a5', fontSize: 13, margin: '4px 0 0' }}>
              ⚠️ {visit.danger_signs.join(', ')}
            </p>
          )}
          {visit.next_visit_date && (
            <p style={{ color: '#fbbf24', fontSize: 13, margin: '4px 0 0' }}>
              📅 Next: {visit.next_visit_date}
            </p>
          )}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
          <RiskBadge level={visit.risk_level} />
          <span style={{
            fontSize: 11,
            color: visit.sync_status === 'synced' ? '#86efac' : '#fbbf24',
            fontWeight: 600,
          }}>
            {visit.sync_status === 'synced' ? '✅ Synced' : '🔄 Pending'}
          </span>
        </div>
      </div>
    </div>
  );
}

function EmptyState({ message }) {
  return (
    <div style={{
      textAlign: 'center',
      padding: '24px',
      background: 'rgba(255,255,255,0.05)',
      borderRadius: 14,
      color: '#6b7280',
      fontSize: 16,
    }}>
      {message}
    </div>
  );
}

const containerStyle = {
  minHeight: '100vh',
  background: 'linear-gradient(135deg, #1e3a5f 0%, #0f2544 100%)',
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
