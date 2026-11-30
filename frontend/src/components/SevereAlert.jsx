/**
 * SevereAlert - Full-screen red alert for SEVERE risk patients
 */
import React from 'react';

export default function SevereAlert({ record, onDismiss, speak }) {
  const handleDismiss = () => {
    onDismiss();
  };

  React.useEffect(() => {
    // Auto-speak the alert
    if (speak) {
      speak('Savdhan! BP bahut zyada hai. Is mareezon ko turant PHC bhejiye!', { rate: 0.8 });
    }
  }, []);

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      background: '#7f1d1d',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      padding: 24,
      animation: 'pulse-bg 1s ease-in-out 3',
    }}>
      <style>{`
        @keyframes pulse-bg {
          0%, 100% { background: #7f1d1d; }
          50% { background: #dc2626; }
        }
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-10px); }
          40% { transform: translateX(10px); }
          60% { transform: translateX(-10px); }
          80% { transform: translateX(10px); }
        }
      `}</style>

      <div style={{
        fontSize: 80,
        animation: 'shake 0.5s ease-in-out 3',
        marginBottom: 20,
      }}>🚨</div>

      <h1 style={{
        color: 'white',
        fontSize: 36,
        fontWeight: 900,
        textAlign: 'center',
        marginBottom: 16,
        lineHeight: 1.2,
      }}>
        SAVDHAN!
      </h1>

      <p style={{
        color: '#fecaca',
        fontSize: 24,
        textAlign: 'center',
        marginBottom: 8,
        fontWeight: 700,
      }}>
        BP bahut zyada hai
      </p>

      {record && (
        <div style={{
          background: 'rgba(0,0,0,0.3)',
          borderRadius: 16,
          padding: '16px 32px',
          marginBottom: 24,
          textAlign: 'center',
        }}>
          <p style={{ color: 'white', fontSize: 22, fontWeight: 700, margin: 0 }}>
            {record.patient_name || 'Patient'}
          </p>
          {record.bp_systolic && (
            <p style={{ color: '#fca5a5', fontSize: 32, fontWeight: 900, margin: '8px 0 0' }}>
              BP: {record.bp_systolic}/{record.bp_diastolic}
            </p>
          )}
          {record.danger_signs && record.danger_signs.length > 0 && (
            <p style={{ color: '#fca5a5', fontSize: 16, margin: '8px 0 0' }}>
              ⚠️ {record.danger_signs.join(', ')}
            </p>
          )}
        </div>
      )}

      <div style={{
        background: '#fef2f2',
        border: '3px solid #fca5a5',
        borderRadius: 16,
        padding: '16px 24px',
        marginBottom: 32,
        textAlign: 'center',
        maxWidth: 400,
      }}>
        <p style={{
          color: '#7f1d1d',
          fontSize: 22,
          fontWeight: 800,
          margin: 0,
          lineHeight: 1.4,
        }}>
          🏥 Turant PHC bhejiye!
        </p>
        <p style={{ color: '#991b1b', fontSize: 16, margin: '8px 0 0' }}>
          Ambulance bulao ya wahan le jaao
        </p>
      </div>

      <button
        onClick={handleDismiss}
        style={{
          background: 'white',
          color: '#7f1d1d',
          border: 'none',
          borderRadius: 16,
          padding: '16px 48px',
          fontSize: 22,
          fontWeight: 800,
          cursor: 'pointer',
          boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
        }}
      >
        Samajh Gaya / OK
      </button>
    </div>
  );
}
