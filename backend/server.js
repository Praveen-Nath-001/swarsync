/**
 * SwarSync Backend - Express server
 * Serves React frontend and optional AI-enhanced extraction
 */
const express = require('express');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '2mb' }));

// ─── Health endpoint ────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'SwarSync',
    timestamp: new Date().toISOString(),
    openai: !!process.env.OPENAI_API_KEY,
    gemini: !!process.env.GEMINI_API_KEY,
    version: '1.0.0',
  });
});

// ─── AI extraction endpoint (optional) ─────────────────────────────────────
app.post('/api/extract', async (req, res) => {
  const { transcript, lang } = req.body;

  if (!transcript) {
    return res.status(400).json({ error: 'transcript required' });
  }

  // Try OpenAI first
  if (process.env.OPENAI_API_KEY) {
    try {
      const result = await extractWithOpenAI(transcript, lang);
      return res.json({ source: 'openai', ...result });
    } catch (err) {
      console.error('OpenAI extraction failed:', err.message);
    }
  }

  // Try Gemini
  if (process.env.GEMINI_API_KEY) {
    try {
      const result = await extractWithGemini(transcript, lang);
      return res.json({ source: 'gemini', ...result });
    } catch (err) {
      console.error('Gemini extraction failed:', err.message);
    }
  }

  // No keys configured
  return res.status(503).json({
    error: 'key_not_set',
    message: 'AI key not set, using built-in parser.',
    source: 'none',
  });
});

// ─── OpenAI extraction ──────────────────────────────────────────────────────
async function extractWithOpenAI(transcript, lang = 'hi-IN') {
  const { default: fetch } = await import('node-fetch');

  const systemPrompt = `You are a medical record extractor for ASHA (Accredited Social Health Activist) workers in India.
Extract structured data from Hindi/English mixed voice transcripts about pregnancy visits.
Return ONLY valid JSON with these fields (use null for missing/unsaid values, never guess):
{
  "patient_name": string|null,
  "months_pregnant": number|null,
  "bp_systolic": number|null,
  "bp_diastolic": number|null,
  "medicines_given": string[],
  "danger_signs": string[],
  "next_visit_date": "YYYY-MM-DD"|null,
  "risk_level": "LOW"|"MEDIUM"|"HIGH"|"SEVERE"|null
}
Risk rules: BP>=140/90 = HIGH, systolic>=160 or diastolic>=110 = SEVERE.
Danger signs: bleeding/khoon, severe headache/sir dard, swelling/sujan, baby not moving.`;

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: `Transcript: "${transcript}"` },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.1,
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI API error: ${response.status}`);
  }

  const data = await response.json();
  const content = JSON.parse(data.choices[0].message.content);
  return { fields: content };
}

// ─── Gemini extraction ──────────────────────────────────────────────────────
async function extractWithGemini(transcript, lang = 'hi-IN') {
  const { default: fetch } = await import('node-fetch');
  const apiKey = process.env.GEMINI_API_KEY;

  const prompt = `Extract medical record from this Hindi/English voice transcript about a pregnancy visit.
Return ONLY valid JSON (no markdown) with:
{
  "patient_name": string|null,
  "months_pregnant": number|null,
  "bp_systolic": number|null,
  "bp_diastolic": number|null,
  "medicines_given": string[],
  "danger_signs": string[],
  "next_visit_date": "YYYY-MM-DD"|null,
  "risk_level": "LOW"|"MEDIUM"|"HIGH"|"SEVERE"|null
}
Risk: BP>=140/90=HIGH, systolic>=160 or diastolic>=110=SEVERE.
Never guess missing values, use null.
Transcript: "${transcript}"`;

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.1 },
      }),
    }
  );

  if (!response.ok) {
    throw new Error(`Gemini API error: ${response.status}`);
  }

  const data = await response.json();
  const text = data.candidates[0].content.parts[0].text;
  // Strip markdown code fences if present
  const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  const content = JSON.parse(cleaned);
  return { fields: content };
}

// ─── Serve React frontend ───────────────────────────────────────────────────
const distPath = path.join(__dirname, '..', 'frontend', 'dist');
app.use(express.static(distPath));

// SPA fallback - all non-API routes serve index.html
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(distPath, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🏥 SwarSync running at http://localhost:${PORT}`);
  console.log(`📋 Health check: http://localhost:${PORT}/api/health`);
  console.log(`🤖 OpenAI: ${process.env.OPENAI_API_KEY ? 'enabled' : 'not set'}`);
  console.log(`🤖 Gemini: ${process.env.GEMINI_API_KEY ? 'enabled' : 'not set'}\n`);
});

module.exports = app;
