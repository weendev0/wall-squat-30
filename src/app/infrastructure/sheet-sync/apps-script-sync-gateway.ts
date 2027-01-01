import {
  IncomingRecord,
  OutgoingRecord,
  SyncError,
  SyncErrorCode,
  SyncGateway,
} from '../../application';

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

const KNOWN_CODES: readonly SyncErrorCode[] = ['BAD_EMAIL', 'BAD_REQUEST', 'TOO_MANY', 'BAD_SHEET'];

/**
 * Talks to the Google Apps Script web app in apps-script/Code.gs.
 *
 * The body is JSON sent as text/plain on purpose: that is a "simple" request, so the
 * browser sends it straight away instead of first asking permission (a CORS preflight),
 * which Apps Script cannot answer.
 */
export class AppsScriptSyncGateway implements SyncGateway {
  constructor(
    private readonly url: string,
    private readonly appVersion: string,
    private readonly fetchFn: Fetch = (url, init) => fetch(url, init),
  ) {}

  async hello(email: string): Promise<{ hasRows: boolean }> {
    const response = await this.call({ action: 'hello', email });
    return { hasRows: response['hasRows'] === true };
  }

  async push(email: string, records: readonly OutgoingRecord[]): Promise<string[]> {
    const response = await this.call({ action: 'push', email, records });
    return Array.isArray(response['accepted']) ? (response['accepted'] as string[]) : [];
  }

  async pull(email: string): Promise<IncomingRecord[]> {
    const response = await this.call({ action: 'pull', email });
    return Array.isArray(response['records']) ? (response['records'] as IncomingRecord[]) : [];
  }

  private async call(request: Record<string, unknown>): Promise<Record<string, unknown>> {
    let body: Record<string, unknown>;
    try {
      const response = await this.fetchFn(this.url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ ...request, appVersion: this.appVersion }),
        redirect: 'follow',
      });
      if (!response.ok) {
        throw new SyncError('SERVER', `The sheet answered ${response.status}.`);
      }
      body = (await response.json()) as Record<string, unknown>;
    } catch (error) {
      if (error instanceof SyncError) {
        throw error;
      }
      throw new SyncError('NETWORK', "Couldn't reach the sheet.");
    }
    if (body['ok'] !== true) {
      const code = KNOWN_CODES.find((known) => known === body['code']) ?? 'SERVER';
      throw new SyncError(code, String(body['message'] ?? 'The sheet refused the request.'));
    }
    return body;
  }
}
