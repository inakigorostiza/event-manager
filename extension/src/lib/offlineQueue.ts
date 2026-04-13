interface QueueItem {
  id: string;
  method: string;
  url: string;
  body?: string;
  timestamp: number;
}

const STORAGE_KEY = 'offline_queue';

export async function enqueue(item: Omit<QueueItem, 'id' | 'timestamp'>): Promise<void> {
  const queue = await getQueue();
  queue.push({
    ...item,
    id: crypto.randomUUID(),
    timestamp: Date.now(),
  });
  await chrome.storage.local.set({ [STORAGE_KEY]: queue });
}

export async function getQueue(): Promise<QueueItem[]> {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  return result[STORAGE_KEY] || [];
}

export async function flushQueue(apiBase: string): Promise<number> {
  const queue = await getQueue();
  if (queue.length === 0) return 0;

  let flushed = 0;
  const remaining: QueueItem[] = [];

  for (const item of queue) {
    try {
      const res = await fetch(`${apiBase}${item.url}`, {
        method: item.method,
        headers: { 'Content-Type': 'application/json' },
        body: item.body,
      });
      if (res.ok) {
        flushed++;
      } else {
        remaining.push(item);
      }
    } catch {
      remaining.push(item);
    }
  }

  await chrome.storage.local.set({ [STORAGE_KEY]: remaining });
  return flushed;
}

export async function getQueueSize(): Promise<number> {
  const queue = await getQueue();
  return queue.length;
}
