/**
 * SwarSync Hinglish Parser
 * Rule-based extractor for Hindi/English mixed pregnancy visit transcripts.
 * Supports Devanagari, romanized Hindi, and English. Never guesses missing values.
 */

// ─── Hindi number words ─────────────────────────────────────────────────────
const HINDI_ONES = {
  'ek': 1, 'do': 2, 'teen': 3, 'char': 4, 'paanch': 5, 'chhah': 6,
  'chhe': 6, 'saat': 7, 'aath': 8, 'nau': 9, 'das': 10,
  'gyarah': 11, 'barah': 12, 'terah': 13, 'chaudah': 14, 'pandrah': 15,
  'solah': 16, 'satrah': 17, 'atharah': 18, 'unnees': 19, 'bees': 20,
  'ikkees': 21, 'baaees': 22, 'tees': 30, 'chaalis': 40, 'pachaas': 50,
  'saath': 60, 'sattar': 70, 'assi': 80, 'nabbe': 90,
  // Devanagari
  'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पाँच': 5, 'पांच': 5,
  'छह': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10,
  'ग्यारह': 11, 'बारह': 12, 'तेरह': 13, 'चौदह': 14, 'पंद्रह': 15,
  'सोलह': 16, 'सत्रह': 17, 'अठारह': 18, 'उन्नीस': 19, 'बीस': 20,
  'तीस': 30, 'चालीस': 40, 'पचास': 50, 'साठ': 60, 'सत्तर': 70,
  'अस्सी': 80, 'नब्बे': 90,
};

const HINDI_TENS = {
  'sau': 100, 'हज़ार': 1000, 'hajar': 1000, 'हजार': 1000,
  'सौ': 100,
};

/**
 * Convert a Hindi/Hinglish number phrase to an integer.
 * Handles: "ek sau pachaas" → 150, "do sau" → 200, plain digits, etc.
 */
export function parseHindiNumber(text) {
  if (!text) return null;
  text = text.trim().toLowerCase();

  // Plain integer
  if (/^\d+$/.test(text)) return parseInt(text, 10);

  // Try parsing compound Hindi number
  const tokens = text.split(/\s+/);
  let result = 0;
  let current = 0;

  for (const token of tokens) {
    if (HINDI_ONES[token] !== undefined) {
      current += HINDI_ONES[token];
    } else if (token === 'sau' || token === 'सौ') {
      if (current === 0) current = 1;
      current *= 100;
    } else if (token === 'hajar' || token === 'हज़ार' || token === 'हजार') {
      if (current === 0) current = 1;
      result += current * 1000;
      current = 0;
    } else if (/^\d+$/.test(token)) {
      current += parseInt(token, 10);
    }
  }
  result += current;
  return result > 0 ? result : null;
}

// ─── Relative date conversion ───────────────────────────────────────────────
/**
 * Convert relative Hindi date expressions to YYYY-MM-DD.
 * Base date defaults to today.
 */
export function parseRelativeDate(text, baseDate = new Date()) {
  if (!text) return null;
  const t = text.trim().toLowerCase();

  const addDays = (d, n) => {
    const result = new Date(d);
    result.setDate(result.getDate() + n);
    return result.toISOString().slice(0, 10);
  };

  const addWeeks = (d, n) => addDays(d, n * 7);

  if (t === 'aaj' || t === 'आज') return addDays(baseDate, 0);
  if (t === 'kal' || t === 'कल') return addDays(baseDate, 1);
  if (t === 'parson' || t === 'परसों') return addDays(baseDate, 2);

  // "agle hafte" = next week
  if (/agle\s+hafte|अगले\s+हफ्ते|agle\s+week/.test(t)) return addWeeks(baseDate, 1);
  if (/do\s+hafte\s+baad|दो\s+हफ्ते\s+बाद|2\s+weeks?\s+later/.test(t)) return addWeeks(baseDate, 2);
  if (/teen\s+hafte\s+baad|तीन\s+हफ्ते\s+बाद|3\s+weeks?\s+later/.test(t)) return addWeeks(baseDate, 3);
  if (/char\s+hafte\s+baad|चार\s+हफ्ते\s+बाद|4\s+weeks?\s+later|ek\s+mahine\s+baad/.test(t)) return addWeeks(baseDate, 4);

  // "X din baad" = X days later
  const dinMatch = t.match(/(\w+)\s+din\s+baad/);
  if (dinMatch) {
    const days = parseHindiNumber(dinMatch[1]);
    if (days) return addDays(baseDate, days);
  }

  // ISO date already
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = t.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (dmyMatch) {
    const [, d, m, y] = dmyMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  return null;
}

// ─── BP extraction ──────────────────────────────────────────────────────────
/**
 * Extract systolic/diastolic from various BP formats.
 * Supports: "150/90", "150 by 90", "150 slash 90",
 *           Hindi: "ek sau pachaas by nabbe"
 */
export function parseBP(text) {
  if (!text) return { bp_systolic: null, bp_diastolic: null };

  // "150/90" or "150-90"
  const slashMatch = text.match(/(\d{2,3})\s*[\/\-]\s*(\d{2,3})/);
  if (slashMatch) {
    return { bp_systolic: parseInt(slashMatch[1], 10), bp_diastolic: parseInt(slashMatch[2], 10) };
  }

  // "150 by 90" / "150 upon 90"
  const byMatch = text.match(/(\d{2,3})\s+(?:by|upon|slash|per)\s+(\d{2,3})/i);
  if (byMatch) {
    return { bp_systolic: parseInt(byMatch[1], 10), bp_diastolic: parseInt(byMatch[2], 10) };
  }

  // Hindi compound: e.g. "ek sau pachaas by nabbe"
  const hindiByMatch = text.match(
    /((?:[\w\u0900-\u097F]+\s+)*[\w\u0900-\u097F]+)\s+(?:by|slash|upon|per)\s+((?:[\w\u0900-\u097F]+\s+)*[\w\u0900-\u097F]+)/i
  );
  if (hindiByMatch) {
    const sys = parseHindiNumber(hindiByMatch[1]);
    const dia = parseHindiNumber(hindiByMatch[2]);
    if (sys && dia && sys > dia) {
      return { bp_systolic: sys, bp_diastolic: dia };
    }
  }

  return { bp_systolic: null, bp_diastolic: null };
}

// ─── Risk calculation ───────────────────────────────────────────────────────
/**
 * Calculate risk level from BP and danger signs.
 * Hard-coded rules — never AI-decided.
 */
export function calculateRisk(bp_systolic, bp_diastolic, danger_signs = []) {
  const signs = (danger_signs || []).map(s => s.toLowerCase());

  const hasDangerSign =
    signs.some(s => /bleed|khoon|खून|रक्त/.test(s)) ||
    signs.some(s => /headache|sir\s*dard|सिर\s*दर्द|sir\s*drd/.test(s)) ||
    signs.some(s => /swell|sujan|सूजन/.test(s)) ||
    signs.some(s => /baby\s*not\s*mov|bachha\s*hil\s*nahi|बच्चा\s*नहीं\s*हिल/.test(s));

  if (bp_systolic != null && bp_diastolic != null) {
    if (bp_systolic >= 160 || bp_diastolic >= 110) return 'SEVERE';
    if (bp_systolic >= 140 || bp_diastolic >= 90) return hasDangerSign ? 'SEVERE' : 'HIGH';
  }

  if (hasDangerSign) return 'HIGH';
  return 'LOW';
}

// ─── Danger sign detection ──────────────────────────────────────────────────
const DANGER_PATTERNS = [
  { pattern: /(?:bleeding|bleed|khoon|रक्तस्राव|खून\s*आ)/i, label: 'Bleeding / Khoon' },
  { pattern: /(?:severe\s*headache|sir\s*(?:dard|drd)|सिर\s*दर्द|tez\s*dard|bahut\s*dard\s*sir)/i, label: 'Sir dard / Headache' },
  { pattern: /(?:swelling|sujan|soojan|सूजन|pair\s*mein\s*sujan|haath\s*sujan)/i, label: 'Sujan / Swelling' },
  { pattern: /(?:baby\s*not\s*mov|bachha\s*(?:nahi|nahin)\s*hil|बच्चा\s*नहीं|movement\s*nahi|hichki\s*nahi)/i, label: 'Baby movement nahi' },
  { pattern: /(?:fever|bukhar|बुखार|tez\s*bukhar)/i, label: 'Bukhar / Fever' },
  { pattern: /(?:dizz|chakkar|चक्कर|aankhon\s*ke\s*aage)/i, label: 'Chakkar / Dizziness' },
  { pattern: /(?:vomit|ulti|उल्टी|jee\s*micalana)/i, label: 'Ulti / Vomiting' },
  { pattern: /(?:pain|dard|दर्द)\s*(?:pet|stomach|abdomen)/i, label: 'Pet dard / Abdominal pain' },
];

export function parseDangerSigns(text) {
  const found = [];
  for (const { pattern, label } of DANGER_PATTERNS) {
    if (pattern.test(text)) found.push(label);
  }
  return found;
}

// ─── Medicine extraction ────────────────────────────────────────────────────
const MEDICINE_PATTERNS = [
  { pattern: /(?:iron|aayron|आयरन|loha|फेरस)/i, label: 'Iron tablet' },
  { pattern: /(?:folic|folate|folicle|acid|फोलिक)/i, label: 'Folic acid' },
  { pattern: /(?:calcium|calciam|calci|कैल्शियम)/i, label: 'Calcium' },
  { pattern: /(?:vitamin\s*d|vit\s*d|vitD|विटामिन\s*डी)/i, label: 'Vitamin D' },
  { pattern: /(?:albendazole|deworming|pet\s*ke\s*keede|अलबेंडाजोल)/i, label: 'Albendazole' },
  { pattern: /(?:tt\s*vaccine|tetanus|टेटनस|tt\s*injection)/i, label: 'TT Vaccine' },
  { pattern: /(?:ors|oral\s*rehydration|जीवनजल)/i, label: 'ORS' },
  { pattern: /(?:paracetamol|crocin|पैरासिटामोल)/i, label: 'Paracetamol' },
  { pattern: /(?:methyldopa|methydopa|met\s*dopa)/i, label: 'Methyldopa' },
];

export function parseMedicines(text) {
  const found = [];
  for (const { pattern, label } of MEDICINE_PATTERNS) {
    if (pattern.test(text)) found.push(label);
  }
  return found;
}

// ─── Name extraction ────────────────────────────────────────────────────────
const NON_NAME_WORDS = new Set([
  'ek', 'do', 'teen', 'char', 'paanch', 'chhah', 'chhe', 'saat', 'saath', 'aath', 'nau', 'das',
  'month', 'months', 'mahine', 'mahina', 'pregnant', 'pregnancy', 'bp', 'hai', 'hain', 'tha', 'thi',
  'nahi', 'nahin', 'haan', 'han', 'aur', 'mein', 'ko', 'ki', 'ka', 'ke', 'se', 'par', 'di', 'diya',
]);

function cleanExtractedName(raw) {
  if (!raw) return null;
  const words = raw.trim().split(/\s+/);
  // Strip trailing number words, digits, or non-name keywords
  while (words.length > 0) {
    const last = words[words.length - 1].toLowerCase().replace(/[,.\-]/g, '');
    if (NON_NAME_WORDS.has(last) || /^\d+$/.test(last) || HINDI_ONES[last] !== undefined) {
      words.pop();
    } else {
      break;
    }
  }
  while (words.length > 0) {
    const first = words[0].toLowerCase().replace(/[,.\-]/g, '');
    if (NON_NAME_WORDS.has(first) || /^\d+$/.test(first) || HINDI_ONES[first] !== undefined) {
      words.shift();
    } else {
      break;
    }
  }
  const cleaned = words.join(' ').trim();
  return cleaned.length >= 2 ? cleaned : null;
}

/**
 * Extract patient name from transcript.
 * Looks for patterns like: "naam XYZ", "patient XYZ", "XYZ ki visit", or leading name before comma/number/mahine/BP.
 */
export function parseName(text) {
  if (!text) return null;

  // "naam [name]" or "naam hai [name]"
  const naamMatch = text.match(/(?:naam|नाम)\s+(?:hai\s+)?([A-Za-z\u0900-\u097F][A-Za-z\u0900-\u097F\s]{1,30}?)(?:\s+ki|\s+ka|\s+ke|\s+ko|,|\.|\s+hai|$)/i);
  if (naamMatch) {
    const name = cleanExtractedName(naamMatch[1]);
    if (name) return name;
  }

  // "patient [name]"
  const patientMatch = text.match(/patient\s+([A-Za-z\u0900-\u097F][A-Za-z\u0900-\u097F\s]{1,25}?)(?:\s+ki|\s+ka|\s+ko|,|\.|\s+|$)/i);
  if (patientMatch) {
    const name = cleanExtractedName(patientMatch[1]);
    if (name) return name;
  }

  // "[name] ki visit" or "[name] ko dekha"
  const visitMatch = text.match(/([A-Za-z\u0900-\u097F][A-Za-z\u0900-\u097F\s]{1,25}?)\s+(?:ki\s+visit|ko\s+dekha|ki\s+jaanch|ki\s+check)/i);
  if (visitMatch) {
    const name = cleanExtractedName(visitMatch[1]);
    if (name) return name;
  }

  // Leading name before comma, number, Hindi number word, or BP/mahine/pregnant
  const leadingMatch = text.match(
    /^([A-Za-z\u0900-\u097F]{2,20}(?:\s+[A-Za-z\u0900-\u097F]{2,20}){0,2}?)(?=\s*,|\s+\d|\s+(?:ek|do|teen|char|paanch|chhah|chhe|saat|saath|aath|nau|das|mahine|mahina|pregnant|pregnancy|bp)\b)/i
  );
  if (leadingMatch) {
    const name = cleanExtractedName(leadingMatch[1]);
    if (name) return name;
  }

  // "[name] pregnancy/pregnant/mahine"
  const pregnancyMatch = text.match(/([A-Za-z\u0900-\u097F][A-Za-z\u0900-\u097F\s]{1,25}?)\s+(?:pregnancy|pregnant|mahine)/i);
  if (pregnancyMatch) {
    const name = cleanExtractedName(pregnancyMatch[1]);
    if (name) return name;
  }

  return null;
}

// ─── Months pregnant extraction ─────────────────────────────────────────────
export function parseMonths(text) {
  if (!text) return null;

  // "X mahine" or "X months" (single word/number immediately before mahine/month)
  const singleMatch = text.match(
    /([\w\u0900-\u097F]+)\s+(?:mahine|mahina|months?|माह|महीने)/i
  );
  if (singleMatch) {
    const raw = singleMatch[1].trim().toLowerCase();
    // In Hinglish, "saath mahine" is a common spelling of "saat mahine" (7 months)
    if (raw === 'saath' || raw === 'साठ') return 7;
    const num = parseHindiNumber(raw) || parseInt(raw, 10);
    if (num && num >= 1 && num <= 10) return num;
  }

  // "X month pregnant"
  const monthMatch = text.match(/(\d+)\s*(?:months?|mahine|महीने)/i);
  if (monthMatch) {
    const n = parseInt(monthMatch[1], 10);
    if (n >= 1 && n <= 10) return n;
  }

  return null;
}

// ─── Next visit date ─────────────────────────────────────────────────────────
export function parseNextVisit(text) {
  // "agle hafte", "kal", "do hafte baad", "teen din baad", etc.
  const visitPhrases = [
    /agle\s+hafte/i,
    /do\s+hafte\s+baad/i,
    /teen\s+hafte\s+baad/i,
    /char\s+hafte\s+baad/i,
    /ek\s+mahine\s+baad/i,
    /kal\b/i,
    /parson\b/i,
    /[\w\u0900-\u097F]+\s+din\s+baad/i,
    /अगले\s+हफ्ते/,
    /दो\s+हफ्ते\s+बाद/,
    /next\s+week/i,
    /next\s+visit/i,
  ];

  for (const pattern of visitPhrases) {
    const m = text.match(pattern);
    if (m) {
      return parseRelativeDate(m[0]);
    }
  }

  // Look for explicit next-visit context
  const nextMatch = text.match(
    /(?:agli\s+visit|next\s+visit|dobara\s+aaye|wapas\s+aaye|phir\s+milein)\s+(?:in\s+|ke\s+baad\s+)?([\w\s\u0900-\u097F]+?)(?:\s+ko|\s+mein|$)/i
  );
  if (nextMatch) {
    return parseRelativeDate(nextMatch[1].trim());
  }

  return null;
}

// ─── BP plausibility check ──────────────────────────────────────────────────
export function isBPPlausible(systolic, diastolic) {
  if (systolic === null || diastolic === null) return true; // Can't check partial
  if (systolic < 50 || systolic > 250) return false;
  if (diastolic < 30 || diastolic > 150) return false;
  if (systolic <= diastolic) return false; // Systolic must be higher
  return true;
}

// ─── Main parser ─────────────────────────────────────────────────────────────
/**
 * Parse a Hinglish pregnancy visit transcript into structured fields.
 * @param {string} transcript - Raw voice transcript
 * @returns {Object} Extracted fields (nulls for missing, never guessed)
 */
export function parseTranscript(transcript) {
  if (!transcript || typeof transcript !== 'string') {
    return getEmptyRecord();
  }

  const text = transcript.trim();

  const patient_name = parseName(text);
  const months_pregnant = parseMonths(text);
  const { bp_systolic, bp_diastolic } = parseBP(text);
  const medicines_given = parseMedicines(text);
  const danger_signs = parseDangerSigns(text);
  const next_visit_date = parseNextVisit(text);
  const risk_level = calculateRisk(bp_systolic, bp_diastolic, danger_signs);

  return {
    patient_name,
    months_pregnant,
    bp_systolic,
    bp_diastolic,
    medicines_given,
    danger_signs,
    next_visit_date,
    risk_level,
  };
}

export function getEmptyRecord() {
  return {
    patient_name: null,
    months_pregnant: null,
    bp_systolic: null,
    bp_diastolic: null,
    medicines_given: [],
    danger_signs: [],
    next_visit_date: null,
    risk_level: null,
  };
}

// ─── Digit-by-digit speech formatter ────────────────────────────────────────
export function formatDigitsForSpeech(num) {
  if (num === null || num === undefined) return '';
  return String(num).split('').join(' ');
}

// ─── Summary text generation ─────────────────────────────────────────────────
/**
 * Build a Hinglish spoken summary from an extracted record.
 * Reads every number back digit by digit.
 */
export function buildSummary(record, lang = 'hi-IN') {
  const parts = [];

  if (record.patient_name) {
    parts.push(`Mareezon ka naam: ${record.patient_name}.`);
  }
  if (record.months_pregnant) {
    parts.push(`${formatDigitsForSpeech(record.months_pregnant)} mahine pregnant hain.`);
  }
  if (record.bp_systolic && record.bp_diastolic) {
    parts.push(`BP: ${formatDigitsForSpeech(record.bp_systolic)} by ${formatDigitsForSpeech(record.bp_diastolic)}.`);
  } else if (record.bp_systolic) {
    parts.push(`BP systolic: ${formatDigitsForSpeech(record.bp_systolic)}.`);
  }
  if (record.medicines_given && record.medicines_given.length > 0) {
    parts.push(`Dawaiyaan di: ${record.medicines_given.join(', ')}.`);
  }
  if (record.danger_signs && record.danger_signs.length > 0) {
    parts.push(`Khatarnak signs: ${record.danger_signs.join(', ')}.`);
  }
  if (record.next_visit_date) {
    parts.push(`Agli visit: ${record.next_visit_date}.`);
  }

  if (parts.length === 0) {
    return 'Koi jaankari nahi mili. Phir se boliye.';
  }

  return parts.join(' ') + ' Sahi hai?';
}

// ─── Patch a record with a correction transcript ─────────────────────────────
/**
 * Apply partial correction from a correction transcript.
 * Supports both full BP ("BP 160/100") and single systolic BP ("nahi, BP 160 tha").
 */
export function patchRecord(original, correctionText) {
  const patch = parseTranscript(correctionText);
  const result = { ...original };

  if (patch.patient_name) result.patient_name = patch.patient_name;
  if (patch.months_pregnant !== null) result.months_pregnant = patch.months_pregnant;
  if (patch.bp_systolic !== null) result.bp_systolic = patch.bp_systolic;
  if (patch.bp_diastolic !== null) result.bp_diastolic = patch.bp_diastolic;

  // Handle single-number BP correction like "nahi, BP 160 tha" or "BP ek sau saath tha"
  if (patch.bp_systolic === null && /\bbp\b/i.test(correctionText)) {
    const singleNumMatch = correctionText.match(/\bbp\s+(?:tha\s+)?(\d{2,3})\b/i);
    if (singleNumMatch) {
      result.bp_systolic = parseInt(singleNumMatch[1], 10);
    } else {
      const hindiBpMatch = correctionText.match(/\bbp\s+([\w\u0900-\u097F\s]+?)(?:\s+tha|\s+hai|$)/i);
      if (hindiBpMatch) {
        const val = parseHindiNumber(hindiBpMatch[1]);
        if (val && val >= 40 && val <= 300) {
          result.bp_systolic = val;
        }
      }
    }
  }

  if (patch.medicines_given && patch.medicines_given.length > 0) {
    result.medicines_given = [...new Set([...(original.medicines_given || []), ...patch.medicines_given])];
  }
  if (patch.danger_signs && patch.danger_signs.length > 0) {
    result.danger_signs = [...new Set([...(original.danger_signs || []), ...patch.danger_signs])];
  }
  if (patch.next_visit_date) result.next_visit_date = patch.next_visit_date;

  // Recalculate risk
  result.risk_level = calculateRisk(result.bp_systolic, result.bp_diastolic, result.danger_signs);

  return result;
}

// ─── Missing field detection ─────────────────────────────────────────────────
/**
 * Returns the first critical missing field question.
 */
export function getMissingFieldQuestion(record) {
  if (!record.patient_name) {
    return { field: 'patient_name', question: 'Mareezon ka naam kya hai?' };
  }
  if (record.bp_systolic === null || record.bp_diastolic === null) {
    return { field: 'bp', question: 'BP kitna tha? Jaise ek sau pachaas by nabbe.' };
  }
  return null;
}
