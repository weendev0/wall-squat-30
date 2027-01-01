import { SyncError } from '../../application';
import { AppsScriptSyncGateway } from './apps-script-sync-gateway';

describe('AppsScriptSyncGateway', () => {
  const url = 'https://script.google.com/macros/s/example/exec';

  const answering = (body: unknown, status = 200) => {
    const calls: { url: string; init: RequestInit }[] = [];
    const fetchFn = async (calledUrl: string, init: RequestInit) => {
      calls.push({ url: calledUrl, init });
      return new Response(JSON.stringify(body), { status });
    };
    return { calls, gateway: new AppsScriptSyncGateway(url, '31', fetchFn) };
  };

  it('sends JSON as plain text, so the browser needs no preflight', async () => {
    const { calls, gateway } = answering({ ok: true, hasRows: true });

    expect(await gateway.hello('ween@example.com')).toEqual({ hasRows: true });

    expect(calls[0].url).toBe(url);
    expect(calls[0].init.method).toBe('POST');
    expect(calls[0].init.headers).toEqual({ 'Content-Type': 'text/plain;charset=utf-8' });
    expect(JSON.parse(String(calls[0].init.body))).toEqual({
      action: 'hello',
      email: 'ween@example.com',
      appVersion: '31',
    });
  });

  it('returns the keys the sheet accepted', async () => {
    const { gateway } = answering({ ok: true, accepted: ['attempt:a1'] });

    expect(await gateway.push('ween@example.com', [])).toEqual(['attempt:a1']);
  });

  it('returns the records the sheet holds', async () => {
    const record = { kind: 'attempt', id: 'a1', deleted: false, changedAt: 'x', data: {} };
    const { gateway } = answering({ ok: true, records: [record] });

    expect(await gateway.pull('ween@example.com')).toEqual([record]);
  });

  it('turns a refusal into a SyncError with its code', async () => {
    const { gateway } = answering({ ok: false, code: 'BAD_SHEET', message: 'Columns changed' });

    await expect(gateway.pull('ween@example.com')).rejects.toEqual(
      new SyncError('BAD_SHEET', 'Columns changed'),
    );
  });

  it('reports NETWORK when there is no signal', async () => {
    const gateway = new AppsScriptSyncGateway(url, '31', () =>
      Promise.reject(new TypeError('offline')),
    );

    await expect(gateway.hello('ween@example.com')).rejects.toMatchObject({ code: 'NETWORK' });
  });

  it('reports SERVER for an error page', async () => {
    const { gateway } = answering('oops', 500);

    await expect(gateway.hello('ween@example.com')).rejects.toMatchObject({ code: 'SERVER' });
  });
});
