# 🏥 SwarSync — Voice-First ASHA Health Record Keeper

**SwarSync** is a voice-first pregnancy visit record keeper designed for ASHA (Accredited Social Health Activist) workers in India. It solves the problem of manual paper-register data entry for village health workers with limited schooling by turning natural Hindi/Hinglish speech into structured pregnancy visit records.

> Built for the **India Runs on Voice** hackathon (**Scaler x Wispr Flow**).
>
> **Note:** Works completely with **no API keys** and no `.env` file. **Google Chrome** (or Chromium/Edge) is recommended for Web Speech API voice recognition and synthesis.

---

## ✨ Features

- 🎙️ **One-button voice recording** with live waveform and 2s auto-stop
- 🗣️ **Hinglish NLP parser** — understands Hindi number words (ek sau pachaas), Devanagari script, "150 by 90" and "150/90" BP formats, relative dates (kal, agle hafte)
- ✅ **Voice confirmation loop** — reads summary aloud, accepts corrections ("nahi, BP 160 tha")
- 🚨 **Hardcoded risk rules** — BP ≥140/90 = HIGH, ≥160/110 = SEVERE with red full-screen alert
- 💊 **Medicine & danger sign detection** — bleeding, swelling, headache, fetal movement
- 📋 **Government register table** with CSV export
- 🔄 **IndexedDB storage** with simulated sync (no server DB needed)
- 🌐 **Language switcher** — hi-IN, en-IN, mr-IN
- 🤖 **Optional AI enhancement** via OpenAI or Gemini (graceful fallback if no key)
- 📱 **Mobile-first** high-contrast UI, large text, icons

---

## 🚀 Quick Start

### Option 1 — Docker (recommended)

```bash
# Clone and start
git clone <repo-url> swarsync
cd swarsync
docker compose up --build
```

App runs at **http://localhost:3000**

### Option 2 — Without Docker

**Prerequisites:** Node.js 20+

```bash
# Install dependencies
cd frontend && npm install
cd ../backend && npm install

# Build frontend
cd ../frontend && npm run build

# Start server
cd ../backend && node server.js
```

App runs at **http://localhost:3000**

### Option 3 — Development mode (hot reload)

```bash
# Terminal 1 — Backend
cd backend && npm run dev

# Terminal 2 — Frontend dev server (proxies /api to backend)
cd frontend && npm run dev
```

Frontend dev at **http://localhost:5173**, backend at **http://localhost:3000**

---

## 🌿 Optional AI Keys

The app works fully with **no API keys**. If you want AI-enhanced extraction:

```bash
cp .env.example .env
# Edit .env and add your keys
```

| Variable | Description |
|----------|-------------|
| `OPENAI_API_KEY` | OpenAI GPT-4o-mini for transcript extraction |
| `GEMINI_API_KEY` | Google Gemini 1.5 Flash (alternative) |

---

## 🎯 Demo Phrases (8 Sample Phrases)

| # | Phrase | Tests |
|---|--------|-------|
| 1 | `Priya Devi, saat mahine pregnant hain, BP ek sau bees by assi, iron aur folic acid di, agle hafte milenge` | Hindi numbers, medicines, relative date |
| 2 | `Sunita Kumari aath mahine pregnant, BP ek sau pachaas by nabbe, pair mein sujan hai, methyldopa di, teen din baad aaye` | HIGH BP, swelling, correction |
| 3 | `Meena Bai chhah mahine, BP ek sau saath by ek sau das, sir dard aur aankhen dhundhli, turant PHC bhejo` | SEVERE BP → red alert |
| 4 | `Radha Bai paanch mahine pregnant, BP ek sau tees by assi, iron folic calcium aur vitamin d di, do hafte baad aaye` | Multiple medicines |
| 5 | `Geeta Devi saath mahine, BP ek sau bees by sattar, khoon aa raha hai aur bachha nahi hil raha, aaj PHC bhejo` | Danger signs (bleeding + fetal) |
| 6 | `Kavita teen mahine pregnant hai, BP normal hai, folic acid di, agle hafte check karenge` | First trimester |
| 7 | `Anita Devi aath mahine, BP ek sau bees by assi, calcium di, parson phir aana` | Follow-up date |
| 8 | `Pooja Sharma 150 by 90 BP hai, 7 month pregnant, iron tablet di` | Numeric English format |

---

## 🔄 Voice Flow

```
Tap BOLO → Speak → Live transcript + waveform
         → Auto-stop (2s silence)
         → Parse: name, months, BP, medicines, danger signs, next visit
         → "Kya aapne ek sau pachaas kaha?" (plausibility check)
         → Read summary aloud + "Sahi hai?"
         → "Haan" → Save to IndexedDB
         → "Nahi, BP 160 tha" → Patch + re-read
         → "Rehne do" → Cancel
```

---

## 🏗️ Project Structure

```
swarsync/
├── backend/
│   ├── server.js         # Express server + /api/health + /api/extract
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Home.jsx          # Main voice recording screen
│   │   │   ├── AajKiVisits.jsx   # Today's visits + follow-ups
│   │   │   └── Register.jsx      # Government register table
│   │   ├── components/
│   │   │   ├── WaveformDisplay.jsx
│   │   │   ├── SevereAlert.jsx
│   │   │   ├── RiskBadge.jsx
│   │   │   ├── SyncBadge.jsx
│   │   │   └── LanguageSwitcher.jsx
│   │   ├── hooks/
│   │   │   └── useSpeech.js      # Web Speech API hook
│   │   └── utils/
│   │       ├── parser.js         # Hinglish NLP parser (rule-based)
│   │       ├── db.js             # IndexedDB CRUD + seed data
│   │       └── samplePhrases.js  # 8 demo phrases
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
├── Dockerfile            # Multi-stage build
├── docker-compose.yml
├── .env.example
├── .gitignore
└── README.md
```

---

## 🔒 Security & Privacy

- No patient data leaves the device (IndexedDB only)
- No API keys committed to repo (`.env` in `.gitignore`)
- Sync simulated locally — real integration would use secure PHC API

---

## 📋 API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/health` | GET | Health check, shows AI key status |
| `/api/extract` | POST | AI-enhanced transcript extraction (optional) |
| `/*` | GET | Serves React SPA |

---

*Built for ASHA workers across rural India — making every voice count.*
