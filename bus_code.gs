// ═══════════════════════════════════════════════════════════════════════
// Mahendra Bus Pass System — Google Apps Script v5.0
// Compatible with V8 runtime (Apps Script default)
// Deploy: Execute as Me | Anyone can access
// ═══════════════════════════════════════════════════════════════════════

// ── SHEET / FOLDER NAME CONSTANTS ──────────────────────────────────────
var ROOT_FOLDER_NAME     = 'Mahendra_Bus_Pass';

var SHEET_BOARDING       = 'Boarding';
var SHEET_WITHOUT_PASS   = 'Without_Pass';
var SHEET_BUSES          = 'Buses';
var SHEET_STUDENTS       = 'Students';
var SHEET_INCHARGES      = 'Incharges';
var SHEET_FEES           = 'Fees';
var SHEET_PHOTO_LOG      = 'Student_Photos_Log';
var SHEET_LICENCE_LOG    = 'Driver_Licences_Log';
var SHEET_ABSENT         = 'Absent_Today';

var FOLDER_STUDENT_PHOTOS = 'Student_Photos';
var FOLDER_BUS_LICENCES   = 'Bus_Licences';
var FOLDER_TEMP_INCHARGE  = 'Temp_Incharge';

// Header style colours
var HDR_BG    = '#1a1f38';
var HDR_COLOR = '#a78bfa';

// ════════════════════════════════════════════════════════════════════════
// SAFE UTILITY HELPERS
// ════════════════════════════════════════════════════════════════════════

function _trim(s) {
  return String(s == null ? '' : s).replace(/^\s+|\s+$/g, '');
}

function _isArray(v) {
  return Object.prototype.toString.call(v) === '[object Array]';
}

function _keys(obj) {
  var r = [];
  for (var k in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, k)) r.push(k);
  }
  return r;
}

function _safeStr(v) {
  return (v === null || v === undefined) ? '' : String(v);
}

// ════════════════════════════════════════════════════════════════════════
// DATE / TIME
// ════════════════════════════════════════════════════════════════════════

function _today() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

function _tsNow() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'HHmmss');
}

function _tsLong() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd_HHmmss');
}

function _nowLocale() {
  return new Date().toLocaleString();
}

// ════════════════════════════════════════════════════════════════════════
// JSON / JSONP RESPONSE
// ════════════════════════════════════════════════════════════════════════

function _json(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function _jsonp(obj, cb) {
  return ContentService
    .createTextOutput(cb + '(' + JSON.stringify(obj) + ')')
    .setMimeType(ContentService.MimeType.JAVASCRIPT);
}

// ════════════════════════════════════════════════════════════════════════
// DRIVE HELPERS
// ════════════════════════════════════════════════════════════════════════

function _rootFolder() {
  var iter = DriveApp.getFoldersByName(ROOT_FOLDER_NAME);
  return iter.hasNext() ? iter.next() : DriveApp.createFolder(ROOT_FOLDER_NAME);
}

function _getOrMkDir(parent, name) {
  var iter = parent.getFoldersByName(name);
  return iter.hasNext() ? iter.next() : parent.createFolder(name);
}

function _publish(file) {
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return file.getUrl();
}

function _safeName(str, max) {
  return _trim(str || 'file')
    .replace(/[^\w \-\.]/g, '')
    .replace(/\s+/g, '_')
    .substring(0, max || 60);
}

function _decodeB64(raw) {
  if (!raw) return null;
  if (raw.indexOf(',') !== -1) raw = raw.split(',').pop();
  raw = _trim(raw);
  if (!raw || raw.length < 50) return null;
  try { return Utilities.base64Decode(raw); } catch (e) { return null; }
}

// Navigate or create nested folder path under parent
// e.g. _mkPath(dateFolder, 'Bus01/Boys/With_Pass')
function _mkPath(parent, path) {
  var parts = path.split('/');
  var cur = parent;
  for (var i = 0; i < parts.length; i++) {
    var p = _trim(parts[i]);
    if (p) cur = _getOrMkDir(cur, p);
  }
  return cur;
}

// ════════════════════════════════════════════════════════════════════════
// SPREADSHEET HELPERS
// ════════════════════════════════════════════════════════════════════════

function _getOrMkSS() {
  var root  = _rootFolder();
  var files = root.getFilesByName('BusPassData');
  if (files.hasNext()) return SpreadsheetApp.open(files.next());
  var ss = SpreadsheetApp.create('BusPassData');
  DriveApp.getFileById(ss.getId()).moveTo(root);
  return ss;
}

function _getOrMkSheet(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    _writeHeader(sheet, headers);
  }
  return sheet;
}

function _writeHeader(sheet, headers) {
  var rng = sheet.getRange(1, 1, 1, headers.length);
  rng.setValues([headers]);
  rng.setFontWeight('bold').setBackground(HDR_BG).setFontColor(HDR_COLOR);
  sheet.setFrozenRows(1);
}

function _autoResize(sheet, colCount) {
  for (var c = 1; c <= colCount; c++) {
    try { sheet.autoResizeColumn(c); } catch (e) {}
  }
}

// Delete all rows where column 1 matches dateStr (scans bottom-up)
function _clearDateRows(sheet, dateStr) {
  var data  = sheet.getDataRange().getValues();
  var toDel = [];
  for (var i = data.length - 1; i >= 1; i--) {
    if (String(data[i][0]) === dateStr) toDel.push(i + 1);
  }
  for (var d = 0; d < toDel.length; d++) sheet.deleteRow(toDel[d]);
}

// ════════════════════════════════════════════════════════════════════════
// ENTRY POINTS
// ════════════════════════════════════════════════════════════════════════

function doPost(e) {
  var lock = null, locked = false;
  try {
    lock   = LockService.getScriptLock();
    locked = lock.tryLock(25000);
  } catch (x) {}

  try {
    if (!e || !e.postData || !e.postData.contents) {
      return _json({ status: 'error', message: 'No request body' });
    }
    var body   = JSON.parse(e.postData.contents);
    var action = _trim(body.action);
    var result;

    switch (action) {
      case 'writeBoarding':          result = writeBoarding(body);          break;
      case 'writeNoPass':            result = writeNoPass(body);            break;
      case 'syncWithoutPass':        result = syncWithoutPass(body);        break;
      case 'syncAbsent':             result = syncAbsent(body);             break;
      case 'saveDailyPhoto':         result = saveDailyPhoto(body);         break;
      case 'saveStudentPhoto':       result = saveStudentPhoto(body);       break;
      case 'saveLicencePhoto':       result = saveLicencePhoto(body);       break;
      case 'saveTempPhoto':          result = saveTempPhoto(body);          break;
      case 'createDailyFolders':     result = createDailyFolders(body);    break;
      case 'saveBusList':            result = saveBusList(body);            break;
      case 'syncStudents':
      case 'writePasses':            result = syncStudents(body);           break;
      case 'updateStudentDriveLink': result = updateStudentDriveLink(body); break;
      case 'saveInchargeSetup':      result = saveInchargeSetup(body);      break;
      case 'deletePhoto':            result = deletePhoto(body);            break;
      case 'syncFees':               result = syncFees(body);               break;
      default:
        result = { status: 'error', message: 'Unknown action: ' + action };
    }
    return _json(result);

  } catch (err) {
    return _json({ status: 'error', message: err.message });
  } finally {
    try { if (locked && lock) lock.releaseLock(); } catch (x) {}
  }
}

function doGet(e) {
  try {
    var p      = e.parameter || {};
    var action = _trim(p.action);
    var date   = _trim(p.date)   || _today();
    var folder = _trim(p.folder) || '';
    var bus    = _trim(p.bus)    || '';
    var gender = _trim(p.gender) || '';
    var cb     = _trim(p.callback);
    var result;

    switch (action) {
      case 'ping':
        result = { status: 'ok', message: 'Connected', version: '5.0',
                   time: new Date().toLocaleTimeString(), date: _today() };
        break;
      case 'driveInfo':
      case 'getDriveInfo':
        result = getDriveInfo();
        break;
      case 'getSubFolderUrl':
        result = getSubFolderUrl(date, folder);
        break;
      case 'getTodayFolder':
        result = getTodayFolderUrl(date);
        break;
      case 'getStudents':
        result = getStudentsFromSheet();
        break;
      case 'getBusList':
        result = getBusListFromSheet();
        break;
      case 'getLicenceFolderUrl':
        result = getLicenceFolderUrl(bus);
        break;
      case 'getStudentPhotoFolderUrl':
        result = getStudentPhotoFolderUrl(gender);
        break;
      case 'getBoardingSummary':
        result = getBoardingSummary(date);
        break;
      case 'getFees':
        result = getFeesFromSheet();
        break;
      default:
        result = { status: 'error', message: 'Unknown GET action: ' + action };
    }

    return cb ? _jsonp(result, cb) : _json(result);

  } catch (err) {
    var errRes = { status: 'error', message: err.message };
    var cb2 = (e && e.parameter && e.parameter.callback) ? e.parameter.callback : '';
    return cb2 ? _jsonp(errRes, cb2) : _json(errRes);
  }
}

// ════════════════════════════════════════════════════════════════════════
// POST HANDLERS
// ════════════════════════════════════════════════════════════════════════

// ── WRITE BOARDING ───────────────────────────────────────────────────────
function writeBoarding(body) {
  var rows = body.rows || [];
  if (!rows.length) return { status: 'ok', written: 0 };

  var ss    = _getOrMkSS();
  var sheet = _getOrMkSheet(ss, SHEET_BOARDING,
    ['Date','Name','Roll No','Reg No','Bus No','Boarding At',
     'Pass Type','Dept','Year','Gender','Time','Photo Link','Synced At']);

  var dateStr = _trim(rows[0].date) || _today();
  _clearDateRows(sheet, dateStr);

  var now = _nowLocale();
  var writeRows = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    writeRows.push([
      _safeStr(r.date),       _safeStr(r.name),
      _safeStr(r.rollNo),     _safeStr(r.regNo),
      _safeStr(r.busNo),      _safeStr(r.boardingAt),
      _safeStr(r.passType || 'Semester'),
      _safeStr(r.dept),       _safeStr(r.year),
      _safeStr(r.gender),     _safeStr(r.time),
      _safeStr(r.photoLink),  now
    ]);
  }
  if (writeRows.length) {
    sheet.getRange(sheet.getLastRow() + 1, 1, writeRows.length, writeRows[0].length)
      .setValues(writeRows);
  }
  return { status: 'ok', written: writeRows.length, date: dateStr };
}

// ── WRITE NO-PASS ────────────────────────────────────────────────────────
function writeNoPass(body) {
  var rows = body.rows || [];
  if (!rows.length) return { status: 'ok', written: 0 };

  var ss    = _getOrMkSS();
  var sheet = _getOrMkSheet(ss, SHEET_WITHOUT_PASS,
    ['Date','Name','Roll No','Reg No','Bus No','Boarding At',
     'Dept','Year','Gender','Photo Link','Time','Synced At']);

  var dateStr  = _trim(rows[0].date) || _today();
  var existing = sheet.getDataRange().getValues();
  var nameSet  = {};
  for (var ni = 0; ni < rows.length; ni++) {
    nameSet[_trim((rows[ni].name || '').toLowerCase())] = true;
  }
  // Remove only existing rows for same date + same name (upsert)
  var toDel = [];
  for (var ei = existing.length - 1; ei >= 1; ei--) {
    if (String(existing[ei][0]) === dateStr &&
        nameSet[_trim(String(existing[ei][1]).toLowerCase())]) {
      toDel.push(ei + 1);
    }
  }
  for (var di = 0; di < toDel.length; di++) sheet.deleteRow(toDel[di]);

  var now = _nowLocale();
  var writeRows = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    writeRows.push([
      _safeStr(r.date),           _safeStr(r.name),
      _safeStr(r.rollNo),         _safeStr(r.regNo),
      _safeStr(r.busNo || r.bus), _safeStr(r.boardingAt),
      _safeStr(r.dept),           _safeStr(r.year),
      _safeStr(r.gender),         _safeStr(r.photoLink),
      _safeStr(r.time),           now
    ]);
  }
  if (writeRows.length) {
    sheet.getRange(sheet.getLastRow() + 1, 1, writeRows.length, writeRows[0].length)
      .setValues(writeRows);
  }
  return { status: 'ok', written: writeRows.length };
}

// ── SYNC WITHOUT-PASS (full replace for date) ────────────────────────────
function syncWithoutPass(body) {
  var dateStr = _trim(body.date) || _today();
  var entries = body.noPassList  || [];

  var ss    = _getOrMkSS();
  var sheet = _getOrMkSheet(ss, SHEET_WITHOUT_PASS,
    ['Date','Name','Roll No','Reg No','Bus No','Boarding At',
     'Dept','Year','Gender','Photo Link','Time','Synced At']);

  _clearDateRows(sheet, dateStr);

  if (entries.length) {
    var now  = _nowLocale();
    var rows = [];
    for (var i = 0; i < entries.length; i++) {
      var n = entries[i];
      rows.push([
        dateStr,
        _safeStr(n.name),           _safeStr(n.rollNo),
        _safeStr(n.regNo),          _safeStr(n.busNo || n.bus),
        _safeStr(n.boardingAt),     _safeStr(n.dept),
        _safeStr(n.year),           _safeStr(n.gender),
        _safeStr(n.photoLink),      _safeStr(n.time),
        now
      ]);
    }
    sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
  }
  return { status: 'ok', synced: entries.length, date: dateStr };
}

// ── SYNC ABSENT ──────────────────────────────────────────────────────────
function syncAbsent(body) {
  var dateStr = _trim(body.date) || _today();
  var entries = body.absentList  || [];

  var ss    = _getOrMkSS();
  var sheet = _getOrMkSheet(ss, SHEET_ABSENT,
    ['Date','Name','Roll No','Reg No','Bus No','Dept','Year','Gender','Synced At']);

  _clearDateRows(sheet, dateStr);

  if (entries.length) {
    var now  = _nowLocale();
    var rows = [];
    for (var i = 0; i < entries.length; i++) {
      var s = entries[i];
      rows.push([
        dateStr,
        _safeStr(s.name),   _safeStr(s.rollNo),
        _safeStr(s.regNo),  _safeStr(s.busNo),
        _safeStr(s.dept),   _safeStr(s.year),
        _safeStr(s.gender), now
      ]);
    }
    sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
  }
  return { status: 'ok', synced: entries.length, date: dateStr };
}

// ── SYNC STUDENTS ────────────────────────────────────────────────────────
function syncStudents(body) {
  var students = body.students || body.passes || [];
  if (!students.length) return { status: 'ok', count: 0, message: 'No students to sync' };

  var ss = _getOrMkSS();

  // Skip raw photo/blob fields
  var SKIP = { photo:1, photobase64:1, base64:1, image:1, img:1 };
  var allKeys = _keys(students[0]);
  var keys    = allKeys.filter(function(k) { return !SKIP[k.toLowerCase()]; });

  var headers = keys.map(function(k) {
    return _trim(k.charAt(0).toUpperCase() + k.slice(1).replace(/([A-Z])/g, ' $1'));
  });
  headers.push('Synced At');

  var sheet = ss.getSheetByName(SHEET_STUDENTS);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_STUDENTS);
  } else {
    sheet.clearContents();
  }
  _writeHeader(sheet, headers);

  var now  = _nowLocale();
  var rows = students.map(function(s) {
    var row = keys.map(function(k) { return _safeStr(s[k]); });
    row.push(now);
    return row;
  });

  if (rows.length) {
    sheet.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
  }
  _autoResize(sheet, headers.length);
  return { status: 'ok', count: rows.length, message: rows.length + ' students synced' };
}

// ── UPDATE STUDENT DRIVE LINK ────────────────────────────────────────────
// Patches the 'Photo Drive Link' column in Students sheet after upload
// body.updates = [{rollNo, name, driveLink}]
function updateStudentDriveLink(body) {
  var updates = body.updates || [];
  if (!updates.length) return { status: 'ok', updated: 0 };

  var ss    = _getOrMkSS();
  var sheet = ss.getSheetByName(SHEET_STUDENTS);
  if (!sheet) return { status: 'ok', updated: 0, message: 'No Students sheet yet' };

  var data    = sheet.getDataRange().getValues();
  var headers = data[0].map(function(h) { return _trim(String(h)).toLowerCase(); });
  var rollCol = headers.indexOf('roll no');
  var nameCol = headers.indexOf('name');
  var linkCol = headers.indexOf('photo drive link');

  if (linkCol === -1) {
    linkCol = data[0].length;
    sheet.getRange(1, linkCol + 1).setValue('Photo Drive Link')
      .setFontWeight('bold').setBackground(HDR_BG).setFontColor(HDR_COLOR);
  }

  var updated = 0;
  for (var u = 0; u < updates.length; u++) {
    var upd = updates[u];
    for (var r = 1; r < data.length; r++) {
      var rowRoll = rollCol >= 0 ? _trim(String(data[r][rollCol])) : '';
      var rowName = nameCol >= 0 ? _trim(String(data[r][nameCol])) : '';
      if ((rowRoll && rowRoll === _trim(upd.rollNo)) ||
          (rowName && rowName.toLowerCase() === _trim((upd.name || '')).toLowerCase())) {
        sheet.getRange(r + 1, linkCol + 1).setValue(_safeStr(upd.driveLink));
        updated++;
        break;
      }
    }
  }
  return { status: 'ok', updated: updated };
}

// ── SYNC FEES ────────────────────────────────────────────────────────────
// body.fees = [{boardingAt, busNo, passType, amount, period}]
function syncFees(body) {
  var fees = body.fees || [];
  if (!fees.length) return { status: 'ok', count: 0 };

  var ss    = _getOrMkSS();
  var sheet = _getOrMkSheet(ss, SHEET_FEES,
    ['Boarding Point','Bus No','Pass Type','Amount','Period','Updated At']);

  sheet.clearContents();
  _writeHeader(sheet, ['Boarding Point','Bus No','Pass Type','Amount','Period','Updated At']);

  var now  = _nowLocale();
  var rows = fees.map(function(f) {
    return [
      _safeStr(f.boardingAt || f.point || f.boardingPoint),
      _safeStr(f.busNo || f.bus),
      _safeStr(f.passType),
      _safeStr(f.amount),
      _safeStr(f.period),
      now
    ];
  });
  if (rows.length) {
    sheet.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
  }
  _autoResize(sheet, 6);
  return { status: 'ok', count: rows.length };
}

// ── SAVE BUS LIST ────────────────────────────────────────────────────────
function saveBusList(body) {
  var buses = body.buses || [];
  var ss    = _getOrMkSS();

  var sheet = ss.getSheetByName(SHEET_BUSES);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_BUSES);
  } else {
    sheet.clearContents();
  }
  sheet.getRange(1, 1).setValue('Bus No')
    .setFontWeight('bold').setBackground(HDR_BG).setFontColor(HDR_COLOR);

  if (buses.length) {
    sheet.getRange(2, 1, buses.length, 1)
      .setValues(buses.map(function(b) { return [_trim(b)]; }));
  }
  return { status: 'ok', saved: buses.length };
}

// ── SAVE INCHARGE SETUP ──────────────────────────────────────────────────
function saveInchargeSetup(body) {
  var incharges = body.incharges || [];
  var ss        = _getOrMkSS();

  var sheet = ss.getSheetByName(SHEET_INCHARGES);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_INCHARGES);
  } else {
    sheet.clearContents();
  }

  var headers = ['User ID','Name','Bus No','Gender','Password','Active','Created At'];
  _writeHeader(sheet, headers);

  if (incharges.length) {
    var rows = incharges.map(function(ic) {
      return [
        _safeStr(ic.userId),   _safeStr(ic.name),
        _safeStr(ic.bus),      _safeStr(ic.gender),
        _safeStr(ic.password), (ic.active !== false) ? 'Yes' : 'No',
        _safeStr(ic.createdAt) || _today()
      ];
    });
    sheet.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
    _autoResize(sheet, headers.length);
  }
  return { status: 'ok', saved: incharges.length,
           message: incharges.length + ' incharges saved' };
}

// ── CREATE DAILY FOLDERS ─────────────────────────────────────────────────
// body.folderConfig = {
//   boys, girls, withPass, withoutPass,
//   customSubFolders: [],   ← extra sub-folders inside gender/pass level
//   customTopFolders: []    ← extra top-level folders inside date/
// }
function createDailyFolders(body) {
  var date      = _trim(body.date) || _today();
  var busFilter = _trim(body.bus)  || '';
  var cfg       = body.folderConfig || {};

  var useBoys        = (cfg.boys        !== false);
  var useGirls       = (cfg.girls       !== false);
  var useWithPass    = (cfg.withPass    !== false);
  var useWithoutPass = (cfg.withoutPass !== false);
  var customSubs     = _isArray(cfg.customSubFolders) ? cfg.customSubFolders : [];
  var customTops     = _isArray(cfg.customTopFolders) ? cfg.customTopFolders : [];

  var root       = _rootFolder();
  var dateFolder = _getOrMkDir(root, date);

  // Load bus list from Buses sheet
  var buses = _getBusesFromSheet();
  if (!buses.length) buses = ['Bus01', 'Bus02'];
  if (busFilter) buses = buses.filter(function(b) { return b === busFilter; });

  // Gender list
  var genders = [];
  if (useBoys)  genders.push('Boys');
  if (useGirls) genders.push('Girls');

  // Pass sub-folder list
  var passFolders = [];
  if (useWithPass)    passFolders.push('With_Pass');
  if (useWithoutPass) passFolders.push('Without_Pass');
  for (var si = 0; si < customSubs.length; si++) {
    var cs = _trim(customSubs[si]).replace(/\s+/g, '_');
    if (cs) passFolders.push(cs);
  }

  var created = 0;

  function _buildBusFolders(busParent) {
    if (genders.length === 0) {
      for (var p = 0; p < passFolders.length; p++) {
        _getOrMkDir(busParent, passFolders[p]); created++;
      }
    } else {
      for (var g = 0; g < genders.length; g++) {
        var gFol = _getOrMkDir(busParent, genders[g]);
        for (var pp = 0; pp < passFolders.length; pp++) {
          _getOrMkDir(gFol, passFolders[pp]); created++;
        }
      }
    }
  }

  // Main bus folders: <date>/<bus>/…
  for (var bi = 0; bi < buses.length; bi++) {
    var busKey = buses[bi].replace(/\s+/g, '_');
    _buildBusFolders(_getOrMkDir(dateFolder, busKey));
  }

  // Temp_Incharge: <date>/Temp_Incharge/<bus>/…
  var tempRoot = _getOrMkDir(dateFolder, FOLDER_TEMP_INCHARGE);
  for (var ti = 0; ti < buses.length; ti++) {
    _buildBusFolders(_getOrMkDir(tempRoot, buses[ti].replace(/\s+/g, '_')));
  }

  // Custom top-level folders directly under date/
  for (var ci = 0; ci < customTops.length; ci++) {
    var ct = _trim(customTops[ci]);
    if (ct) { _getOrMkDir(dateFolder, ct); created++; }
  }

  return {
    status  : 'ok',
    date    : date,
    buses   : buses.length,
    created : created,
    message : 'Folders ready for ' + buses.length + ' bus(es), ' + created + ' sub-folders total'
  };
}

// ── SAVE DAILY PHOTO (incharge boarding photo) ───────────────────────────
// folder = 'Bus01/Boys/With_Pass'  (relative to <date>/ in Drive)
function saveDailyPhoto(body) {
  try {
    var date     = _trim(body.date)     || _today();
    var folder   = _trim(body.folder)   || 'Unknown';
    var name     = _trim(body.name)     || 'photo';
    var rollNo   = _trim(body.rollNo)   || '';
    var mimeType = _trim(body.mimeType) || 'image/jpeg';
    var ext      = mimeType.indexOf('png') !== -1 ? 'png' : 'jpg';

    var decoded = _decodeB64(body.base64Data || '');
    if (!decoded) return { status: 'error', message: 'No valid photo data' };

    var dateFol  = _getOrMkDir(_rootFolder(), date);
    var subFol   = _mkPath(dateFol, folder);
    var prefix   = rollNo ? _safeName(rollNo, 20) + '_' : '';
    var fileName = prefix + _safeName(name, 40) + '_' + _tsNow() + '.' + ext;
    var url      = _publish(subFol.createFile(Utilities.newBlob(decoded, mimeType, fileName)));

    return { status: 'ok', link: url, name: fileName, folder: folder, date: date };
  } catch (err) {
    return { status: 'error', message: 'saveDailyPhoto: ' + err.message };
  }
}

// ── SAVE STUDENT PHOTO → Student_Photos/<gender>/ ───────────────────────
function saveStudentPhoto(body) {
  try {
    var name     = _trim(body.name)     || 'student';
    var rollNo   = _trim(body.rollNo)   || '';
    var regNo    = _trim(body.regNo)    || '';
    var gender   = _trim(body.gender)   || '';
    var mimeType = _trim(body.mimeType) || 'image/jpeg';
    var ext      = mimeType.indexOf('png') !== -1 ? 'png' : 'jpg';

    var decoded = _decodeB64(body.base64Data || '');
    if (!decoded) return { status: 'error', message: 'No valid student photo data' };

    var genderKey = (gender === 'Male'   || gender === 'Boys')   ? 'Boys'
                  : (gender === 'Female' || gender === 'Girls') ? 'Girls'
                  : 'Others';

    var root      = _rootFolder();
    var photosFol = _getOrMkDir(root, FOLDER_STUDENT_PHOTOS);
    var genderFol = _getOrMkDir(photosFol, genderKey);

    var prefix   = rollNo ? _safeName(rollNo, 20) + '_' : '';
    var fileName = prefix + _safeName(name, 40) + '.' + ext;
    var url      = _publish(genderFol.createFile(Utilities.newBlob(decoded, mimeType, fileName)));

    // Log entry
    var ss    = _getOrMkSS();
    var sheet = _getOrMkSheet(ss, SHEET_PHOTO_LOG,
      ['Date','Name','Roll No','Reg No','Gender','Photo Link','Drive Folder']);
    sheet.appendRow([_today(), name, rollNo, regNo, gender, url,
      FOLDER_STUDENT_PHOTOS + '/' + genderKey]);

    return { status: 'ok', link: url, name: fileName, folder: genderKey };
  } catch (err) {
    return { status: 'error', message: 'saveStudentPhoto: ' + err.message };
  }
}

// ── SAVE BUS LICENCE PHOTO → Bus_Licences/<BusNo>/ ──────────────────────
function saveLicencePhoto(body) {
  try {
    var busNo    = _trim(body.busNo)      || 'Unknown_Bus';
    var drvName  = _trim(body.driverName) || 'Driver';
    var plateNo  = _trim(body.plateNo)    || '';
    var licNo    = _trim(body.license)    || '';
    var mimeType = _trim(body.mimeType)   || 'image/jpeg';
    var ext      = mimeType.indexOf('png') !== -1 ? 'png' : 'jpg';

    var decoded = _decodeB64(body.base64Data || '');
    if (!decoded) return { status: 'error', message: 'No valid licence photo data' };

    var root     = _rootFolder();
    var licFol   = _getOrMkDir(root, FOLDER_BUS_LICENCES);
    var busFol   = _getOrMkDir(licFol, _safeName(busNo, 30));
    var fileName = _safeName(busNo, 20) + '_' + _safeName(drvName, 20) + '_' + _tsLong() + '.' + ext;
    var url      = _publish(busFol.createFile(Utilities.newBlob(decoded, mimeType, fileName)));

    var ss    = _getOrMkSS();
    var sheet = _getOrMkSheet(ss, SHEET_LICENCE_LOG,
      ['Date','Bus No','Driver Name','Plate No','Licence No','Photo Link','Drive Folder']);
    sheet.appendRow([_today(), busNo, drvName, plateNo, licNo, url,
      FOLDER_BUS_LICENCES + '/' + busNo]);

    return { status: 'ok', link: url, name: fileName,
             folder: FOLDER_BUS_LICENCES + '/' + busNo };
  } catch (err) {
    return { status: 'error', message: 'saveLicencePhoto: ' + err.message };
  }
}

// ── SAVE TEMP-BUS PHOTO → <date>/Temp_Incharge/<bus>/<gender>/<pass>/ ───
function saveTempPhoto(body) {
  try {
    var date     = _trim(body.date)     || _today();
    var busNo    = _trim(body.busNo)    || 'Unknown';
    var gender   = _trim(body.gender)   || '';
    var passMode = _trim(body.passMode) || 'with';
    var name     = _trim(body.name)     || 'student';
    var rollNo   = _trim(body.rollNo)   || '';
    var mimeType = _trim(body.mimeType) || 'image/jpeg';
    var ext      = mimeType.indexOf('png') !== -1 ? 'png' : 'jpg';

    var decoded = _decodeB64(body.base64Data || '');
    if (!decoded) return { status: 'error', message: 'No valid temp photo data' };

    var isBoys  = (gender === 'Male'   || gender === 'Boys');
    var isGirls = (gender === 'Female' || gender === 'Girls');
    var gKey    = isBoys ? 'Boys' : (isGirls ? 'Girls' : '');
    var passKey = (passMode === 'with') ? 'With_Pass' : 'Without_Pass';

    var root    = _rootFolder();
    var dateFol = _getOrMkDir(root, date);
    var tempFol = _getOrMkDir(dateFol, FOLDER_TEMP_INCHARGE);
    var busFol  = _getOrMkDir(tempFol, _safeName(busNo, 30));
    var target  = gKey ? _getOrMkDir(busFol, gKey) : busFol;
    var passFol = _getOrMkDir(target, passKey);

    var prefix   = rollNo ? _safeName(rollNo, 20) + '_' : '';
    var fileName = prefix + _safeName(name, 40) + '_' + _tsNow() + '.' + ext;
    var url      = _publish(passFol.createFile(Utilities.newBlob(decoded, mimeType, fileName)));

    var pathParts = [date, FOLDER_TEMP_INCHARGE, busNo, gKey, passKey].filter(Boolean);
    return { status: 'ok', link: url, name: fileName, folder: pathParts.join('/') };
  } catch (err) {
    return { status: 'error', message: 'saveTempPhoto: ' + err.message };
  }
}

// ── DELETE PHOTO FROM DRIVE ──────────────────────────────────────────────
function deletePhoto(body) {
  var link = _trim(body.photoLink);
  if (!link) return { status: 'error', message: 'No photoLink provided' };
  try {
    var m1 = link.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
    var m2 = link.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
    var fileId = m1 ? m1[1] : (m2 ? m2[1] : '');
    if (!fileId) return { status: 'error', message: 'Could not extract file ID from link' };
    DriveApp.getFileById(fileId).setTrashed(true);
    return { status: 'ok', message: 'Photo deleted from Drive' };
  } catch (err) {
    return { status: 'error', message: 'deletePhoto: ' + err.message };
  }
}

// ════════════════════════════════════════════════════════════════════════
// GET HANDLERS
// ════════════════════════════════════════════════════════════════════════

function getDriveInfo() {
  try {
    var root = _rootFolder();
    return { status: 'ok', rootFolder: root.getName(), rootUrl: root.getUrl(), version: '5.0' };
  } catch (err) {
    return { status: 'error', message: err.message };
  }
}

// Works for date-based and static paths
// date='2025-01-15', folder='Bus01/Boys'  → <root>/2025-01-15/Bus01/Boys/
// date='Student_Photos', folder='Boys'    → <root>/Student_Photos/Boys/
function getSubFolderUrl(date, folder) {
  var root   = _rootFolder();
  var parent = date ? _getOrMkDir(root, date) : root;
  var target = folder ? _mkPath(parent, folder) : parent;
  return { status: 'ok', url: target.getUrl(), date: date, folder: folder };
}

function getTodayFolderUrl(date) {
  var root   = _rootFolder();
  var folder = _getOrMkDir(root, date || _today());
  return { status: 'ok', url: folder.getUrl(), date: date };
}

// gender = 'Boys' | 'Girls' | 'Others' | '' → root Student_Photos folder
function getStudentPhotoFolderUrl(gender) {
  try {
    var root      = _rootFolder();
    var photosFol = _getOrMkDir(root, FOLDER_STUDENT_PHOTOS);
    var target    = gender ? _getOrMkDir(photosFol, gender) : photosFol;
    return {
      status : 'ok',
      url    : target.getUrl(),
      folder : FOLDER_STUDENT_PHOTOS + (gender ? '/' + gender : '')
    };
  } catch (err) {
    return { status: 'error', message: err.message };
  }
}

// bus = '' → root Bus_Licences folder, bus = 'Bus01' → Bus_Licences/Bus01/
function getLicenceFolderUrl(busNo) {
  var root   = _rootFolder();
  var licFol = _getOrMkDir(root, FOLDER_BUS_LICENCES);
  var target = busNo ? _getOrMkDir(licFol, _safeName(busNo, 30)) : licFol;
  return {
    status : 'ok',
    url    : target.getUrl(),
    bus    : busNo || '',
    folder : FOLDER_BUS_LICENCES + (busNo ? '/' + busNo : '')
  };
}

// Returns boarding count totals for a given date
function getBoardingSummary(date) {
  try {
    var ss    = _getOrMkSS();
    var sheet = ss.getSheetByName(SHEET_BOARDING);
    if (!sheet) return { status: 'ok', date: date, total: 0, byBus: {} };

    var data    = sheet.getDataRange().getValues();
    var headers = data[0].map(function(h) { return _trim(String(h)).toLowerCase(); });
    var dateCol = headers.indexOf('date');
    var busCol  = headers.indexOf('bus no');

    var total = 0;
    var byBus = {};
    for (var i = 1; i < data.length; i++) {
      if (dateCol >= 0 && String(data[i][dateCol]) !== date) continue;
      total++;
      var bus = busCol >= 0 ? _trim(String(data[i][busCol])) : 'Unknown';
      byBus[bus] = (byBus[bus] || 0) + 1;
    }
    return { status: 'ok', date: date, total: total, byBus: byBus };
  } catch (err) {
    return { status: 'error', message: err.message };
  }
}

function getStudentsFromSheet() {
  try {
    var ss    = _getOrMkSS();
    var sheet = ss.getSheetByName(SHEET_STUDENTS);
    if (!sheet) return { status: 'ok', students: [], count: 0 };

    var data = sheet.getDataRange().getValues();
    if (data.length <= 1) return { status: 'ok', students: [], count: 0 };

    var keys = data[0].map(function(h) {
      var s = _trim(String(h));
      if (s === 'Synced At' || s === 'Synced at') return null;
      var camel = s.replace(/\s+(.)/g, function(m, c) { return c.toUpperCase(); });
      return camel.charAt(0).toLowerCase() + camel.slice(1);
    });

    var students = [];
    for (var i = 1; i < data.length; i++) {
      var row   = data[i];
      var blank = row.every(function(v) { return v === '' || v == null; });
      if (blank) continue;
      var obj = {};
      for (var k = 0; k < keys.length; k++) {
        if (keys[k]) obj[keys[k]] = _safeStr(row[k]);
      }
      students.push(obj);
    }
    return { status: 'ok', students: students, count: students.length };
  } catch (err) {
    return { status: 'error', message: 'getStudentsFromSheet: ' + err.message };
  }
}

function getBusListFromSheet() {
  try {
    var buses = _getBusesFromSheet();
    return { status: 'ok', buses: buses, count: buses.length };
  } catch (err) {
    return { status: 'error', message: 'getBusListFromSheet: ' + err.message };
  }
}

function getFeesFromSheet() {
  try {
    var ss    = _getOrMkSS();
    var sheet = ss.getSheetByName(SHEET_FEES);
    if (!sheet) return { status: 'ok', fees: [] };

    var data = sheet.getDataRange().getValues();
    if (data.length <= 1) return { status: 'ok', fees: [] };

    var headers = data[0].map(function(h) {
      return _trim(String(h)).toLowerCase().replace(/\s+/g, '_');
    });

    var fees = [];
    for (var i = 1; i < data.length; i++) {
      var obj = {};
      for (var k = 0; k < headers.length; k++) obj[headers[k]] = _safeStr(data[i][k]);
      fees.push(obj);
    }
    return { status: 'ok', fees: fees, count: fees.length };
  } catch (err) {
    return { status: 'error', message: 'getFeesFromSheet: ' + err.message };
  }
}

// ════════════════════════════════════════════════════════════════════════
// PRIVATE HELPERS
// ════════════════════════════════════════════════════════════════════════

function _getBusesFromSheet() {
  var ss    = _getOrMkSS();
  var sheet = ss.getSheetByName(SHEET_BUSES);
  if (!sheet) return [];
  var data  = sheet.getDataRange().getValues();
  var buses = [];
  for (var i = 1; i < data.length; i++) {
    var v = _trim(String(data[i][0]));
    if (v) buses.push(v);
  }
  return buses;
}

// ════════════════════════════════════════════════════════════════════════
// TIME-DRIVEN TRIGGER
// Run installDailyTrigger() once from the Apps Script editor to set up
// automatic 5 AM folder creation every day.
// ════════════════════════════════════════════════════════════════════════

function createDailyFoldersTrigger() {
  createDailyFolders({
    folderConfig: { boys: true, girls: true, withPass: true, withoutPass: true }
  });
}

function installDailyTrigger() {
  ScriptApp.getProjectTriggers().forEach(function(t) {
    if (t.getHandlerFunction() === 'createDailyFoldersTrigger') {
      ScriptApp.deleteTrigger(t);
    }
  });
  ScriptApp.newTrigger('createDailyFoldersTrigger')
    .timeBased()
    .everyDays(1)
    .atHour(5)
    .create();
  Logger.log('Daily folder trigger installed — runs at 5 AM every day.');
}
