const API_BASE = 'https://event-manager-api-hazel.vercel.app/api';
const QUEUE_KEY = 'offline_queue';

async function flushQueue(): Promise<number> {
  const result = await chrome.storage.local.get(QUEUE_KEY);
  const queue: any[] = result[QUEUE_KEY] || [];
  if (!queue.length) return 0;
  let flushed = 0;
  const remaining: any[] = [];
  for (const item of queue) {
    try {
      const res = await fetch(`${API_BASE}${item.url}`, { method: item.method, headers: { 'Content-Type': 'application/json' }, body: item.body });
      if (res.ok) flushed++; else remaining.push(item);
    } catch { remaining.push(item); }
  }
  await chrome.storage.local.set({ [QUEUE_KEY]: remaining });
  return flushed;
}

async function sendToTab(tabId: number, message: any): Promise<any> {
  try {
    return await chrome.tabs.sendMessage(tabId, message);
  } catch {
    try {
      await chrome.scripting.executeScript({ target: { tabId }, files: ['content-script.js'] });
      await new Promise((r) => setTimeout(r, 150));
      return await chrome.tabs.sendMessage(tabId, message);
    } catch (err: any) {
      return { error: err?.message || 'Cannot reach this page' };
    }
  }
}

chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id || !tab.url) return;
  if (tab.url.startsWith('chrome://') || tab.url.startsWith('about:') || tab.url.startsWith('chrome-extension://')) return;
  await sendToTab(tab.id, { type: 'TOGGLE_PANEL' });
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'CAPTURE_SCREENSHOT' || message.type === 'CAPTURE_ELEMENT') {
    chrome.tabs.captureVisibleTab({ format: 'png' }, (dataUrl) => {
      sendResponse(chrome.runtime.lastError ? { error: chrome.runtime.lastError.message } : { dataUrl });
    });
    return true;
  }

  if (message.type === 'SET_BADGE') {
    chrome.action.setBadgeText({ text: message.text || '' });
    chrome.action.setBadgeBackgroundColor({ color: '#16a34a' });
    sendResponse({ ok: true });
    return;
  }

  if (message.type === 'TOGGLE_INSPECT' || message.type === 'TOGGLE_PANEL') {
    chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
      const tab = tabs[0];
      if (!tab?.id || !tab.url || tab.url.startsWith('chrome://') || tab.url.startsWith('about:')) {
        sendResponse({ error: 'Cannot use on this page' });
        return;
      }
      sendResponse(await sendToTab(tab.id, { type: message.type }));
    });
    return true;
  }

  if (message.type === 'GET_INSPECT_STATE') {
    chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
      if (!tabs[0]?.id) { sendResponse({ active: false }); return; }
      try { sendResponse(await chrome.tabs.sendMessage(tabs[0].id, message)); }
      catch { sendResponse({ active: false }); }
    });
    return true;
  }

  if (message.type === 'FLUSH_QUEUE') {
    flushQueue().then((count) => sendResponse({ flushed: count }));
    return true;
  }
});

setInterval(async () => {
  try {
    const res = await fetch(`${API_BASE}/journeys`, { method: 'HEAD' });
    if (res.ok) await flushQueue();
  } catch {}
}, 5 * 60 * 1000);
