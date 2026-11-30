/**
 * NumberPad - Large-button BP / number entry pad shown after 2 voice failures
 */
import React, { useState } from 'react';

export default function NumberPad({ onSubmitBP }) {
  const [systolic, setSystolic] = useState('');
  const [diastolic, setDiastolic] = useState('');
  const [activeField, setActiveField] = useState('sys'); // 'sys' | 'dia'

  const handleDigit = (d) => {
    if (activeField === 'sys') {
      if (systolic.length < 3) setSystolic(prev => prev + d);
    } else {
      if (diastolic.length < 3) setDiastolic(prev => prev + d);
    }
  };

  const handleBackspace = () => {
    if (activeField === 'sys') {
      setSystolic(prev => prev.slice(0, -1));
    } else {
      setDiastolic(prev => prev.slice(0, -1));
    }
  };

  const handleSubmit = () => {
    if (!systolic || !diastolic) return;
    onSubmitBP(`BP ${systolic} by ${diastolic}`);
    setSystolic('');
    setDiastolic('');
    setActiveField('sys');
  };

  return (
    <div style={{
      width: '100%',
      maxWidth: 500,
      background: 'rgba(255,255,255,0.08)',
      border: '2px solid rgba(96,165,250,0.4)',
      borderRadius: 16,
      padding: 16,
      marginTop: 14,
      marginBottom: 14,
    }}>
      <p style={{ color: '#93c5fd', fontSize: 15, fontWeight: 700, margin: '0 0 10px', textAlign: 'center' }}>
        🔢 Number Pad se BP daalein
      </p>

      <div style={{ display: 'flex', gap: 10, justifyContent: 'center', alignItems: 'center', marginBottom: 12 }}>
        <button
          onClick={() => setActiveField('sys')}
          style={{
            flex: 1,
            padding: '10px',
            borderRadius: 12,
            border: `2px solid ${activeField === 'sys' ? '#3b82f6' : 'rgba(255,255,255,0.2)'}`,
            background: 'rgba(0,0,0,0.35)',
            color: 'white',
            fontSize: 22,
            fontWeight: 800,
            cursor: 'pointer',
          }}
        >
          {systolic || '120'}
          <div style={{ fontSize: 11, color: '#94a3b8', fontWeight: 500 }}>Upar (Systolic)</div>
        </button>

        <span style={{ color: 'white', fontSize: 24, fontWeight: 900 }}>/</span>

        <button
          onClick={() => setActiveField('dia')}
          style={{
            flex: 1,
            padding: '10px',
            borderRadius: 12,
            border: `2px solid ${activeField === 'dia' ? '#3b82f6' : 'rgba(255,255,255,0.2)'}`,
            background: 'rgba(0,0,0,0.35)',
            color: 'white',
            fontSize: 22,
            fontWeight: 800,
            cursor: 'pointer',
          }}
        >
          {diastolic || '80'}
          <div style={{ fontSize: 11, color: '#94a3b8', fontWeight: 500 }}>Neeche (Diastolic)</div>
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✓'].map((key) => (
          <button
            key={key}
            onClick={() => {
              if (key === '⌫') handleBackspace();
              else if (key === '✓') handleSubmit();
              else handleDigit(key);
            }}
            style={{
              padding: '14px 0',
              borderRadius: 12,
              border: 'none',
              background: key === '✓' ? '#16a34a' : key === '⌫' ? '#991b1b' : 'rgba(255,255,255,0.12)',
              color: 'white',
              fontSize: 22,
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            {key}
          </button>
        ))}
      </div>
    </div>
  );
}
