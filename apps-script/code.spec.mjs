import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { beforeEach, describe, expect, it } from 'vitest';

/**
 * Tests for the Google Apps Script in Code.gs. The file is plain JavaScript, so it runs here
 * in a sandbox; the Google services (SpreadsheetApp, LockService, ContentService) are fakes.
 * Run with: npm run test:apps-script
 */

const source = readFileSync(new URL('./Code.gs', import.meta.url), 'utf8');

/** A pretend spreadsheet: tab name -> 2D array of cell values, like getValues() returns. */
function fakeSpreadsheet(initialTabs = {}) {
  const tabs = structuredClone(initialTabs);
  const sheetFor = (name) => ({
    getLastRow: () => tabs[name].length,
    getDataRange: () => ({ getValues: () => structuredClone(tabs[name]) }),
    getRange: (row, column, rows, columns) => ({
      setValues: (values) => {
        expect(values.length).toBe(rows);
        expect(values.every((line) => line.length === columns)).toBe(true);
        tabs[name] = structuredClone(values);
      },
    }),
    setFrozenRows: () => {},
  });
  return {
    tabs,
    getSheetByName: (name) => (tabs[name] ? sheetFor(name) : null),
    insertSheet: (name) => {
      tabs[name] = [];
      return sheetFor(name);
    },
  };
}

/** Loads Code.gs with fake Google services and returns its functions. */
function loadScript(spreadsheet) {
  const sandbox = {
    SpreadsheetApp: { getActiveSpreadsheet: () => spreadsheet },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: (text) => ({ text, setMimeType: () => ({ text }) }),
    },
  };
  runInNewContext(source, sandbox);
  return sandbox;
}

const send = (script, request) =>
  JSON.parse(script.doPost({ postData: { contents: JSON.stringify(request) } }).text);

const attempt = (overrides = {}) => ({
  kind: 'attempt',
  id: 'a1',
  deleted: false,
  changedAt: '2026-12-10T07:15:00.000Z',
  columns: { 'Challenge id': 'c1', Day: 8, Date: '2026-12-04', Seconds: 74, Note: 'Strong' },
  data: { id: 'a1', challengeId: 'c1', durationSeconds: 74 },
  ...overrides,
});

describe('Code.gs', () => {
  let spreadsheet;
  let script;

  beforeEach(() => {
    spreadsheet = fakeSpreadsheet();
    script = loadScript(spreadsheet);
  });

  it('creates the tab with its header and adds the row, tagged with the email', () => {
    const response = send(script, {
      action: 'push',
      email: 'Ween@Example.com ',
      records: [attempt()],
    });

    expect(response).toEqual({ ok: true, accepted: ['attempt:a1'] });
    const [header, row] = spreadsheet.tabs['Attempts'];
    expect(header).toEqual([
      'Email',
      'Id',
      'Kind',
      'Challenge id',
      'Day',
      'Date',
      'Seconds',
      'Source',
      'Make-up',
      'Feeling',
      'Note',
      'Updated',
      'Deleted',
      'Data',
    ]);
    expect(row.slice(0, 7)).toEqual([
      'ween@example.com',
      'a1',
      'attempt',
      'c1',
      8,
      '2026-12-04',
      74,
    ]);
    expect(row.at(-3)).toBe('2026-12-10T07:15:00.000Z');
    expect(row.at(-2)).toBe(false);
    expect(JSON.parse(row.at(-1))).toEqual({ id: 'a1', challengeId: 'c1', durationSeconds: 74 });
  });

  it('never doubles a row when the same record is sent again', () => {
    send(script, { action: 'push', email: 'ween@example.com', records: [attempt()] });
    send(script, { action: 'push', email: 'ween@example.com', records: [attempt()] });

    expect(spreadsheet.tabs['Attempts']).toHaveLength(2);
  });

  it('replaces the row with a newer change, and keeps a newer row over an older change', () => {
    const email = 'ween@example.com';
    send(script, {
      action: 'push',
      email,
      records: [attempt({ changedAt: '2026-12-10T08:00:00.000Z' })],
    });

    send(script, {
      action: 'push',
      email,
      records: [attempt({ changedAt: '2026-12-10T07:00:00.000Z', columns: { Seconds: 10 } })],
    });
    expect(spreadsheet.tabs['Attempts'][1][6]).toBe(74);

    send(script, {
      action: 'push',
      email,
      records: [attempt({ changedAt: '2026-12-10T09:00:00.000Z', columns: { Seconds: 90 } })],
    });
    expect(spreadsheet.tabs['Attempts'][1][6]).toBe(90);
  });

  it('keeps the same id of two people apart', () => {
    send(script, { action: 'push', email: 'ween@example.com', records: [attempt()] });
    send(script, { action: 'push', email: 'sister@example.com', records: [attempt()] });

    expect(spreadsheet.tabs['Attempts']).toHaveLength(3);
  });

  it('marks a deleted record Deleted and keeps its row (BR-42)', () => {
    const email = 'ween@example.com';
    send(script, { action: 'push', email, records: [attempt()] });

    send(script, {
      action: 'push',
      email,
      records: [
        { kind: 'attempt', id: 'a1', deleted: true, changedAt: '2026-12-11T00:00:00.000Z' },
      ],
    });

    const row = spreadsheet.tabs['Attempts'][1];
    expect(row[6]).toBe(74);
    expect(row.at(-2)).toBe(true);
    expect(row.at(-1)).not.toBe('');
  });

  it('skips a delete of a record the sheet never had', () => {
    const response = send(script, {
      action: 'push',
      email: 'ween@example.com',
      records: [
        { kind: 'attempt', id: 'gone', deleted: true, changedAt: '2026-12-11T00:00:00.000Z' },
      ],
    });

    expect(response.accepted).toEqual(['attempt:gone']);
    expect(spreadsheet.tabs['Attempts']).toHaveLength(1);
  });

  it('puts both kinds of category on the Categories tab', () => {
    send(script, {
      action: 'push',
      email: 'ween@example.com',
      records: [
        {
          kind: 'timedCategory',
          id: 't1',
          changedAt: 'x',
          columns: { Type: 'Timed', Name: 'Plank' },
          data: {},
        },
        {
          kind: 'checkOffCategory',
          id: 'o1',
          changedAt: 'x',
          columns: { Type: 'Check-off', Name: 'Water' },
          data: {},
        },
      ],
    });

    expect(spreadsheet.tabs['Categories'].map((row) => row[2])).toEqual([
      'Kind',
      'timedCategory',
      'checkOffCategory',
    ]);
  });

  it('gives back only the rows of the asking email, with their kind (BR-43)', () => {
    send(script, { action: 'push', email: 'ween@example.com', records: [attempt()] });
    send(script, { action: 'push', email: 'sister@example.com', records: [attempt({ id: 'a2' })] });

    const response = send(script, { action: 'pull', email: 'WEEN@example.com' });

    expect(response).toEqual({
      ok: true,
      records: [
        {
          kind: 'attempt',
          id: 'a1',
          deleted: false,
          changedAt: '2026-12-10T07:15:00.000Z',
          data: { id: 'a1', challengeId: 'c1', durationSeconds: 74 },
        },
      ],
    });
  });

  it('says hello: remembers the user and tells whether the sheet has their rows', () => {
    expect(send(script, { action: 'hello', email: 'ween@example.com', appVersion: '29' })).toEqual({
      ok: true,
      hasRows: false,
    });
    send(script, { action: 'push', email: 'ween@example.com', records: [attempt()] });

    expect(send(script, { action: 'hello', email: 'ween@example.com' }).hasRows).toBe(true);
    const users = spreadsheet.tabs['Users'];
    expect(users).toHaveLength(2);
    expect(users[1][0]).toBe('ween@example.com');
    expect(users[1][3]).toBe('29');
  });

  it('writes text that looks like a formula as plain text', () => {
    send(script, {
      action: 'push',
      email: 'ween@example.com',
      records: [attempt({ columns: { Note: '=IMPORTXML("x")' } })],
    });

    expect(spreadsheet.tabs['Attempts'][1][10]).toBe('\'=IMPORTXML("x")');
  });

  it('reads date cells back as ISO text', () => {
    spreadsheet.tabs['Attempts'] = [
      [
        'Email',
        'Id',
        'Kind',
        'Challenge id',
        'Day',
        'Date',
        'Seconds',
        'Source',
        'Make-up',
        'Feeling',
        'Note',
        'Updated',
        'Deleted',
        'Data',
      ],
      [
        'ween@example.com',
        'a1',
        'attempt',
        'c1',
        8,
        '',
        74,
        '',
        '',
        '',
        '',
        new Date('2026-12-10T07:15:00.000Z'),
        false,
        '{}',
      ],
    ];

    const [record] = send(script, { action: 'pull', email: 'ween@example.com' }).records;

    expect(record.changedAt).toBe('2026-12-10T07:15:00.000Z');
  });

  it.each([
    [{ action: 'push', email: 'not-an-email', records: [] }, 'BAD_EMAIL'],
    [{ action: 'dance', email: 'ween@example.com' }, 'BAD_REQUEST'],
    [
      { action: 'push', email: 'ween@example.com', records: [{ kind: 'pizza', id: 'p1' }] },
      'BAD_REQUEST',
    ],
    [
      {
        action: 'push',
        email: 'ween@example.com',
        records: Array.from({ length: 201 }, (_, i) => attempt({ id: `a${i}` })),
      },
      'TOO_MANY',
    ],
  ])('refuses a bad request with a code the app understands', (request, code) => {
    expect(send(script, request)).toEqual(expect.objectContaining({ ok: false, code }));
  });

  it('refuses to write when someone changed the columns of a tab', () => {
    spreadsheet.tabs['Attempts'] = [['Email', 'Id', 'Something else']];

    expect(
      send(script, { action: 'push', email: 'ween@example.com', records: [attempt()] }).code,
    ).toBe('BAD_SHEET');
  });
});
