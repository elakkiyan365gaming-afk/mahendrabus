// ═══════════════════════════════════════════════════════════════════════════
// Mahendra Bus Pass System — Node.js + MongoDB v2.0
// Full-stack: serves HTML/CSS/JS files + handles all API actions
//
// Install: npm install express mongodb
// Run:     node server.js
//
// Env vars:
//   MONGO_URI  = mongodb://localhost:27017
//   DB_NAME    = mahendra_bus_pass
//   PORT       = 3000
//   BASE_URL   = http://localhost:3000   (override for production)
//   STATIC_DIR = .                       (folder with HTML/CSS/JS files)
// ═══════════════════════════════════════════════════════════════════════════
'use strict';

const express  = require('express');
const path     = require('path');
const fs       = require('fs');
const { MongoClient, GridFSBucket, ObjectId } = require('mongodb');

// ── CONFIG ───────────────────────────────────────────────────────────────────
const MONGO_URI  = process.env.MONGO_URI  || 'mongodb://localhost:27017';
const DB_NAME    = process.env.DB_NAME    || 'mahendra_bus_pass';
const PORT       = Number(process.env.PORT || 3000);
const BASE_URL   = process.env.BASE_URL   || `http://localhost:${PORT}`;
const STATIC_DIR = process.env.STATIC_DIR || path.join(__dirname);

// ── UTILITIES ─────────────────────────────────────────────────────────────────
function _trim(s)    { return String(s == null ? '' : s).replace(/^\s+|\s+$/g, ''); }
function _safeStr(v) { return v == null ? '' : String(v); }
function _today()    { return new Date().toISOString().slice(0, 10); }
function _tsNow() {
  const d = new Date();
  return String(d.getHours()).padStart(2,'0') + String(d.getMinutes()).padStart(2,'0') + String(d.getSeconds()).padStart(2,'0');
}
function _tsLong() {
  const d = new Date();
  return `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}_${_tsNow()}`;
}
function _safeName(str, max) {
  return _trim(str || 'file').replace(/[^\w \-\.]/g,'').replace(/\s+/g,'_').substring(0, max||60);
}
function _decodeB64(raw) {
  if (!raw) return null;
  if (raw.indexOf(',') !== -1) raw = raw.split(',').pop();
  raw = _trim(raw);
  if (!raw || raw.length < 50) return null;
  try { return Buffer.from(raw, 'base64'); } catch (e) { return null; }
}

// ── MONGODB ───────────────────────────────────────────────────────────────────
let db, bucket;
let dbConnected = false;

async function connectDB() {
  const client = new MongoClient(MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  db           = client.db(DB_NAME);
  bucket       = new GridFSBucket(db, { bucketName: 'photos' });
  dbConnected  = true;
  console.log(`✅ MongoDB → ${MONGO_URI}/${DB_NAME}`);
}

// ── GRIDFS PHOTO HELPERS ──────────────────────────────────────────────────────
function _savePhoto(buffer, mimeType, fileName, meta) {
  return new Promise((resolve, reject) => {
    const stream = bucket.openUploadStream(fileName, { contentType: mimeType, metadata: meta || {} });
    stream.end(buffer);
    stream.on('finish', () => resolve(stream.id));
    stream.on('error',  reject);
  });
}
const _photoUrl  = id   => `${BASE_URL}/photos/${id}`;
const _photoIdFromLink = link => { const m = String(link||'').match(/\/photos\/([a-f0-9]{24})/); return m ? m[1] : null; };

// ── EXPRESS ───────────────────────────────────────────────────────────────────
const app = express();

// ── CORS middleware ───────────────────────────────────────────────────────────
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin',  '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  next();
});

// ── JSON body parser (50 MB for base64 photos) ───────────────────────────────
app.use(express.json({ limit: '50mb' }));

// ── AUTO-CONFIG HTML INJECTION ────────────────────────────────────────────────
// Injects a small <script> into every HTML page that automatically sets
// localStorage('bus_sheet_url') to this server's base URL.
// This means the frontend works immediately without manual URL setup.
app.use((req, res, next) => {
  // Only intercept .html requests (not API routes)
  // Skip if query params present → it's an API call (e.g. /?action=ping)
  if (Object.keys(req.query).length > 0) return next();
  if (!req.path.endsWith('.html') && req.path !== '/') return next();

  const fileName  = req.path === '/' ? 'admin.html' : req.path.replace(/^\//, '');
  const filePath  = path.join(STATIC_DIR, fileName);

  if (!fs.existsSync(filePath)) return next();

  let html = fs.readFileSync(filePath, 'utf8');

  // Inject server config script before </head>
  const configScript = `
<script>
/* ── MBP Server Auto-Config (injected by server.js) ── */
(function(){
  var serverUrl = '${BASE_URL}';
  // Always update bus_sheet_url to point at THIS server
  localStorage.setItem('bus_sheet_url', serverUrl);
  // Expose as global for pages that check before BUS_HELPERS loads
  window.MBP_SERVER_URL = serverUrl;
})();
</script>`;

  html = html.replace('</head>', configScript + '\n</head>');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(html);
});

// ── SERVE PHOTOS FROM GRIDFS ──────────────────────────────────────────────────
app.get('/photos/:id', async (req, res) => {
  try {
    const oid  = new ObjectId(req.params.id);
    const file = await db.collection('photos.files').findOne({ _id: oid });
    if (!file) return res.status(404).json({ error: 'Photo not found' });
    res.set('Content-Type', file.contentType || 'image/jpeg');
    res.set('Cache-Control', 'public, max-age=86400');
    bucket.openDownloadStream(oid).pipe(res);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ── HEALTH / STATUS ───────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    status    : 'ok',
    server    : 'Mahendra Bus Pass Node.js v2.0',
    db        : dbConnected ? 'connected' : 'disconnected',
    dbName    : DB_NAME,
    uptime    : Math.round(process.uptime()) + 's',
    time      : new Date().toLocaleString(),
    date      : _today(),
    memory    : Math.round(process.memoryUsage().heapUsed / 1024 / 1024) + ' MB',
  });
});


// ── PULL ALL DATA → sends everything from MongoDB to frontend ─────────────────
// Frontend calls: GET /api/pull-all
// Returns: { students, buses, fees, boarding, incharges, ... }
app.get('/api/pull-all', async (req, res) => {
  try {
    const [students, busDocs, fees, boarding, incharges, nopass, absent] = await Promise.all([
      db.collection('students').find({}, { projection:{ _id:0 } }).toArray(),
      db.collection('buses').find({}, { projection:{ _id:0 } }).toArray(),
      db.collection('fees').find({}, { projection:{ _id:0 } }).toArray(),
      db.collection('boarding').find({}, { projection:{ _id:0 } }).toArray(),
      db.collection('incharges').find({}, { projection:{ _id:0 } }).toArray(),
      db.collection('without_pass').find({}, { projection:{ _id:0 } }).toArray(),
      db.collection('absent_today').find({}, { projection:{ _id:0 } }).toArray(),
    ]);
    const buses = busDocs.map(d => d.busNo).filter(Boolean);
    res.json({
      status   : 'ok',
      students : students,
      buses    : buses,
      fees     : fees,
      boarding : boarding,
      incharges: incharges,
      nopass   : nopass,
      absent   : absent,
      counts   : {
        students : students.length,
        buses    : buses.length,
        fees     : fees.length,
        boarding : boarding.length,
        incharges: incharges.length,
      }
    });
  } catch(err) {
    res.status(500).json({ status:'error', message: err.message });
  }
});

// ── PUSH ALL DATA → receive everything from frontend localStorage ──────────────
// Frontend calls: POST /api/push-all
// Body: { students, buses, fees, incharges, boarding, nopass, absent }
app.post('/api/push-all', async (req, res) => {
  const body = req.body || {};
  const now  = new Date().toLocaleString();
  const results = {};

  try {
    // Students
    if (Array.isArray(body.students) && body.students.length) {
      const SKIP = { photo:1, photobase64:1, base64:1, image:1, img:1 };
      const docs = body.students.map(s => {
        const doc = { syncedAt: now };
        for (const k of Object.keys(s)) { if (!SKIP[k.toLowerCase()]) doc[k] = String(s[k]||''); }
        return doc;
      });
      await db.collection('students').deleteMany({});
      await db.collection('students').insertMany(docs);
      results.students = docs.length;
    }

    // Buses
    if (Array.isArray(body.buses) && body.buses.length) {
      await db.collection('buses').deleteMany({});
      await db.collection('buses').insertMany(body.buses.map(b => ({ busNo: String(b||'').trim() })));
      results.buses = body.buses.length;
    }

    // Fees
    if (Array.isArray(body.fees) && body.fees.length) {
      await db.collection('fees').deleteMany({});
      await db.collection('fees').insertMany(body.fees.map(f => ({ ...f, syncedAt: now })));
      results.fees = body.fees.length;
    }

    // Incharges
    if (Array.isArray(body.incharges) && body.incharges.length) {
      const SKIP_IC = { photo:1 };
      await db.collection('incharges').deleteMany({});
      await db.collection('incharges').insertMany(body.incharges.map(ic => {
        const doc = { syncedAt: now };
        for (const k of Object.keys(ic)) { if (!SKIP_IC[k.toLowerCase()]) doc[k] = ic[k]; }
        return doc;
      }));
      results.incharges = body.incharges.length;
    }

    // Boarding (today)
    if (Array.isArray(body.boarding) && body.boarding.length) {
      const today = new Date().toISOString().slice(0,10);
      await db.collection('boarding').deleteMany({ date: today });
      await db.collection('boarding').insertMany(body.boarding.map(r => ({ ...r, syncedAt: now })));
      results.boarding = body.boarding.length;
    }

    res.json({ status:'ok', saved: results });
  } catch(err) {
    res.status(500).json({ status:'error', message: err.message });
  }
});

// ── DB STATS → how many records in each collection ───────────────────────────
app.get('/api/stats', async (req, res) => {
  try {
    const [students, buses, fees, boarding, incharges, nopass, photos] = await Promise.all([
      db.collection('students').countDocuments(),
      db.collection('buses').countDocuments(),
      db.collection('fees').countDocuments(),
      db.collection('boarding').countDocuments(),
      db.collection('incharges').countDocuments(),
      db.collection('without_pass').countDocuments(),
      db.collection('photos.files').countDocuments(),
    ]);
    res.json({
      status: 'ok',
      collections: { students, buses, fees, boarding, incharges, nopass, photos }
    });
  } catch(err) {
    res.status(500).json({ status:'error', message: err.message });
  }
});

// ── GET ROUTE → replaces GAS doGet() ─────────────────────────────────────────
app.get('/', async (req, res) => {
  const p      = req.query || {};
  const action = _trim(p.action);
  const date   = _trim(p.date)   || _today();
  const bus    = _trim(p.bus)    || '';
  const gender = _trim(p.gender) || '';
  const cb     = _trim(p.callback);

  let result;
  try {
    switch (action) {

      case 'ping':
        result = {
          status  : 'ok',
          message : 'Node.js server connected',
          version : '2.0',
          time    : new Date().toLocaleTimeString(),
          date    : _today(),
          db      : dbConnected ? 'MongoDB connected' : 'DB offline',
        };
        break;

      case 'driveInfo':
      case 'getDriveInfo':
        result = { status:'ok', storage:'MongoDB GridFS', db:DB_NAME, version:'2.0' };
        break;

      case 'getStudents':
        result = await getStudentsFromDB();
        break;

      case 'getBusList':
        result = await getBusListFromDB();
        break;

      case 'getBoardingSummary':
        result = await getBoardingSummary(date);
        break;

      case 'getFees':
        result = await getFeesFromDB();
        break;

      case 'getStudentPhotoFolderUrl':
        result = { status:'ok', message:'Photos in MongoDB GridFS', gender, url:BASE_URL+'/photos' };
        break;

      case 'getLicenceFolderUrl':
        result = { status:'ok', message:'Licences in MongoDB GridFS', bus, url:BASE_URL+'/photos' };
        break;

      case 'getTodayFolder':
      case 'getSubFolderUrl':
        result = { status:'ok', message:'Folder structure stored in MongoDB', date, url:BASE_URL };
        break;

      default:
        result = { status:'error', message:'Unknown GET action: ' + action };
    }
  } catch (err) {
    result = { status:'error', message: err.message };
  }

  // JSONP support (mirrors original GAS doGet)
  if (cb) {
    res.set('Content-Type', 'application/javascript');
    return res.send(`${cb}(${JSON.stringify(result)})`);
  }
  res.json(result);
});

// ── POST ROUTE → replaces GAS doPost() ───────────────────────────────────────
app.post('/', async (req, res) => {
  const body   = req.body || {};
  const action = _trim(body.action);
  let result;

  try {
    switch (action) {
      case 'writeBoarding':          result = await writeBoarding(body);          break;
      case 'writeNoPass':            result = await writeNoPass(body);            break;
      case 'syncWithoutPass':        result = await syncWithoutPass(body);        break;
      case 'syncAbsent':             result = await syncAbsent(body);             break;
      case 'saveDailyPhoto':         result = await saveDailyPhoto(body);         break;
      case 'saveStudentPhoto':       result = await saveStudentPhoto(body);       break;
      case 'saveLicencePhoto':       result = await saveLicencePhoto(body);       break;
      case 'saveTempPhoto':          result = await saveTempPhoto(body);          break;
      case 'createDailyFolders':     result = await createDailyFolders(body);     break;
      case 'saveBusList':            result = await saveBusList(body);            break;
      case 'syncStudents':
      case 'writePasses':            result = await syncStudents(body);           break;
      case 'updateStudentDriveLink': result = await updateStudentDriveLink(body); break;
      case 'saveInchargeSetup':      result = await saveInchargeSetup(body);      break;
      case 'deletePhoto':            result = await deletePhoto(body);            break;
      case 'syncFees':               result = await syncFees(body);               break;
      default:
        result = { status:'error', message:'Unknown action: ' + action };
    }
  } catch (err) {
    result = { status:'error', message: err.message };
  }

  res.json(result);
});

// ── STATIC FILE SERVER (CSS / JS / images) ───────────────────────────────────
// Must come AFTER the HTML injection middleware and API routes
app.use(express.static(STATIC_DIR, { index: 'admin.html' }));

// ════════════════════════════════════════════════════════════════════════════
// POST HANDLERS
// ════════════════════════════════════════════════════════════════════════════

async function writeBoarding(body) {
  const rows = body.rows || [];
  if (!rows.length) return { status:'ok', written:0 };
  const col     = db.collection('boarding');
  const dateStr = _trim(rows[0].date) || _today();
  const now     = new Date().toLocaleString();
  await col.deleteMany({ date: dateStr });
  const docs = rows.map(r => ({
    date:_safeStr(r.date), name:_safeStr(r.name), rollNo:_safeStr(r.rollNo),
    regNo:_safeStr(r.regNo), busNo:_safeStr(r.busNo), boardingAt:_safeStr(r.boardingAt),
    passType:_safeStr(r.passType||'Semester'), dept:_safeStr(r.dept), year:_safeStr(r.year),
    gender:_safeStr(r.gender), time:_safeStr(r.time), photoLink:_safeStr(r.photoLink), syncedAt:now
  }));
  await col.insertMany(docs);
  return { status:'ok', written:docs.length, date:dateStr };
}

async function writeNoPass(body) {
  const rows = body.rows || [];
  if (!rows.length) return { status:'ok', written:0 };
  const col     = db.collection('without_pass');
  const dateStr = _trim(rows[0].date) || _today();
  const now     = new Date().toLocaleString();
  const nameLowers = rows.map(r => _trim((r.name||'').toLowerCase()));
  await col.deleteMany({ date:dateStr, _nameLower:{ $in:nameLowers } });
  const docs = rows.map(r => ({
    date:_safeStr(r.date), name:_safeStr(r.name),
    _nameLower:_trim((r.name||'').toLowerCase()),
    rollNo:_safeStr(r.rollNo), regNo:_safeStr(r.regNo),
    busNo:_safeStr(r.busNo||r.bus), boardingAt:_safeStr(r.boardingAt),
    dept:_safeStr(r.dept), year:_safeStr(r.year), gender:_safeStr(r.gender),
    photoLink:_safeStr(r.photoLink), time:_safeStr(r.time), syncedAt:now
  }));
  await col.insertMany(docs);
  return { status:'ok', written:docs.length };
}

async function syncWithoutPass(body) {
  const dateStr = _trim(body.date) || _today();
  const entries = body.noPassList  || [];
  const col     = db.collection('without_pass');
  const now     = new Date().toLocaleString();
  await col.deleteMany({ date:dateStr });
  if (entries.length) {
    const docs = entries.map(n => ({
      date:dateStr, name:_safeStr(n.name), _nameLower:_trim((n.name||'').toLowerCase()),
      rollNo:_safeStr(n.rollNo), regNo:_safeStr(n.regNo), busNo:_safeStr(n.busNo||n.bus),
      boardingAt:_safeStr(n.boardingAt), dept:_safeStr(n.dept), year:_safeStr(n.year),
      gender:_safeStr(n.gender), photoLink:_safeStr(n.photoLink), time:_safeStr(n.time), syncedAt:now
    }));
    await col.insertMany(docs);
  }
  return { status:'ok', synced:entries.length, date:dateStr };
}

async function syncAbsent(body) {
  const dateStr = _trim(body.date) || _today();
  const entries = body.absentList  || [];
  const col     = db.collection('absent_today');
  const now     = new Date().toLocaleString();
  await col.deleteMany({ date:dateStr });
  if (entries.length) {
    const docs = entries.map(s => ({
      date:dateStr, name:_safeStr(s.name), rollNo:_safeStr(s.rollNo),
      regNo:_safeStr(s.regNo), busNo:_safeStr(s.busNo), dept:_safeStr(s.dept),
      year:_safeStr(s.year), gender:_safeStr(s.gender), syncedAt:now
    }));
    await col.insertMany(docs);
  }
  return { status:'ok', synced:entries.length, date:dateStr };
}

async function syncStudents(body) {
  const students = body.students || body.passes || [];
  if (!students.length) return { status:'ok', count:0, message:'No students to sync' };
  const SKIP = { photo:1, photobase64:1, base64:1, image:1, img:1 };
  const col  = db.collection('students');
  const now  = new Date().toLocaleString();
  const docs = students.map(s => {
    const doc = { syncedAt:now };
    for (const k of Object.keys(s)) { if (!SKIP[k.toLowerCase()]) doc[k] = _safeStr(s[k]); }
    return doc;
  });
  await col.deleteMany({});
  if (docs.length) await col.insertMany(docs);
  return { status:'ok', count:docs.length, message:`${docs.length} students synced` };
}

async function updateStudentDriveLink(body) {
  const updates = body.updates || [];
  if (!updates.length) return { status:'ok', updated:0 };
  const col = db.collection('students');
  let updated = 0;
  for (const upd of updates) {
    const roll = _trim(upd.rollNo||'');
    const name = _trim((upd.name||'').toLowerCase());
    const link = _safeStr(upd.driveLink);
    let filter;
    if (roll)      filter = { rollNo: roll };
    else if (name) filter = { $expr: { $eq: [{ $toLower: '$name' }, name] } };
    else continue;
    const r = await col.updateOne(filter, { $set:{ photoDriveLink:link } });
    if (r.modifiedCount) updated++;
  }
  return { status:'ok', updated };
}

async function syncFees(body) {
  const fees = body.fees || [];
  if (!fees.length) return { status:'ok', count:0 };
  const col = db.collection('fees');
  const now = new Date().toLocaleString();
  await col.deleteMany({});
  const docs = fees.map(f => ({
    boardingAt:_safeStr(f.boardingAt||f.point||f.boardingPoint),
    busNo:_safeStr(f.busNo||f.bus), passType:_safeStr(f.passType),
    amount:_safeStr(f.amount), period:_safeStr(f.period), updatedAt:now
  }));
  await col.insertMany(docs);
  return { status:'ok', count:docs.length };
}

async function saveBusList(body) {
  const buses = body.buses || [];
  const col   = db.collection('buses');
  await col.deleteMany({});
  if (buses.length) await col.insertMany(buses.map(b => ({ busNo:_trim(b) })));
  return { status:'ok', saved:buses.length };
}

async function saveInchargeSetup(body) {
  const incharges = body.incharges || [];
  const col       = db.collection('incharges');
  await col.deleteMany({});
  if (incharges.length) {
    const docs = incharges.map(ic => ({
      userId:_safeStr(ic.userId), name:_safeStr(ic.name), bus:_safeStr(ic.bus),
      gender:_safeStr(ic.gender), password:_safeStr(ic.password),
      active: ic.active !== false, createdAt:_safeStr(ic.createdAt)||_today()
    }));
    await col.insertMany(docs);
  }
  return { status:'ok', saved:incharges.length, message:`${incharges.length} incharges saved` };
}

async function createDailyFolders(body) {
  const date = _trim(body.date) || _today();
  const cfg  = body.folderConfig || {};
  const bus  = _trim(body.bus)  || '';
  await db.collection('daily_folder_config').updateOne(
    { date },
    { $set:{ date, busFilter:bus, config:cfg, savedAt:new Date() } },
    { upsert:true }
  );
  return { status:'ok', date, message:`Daily config saved for ${date} (MongoDB — no physical folders needed)` };
}

// ── PHOTO HANDLERS ────────────────────────────────────────────────────────────

async function saveDailyPhoto(body) {
  const date     = _trim(body.date)     || _today();
  const folder   = _trim(body.folder)   || 'Unknown';
  const name     = _trim(body.name)     || 'photo';
  const rollNo   = _trim(body.rollNo)   || '';
  const mimeType = _trim(body.mimeType) || 'image/jpeg';
  const ext      = mimeType.includes('png') ? 'png' : 'jpg';
  const buf      = _decodeB64(body.base64Data || '');
  if (!buf) return { status:'error', message:'No valid photo data' };
  const prefix   = rollNo ? _safeName(rollNo,20)+'_' : '';
  const fileName = prefix + _safeName(name,40) + '_' + _tsNow() + '.' + ext;
  const id       = await _savePhoto(buf, mimeType, fileName, { type:'daily', date, folder, name, rollNo });
  return { status:'ok', link:_photoUrl(id), name:fileName, folder, date };
}

async function saveStudentPhoto(body) {
  const name     = _trim(body.name)     || 'student';
  const rollNo   = _trim(body.rollNo)   || '';
  const regNo    = _trim(body.regNo)    || '';
  const gender   = _trim(body.gender)   || '';
  const mimeType = _trim(body.mimeType) || 'image/jpeg';
  const ext      = mimeType.includes('png') ? 'png' : 'jpg';
  const buf      = _decodeB64(body.base64Data || '');
  if (!buf) return { status:'error', message:'No valid student photo data' };
  const gKey     = (gender==='Male'||gender==='Boys') ? 'Boys' : (gender==='Female'||gender==='Girls') ? 'Girls' : 'Others';
  const prefix   = rollNo ? _safeName(rollNo,20)+'_' : '';
  const fileName = prefix + _safeName(name,40) + '.' + ext;
  const id       = await _savePhoto(buf, mimeType, fileName, { type:'student_photo', gender:gKey, name, rollNo, regNo });
  const link     = _photoUrl(id);
  await db.collection('student_photos_log').insertOne({
    date:_today(), name, rollNo, regNo, gender, photoLink:link,
    driveFolder:`Student_Photos/${gKey}`, createdAt:new Date()
  });
  return { status:'ok', link, name:fileName, folder:gKey };
}

async function saveLicencePhoto(body) {
  const busNo    = _trim(body.busNo)      || 'Unknown_Bus';
  const drvName  = _trim(body.driverName) || 'Driver';
  const plateNo  = _trim(body.plateNo)    || '';
  const licNo    = _trim(body.license)    || '';
  const mimeType = _trim(body.mimeType)   || 'image/jpeg';
  const ext      = mimeType.includes('png') ? 'png' : 'jpg';
  const buf      = _decodeB64(body.base64Data || '');
  if (!buf) return { status:'error', message:'No valid licence photo data' };
  const fileName = _safeName(busNo,20) + '_' + _safeName(drvName,20) + '_' + _tsLong() + '.' + ext;
  const id       = await _savePhoto(buf, mimeType, fileName, { type:'licence', busNo, driverName:drvName, plateNo, licNo });
  const link     = _photoUrl(id);
  await db.collection('driver_licences_log').insertOne({
    date:_today(), busNo, driverName:drvName, plateNo, licenceNo:licNo,
    photoLink:link, driveFolder:`Bus_Licences/${busNo}`, createdAt:new Date()
  });
  return { status:'ok', link, name:fileName, folder:`Bus_Licences/${busNo}` };
}

async function saveTempPhoto(body) {
  const date     = _trim(body.date)     || _today();
  const busNo    = _trim(body.busNo)    || 'Unknown';
  const gender   = _trim(body.gender)   || '';
  const passMode = _trim(body.passMode) || 'with';
  const name     = _trim(body.name)     || 'student';
  const rollNo   = _trim(body.rollNo)   || '';
  const mimeType = _trim(body.mimeType) || 'image/jpeg';
  const ext      = mimeType.includes('png') ? 'png' : 'jpg';
  const buf      = _decodeB64(body.base64Data || '');
  if (!buf) return { status:'error', message:'No valid temp photo data' };
  const isBoys   = (gender==='Male'||gender==='Boys');
  const isGirls  = (gender==='Female'||gender==='Girls');
  const gKey     = isBoys ? 'Boys' : (isGirls ? 'Girls' : '');
  const passKey  = passMode==='with' ? 'With_Pass' : 'Without_Pass';
  const prefix   = rollNo ? _safeName(rollNo,20)+'_' : '';
  const fileName = prefix + _safeName(name,40) + '_' + _tsNow() + '.' + ext;
  const folder   = [date,'Temp_Incharge',busNo,gKey,passKey].filter(Boolean).join('/');
  const id       = await _savePhoto(buf, mimeType, fileName, { type:'temp_incharge', date, busNo, gender:gKey, passKey, name, rollNo });
  return { status:'ok', link:_photoUrl(id), name:fileName, folder };
}

async function deletePhoto(body) {
  const link = _trim(body.photoLink||'');
  if (!link) return { status:'error', message:'No photoLink provided' };
  const id = _photoIdFromLink(link);
  if (!id) return { status:'error', message:'Could not extract file ID from link' };
  try { await bucket.delete(new ObjectId(id)); return { status:'ok', message:'Photo deleted from MongoDB' }; }
  catch (err) { return { status:'error', message:'deletePhoto: '+err.message }; }
}

// ── GET HANDLERS ──────────────────────────────────────────────────────────────

async function getStudentsFromDB() {
  const docs = await db.collection('students').find({}, { projection:{ _id:0, syncedAt:0 } }).toArray();
  return { status:'ok', students:docs, count:docs.length };
}

async function getBusListFromDB() {
  const docs  = await db.collection('buses').find({}, { projection:{ _id:0 } }).toArray();
  const buses = docs.map(d => d.busNo).filter(Boolean);
  return { status:'ok', buses, count:buses.length };
}

async function getBoardingSummary(date) {
  const rows  = await db.collection('boarding').find({ date }).toArray();
  const byBus = {};
  for (const r of rows) { const b = r.busNo||'Unknown'; byBus[b] = (byBus[b]||0)+1; }
  return { status:'ok', date, total:rows.length, byBus };
}

async function getFeesFromDB() {
  const docs = await db.collection('fees').find({}, { projection:{ _id:0 } }).toArray();
  return { status:'ok', fees:docs, count:docs.length };
}

// ── START ─────────────────────────────────────────────────────────────────────
connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log('');
      console.log('🚌 ═══════════════════════════════════════════════');
      console.log(`   MAHENDRA BUS PASS  →  ${BASE_URL}`);
      console.log('   ═══════════════════════════════════════════════');
      console.log(`   📂 Serving files from: ${STATIC_DIR}`);
      console.log(`   🗄️  MongoDB: ${MONGO_URI}/${DB_NAME}`);
      console.log('');
      console.log('   📄 Open pages:');
      console.log(`      ${BASE_URL}/admin.html`);
      console.log(`      ${BASE_URL}/dashboard.html`);
      console.log(`      ${BASE_URL}/students.html`);
      console.log(`      ${BASE_URL}/buses.html`);
      console.log(`      ${BASE_URL}/fee-bill.html`);
      console.log(`      ${BASE_URL}/incharge.html`);
      console.log(`      ${BASE_URL}/pass-checker.html`);
      console.log('');
      console.log('   🔌 API: GET /?action=ping  |  POST / {action:...}');
      console.log('   💊 Health: GET /api/health');
      console.log('   🖼️  Photos: GET /photos/:id');
      console.log('═══════════════════════════════════════════════════');
    });
  })
  .catch(err => {
    console.error('❌ MongoDB connection failed:', err.message);
    console.error('   Make sure MongoDB is running: mongod --dbpath /data/db');
    process.exit(1);
  });
