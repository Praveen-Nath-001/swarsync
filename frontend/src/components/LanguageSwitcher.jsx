/**
 * LanguageSwitcher - Switch between hi-IN, en-IN, mr-IN
 */
import React from 'react';

const LANGUAGES = [
  { code: 'hi-IN', label: 'हिंदी', short: 'HI' },
  { code: 'en-IN', label: 'English', short: 'EN' },
  { code: 'mr-IN', label: 'मराठी', short: 'MR' },
];

export default function LanguageSwitcher({ current, onChange }) {
  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
      {LANGUAGES.map(lang => (
        <button
          key={lang.code}
          onClick={() => onChange(lang.code)}
          style={{
            padding: '6px 14px',
            borderRadius: 999,
            border: `2px solid ${current === lang.code ? '#1d4ed8' : '#d1d5db'}`,
            background: current === lang.code ? '#1d4ed8' : 'white',
            color: current === lang.code ? 'white' : '#374151',
            fontWeight: 700,
            fontSize: 14,
            cursor: 'pointer',
            transition: 'all 0.15s',
          }}
          title={lang.label}
        >
          {lang.short}
        </button>
      ))}
    </div>
  );
}
