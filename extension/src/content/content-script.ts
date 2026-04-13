import { createRoot, Root } from 'react-dom/client';
import { createElement } from 'react';
import { collectElementInfo, detectEvent, type DetectedEvent } from '../lib/domDetector';
import { Panel, type DetectionData } from './Panel';

// ─── Guard ──────────────────────────────────────────────────────

function isContextValid(): boolean {
  try { return !!chrome.runtime?.id; } catch { return false; }
}

// Prevent double-injection
if ((window as any).__jmInjected) { /* already loaded */ } else {
(window as any).__jmInjected = true;

// ─── State ──────────────────────────────────────────────────────

let inspectActive = false;
let panelOpen = false;
let reactRoot: Root | null = null;

// ─── Panel Container (Shadow DOM) ───────────────────────────────

const panelHost = document.createElement('div');
panelHost.id = 'jm-panel-host';
panelHost.style.cssText = `position:fixed;top:0;right:0;width:360px;height:100vh;z-index:2147483645;transform:translateX(100%);transition:transform 0.25s ease;box-shadow:none;`;
document.documentElement.appendChild(panelHost);

const shadow = panelHost.attachShadow({ mode: 'open' });

// Inject styles into shadow DOM
const panelStyle = document.createElement('style');
panelStyle.textContent = `
  :host { all: initial; }
  #jm-panel-inner {
    width: 100%; height: 100%;
    background: white;
    box-shadow: -4px 0 24px rgba(0,0,0,0.12);
    overflow-y: auto;
    font-family: system-ui, -apple-system, sans-serif;
    font-size: 13px;
    color: #1e293b;
    box-sizing: border-box;
  }
  * { box-sizing: border-box; }
  input, select, button { font-family: inherit; }
`;
shadow.appendChild(panelStyle);

const panelInner = document.createElement('div');
panelInner.id = 'jm-panel-inner';
shadow.appendChild(panelInner);

// ─── Overlay, Tooltip, Toast (on the page, outside shadow) ──────

const overlay = document.createElement('div');
overlay.id = 'jm-overlay';
overlay.style.cssText = `position:fixed;pointer-events:none;border:2px solid #2563eb;background:rgba(37,99,235,0.08);border-radius:4px;z-index:2147483644;display:none;transition:all 0.08s ease;`;

const tooltip = document.createElement('div');
tooltip.id = 'jm-tooltip';
tooltip.style.cssText = `position:fixed;pointer-events:none;background:#1e293b;color:white;font-family:system-ui,sans-serif;font-size:11px;padding:4px 8px;border-radius:4px;z-index:2147483646;display:none;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.3);`;

const toast = document.createElement('div');
toast.id = 'jm-toast';
toast.style.cssText = `position:fixed;top:16px;left:50%;transform:translateX(-50%);background:#1e293b;color:white;font-family:system-ui,sans-serif;font-size:13px;padding:10px 20px;border-radius:8px;z-index:2147483647;display:none;box-shadow:0 4px 16px rgba(0,0,0,0.3);text-align:center;max-width:360px;`;

document.documentElement.appendChild(overlay);
document.documentElement.appendChild(tooltip);
document.documentElement.appendChild(toast);

function showToast(msg: string, ms = 3000) {
  toast.textContent = msg;
  toast.style.display = 'block';
  setTimeout(() => { toast.style.display = 'none'; }, ms);
}

// ─── Badge ──────────────────────────────────────────────────────

const badgeEl = document.createElement('div');
badgeEl.id = 'jm-badge';
badgeEl.innerHTML = 'JM';
badgeEl.style.cssText = `position:fixed;bottom:16px;right:16px;width:36px;height:36px;background:#2563eb;color:white;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:bold;font-family:system-ui,sans-serif;cursor:pointer;z-index:2147483647;box-shadow:0 2px 8px rgba(0,0,0,0.2);transition:all 0.2s ease;user-select:none;`;
document.body.appendChild(badgeEl);

const pulseStyle = document.createElement('style');
pulseStyle.textContent = `@keyframes jm-pulse{0%,100%{box-shadow:0 0 0 0 rgba(22,163,74,0.5)}50%{box-shadow:0 0 0 8px rgba(22,163,74,0)}}`;
document.head.appendChild(pulseStyle);

function updateBadgeStyle() {
  if (inspectActive) {
    badgeEl.style.background = '#16a34a';
    badgeEl.innerHTML = '\u25CE';
    badgeEl.style.animation = 'jm-pulse 1.5s ease infinite';
  } else {
    badgeEl.style.background = '#2563eb';
    badgeEl.innerHTML = 'JM';
    badgeEl.style.animation = 'none';
  }
  // Shift badge left when panel is open
  badgeEl.style.right = panelOpen ? '376px' : '16px';
}

// ─── Panel Toggle ───────────────────────────────────────────────

function renderPanel() {
  if (!reactRoot) {
    reactRoot = createRoot(panelInner);
  }
  reactRoot.render(createElement(Panel, {
    onClose: () => togglePanel(),
    onToggleInspect: () => toggleInspect(),
    inspectActive,
  }));
}

function togglePanel() {
  panelOpen = !panelOpen;
  panelHost.style.transform = panelOpen ? 'translateX(0)' : 'translateX(100%)';
  panelHost.style.boxShadow = panelOpen ? '-4px 0 24px rgba(0,0,0,0.12)' : 'none';
  if (panelOpen) {
    renderPanel();
    // Refresh data (journeys, GA4 events, custom events) every time panel opens
    const refresh = (window as any).__jmRefreshData;
    if (refresh) refresh();
  }
  updateBadgeStyle();
}

// ─── Inspect Mode ───────────────────────────────────────────────

function isOwn(el: HTMLElement) { return el?.id?.startsWith('jm-'); }

function positionOverlay(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  overlay.style.left = `${r.left - 2}px`;
  overlay.style.top = `${r.top - 2}px`;
  overlay.style.width = `${r.width + 4}px`;
  overlay.style.height = `${r.height + 4}px`;
  overlay.style.display = 'block';
}

function positionTooltip(el: HTMLElement, d: DetectedEvent) {
  const r = el.getBoundingClientRect();
  const c = d.confidence === 'high' ? '#22c55e' : d.confidence === 'medium' ? '#eab308' : '#ef4444';
  const lbl = d.eventType === 'ENHANCED_MEASUREMENT' ? 'Enhanced' : d.eventType === 'RECOMMENDED' ? 'Recommended' : 'Custom';
  tooltip.innerHTML = `<span style="display:inline-block;width:6px;height:6px;border-radius:50%;background:${c};margin-right:4px"></span><b>${d.eventName}</b> <span style="opacity:0.6;margin-left:4px">${lbl}</span>`;
  tooltip.style.display = 'block';
  let top = r.top - 30;
  if (top < 4) top = r.bottom + 6;
  tooltip.style.left = `${Math.max(4, r.left)}px`;
  tooltip.style.top = `${top}px`;
}

function handleMouseMove(e: MouseEvent) {
  if (!inspectActive) return;
  const t = e.target as HTMLElement;
  if (isOwn(t) || panelHost.contains(t)) return;
  positionOverlay(t);
  const info = collectElementInfo(t, window.location.href);
  positionTooltip(t, detectEvent(info));
}

function handleMouseOut(e: MouseEvent) {
  if (!e.relatedTarget || (e.relatedTarget as HTMLElement) === document.documentElement) {
    overlay.style.display = 'none';
    tooltip.style.display = 'none';
  }
}

function cropScreenshot(
  dataUrl: string,
  rect: { viewportX: number; viewportY: number; width: number; height: number; devicePixelRatio: number },
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const dpr = rect.devicePixelRatio || 1;
      const pad = 12;
      const sx = Math.max(0, (rect.viewportX - pad) * dpr);
      const sy = Math.max(0, (rect.viewportY - pad) * dpr);
      const sw = Math.min(img.width - sx, (rect.width + pad * 2) * dpr);
      const sh = Math.min(img.height - sy, (rect.height + pad * 2) * dpr);
      if (sw <= 0 || sh <= 0) { resolve(dataUrl); return; }
      const c = document.createElement('canvas');
      c.width = sw; c.height = sh;
      c.getContext('2d')!.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      resolve(c.toDataURL('image/png'));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

async function handleClick(e: MouseEvent) {
  if (!inspectActive) return;
  const target = e.target as HTMLElement;
  if (isOwn(target) || panelHost.contains(target)) return;
  if (!isContextValid()) { disableInspect(); return; }

  e.preventDefault();
  e.stopPropagation();
  e.stopImmediatePropagation();

  const info = collectElementInfo(target, window.location.href);
  const detected = detectEvent(info);
  const rect = target.getBoundingClientRect();
  const elemRect = { viewportX: rect.left, viewportY: rect.top, width: rect.width, height: rect.height, devicePixelRatio: window.devicePixelRatio };

  overlay.style.display = 'none';
  tooltip.style.display = 'none';

  let screenshotDataUrl: string | null = null;
  try {
    const resp = await chrome.runtime.sendMessage({ type: 'CAPTURE_ELEMENT' });
    if (resp?.dataUrl) screenshotDataUrl = await cropScreenshot(resp.dataUrl, elemRect);
  } catch {}

  const data: DetectionData = {
    detected,
    screenshotDataUrl,
    pageUrl: window.location.href,
    pageTitle: document.title,
  };

  // Open panel if not open, then push detection directly
  if (!panelOpen) togglePanel();
  // Push detection to React panel via window bridge
  const setter = (window as any).__jmSetDetection;
  if (setter) setter(data);

  positionOverlay(target);
}

function enableInspect() {
  inspectActive = true;
  updateBadgeStyle();
  renderPanel(); // re-render to update button state
  document.addEventListener('mousemove', handleMouseMove, true);
  document.addEventListener('mouseout', handleMouseOut, true);
  document.addEventListener('click', handleClick, true);
  document.body.style.cursor = 'crosshair';
}

function disableInspect() {
  inspectActive = false;
  updateBadgeStyle();
  overlay.style.display = 'none';
  tooltip.style.display = 'none';
  renderPanel();
  document.removeEventListener('mousemove', handleMouseMove, true);
  document.removeEventListener('mouseout', handleMouseOut, true);
  document.removeEventListener('click', handleClick, true);
  document.body.style.cursor = '';
}

function toggleInspect() {
  inspectActive ? disableInspect() : enableInspect();
}

// ─── Message Listener ───────────────────────────────────────────

try {
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type === 'TOGGLE_PANEL') {
      togglePanel();
      sendResponse({ panelOpen });
      return;
    }
    if (message.type === 'TOGGLE_INSPECT') {
      toggleInspect();
      sendResponse({ active: inspectActive });
      return;
    }
    if (message.type === 'GET_INSPECT_STATE') {
      sendResponse({ active: inspectActive });
      return;
    }
  });
} catch {}

// Badge click → toggle panel
badgeEl.addEventListener('click', () => {
  if (!isContextValid()) return;
  togglePanel();
});

} // end double-injection guard
