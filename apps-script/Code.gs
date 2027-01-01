/**
 * 30 Days Challenges: the Google Sheet side of "Saved to sheet" (BR-37 to BR-50).
 *
 * How to install: open the sheet, Extensions > Apps Script, replace everything in Code.gs
 * with this file, Save, then Deploy > New deployment > Web app (Execute as: Me,
 * Who has access: Anyone). The steps are in the spec's "one-time Google setup".
 *
 * The app sends one JSON request per call:
 *   { action: 'hello', email, appVersion }            -> { ok, hasRows }
 *   { action: 'push',  email, appVersion, records }   -> { ok, accepted: [keys] }
 *   { action: 'pull',  email }                        -> { ok, records }
 * A record is { kind, id, deleted, changedAt, columns: { 'Column name': value }, data }.
 *
 * Everything below `doPost` is plain JavaScript with no Google services, so it is unit
 * tested in apps-script/code.spec.mjs.
 */

// ---------------------------------------------------------------------------------------
// Web app entry point (the only part that talks to Google services)
// ---------------------------------------------------------------------------------------

/** Google calls this for every request the app sends. */
function doPost(e) {
  var lock = LockService.getScriptLock();
  var response;
  try {
    lock.waitLock(20000); // one phone writes at a time, so rows are never doubled
    var request = JSON.parse(e.postData.contents);
    var tables = new SheetTables(SpreadsheetApp.getActiveSpreadsheet());
    response = handleRequest(request, tables, new Date().toISOString());
    tables.saveChanges();
  } catch (error) {
    response = errorResponse(error);
  } finally {
    lock.releaseLock();
  }
  return ContentService.createTextOutput(JSON.stringify(response)).setMimeType(
    ContentService.MimeType.JSON,
  );
}

/** Reads each tab once, keeps it in memory, and writes back only the tabs that changed. */
function SheetTables(spreadsheet) {
  this.spreadsheet = spreadsheet;
  this.loaded = {};
}

SheetTables.prototype.open = function (tabName) {
  if (!this.loaded[tabName]) {
    var sheet = this.spreadsheet.getSheetByName(tabName) || this.spreadsheet.insertSheet(tabName);
    var values = sheet.getLastRow() === 0 ? [] : sheet.getDataRange().getValues();
    this.loaded[tabName] = { sheet: sheet, table: tableFromValues(values) };
  }
  return this.loaded[tabName].table;
};

SheetTables.prototype.saveChanges = function () {
  for (var tabName in this.loaded) {
    var entry = this.loaded[tabName];
    if (!entry.table.changed) {
      continue;
    }
    var values = [entry.table.header].concat(entry.table.rows);
    entry.sheet.getRange(1, 1, values.length, entry.table.header.length).setValues(values);
    entry.sheet.setFrozenRows(1);
  }
};

// ---------------------------------------------------------------------------------------
// The tabs and their columns
// ---------------------------------------------------------------------------------------

/** Every tab starts with these, and ends with Updated, Deleted and Data. */
var KEY_COLUMNS = ['Email', 'Id', 'Kind'];
var END_COLUMNS = ['Updated', 'Deleted', 'Data'];

/** Which tab each kind of record goes to, and its readable columns in between. */
var TABS_BY_KIND = {
  challenge: {
    tab: 'Challenges',
    columns: ['Name', 'Type', 'Category', 'Start date', 'Target (s)', 'Daily goal', 'Unit', 'Status', 'Completed on'],
  },
  attempt: {
    tab: 'Attempts',
    columns: ['Challenge id', 'Day', 'Date', 'Seconds', 'Source', 'Make-up', 'Feeling', 'Note'],
  },
  checkIn: {
    tab: 'Check-ins',
    columns: ['Challenge id', 'Day', 'Date', 'Count', 'Make-up', 'Note'],
  },
  timedCategory: { tab: 'Categories', columns: ['Type', 'Name', 'Icon', 'Colour', 'Unit', 'Goal'] },
  checkOffCategory: { tab: 'Categories', columns: ['Type', 'Name', 'Icon', 'Colour', 'Unit', 'Goal'] },
};

var USERS_TAB = 'Users';
var USER_COLUMNS = ['Email', 'Joined', 'Last saved', 'App version'];

/** The most records one push may carry (BR-39). */
var MAX_RECORDS_PER_PUSH = 200;

function headerFor(kind) {
  return KEY_COLUMNS.concat(TABS_BY_KIND[kind].columns, END_COLUMNS);
}

// ---------------------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------------------

/**
 * Answers one request from the app. `tables.open(name)` gives a tab as
 * { header, rows, changed }; `now` is the current time as an ISO string.
 */
function handleRequest(request, tables, now) {
  var email = normaliseEmail(request && request.email);
  if (!isValidEmail(email)) {
    throw syncError('BAD_EMAIL', 'Check the email address.');
  }
  switch (request.action) {
    case 'hello':
      touchUser(tables, email, now, request.appVersion, false);
      return { ok: true, hasRows: pullRecords(tables, email).length > 0 };
    case 'push':
      var accepted = pushRecords(tables, email, request.records || []);
      touchUser(tables, email, now, request.appVersion, true);
      return { ok: true, accepted: accepted };
    case 'pull':
      return { ok: true, records: pullRecords(tables, email) };
    default:
      throw syncError('BAD_REQUEST', 'Unknown action.');
  }
}

/**
 * Adds or replaces each record's row, found by Email + Id (BR-41).
 * A row is replaced only when the incoming change is the same age or newer.
 * Returns the key of every record handled, so the phone can clear them from its list.
 */
function pushRecords(tables, email, records) {
  if (records.length > MAX_RECORDS_PER_PUSH) {
    throw syncError('TOO_MANY', 'Send at most ' + MAX_RECORDS_PER_PUSH + ' records at once.');
  }
  var accepted = [];
  records.forEach(function (record) {
    var definition = TABS_BY_KIND[record.kind];
    if (!definition || !record.id) {
      throw syncError('BAD_REQUEST', 'Unknown record: ' + record.kind);
    }
    var table = openTab(tables, definition.tab, headerFor(record.kind));
    var rowIndex = findRow(table, email, record.id);
    var stored = rowIndex === -1 ? null : table.rows[rowIndex];
    var updatedColumn = table.header.indexOf('Updated');

    if (stored && String(stored[updatedColumn]) > String(record.changedAt)) {
      // The sheet already holds a later change, from another phone: keep it.
    } else if (!stored && record.deleted) {
      // Deleted before it ever reached the sheet: nothing to keep.
    } else {
      var row = rowFor(table.header, email, record, stored);
      if (rowIndex === -1) {
        table.rows.push(row);
      } else {
        table.rows[rowIndex] = row;
      }
      table.changed = true;
    }
    accepted.push(record.kind + ':' + record.id);
  });
  return accepted;
}

/** Every record saved under this email, on every tab, deleted ones included (BR-43). */
function pullRecords(tables, email) {
  var records = [];
  var seenTabs = {};
  for (var kind in TABS_BY_KIND) {
    var tabName = TABS_BY_KIND[kind].tab;
    if (seenTabs[tabName]) {
      continue;
    }
    seenTabs[tabName] = true;
    var table = openTab(tables, tabName, headerFor(kind));
    var column = columnIndexes(table.header);
    table.rows.forEach(function (row) {
      if (normaliseEmail(row[column.Email]) !== email) {
        return;
      }
      records.push({
        kind: String(row[column.Kind]),
        id: String(row[column.Id]),
        deleted: row[column.Deleted] === true || String(row[column.Deleted]).toUpperCase() === 'TRUE',
        changedAt: String(row[column.Updated]),
        data: parseData(row[column.Data]),
      });
    });
  }
  return records;
}

/** Keeps one Users row per email: when they joined and when they last saved. */
function touchUser(tables, email, now, appVersion, saved) {
  var users = openTab(tables, USERS_TAB, USER_COLUMNS);
  var rowIndex = findRow(users, email, null);
  if (rowIndex === -1) {
    users.rows.push([email, now, saved ? now : '', appVersion || '']);
  } else {
    var row = users.rows[rowIndex].slice();
    if (saved) {
      row[2] = now;
    }
    row[3] = appVersion || row[3];
    users.rows[rowIndex] = row;
  }
  users.changed = true;
}

// ---------------------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------------------

/** Trims and lower-cases, so Ween@Gmail.com and ween@gmail.com are one person (BR-37). */
function normaliseEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/** Turns a tab's cell values into { header, rows }. Date cells become ISO text again. */
function tableFromValues(values) {
  var cells = values.map(function (row) {
    return row.map(function (cell) {
      return isDate(cell) ? cell.toISOString() : cell;
    });
  });
  return { header: cells[0] || [], rows: cells.slice(1), changed: false };
}

/** Opens a tab and checks its header row; an empty tab gets its header now. */
function openTab(tables, tabName, header) {
  var table = tables.open(tabName);
  if (table.header.length === 0) {
    table.header = header.slice();
    table.changed = true;
  } else if (table.header.join('|') !== header.join('|')) {
    throw syncError('BAD_SHEET', 'The columns of tab "' + tabName + '" were changed. Put them back.');
  }
  return table;
}

/** The row index for this email (and id, when given), or -1. */
function findRow(table, email, id) {
  var column = columnIndexes(table.header);
  for (var i = 0; i < table.rows.length; i++) {
    var row = table.rows[i];
    var sameEmail = normaliseEmail(row[column.Email]) === email;
    if (sameEmail && (id === null || String(row[column.Id]) === id)) {
      return i;
    }
  }
  return -1;
}

/** True for a date cell (checked by shape, so it also works for dates made elsewhere). */
function isDate(value) {
  return Object.prototype.toString.call(value) === '[object Date]';
}

function columnIndexes(header) {
  var indexes = {};
  header.forEach(function (name, index) {
    indexes[name] = index;
  });
  return indexes;
}

/** One row in the tab's column order. A deleted record keeps the readable values it had. */
function rowFor(header, email, record, stored) {
  var columns = record.columns || {};
  return header.map(function (name, index) {
    switch (name) {
      case 'Email':
        return email;
      case 'Id':
        return record.id;
      case 'Kind':
        return record.kind;
      case 'Updated':
        return record.changedAt;
      case 'Deleted':
        return record.deleted === true;
      case 'Data':
        return record.deleted ? (stored ? stored[index] : '') : JSON.stringify(record.data);
      default:
        if (record.deleted && stored) {
          return stored[index];
        }
        return toCellValue(columns[name]);
    }
  });
}

/**
 * Text that starts with = + - or @ would run as a formula in the sheet, so it gets a
 * leading apostrophe and always shows as plain text.
 */
function toCellValue(value) {
  if (value === undefined || value === null) {
    return '';
  }
  if (typeof value === 'string' && /^[=+\-@]/.test(value)) {
    return "'" + value;
  }
  return value;
}

function parseData(value) {
  try {
    return value ? JSON.parse(value) : null;
  } catch (error) {
    return null;
  }
}

function syncError(code, message) {
  var error = new Error(message);
  error.code = code;
  return error;
}

function errorResponse(error) {
  return { ok: false, code: error.code || 'SERVER', message: String(error.message || error) };
}
