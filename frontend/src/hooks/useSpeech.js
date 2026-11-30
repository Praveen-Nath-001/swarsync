/**
 * SwarSync Speech Hook
 * Wraps Web Speech API for recognition and synthesis.
 * Handles: hi-IN default, en-IN, mr-IN; fallback to typed input.
 */

import { useState, useRef, useCallback, useEffect } from 'react';

const SILENCE_TIMEOUT_MS = 2000; // 2 seconds of silence = auto-stop

export function useSpeech(lang = 'hi-IN') {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [error, setError] = useState(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [supported, setSupported] = useState(true);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const recognitionRef = useRef(null);
  const silenceTimerRef = useRef(null);
  const failureCountRef = useRef(0);

  // Check browser support
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSupported(false);
      setError('unsupported');
    }
  }, []);

  // ─── Stop recognition ───────────────────────────────────────────────────
  const stopListening = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
    }
    setIsListening(false);
    setInterimTranscript('');
  }, []);

  // ─── Start recognition ──────────────────────────────────────────────────
  const startListening = useCallback((onResult, onError) => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSupported(false);
      if (onError) onError('unsupported');
      return;
    }

    // Cancel any ongoing speech
    window.speechSynthesis?.cancel();

    setTranscript('');
    setInterimTranscript('');
    setError(null);

    const recognition = new SpeechRecognition();
    recognition.lang = lang;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 3;

    recognitionRef.current = recognition;

    // Reset silence timer on each result
    const resetSilenceTimer = () => {
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = setTimeout(() => {
        recognition.stop();
      }, SILENCE_TIMEOUT_MS);
    };

    recognition.onstart = () => {
      setIsListening(true);
      setError(null);
      resetSilenceTimer();
    };

    recognition.onresult = (event) => {
      resetSilenceTimer();

      let finalText = '';
      let interimText = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          finalText += result[0].transcript + ' ';
        } else {
          interimText += result[0].transcript;
        }
      }

      if (finalText) {
        setTranscript(prev => (prev + ' ' + finalText).trim());
        failureCountRef.current = 0;
      }
      setInterimTranscript(interimText);
    };

    recognition.onend = () => {
      setIsListening(false);
      setInterimTranscript('');
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = null;
      }

      // Get final transcript from state
      setTranscript(prev => {
        if (onResult) onResult(prev.trim());
        return prev;
      });
    };

    recognition.onerror = (event) => {
      setIsListening(false);
      setInterimTranscript('');

      if (event.error === 'not-allowed' || event.error === 'permission-denied') {
        setPermissionDenied(true);
        setError('permission');
        if (onError) onError('permission');
      } else if (event.error === 'no-speech') {
        failureCountRef.current += 1;
        setError('no-speech');
        if (onError) onError('no-speech');
      } else if (event.error === 'network') {
        setError('network');
        if (onError) onError('network');
      } else {
        failureCountRef.current += 1;
        setError(event.error);
        if (onError) onError(event.error);
      }
    };

    try {
      recognition.start();
    } catch (err) {
      setError('start-failed');
      if (onError) onError('start-failed');
    }
  }, [lang]);

  // ─── Text to Speech ─────────────────────────────────────────────────────
  const speak = useCallback((text, options = {}) => {
    return new Promise((resolve) => {
      if (!window.speechSynthesis) {
        resolve();
        return;
      }

      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = options.lang || lang;
      utterance.rate = options.rate || 0.85;
      utterance.pitch = options.pitch || 1.0;
      utterance.volume = options.volume || 1.0;

      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => {
        setIsSpeaking(false);
        resolve();
      };
      utterance.onerror = () => {
        setIsSpeaking(false);
        resolve();
      };

      window.speechSynthesis.speak(utterance);
    });
  }, [lang]);

  const stopSpeaking = useCallback(() => {
    window.speechSynthesis?.cancel();
    setIsSpeaking(false);
  }, []);

  return {
    isListening,
    transcript,
    interimTranscript,
    error,
    isSpeaking,
    supported,
    permissionDenied,
    failureCount: failureCountRef.current,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
    setTranscript,
  };
}

/**
 * Returns available speech synthesis voices for a given language prefix.
 */
export function getVoicesForLang(langPrefix) {
  if (!window.speechSynthesis) return [];
  return window.speechSynthesis.getVoices().filter(v => v.lang.startsWith(langPrefix));
}
