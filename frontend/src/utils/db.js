/**
 * SwarSync IndexedDB Storage Layer
 * No server database required — all records stored locally.
 */

const DB_NAME = 'SwarSync';
const DB_VERSION = 1;
const VISITS_STORE = 'visits';

let db = null;

// ─── Open database ──────────────────────────────────────────────────────────
export function openDB() {
  return new Promise((resolve, reject) => {
    if (db) return resolve(db);

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      db = request.result;
      resolve(db);
    };

    request.onupgradeneeded = (event) => {
      const database = event.target.result;

      // Create visits object store
      if (!database.objectStoreNames.contains(VISITS_STORE)) {
        const store = database.createObjectStore(VISITS_STORE, {
          keyPath: 'id',
          autoIncrement: false,
        });
        store.createIndex('sync_status', 'sync_status', { unique: false });
        store.createIndex('visit_date', 'visit_date', { unique: false });
        store.createIndex('patient_name', 'patient_name', { unique: false });
      }
    };
  });
}

// ─── Generate UUID ──────────────────────────────────────────────────────────
function generateId() {
  return `visit_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

// ─── Save visit ─────────────────────────────────────────────────────────────
export async function saveVisit(record) {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(VISITS_STORE, 'readwrite');
    const store = tx.objectStore(VISITS_STORE);

    const visit = {
      id: record.id || generateId(),
      patient_name: record.patient_name || 'Anjaan',
      months_pregnant: record.months_pregnant,
      bp_systolic: record.bp_systolic,
      bp_diastolic: record.bp_diastolic,
      medicines_given: record.medicines_given || [],
      danger_signs: record.danger_signs || [],
      next_visit_date: record.next_visit_date,
      risk_level: record.risk_level || 'LOW',
      visit_date: record.visit_date || new Date().toISOString().slice(0, 10),
      created_at: record.created_at || new Date().toISOString(),
      updated_at: new Date().toISOString(),
      sync_status: 'pending',
      transcript: record.transcript || '',
      asha_worker: record.asha_worker || 'Worker',
    };

    const req = store.put(visit);
    req.onsuccess = () => resolve(visit);
    req.onerror = () => reject(req.error);
  });
}

// ─── Get all visits ─────────────────────────────────────────────────────────
export async function getAllVisits() {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(VISITS_STORE, 'readonly');
    const store = tx.objectStore(VISITS_STORE);
    const req = store.getAll();
    req.onsuccess = () => {
      const visits = req.result || [];
      // Sort by created_at descending
      visits.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      resolve(visits);
    };
    req.onerror = () => reject(req.error);
  });
}

// ─── Get today's visits ─────────────────────────────────────────────────────
export async function getTodaysVisits() {
  const all = await getAllVisits();
  const today = new Date().toISOString().slice(0, 10);
  return all.filter(v => v.visit_date === today);
}

// ─── Get follow-ups due today ───────────────────────────────────────────────
export async function getFollowUpsDueToday() {
  const all = await getAllVisits();
  const today = new Date().toISOString().slice(0, 10);
  return all.filter(v => v.next_visit_date === today);
}

// ─── Mark as synced ─────────────────────────────────────────────────────────
export async function markSynced(ids) {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(VISITS_STORE, 'readwrite');
    const store = tx.objectStore(VISITS_STORE);
    let count = 0;

    for (const id of ids) {
      const getReq = store.get(id);
      getReq.onsuccess = () => {
        const visit = getReq.result;
        if (visit) {
          visit.sync_status = 'synced';
          visit.synced_at = new Date().toISOString();
          store.put(visit);
          count++;
        }
      };
    }

    tx.oncomplete = () => resolve(count);
    tx.onerror = () => reject(tx.error);
  });
}

// ─── Delete visit ───────────────────────────────────────────────────────────
export async function deleteVisit(id) {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(VISITS_STORE, 'readwrite');
    const store = tx.objectStore(VISITS_STORE);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

// ─── Seed sample patients ───────────────────────────────────────────────────
const SAMPLE_PATIENTS = [
  {
    id: 'sample_001',
    patient_name: 'Priya Devi',
    months_pregnant: 7,
    bp_systolic: 120,
    bp_diastolic: 80,
    medicines_given: ['Iron tablet', 'Folic acid', 'Calcium'],
    danger_signs: [],
    next_visit_date: new Date().toISOString().slice(0, 10), // Due today!
    risk_level: 'LOW',
    visit_date: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    created_at: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    sync_status: 'synced',
    transcript: 'Priya Devi, saat mahine pregnant, BP ek sau bees by assi, iron aur folic acid di',
    asha_worker: 'Demo Worker',
  },
  {
    id: 'sample_002',
    patient_name: 'Sunita Kumari',
    months_pregnant: 8,
    bp_systolic: 145,
    bp_diastolic: 95,
    medicines_given: ['Iron tablet', 'Calcium', 'Methyldopa'],
    danger_signs: ['Sujan / Swelling'],
    next_visit_date: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    risk_level: 'HIGH',
    visit_date: new Date().toISOString().slice(0, 10),
    created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    sync_status: 'pending',
    transcript: 'Sunita Kumari aath mahine pregnant, BP ek sau pachaas by nabbe, pair mein sujan hai',
    asha_worker: 'Demo Worker',
  },
  {
    id: 'sample_003',
    patient_name: 'Meena Bai',
    months_pregnant: 6,
    bp_systolic: 165,
    bp_diastolic: 112,
    medicines_given: ['Methyldopa', 'Calcium'],
    danger_signs: ['Bleeding / Khoon', 'Sir dard / Headache'],
    next_visit_date: new Date().toISOString().slice(0, 10),
    risk_level: 'SEVERE',
    visit_date: new Date().toISOString().slice(0, 10),
    created_at: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
    sync_status: 'pending',
    transcript: 'Meena Bai chhe mahine, BP ek sau painsath by ek sau barah, khoon aur sir dard',
    asha_worker: 'Demo Worker',
  },
];

export async function seedSampleData() {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(VISITS_STORE, 'readwrite');
    const store = tx.objectStore(VISITS_STORE);

    // Only seed if store is empty
    const countReq = store.count();
    countReq.onsuccess = () => {
      if (countReq.result > 0) {
        resolve(false); // Already seeded
        return;
      }

      let done = 0;
      for (const patient of SAMPLE_PATIENTS) {
        const req = store.put(patient);
        req.onsuccess = () => {
          done++;
          if (done === SAMPLE_PATIENTS.length) resolve(true);
        };
        req.onerror = () => reject(req.error);
      }
    };
  });
}

// ─── Get pending count ──────────────────────────────────────────────────────
export async function getPendingCount() {
  const all = await getAllVisits();
  return all.filter(v => v.sync_status === 'pending').length;
}

// ─── Export to CSV ──────────────────────────────────────────────────────────
export function exportToCSV(visits) {
  const headers = [
    'ID', 'Patient Name', 'Visit Date', 'Months Pregnant',
    'BP Systolic', 'BP Diastolic', 'Medicines', 'Danger Signs',
    'Next Visit', 'Risk Level', 'Sync Status', 'Created At'
  ];

  const rows = visits.map(v => [
    v.id,
    v.patient_name || '',
    v.visit_date || '',
    v.months_pregnant || '',
    v.bp_systolic || '',
    v.bp_diastolic || '',
    (v.medicines_given || []).join('; '),
    (v.danger_signs || []).join('; '),
    v.next_visit_date || '',
    v.risk_level || '',
    v.sync_status || '',
    v.created_at || '',
  ]);

  const csvContent = [headers, ...rows]
    .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');

  return csvContent;
}
