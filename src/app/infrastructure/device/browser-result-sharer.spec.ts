import { SharePost } from '../../application';
import { BrowserResultSharer, ResultSharerBrowser, whatsAppLink } from './browser-result-sharer';

const POST: SharePost = {
  fileName: '30-days-book-day-3.png',
  png: new Blob(['png'], { type: 'image/png' }),
  caption: 'Day 3 of my 30-day Book challenge: done ✅',
  text: 'Day 3 of my 30-day Book challenge: done ✅\n✅✅✅\n\n30 Days Challenges',
};

function browserWith(navigator: ResultSharerBrowser['navigator']) {
  const opened: string[] = [];
  const browser: ResultSharerBrowser = { navigator, open: (url) => opened.push(url) };
  return { sharer: new BrowserResultSharer(browser), opened };
}

/** BR-28: sending a result to WhatsApp. */
describe('BrowserResultSharer', () => {
  it('opens the share sheet with the picture and its caption', async () => {
    const shared: ShareData[] = [];
    const { sharer, opened } = browserWith({
      canShare: () => true,
      share: async (data) => {
        shared.push(data);
      },
    });

    expect(await sharer.share(POST)).toBe('shared');

    const [file] = shared[0].files!;
    expect(file.name).toBe('30-days-book-day-3.png');
    expect(file.type).toBe('image/png');
    expect(shared[0].text).toBe(POST.caption);
    expect(opened).toEqual([]);
  });

  it('reports a closed share sheet as cancelled, without opening WhatsApp', async () => {
    const { sharer, opened } = browserWith({
      canShare: () => true,
      share: () => Promise.reject(new DOMException('closed', 'AbortError')),
    });

    expect(await sharer.share(POST)).toBe('cancelled');
    expect(opened).toEqual([]);
  });

  it('opens WhatsApp with the text message when pictures cannot be shared', async () => {
    const { sharer, opened } = browserWith({ canShare: () => false, share: async () => {} });

    expect(await sharer.share(POST)).toBe('opened-whatsapp');
    expect(opened).toEqual([whatsAppLink(POST.text)]);
  });

  it('also falls back to WhatsApp when the phone refuses the share', async () => {
    const { sharer, opened } = browserWith({
      canShare: () => true,
      share: () => Promise.reject(new DOMException('no', 'NotAllowedError')),
    });

    expect(await sharer.share(POST)).toBe('opened-whatsapp');
    expect(opened).toHaveLength(1);
  });

  it('builds the WhatsApp link with the text encoded', () => {
    expect(whatsAppLink('Day 1 ✅ & more')).toBe(
      'https://wa.me/?text=Day%201%20%E2%9C%85%20%26%20more',
    );
  });

  it('copies the text to the clipboard', async () => {
    const copied: string[] = [];
    const { sharer } = browserWith({
      clipboard: { writeText: async (text: string) => void copied.push(text) },
    });

    expect(await sharer.copyText('hello')).toBe(true);
    expect(copied).toEqual(['hello']);
  });

  it('says so when the clipboard is missing or refuses', async () => {
    expect(await browserWith({}).sharer.copyText('hello')).toBe(false);
    const refusing = browserWith({
      clipboard: { writeText: () => Promise.reject(new Error('no')) },
    });
    expect(await refusing.sharer.copyText('hello')).toBe(false);
  });
});
