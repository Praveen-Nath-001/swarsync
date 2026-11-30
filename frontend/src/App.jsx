/**
 * SwarSync App Root
 * Simple page-based navigation without a router library
 */
import React, { useState } from 'react';
import Home from './pages/Home';
import AajKiVisits from './pages/AajKiVisits';
import Register from './pages/Register';
import { useSpeech } from './hooks/useSpeech';

export default function App() {
  const [page, setPage] = useState('home');
  const [lang, setLang] = useState('hi-IN');
  const speech = useSpeech(lang);

  const navigate = (target) => setPage(target);

  if (page === 'visits') {
    return <AajKiVisits onNavigate={navigate} speak={speech.speak} />;
  }
  if (page === 'register') {
    return <Register onNavigate={navigate} />;
  }
  return <Home onNavigate={navigate} />;
}
