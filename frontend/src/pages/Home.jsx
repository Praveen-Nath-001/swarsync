/**
 * SwarSync Home Screen
 * Voice-first ASHA worker interface
 * Flow: Idle → Listening → Parsing → Confirming → Saved
 */
import React, { useState, useEffect, useCallback, useRef } from 'react';
import WaveformDisplay from '../components/WaveformDisplay';
import SyncBadge from '../components/SyncBadge';
import LanguageSwitcher from '../components/LanguageSwitcher';
import SevereAlert from '../components/SevereAlert';
import RiskBadge from '../components/RiskBadge';
import NumberPad from '../components/NumberPad';
import { useSpeech } from '../hooks/useSpeech';
import {
  parseTranscript, buildSummary, patchRecord, getMissingFieldQuestion,
  isBPPlausible, getEmptyRecord, calculateRisk,
} from '../utils/parser';
import { SAMPLE_PHRASES, FOLLOW_UP_PHRASES } from '../utils/samplePhrases';
import { saveVisit, getPendingCount, markSynced, getAllVisits, seedSampleData } from '../utils/db';

// ─── App states ─────────────────────────────────────────────────────────────
const STATE = {
  IDLE: 'idle',
  LISTENING: 'listening',
  PARSING: 'parsing',
  CONFIRM: 'confirm',
  FOLLOW_UP: 'followup',
  SAVED: 'saved',
  ERROR: 'error',
};

export default function Home({ onNavigate }) {
  const [appState, setAppState] = useState(STATE.IDLE);
  const [lang, setLang] = useState('hi-IN');
  const [pendingCount, setPendingCount] = useState(0);
  const [statusMessage, setStatusMessage] = useState('Visit ke baad Bolo dabaiye');
  const [currentRecord, setCurrentRecord] = useState(null);
  const [followUpQuestion, setFollowUpQuestion] = useState(null);
  const [showSevereAlert, setShowSevereAlert] = useState(false);
  const [showSamplePhrases, setShowSamplePhrases] = useState(false);
  const [failureCount, setFailureCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [firstVisit, setFirstVisit] = useState(true);
  const [aiStatus, setAiStatus] = useState(null);
  const [bpWarning, setBpWarning] = useState(null);

  const speech = useSpeech(lang);
  const confirmTimeoutRef = useRef(null);
  const pendingTranscriptRef = useRef('');

  // ─── Init ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    seedSampleData();
    refreshPending();
    checkAiStatus();
  }, []);

  const refreshPending = async () => {
    const count = await getPendingCount();
    setPendingCount(count);
  };

  const checkAiStatus = async () => {
    try {
      const res = await fetch('/api/health');
      const data = await res.json();
      setAiStatus({ openai: data.openai, gemini: data.gemini });
    } catch {}
  };

  // ─── Speak + set status ───────────────────────────────────────────────────
  const say = useCallback(async (text) => {
    setStatusMessage(text);
    await speech.speak(text, { lang });
  }, [speech, lang]);

  // ─── Main Bolo button handler ─────────────────────────────────────────────
  const handleBolo = useCallback(async () => {
    if (!speech.supported) {
      setStatusMessage('Aapka browser voice support nahi karta. Neeche type karein.');
      return;
    }
    if (speech.permissionDenied) {
      setStatusMessage('Mic ki permission nahi hai. Browser settings mein allow karein.');
      return;
    }

    if (appState === STATE.LISTENING) {
      speech.stopListening();
      return;
    }

    if (firstVisit) {
      setFirstVisit(false);
      await say('Namaste. Visit ke baad Bolo dabaiye.');
      await new Promise(r => setTimeout(r, 1000));
    }

    setFailureCount(0);
    setShowSamplePhrases(false);
    setBpWarning(null);
    setAppState(STATE.LISTENING);
    setStatusMessage('Bol rahe hain... (2 second chup rehne par ruk jaayega)');

    speech.startListening(
      async (finalText) => {
        await handleVoiceResult(finalText);
      },
      async (err) => {
        await handleVoiceError(err);
      }
    );
  }, [appState, speech, firstVisit, lang, say]);

  // ─── Handle voice result ──────────────────────────────────────────────────
  const handleVoiceResult = async (text) => {
    if (!text || text.trim().length < 3) {
      await handleVoiceError('no-speech');
      return;
    }

    pendingTranscriptRef.current = text;
    setAppState(STATE.PARSING);
    setStatusMessage('Samajh raha hoon...');

    let record = getEmptyRecord();

    // Try AI extraction first (server-side), fallback to built-in parser
    try {
      const res = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript: text, lang }),
      });
      const data = await res.json();
      if (data.fields && !data.error) {
        record = { ...data.fields };
        // Ensure arrays are arrays
        record.medicines_given = record.medicines_given || [];
        record.danger_signs = record.danger_signs || [];
      } else {
        record = parseTranscript(text);
        if (data.error === 'key_not_set') {
          setAiStatus({ openai: false, gemini: false });
        }
      }
    } catch {
      record = parseTranscript(text);
    }

    record.transcript = text;
    // Risk rules are hard-coded, never AI-decided
    record.risk_level = calculateRisk(record.bp_systolic, record.bp_diastolic, record.danger_signs);

    // BP plausibility check
    if (record.bp_systolic && !isBPPlausible(record.bp_systolic, record.bp_diastolic)) {
      const warning = `Kya aapne ${record.bp_systolic} kaha? Yeh bahut zyada lagta hai. Phir se confirm karein.`;
      setBpWarning(warning);
      await say(warning);
      setCurrentRecord(record);
      setAppState(STATE.CONFIRM);
      return;
    }

    await processRecord(record);
  };

  const processRecord = async (record) => {
    // Check for missing critical fields
    const missingQ = getMissingFieldQuestion(record);
    if (missingQ) {
      setFollowUpQuestion(missingQ);
      setCurrentRecord(record);
      setAppState(STATE.FOLLOW_UP);
      await say(missingQ.question);
      startFollowUpListening(record);
      return;
    }

    // All good – confirm
    setCurrentRecord(record);
    setAppState(STATE.CONFIRM);
    const summary = buildSummary(record, lang);
    await say(summary);
    startConfirmListening(record);
  };

  // ─── Follow-up question listening ─────────────────────────────────────────
  const startFollowUpListening = (baseRecord) => {
    setTimeout(() => {
      speech.startListening(
        async (text) => {
          if (!text || text.trim().length < 2) {
            await say('Kuch suna nahi. Phir se boliye.');
            return;
          }
          // Patch the base record with the answer
          const patched = patchRecord(baseRecord, text);
          patched.transcript = (baseRecord.transcript || '') + ' ' + text;
          await processRecord(patched);
        },
        async (err) => {
          await handleVoiceError(err);
        }
      );
    }, 500);
  };

  // ─── Confirmation listening ───────────────────────────────────────────────
  const startConfirmListening = (record) => {
    setTimeout(() => {
      speech.startListening(
        async (text) => {
          await handleConfirmation(text, record);
        },
        async (err) => {
          // On error, still wait for button presses
        }
      );
    }, 1000);
  };

  const handleConfirmation = async (text, record) => {
    if (!text) return;
    const lowerText = text.toLowerCase().trim();

    // Check for cancel
    const isCancelled = FOLLOW_UP_PHRASES.cancel.some(w => lowerText.includes(w));
    if (isCancelled) {
      setAppState(STATE.IDLE);
      setCurrentRecord(null);
      await say('Record cancel kar diya. Koi baat nahi.');
      return;
    }

    // Check for yes
    const isYes = FOLLOW_UP_PHRASES.confirmYes.some(w => lowerText.includes(w));
    if (isYes) {
      await doSave(record);
      return;
    }

    // Check for no / correction
    const isNo = FOLLOW_UP_PHRASES.confirmNo.some(w => lowerText.includes(w));
    if (isNo || lowerText.length > 3) {
      // Treat the full response as a correction
      const patched = patchRecord(record, text);
      patched.transcript = (record.transcript || '') + ' [correction: ' + text + ']';
      setCurrentRecord(patched);

      // Check BP plausibility again
      if (patched.bp_systolic && !isBPPlausible(patched.bp_systolic, patched.bp_diastolic)) {
        await say(`BP ${patched.bp_systolic} bahut alag lagta hai. Kya yahi sahi hai?`);
      } else {
        const summary = buildSummary(patched, lang);
        await say(summary);
        startConfirmListening(patched);
      }
    }
  };

  // ─── Voice error handler ──────────────────────────────────────────────────
  const handleVoiceError = async (err) => {
    const newCount = failureCount + 1;
    setFailureCount(newCount);
    setAppState(STATE.ERROR);

    if (err === 'permission') {
      setStatusMessage('Mic ki permission nahi. Browser settings mein allow karein.');
      await speech.speak('Mic ki permission nahi hai. Browser settings mein allow karein.');
      return;
    }

    if (newCount >= 2) {
      setStatusMessage('Awaaz saaf nahi aayi. Neeche sample phrases try karein.');
      await speech.speak('Awaaz saaf nahi aayi. Neeche diye phrases try karein.');
      setShowSamplePhrases(true);
    } else {
      setStatusMessage('Awaaz saaf nahi aayi, phir se boliye.');
      await speech.speak('Awaaz saaf nahi aayi, phir se boliye.');
    }
  };

  // ─── Save record ──────────────────────────────────────────────────────────
  const doSave = async (record) => {
    try {
      await saveVisit(record);
      await refreshPending();
      setAppState(STATE.SAVED);

      if (record.risk_level === 'SEVERE') {
        setShowSevereAlert(true);
      } else if (record.risk_level === 'HIGH') {
        await say('Savdhan. BP zyada hai. Turant PHC bhejiye.');
      } else {
        await say(`${record.patient_name || 'Record'} save ho gaya. Bahut achha!`);
      }

      // Reset after 3 seconds
      setTimeout(() => {
        setAppState(STATE.IDLE);
        setCurrentRecord(null);
        setStatusMessage('Visit ke baad Bolo dabaiye');
      }, 3000);
    } catch (err) {
      await say('Save mein kuchh gadbad aayi. Phir se try karein.');
      setAppState(STATE.IDLE);
    }
  };

  // ─── Sync handler ─────────────────────────────────────────────────────────
  const handleSync = async () => {
    setSyncing(true);
    await say('Sync ho raha hai...');
    await new Promise(r => setTimeout(r, 2000)); // Simulate network
    const all = await getAllVisits();
    const pendingIds = all.filter(v => v.sync_status === 'pending').map(v => v.id);
    await markSynced(pendingIds);
    await refreshPending();
    setSyncing(false);
    await say(`${pendingIds.length} records sync ho gaye!`);
  };

  // ─── Sample phrase handler ────────────────────────────────────────────────
  const handleSamplePhrase = async (phrase) => {
    setFailureCount(0);
    setShowSamplePhrases(false);
    setAppState(STATE.PARSING);
    setStatusMessage('Sample phrase parse ho raha hai...');
    speech.setTranscript(phrase.text);
    await handleVoiceResult(phrase.text);
  };

  // ─── Manual typed input ───────────────────────────────────────────────────
  const handleTypedInput = async (text) => {
    if (!text || text.trim().length < 3) return;
    setAppState(STATE.PARSING);
    speech.setTranscript(text);
    await handleVoiceResult(text);
  };

  // ─── Confirm buttons ──────────────────────────────────────────────────────
  const handleHaan = () => doSave(currentRecord);
  const handleNahi = () => {
    speech.stopListening();
    setStatusMessage('Phir se bolo, kya sahi karna hai?');
    say('Theek hai, phir se bolo. Kya sahi karna hai?');
    startConfirmListening(currentRecord);
  };
  const handleRehneD = () => {
    speech.stopListening();
    setAppState(STATE.IDLE);
    setCurrentRecord(null);
    setStatusMessage('Visit ke baad Bolo dabaiye');
    say('Theek hai, record cancel kar diya.');
  };

  // ─── Render ───────────────────────────────────────────────────────────────
  const isListening = appState === STATE.LISTENING;
  const isConfirm = appState === STATE.CONFIRM || appState === STATE.FOLLOW_UP;
  const isSaved = appState === STATE.SAVED;

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #1e3a5f 0%, #0f2544 100%)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      padding: '16px 12px',
      fontFamily: "'Segoe UI', system-ui, sans-serif",
      position: 'relative',
    }}>
      {showSevereAlert && (
        <SevereAlert
          record={currentRecord}
          speak={speech.speak}
          onDismiss={() => {
            setShowSevereAlert(false);
            setAppState(STATE.IDLE);
            setCurrentRecord(null);
            setStatusMessage('Visit ke baad Bolo dabaiye');
          }}
        />
      )}

      {/* ─── Header ─── */}
      <div style={{
        width: '100%',
        maxWidth: 500,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
      }}>
        <div>
          <h1 style={{ color: 'white', fontSize: 26, fontWeight: 900, margin: 0, lineHeight: 1 }}>
            🏥 SwarSync
          </h1>
          <p style={{ color: '#93c5fd', fontSize: 13, margin: '2px 0 0' }}>ASHA Health Records</p>
        </div>
        <LanguageSwitcher current={lang} onChange={setLang} />
      </div>

      {/* ─── Sync badge + nav buttons ─── */}
      <div style={{
        width: '100%',
        maxWidth: 500,
        display: 'flex',
        gap: 10,
        marginBottom: 20,
        flexWrap: 'wrap',
      }}>
        <SyncBadge pendingCount={pendingCount} onClick={handleSync} />
        {syncing && (
          <span style={{ color: '#fbbf24', fontSize: 14, alignSelf: 'center' }}>Syncing...</span>
        )}
        <button
          onClick={() => onNavigate('visits')}
          style={{
            marginLeft: 'auto',
            padding: '6px 16px',
            borderRadius: 999,
            border: '2px solid #60a5fa',
            background: 'rgba(255,255,255,0.1)',
            color: '#60a5fa',
            fontWeight: 700,
            fontSize: 14,
            cursor: 'pointer',
          }}
        >
          📋 Aaj ki visits
        </button>
        <button
          onClick={() => onNavigate('register')}
          style={{
            padding: '6px 16px',
            borderRadius: 999,
            border: '2px solid #a78bfa',
            background: 'rgba(255,255,255,0.1)',
            color: '#a78bfa',
            fontWeight: 700,
            fontSize: 14,
            cursor: 'pointer',
          }}
        >
          📊 Register
        </button>
      </div>

      {/* ─── AI status banner ─── */}
      {aiStatus && !aiStatus.openai && !aiStatus.gemini && (
        <div style={{
          width: '100%',
          maxWidth: 500,
          background: 'rgba(234,179,8,0.15)',
          border: '1px solid #ca8a04',
          borderRadius: 10,
          padding: '8px 14px',
          marginBottom: 16,
          color: '#fde047',
          fontSize: 13,
          display: 'flex',
          alignItems: 'center',
          gap: 6,
        }}>
          🤖 AI key not set, using built-in parser.
        </div>
      )}

      {/* ─── Status message ─── */}
      <div style={{
        width: '100%',
        maxWidth: 500,
        background: 'rgba(255,255,255,0.08)',
        borderRadius: 20,
        padding: '20px 24px',
        marginBottom: 24,
        textAlign: 'center',
        border: `2px solid ${isListening ? '#22c55e' : 'rgba(255,255,255,0.1)'}`,
        transition: 'border-color 0.3s',
      }}>
        <p style={{
          color: 'white',
          fontSize: 22,
          fontWeight: 600,
          margin: 0,
          lineHeight: 1.5,
          minHeight: 60,
        }}>
          {statusMessage}
        </p>

        {/* Live transcript */}
        {(speech.transcript || speech.interimTranscript) && (
          <div style={{
            marginTop: 12,
            padding: '10px 14px',
            background: 'rgba(0,0,0,0.3)',
            borderRadius: 10,
            textAlign: 'left',
          }}>
            {speech.transcript && (
              <p style={{ color: '#86efac', fontSize: 16, margin: 0, fontWeight: 500 }}>
                {speech.transcript}
              </p>
            )}
            {speech.interimTranscript && (
              <p style={{ color: '#94a3b8', fontSize: 15, margin: '4px 0 0', fontStyle: 'italic' }}>
                {speech.interimTranscript}...
              </p>
            )}
          </div>
        )}

        {/* Waveform */}
        <WaveformDisplay isActive={isListening} />

        {/* Listening indicator */}
        {isListening && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            marginTop: 12,
          }}>
            <span style={{
              width: 10,
              height: 10,
              borderRadius: '50%',
              background: '#22c55e',
              display: 'inline-block',
              animation: 'blink 0.8s ease-in-out infinite',
            }} />
            <span style={{ color: '#86efac', fontSize: 15, fontWeight: 600 }}>Sun raha hoon...</span>
          </div>
        )}
      </div>

      {/* ─── Current record card ─── */}
      {currentRecord && (appState === STATE.CONFIRM || appState === STATE.FOLLOW_UP) && (
        <div style={{
          width: '100%',
          maxWidth: 500,
          background: (currentRecord.risk_level === 'SEVERE' || currentRecord.risk_level === 'HIGH')
            ? '#7f1d1d'
            : 'rgba(255,255,255,0.08)',
          borderRadius: 20,
          padding: '20px 24px',
          marginBottom: 20,
          border: `2px solid ${
            (currentRecord.risk_level === 'SEVERE' || currentRecord.risk_level === 'HIGH')
              ? '#dc2626'
              : 'rgba(255,255,255,0.15)'
          }`,
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
            <div>
              <p style={{ color: 'white', fontSize: 20, fontWeight: 800, margin: 0 }}>
                👩 {currentRecord.patient_name || '—'}
              </p>
              {currentRecord.months_pregnant && (
                <p style={{ color: '#93c5fd', fontSize: 15, margin: '4px 0 0' }}>
                  🤰 {currentRecord.months_pregnant} mahine
                </p>
              )}
            </div>
            <RiskBadge level={currentRecord.risk_level} large />
          </div>

          {(currentRecord.bp_systolic || currentRecord.bp_diastolic) && (
            <div style={{
              background: 'rgba(0,0,0,0.3)',
              borderRadius: 12,
              padding: '10px 16px',
              marginBottom: 10,
              display: 'flex',
              alignItems: 'center',
              gap: 12,
            }}>
              <span style={{ fontSize: 24 }}>💉</span>
              <div>
                <p style={{ color: '#fca5a5', fontSize: 24, fontWeight: 900, margin: 0 }}>
                  {currentRecord.bp_systolic || '?'}/{currentRecord.bp_diastolic || '?'}
                </p>
                <p style={{ color: '#94a3b8', fontSize: 12, margin: '2px 0 0' }}>BP mmHg</p>
              </div>
            </div>
          )}

          {currentRecord.medicines_given?.length > 0 && (
            <p style={{ color: '#86efac', fontSize: 15, margin: '0 0 6px' }}>
              💊 {currentRecord.medicines_given.join(', ')}
            </p>
          )}
          {currentRecord.danger_signs?.length > 0 && (
            <p style={{ color: '#fca5a5', fontSize: 15, margin: '0 0 6px', fontWeight: 700 }}>
              ⚠️ {currentRecord.danger_signs.join(', ')}
            </p>
          )}
          {currentRecord.next_visit_date && (
            <p style={{ color: '#fbbf24', fontSize: 15, margin: '6px 0 0' }}>
              📅 Agli visit: {currentRecord.next_visit_date}
            </p>
          )}

          {bpWarning && (
            <div style={{
              background: '#7c2d12',
              borderRadius: 10,
              padding: '10px 14px',
              marginTop: 10,
              color: '#fca5a5',
              fontSize: 15,
              fontWeight: 600,
            }}>
              ⚠️ {bpWarning}
            </div>
          )}
        </div>
      )}

      {/* ─── Confirmation buttons ─── */}
      {isConfirm && (
        <div style={{
          width: '100%',
          maxWidth: 500,
          display: 'grid',
          gridTemplateColumns: '1fr 1fr 1fr',
          gap: 10,
          marginBottom: 20,
        }}>
          <button onClick={handleHaan} style={confirmBtnStyle('#16a34a', '#dcfce7')}>
            ✅ Haan<br/><span style={{ fontSize: 12, opacity: 0.8 }}>Save karo</span>
          </button>
          <button onClick={handleNahi} style={confirmBtnStyle('#d97706', '#fef3c7')}>
            ✏️ Nahi<br/><span style={{ fontSize: 12, opacity: 0.8 }}>Sahi karo</span>
          </button>
          <button onClick={handleRehneD} style={confirmBtnStyle('#6b7280', '#f3f4f6')}>
            ❌ Rehne do<br/><span style={{ fontSize: 12, opacity: 0.8 }}>Cancel</span>
          </button>
        </div>
      )}

      {/* ─── Saved state ─── */}
      {isSaved && (
        <div style={{
          width: '100%',
          maxWidth: 500,
          background: '#14532d',
          borderRadius: 20,
          padding: 20,
          textAlign: 'center',
          marginBottom: 20,
        }}>
          <p style={{ fontSize: 48, margin: 0 }}>✅</p>
          <p style={{ color: '#86efac', fontSize: 24, fontWeight: 800, margin: '8px 0 0' }}>
            Save ho gaya!
          </p>
        </div>
      )}

      {/* ─── BIG BOLO BUTTON ─── */}
      <button
        onClick={handleBolo}
        disabled={appState === STATE.PARSING}
        style={{
          width: 200,
          height: 200,
          borderRadius: '50%',
          border: `6px solid ${isListening ? '#22c55e' : '#3b82f6'}`,
          background: appState === STATE.PARSING ? '#374151' :
                      isListening ? 'linear-gradient(135deg, #15803d, #22c55e)' :
                      'linear-gradient(135deg, #1d4ed8, #3b82f6)',
          color: 'white',
          fontSize: 32,
          fontWeight: 900,
          cursor: appState === STATE.PARSING ? 'default' : 'pointer',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: `0 0 ${isListening ? '50px rgba(34,197,94,0.6)' : '30px rgba(59,130,246,0.4)'}`,
          transition: 'all 0.3s',
          transform: isListening ? 'scale(1.08)' : 'scale(1)',
          marginBottom: 24,
          userSelect: 'none',
        }}
      >
        <span style={{ fontSize: 56, lineHeight: 1 }}>
          {appState === STATE.PARSING ? '⏳' : isListening ? '🛑' : '🎙️'}
        </span>
        <span style={{ marginTop: 8, letterSpacing: 2 }}>
          {appState === STATE.PARSING ? 'Soch raha...' : isListening ? 'Rok do' : 'BOLO'}
        </span>
      </button>

      {/* ─── Error state fallback ─── */}
      {appState === STATE.ERROR && !speech.permissionDenied && (
        <div style={{
          width: '100%',
          maxWidth: 500,
          background: 'rgba(239,68,68,0.15)',
          border: '1px solid #ef4444',
          borderRadius: 14,
          padding: '12px 16px',
          marginBottom: 16,
          textAlign: 'center',
        }}>
          <p style={{ color: '#fca5a5', fontSize: 16, fontWeight: 600, margin: 0 }}>
            Awaaz saaf nahi aayi, phir se boliye
          </p>
        </div>
      )}

      {/* ─── Typed input & Number pad (fallback for no mic / repeated failures) ─── */}
      {(appState === STATE.ERROR || !speech.supported || speech.permissionDenied) && (
        <>
          <TypedInput onSubmit={handleTypedInput} />
          {failureCount >= 2 && (
            <NumberPad
              onSubmitBP={(bpText) => {
                if (currentRecord) {
                  const patched = patchRecord(currentRecord, bpText);
                  processRecord(patched);
                } else {
                  handleTypedInput(bpText);
                }
              }}
            />
          )}
        </>
      )}

      {/* ─── Sample phrases ─── */}
      {showSamplePhrases && (
        <div style={{ width: '100%', maxWidth: 500 }}>
          <p style={{ color: '#93c5fd', fontSize: 15, fontWeight: 600, marginBottom: 10, textAlign: 'center' }}>
            👇 Sample phrases try karein:
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {SAMPLE_PHRASES.map(phrase => (
              <button
                key={phrase.id}
                onClick={() => handleSamplePhrase(phrase)}
                style={{
                  padding: '10px 12px',
                  borderRadius: 12,
                  border: '1px solid rgba(255,255,255,0.2)',
                  background: 'rgba(255,255,255,0.08)',
                  color: 'white',
                  fontSize: 13,
                  cursor: 'pointer',
                  textAlign: 'left',
                  lineHeight: 1.3,
                }}
              >
                <span style={{ fontSize: 18 }}>{phrase.label.split(' ')[0]}</span>
                <br />
                <span style={{ fontSize: 11, opacity: 0.7 }}>{phrase.labelHi}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ─── Demo phrases toggle ─── */}
      {!showSamplePhrases && appState === STATE.IDLE && (
        <button
          onClick={() => setShowSamplePhrases(true)}
          style={{
            marginTop: 8,
            color: '#93c5fd',
            background: 'none',
            border: 'none',
            fontSize: 14,
            cursor: 'pointer',
            textDecoration: 'underline',
          }}
        >
          Demo phrases dekhein →
        </button>
      )}

      <style>{`
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
      `}</style>
    </div>
  );
}

function confirmBtnStyle(color, bg) {
  return {
    background: bg,
    color,
    border: `2px solid ${color}`,
    borderRadius: 16,
    padding: '14px 8px',
    fontSize: 16,
    fontWeight: 800,
    cursor: 'pointer',
    textAlign: 'center',
    lineHeight: 1.4,
  };
}

function TypedInput({ onSubmit }) {
  const [text, setText] = React.useState('');
  return (
    <div style={{ width: '100%', maxWidth: 500, marginTop: 12 }}>
      <div style={{ display: 'flex', gap: 8 }}>
        <input
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { onSubmit(text); setText(''); } }}
          placeholder="Yahan type karein ya sample phrase paste karein..."
          style={{
            flex: 1,
            padding: '12px 16px',
            borderRadius: 12,
            border: '2px solid #374151',
            background: 'rgba(255,255,255,0.08)',
            color: 'white',
            fontSize: 15,
            outline: 'none',
          }}
        />
        <button
          onClick={() => { onSubmit(text); setText(''); }}
          style={{
            padding: '12px 20px',
            borderRadius: 12,
            background: '#3b82f6',
            color: 'white',
            border: 'none',
            fontSize: 16,
            cursor: 'pointer',
            fontWeight: 700,
          }}
        >
          ➤
        </button>
      </div>
    </div>
  );
}
