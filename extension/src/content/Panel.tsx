import { useState, useEffect, useMemo, useCallback } from 'react';
import Fuse from 'fuse.js';
import { extensionApi } from '../api/client';
import { enqueue, getQueueSize } from '../lib/offlineQueue';
import { toSnakeCase } from '@journey-map/shared';

// ─── Types ──────────────────────────────────────────────────────

interface Journey {
  id: string;
  name: string;
  funnels?: { id: string; name: string; eventCount: number }[];
}

interface Param {
  name: string;
  type: 'string' | 'number' | 'boolean';
  required: boolean | 'rec';
  example_value: string;
  description: string;
}

export interface DetectionData {
  detected: {
    eventName: string;
    eventType: string;
    confidence: 'high' | 'medium' | 'low';
    parameters: Param[];
    reasoning: string;
  };
  screenshotDataUrl: string | null;
  pageUrl: string;
  pageTitle: string;
}

interface PanelProps {
  onClose: () => void;
  onToggleInspect: () => void;
  inspectActive: boolean;
}

// ─── Confidence badge colors ────────────────────────────────────
const CONF: Record<string, string> = {
  high: 'background:#dcfce7;color:#15803d',
  medium: 'background:#fef9c3;color:#a16207',
  low: 'background:#fee2e2;color:#dc2626',
};
const TYPE_COLORS: Record<string, string> = {
  ENHANCED_MEASUREMENT: 'background:#dbeafe;color:#1d4ed8',
  RECOMMENDED: 'background:#dcfce7;color:#15803d',
  CUSTOM: 'background:#fef3c7;color:#b45309',
};
const TYPE_LABELS: Record<string, string> = {
  ENHANCED_MEASUREMENT: 'Enhanced',
  RECOMMENDED: 'Recommended',
  CUSTOM: 'Custom',
};

// ─── Inline Items Editor (for extension panel) ─────────────────

import { GA4_ITEM_PARAMETERS } from '@journey-map/shared';

const MANDATORY_ITEM_FIELDS = GA4_ITEM_PARAMETERS.filter((p) => p.required === true);
const OPTIONAL_ITEM_FIELDS = GA4_ITEM_PARAMETERS.filter((p) => p.required !== true);

function itemFieldDef(name: string) { return GA4_ITEM_PARAMETERS.find((p) => p.name === name); }

function ExtItemsEditor({ value, onChange, S }: { value: string; onChange: (v: string) => void; S: any }) {
  let items: Record<string, string>[];
  try { items = JSON.parse(value); if (!Array.isArray(items)) items = []; } catch { items = []; }

  function update(ni: Record<string, string>[]) { onChange(JSON.stringify(ni)); }
  function newItem(): Record<string, string> {
    const item: Record<string, string> = {};
    for (const f of MANDATORY_ITEM_FIELDS) item[f.name] = '';
    return item;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={S.paramLabel}>Items ({items.length})</span>
        <button onClick={() => update([...items, newItem()])} style={{ ...S.removeBtn, color: '#2563eb' }}>+ Add Item</button>
      </div>
      {items.map((item, idx) => {
        const keys = Object.keys(item);
        const unused = OPTIONAL_ITEM_FIELDS.filter((f) => !keys.includes(f.name));
        return (
          <div key={idx} style={{ border: '1px solid #e2e8f0', borderRadius: 4, background: '#fafafa', overflow: 'hidden' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 6px', background: '#f1f5f9' }}>
              <span style={{ fontSize: 10, fontWeight: 600, color: '#64748b' }}>Item {idx + 1}{item.item_id ? ` — ${item.item_id}` : ''}</span>
              <button onClick={() => update(items.filter((_, i) => i !== idx))} style={S.removeBtn}>&times;</button>
            </div>
            {/* Column headers */}
            <div style={{ display: 'grid', gridTemplateColumns: '80px 40px 32px 1fr', gap: 2, padding: '2px 6px', fontSize: 8, color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' as const }}>
              <span>Name</span><span>Type</span><span>Req</span><span>Value</span>
            </div>
            {keys.map((key) => {
              const def = itemFieldDef(key);
              const mandatory = def?.required === true;
              return (
                <div key={key} style={{ display: 'grid', gridTemplateColumns: '80px 40px 32px 1fr', gap: 2, padding: '2px 6px', alignItems: 'center', borderTop: '1px solid #f1f5f9' }}>
                  <span style={{ fontSize: 9, fontFamily: 'monospace', color: '#475569', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={def?.description}>{key}</span>
                  <span style={{ fontSize: 8, padding: '1px 3px', borderRadius: 3, textAlign: 'center', background: def?.type === 'number' ? '#f3e8ff' : '#e0f2fe', color: def?.type === 'number' ? '#7c3aed' : '#0284c7' }}>{def?.type || 'str'}</span>
                  <span style={{ fontSize: 8, color: mandatory ? '#dc2626' : '#94a3b8', fontWeight: mandatory ? 700 : 400 }}>{mandatory ? 'Yes' : 'No'}</span>
                  <div style={{ display: 'flex', gap: 2, alignItems: 'center' }}>
                    <input
                      value={item[key]}
                      onChange={(e) => { const n = [...items]; n[idx] = { ...n[idx], [key]: e.target.value }; update(n); }}
                      placeholder={def?.example_value || ''}
                      style={{ ...S.paramInput, fontSize: 10, flex: 1 }}
                    />
                    {!mandatory && (
                      <button onClick={() => { const n = [...items]; const { [key]: _, ...rest } = n[idx]; n[idx] = rest; update(n); }} style={{ ...S.removeBtn, fontSize: 10, padding: 0 }}>&times;</button>
                    )}
                  </div>
                </div>
              );
            })}
            {/* Add optional field */}
            <div style={{ padding: '4px 6px', borderTop: '1px solid #f1f5f9' }}>
              <select
                onChange={(e) => { if (e.target.value) { const n = [...items]; n[idx] = { ...n[idx], [e.target.value]: '' }; update(n); e.target.value = ''; } }}
                style={{ ...S.paramInput, fontSize: 10, color: '#2563eb' }}
                defaultValue=""
              >
                <option value="">+ Add optional field ({unused.length} available)...</option>
                {unused.map((f) => <option key={f.name} value={f.name}>{f.name} ({f.type}) — {f.description}</option>)}
              </select>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Component ──────────────────────────────────────────────────

export function Panel({ onClose, onToggleInspect, inspectActive }: PanelProps) {
  const [connected, setConnected] = useState(true);
  const [domain, setDomain] = useState<any>(null);
  const [domainStatus, setDomainStatus] = useState<'loading' | 'found' | 'not_found'>('loading');
  const [goals, setGoals] = useState<any[]>([]);
  const [selectedGoalId, setSelectedGoalId] = useState('');
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [ga4Events, setGa4Events] = useState<any[]>([]);
  const [selectedJourneyId, setSelectedJourneyId] = useState('');
  const [selectedFunnelId, setSelectedFunnelId] = useState('');
  const [eventName, setEventName] = useState('');
  const [eventType, setEventType] = useState('CUSTOM');
  const [parameters, setParameters] = useState<Param[]>([]);
  const [status, setStatus] = useState('');
  const [queueSize, setQueueSize] = useState(0);
  const [showAutocomplete, setShowAutocomplete] = useState(false);
  const [detection, setDetection] = useState<DetectionData | null>(null);
  const [expandedParam, setExpandedParam] = useState<number | null>(null);

  // Expose setDetection so content script can call it directly
  useEffect(() => {
    (window as any).__jmSetDetection = (data: DetectionData) => {
      setDetection(data);
      setEventName(data.detected.eventName);
      setEventType(data.detected.eventType);
      setParameters([...data.detected.parameters]);
      flash('Element detected');
    };
    return () => { delete (window as any).__jmSetDetection; };
  }, []);

  useEffect(() => { loadData(); }, []);

  // Expose refresh so content script can trigger it when panel opens
  useEffect(() => {
    (window as any).__jmRefreshData = loadData;
    return () => { delete (window as any).__jmRefreshData; };
  }, []);

  async function loadData() {
    try {
      const available = await extensionApi.isAvailable();
      setConnected(available);
      if (!available) return;

      // Auto-detect domain
      const hostname = window.location.hostname;
      const detectedDomain = await extensionApi.getDomainByHostname(hostname);
      setDomain(detectedDomain);
      setDomainStatus(detectedDomain ? 'found' : 'not_found');

      // Load goals for domain
      let domainGoals: any[] = [];
      if (detectedDomain) {
        domainGoals = await extensionApi.getGoals(detectedDomain.id);
        setGoals(domainGoals);
        // Auto-select first goal if none selected
        if (!selectedGoalId && domainGoals.length > 0) {
          setSelectedGoalId(domainGoals[0].id);
        }
      }

      // Load journeys for selected goal, GA4 events, custom events
      const activeGoalId = selectedGoalId || (domainGoals.length > 0 ? domainGoals[0].id : undefined);
      const [j, ga4, custom] = await Promise.all([
        activeGoalId ? extensionApi.getJourneys(activeGoalId) : Promise.resolve([]),
        extensionApi.getGA4Events(),
        extensionApi.getCustomEvents(),
      ]);
      const customWithType = (custom || []).map((e: any) => ({ ...e, eventType: 'CUSTOM', category: 'Custom', description: e.description || 'Custom event' }));
      const seen = new Set<string>();
      const merged: any[] = [];
      for (const ev of [...ga4, ...customWithType]) {
        if (!seen.has(ev.name)) { seen.add(ev.name); merged.push(ev); }
      }
      setJourneys(j);
      setGa4Events(merged);
    } catch { setConnected(false); }
    setQueueSize(await getQueueSize());
  }

  function flash(msg: string) {
    setStatus(msg);
    setTimeout(() => setStatus(''), 3000);
  }

  // Autocomplete
  const fuse = useMemo(() => new Fuse(ga4Events, { keys: ['name', 'description'], threshold: 0.4 }), [ga4Events]);
  const suggestions = useMemo(() => {
    if (!eventName.trim()) return ga4Events.slice(0, 10);
    return fuse.search(eventName, { limit: 10 }).map((r) => r.item);
  }, [eventName, fuse, ga4Events]);

  // Find journey recursively (including sub-journeys)
  function findJourney(list: Journey[], id: string): Journey | undefined {
    for (const j of list) {
      if (j.id === id) return j;
      const sub = findJourney((j as any).subJourneys || [], id);
      if (sub) return sub;
    }
    return undefined;
  }

  // Flatten journey tree into <option> elements with indent
  function flattenJourneys(list: any[], depth = 0): any[] {
    const result: any[] = [];
    for (const j of list) {
      const prefix = '\u00A0\u00A0'.repeat(depth) + (depth > 0 ? '└ ' : '');
      result.push(<option key={j.id} value={j.id}>{prefix}{j.name}</option>);
      if (j.subJourneys?.length) result.push(...flattenJourneys(j.subJourneys, depth + 1));
    }
    return result;
  }

  const selectedJourney = findJourney(journeys, selectedJourneyId);
  const funnels = selectedJourney?.funnels || [];

  function selectEvent(ev: any) {
    setEventName(ev.name);
    setEventType(ev.eventType);
    setParameters(ev.parameters || []);
    setShowAutocomplete(false);
  }

  function clearDetection() {
    setDetection(null);
    setEventName('');
    setEventType('CUSTOM');
    setParameters([]);
    setExpandedParam(null);
    setShowAutocomplete(false);
  }

  // Select a different event from autocomplete — keep screenshot
  function selectEventKeepScreenshot(ev: any) {
    setEventName(ev.name);
    setEventType(ev.eventType);
    setParameters(ev.parameters || []);
    setShowAutocomplete(false);
    setExpandedParam(null);
  }

  function updateParam(idx: number, updates: Partial<Param>) {
    setParameters((prev) => prev.map((p, i) => i === idx ? { ...p, ...updates } : p));
  }

  function removeParam(idx: number) {
    setParameters((prev) => prev.filter((_, i) => i !== idx));
    setExpandedParam(null);
  }

  function addParam() {
    setParameters((prev) => [...prev, { name: '', type: 'string', required: false, example_value: '', description: '' }]);
    setExpandedParam(parameters.length);
  }

  async function handleSave() {
    if (!eventName.trim() || !selectedJourneyId) return;
    const data: any = { name: eventName, eventType, parameters, isNewCustom: eventType === 'CUSTOM' };
    if (selectedFunnelId) data.funnelId = selectedFunnelId;
    else data.journeyId = selectedJourneyId;

    try {
      if (connected) {
        const event = await extensionApi.createEvent(data);
        if (detection?.screenshotDataUrl) {
          try {
            const res = await fetch(detection.screenshotDataUrl);
            const blob = await res.blob();
            const { url } = await extensionApi.uploadScreenshot(blob, 'element-screenshot.png');
            await fetch(`https://event-manager-api-hazel.vercel.app/api/events/${event.id}`, {
              method: 'PUT', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ screenshotUrl: url }),
            });
          } catch {}
        }
        if (eventType === 'CUSTOM') await extensionApi.saveCustomEvent({ name: eventName, parameters });
        flash('Event saved!');
        // Refresh data so new custom events + journeys are available
        loadData();
      } else {
        await enqueue({ method: 'POST', url: '/events', body: JSON.stringify(data) });
        setQueueSize((s) => s + 1);
        flash('Queued for sync');
      }
    } catch (err: any) { flash(`Error: ${err.message}`); }
    clearDetection();
  }

  async function handleScreenshot() {
    try {
      const resp = await chrome.runtime.sendMessage({ type: 'CAPTURE_SCREENSHOT' });
      if (resp?.error) { flash(resp.error); return; }
      const res = await fetch(resp.dataUrl);
      const blob = await res.blob();
      const { url } = await extensionApi.uploadScreenshot(blob, 'screenshot.png');
      flash(`Screenshot saved`);
    } catch (err: any) { flash(`Error: ${err.message}`); }
  }

  function handleFlush() {
    chrome.runtime.sendMessage({ type: 'FLUSH_QUEUE' }, (resp) => {
      if (resp?.flushed > 0) { flash(`Synced ${resp.flushed} items`); setQueueSize((s) => Math.max(0, s - resp.flushed)); }
      else flash('Nothing to sync');
    });
  }

  // ─── Inline styles (Shadow DOM — no Tailwind) ─────────────────
  const S = {
    panel: { fontFamily: 'system-ui,-apple-system,sans-serif', fontSize: '13px', color: '#1e293b', padding: '12px', display: 'flex', flexDirection: 'column' as const, gap: '10px', height: '100%', overflowY: 'auto' as const, boxSizing: 'border-box' as const },
    header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
    title: { fontWeight: 700, fontSize: '15px' },
    closeBtn: { background: 'none', border: 'none', fontSize: '18px', cursor: 'pointer', color: '#94a3b8', padding: '4px' },
    statusDot: (on: boolean) => ({ width: 7, height: 7, borderRadius: '50%', background: on ? '#22c55e' : '#eab308', display: 'inline-block', marginRight: 4 }),
    btn: (bg: string, color: string) => ({ background: bg, color, border: 'none', borderRadius: '6px', padding: '8px 12px', fontSize: '12px', fontWeight: 600, cursor: 'pointer', flex: 1, textAlign: 'center' as const }),
    btnDisabled: { opacity: 0.5, pointerEvents: 'none' as const },
    inspectBtn: (active: boolean) => ({ background: active ? '#16a34a' : '#f1f5f9', color: active ? 'white' : '#475569', border: active ? '2px solid #86efac' : '1px solid #e2e8f0', borderRadius: '8px', padding: '10px', fontSize: '12px', fontWeight: 600, cursor: 'pointer', textAlign: 'center' as const, transition: 'all 0.15s' }),
    select: { width: '100%', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '6px 8px', fontSize: '12px', background: 'white' },
    input: { width: '100%', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '6px 8px', fontSize: '12px', fontFamily: 'monospace', boxSizing: 'border-box' as const },
    label: { fontSize: '11px', fontWeight: 600, color: '#64748b', marginBottom: '2px', display: 'block' },
    badge: (style: string) => ({ fontSize: '10px', padding: '1px 6px', borderRadius: '9999px', fontWeight: 600, display: 'inline-block', ...Object.fromEntries(style.split(';').map((s) => s.split(':').map((v) => v.trim()))) }),
    card: { border: '1px solid #bfdbfe', borderRadius: '8px', background: '#eff6ff', padding: '10px', display: 'flex', flexDirection: 'column' as const, gap: '8px' },
    paramRow: { border: '1px solid #e2e8f0', borderRadius: '6px', background: 'white', overflow: 'hidden' },
    paramHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 8px', cursor: 'pointer', fontSize: '12px' },
    paramBody: { padding: '8px', borderTop: '1px solid #f1f5f9', display: 'flex', flexDirection: 'column' as const, gap: '6px' },
    paramInput: { width: '100%', border: '1px solid #e2e8f0', borderRadius: '4px', padding: '4px 6px', fontSize: '11px', boxSizing: 'border-box' as const },
    paramLabel: { fontSize: '10px', color: '#94a3b8', marginBottom: '1px', display: 'block' },
    row: { display: 'flex', gap: '6px' },
    autocomplete: { position: 'absolute' as const, zIndex: 10, width: '100%', marginTop: '2px', background: 'white', border: '1px solid #e2e8f0', borderRadius: '6px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', maxHeight: '160px', overflowY: 'auto' as const },
    acItem: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 8px', cursor: 'pointer', fontSize: '11px', borderBottom: '1px solid #f8fafc' },
    statusBar: { fontSize: '11px', textAlign: 'center' as const, color: '#64748b', background: '#f8fafc', borderRadius: '6px', padding: '6px' },
    screenshot: { maxHeight: '100px', width: '100%', objectFit: 'contain' as const, borderRadius: '4px', border: '1px solid #e2e8f0' },
    link: { fontSize: '11px', color: '#2563eb', textAlign: 'center' as const, cursor: 'pointer', background: 'none', border: 'none', padding: '4px' },
    removeBtn: { fontSize: '11px', color: '#ef4444', cursor: 'pointer', background: 'none', border: 'none', padding: '2px 4px' },
  };

  return (
    <div style={S.panel}>
      {/* Header */}
      <div style={S.header}>
        <div>
          <span style={S.title}>Journey Map</span>
          <span style={{ marginLeft: 8 }}>
            <span style={S.statusDot(connected)} />
            <span style={{ fontSize: 11, color: '#94a3b8' }}>{connected ? 'Connected' : 'Offline'}</span>
          </span>
          {queueSize > 0 && (
            <button onClick={handleFlush} style={{ ...S.link, marginLeft: 6 }}>Sync ({queueSize})</button>
          )}
        </div>
        <button onClick={onClose} style={S.closeBtn}>&times;</button>
      </div>

      {/* Domain indicator */}
      <div style={{ background: domain ? '#f0fdf4' : '#fef2f2', border: `1px solid ${domain ? '#bbf7d0' : '#fecaca'}`, borderRadius: '6px', padding: '6px 10px', display: 'flex', alignItems: 'center', gap: 6, fontSize: 11 }}>
        <span style={{ width: 7, height: 7, borderRadius: '50%', background: domain ? '#22c55e' : '#ef4444', display: 'inline-block', flexShrink: 0 }} />
        {domainStatus === 'loading' && <span style={{ color: '#64748b' }}>Detecting domain...</span>}
        {domain && <span style={{ color: '#15803d' }}><strong>{domain.name}</strong> <span style={{ opacity: 0.6 }}>({domain.hostname})</span></span>}
        {domainStatus === 'not_found' && (
          <span style={{ color: '#dc2626' }}>
            <strong>{window.location.hostname}</strong> — not registered. Add it in the web app.
          </span>
        )}
      </div>

      {/* Inspect toggle */}
      <button onClick={onToggleInspect} style={{ ...S.inspectBtn(inspectActive), ...(!domain ? { opacity: 0.5, pointerEvents: 'none' as const } : {}) }}>
        {inspectActive ? '\u25CE Inspecting... click any element' : '\u2316 Inspect Element'}
      </button>

      {/* Detection card */}
      {detection && (
        <div style={S.card}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: '#1e40af' }}>Detected Event</span>
            <button onClick={clearDetection} style={S.closeBtn}>&times;</button>
          </div>

          {/* Event name (editable with autocomplete) */}
          <div style={{ position: 'relative' }}>
            <span style={S.label}>Event Name</span>
            <input
              value={eventName}
              onChange={(e) => { setEventName(toSnakeCase(e.target.value)); setShowAutocomplete(true); setEventType('CUSTOM'); }}
              onFocus={() => setShowAutocomplete(true)}
              onBlur={() => setTimeout(() => setShowAutocomplete(false), 200)}
              style={{ ...S.input, fontWeight: 600 }}
              placeholder="Type to search GA4 events..."
            />
            {showAutocomplete && suggestions.length > 0 && (
              <div style={S.autocomplete}>
                {suggestions.map((ev: any) => (
                  <div key={ev.name} style={S.acItem} onMouseDown={() => selectEventKeepScreenshot(ev)}>
                    <span style={{ fontFamily: 'monospace' }}>{ev.name}</span>
                    <span style={S.badge(TYPE_COLORS[ev.eventType] || TYPE_COLORS.CUSTOM)}>
                      {TYPE_LABELS[ev.eventType] || 'Custom'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Type + confidence */}
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={S.badge(TYPE_COLORS[eventType] || TYPE_COLORS.CUSTOM)}>
              {TYPE_LABELS[eventType] || 'Custom'}
            </span>
            <span style={S.badge(CONF[detection.detected.confidence])}>
              {detection.detected.confidence}
            </span>
          </div>

          {/* Reasoning */}
          <div style={{ fontSize: 11, color: '#64748b', fontStyle: 'italic' }}>{detection.detected.reasoning}</div>

          {/* Screenshot */}
          {detection.screenshotDataUrl && (
            <img src={detection.screenshotDataUrl} alt="Element" style={S.screenshot} />
          )}
        </div>
      )}

      {/* Parameters (always editable) */}
      {(detection || parameters.length > 0) && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
            <span style={S.label}>Parameters ({parameters.length})</span>
            <button onClick={addParam} style={{ ...S.link, fontSize: 11 }}>+ Add</button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {parameters.map((p, i) => (
              <div key={i} style={S.paramRow}>
                <div
                  style={S.paramHeader}
                  onClick={() => setExpandedParam(expandedParam === i ? null : i)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontFamily: 'monospace', fontSize: 11 }}>{p.name || '(unnamed)'}</span>
                    <span style={{ fontSize: 10, color: '#94a3b8' }}>{p.type === 'array' ? 'Array<Item>' : p.type}</span>
                    {p.required === true && <span style={{ fontSize: 10, color: '#ef4444' }}>req</span>}
                    {p.required === 'rec' && <span style={{ fontSize: 10, color: '#eab308' }}>rec</span>}
                    {(p as any).isPII && <span style={{ fontSize: 9, color: '#dc2626', background: '#fee2e2', padding: '0 3px', borderRadius: 3 }}>PII</span>}
                  </div>
                  <span style={{ color: '#94a3b8', fontSize: 10 }}>{expandedParam === i ? '\u25B2' : '\u25BC'}</span>
                </div>
                {expandedParam === i && (
                  <div style={S.paramBody}>
                    <div>
                      <span style={S.paramLabel}>Name</span>
                      <input value={p.name} onChange={(e) => updateParam(i, { name: toSnakeCase(e.target.value) })} style={{ ...S.paramInput, fontFamily: 'monospace' }} />
                    </div>
                    <div style={S.row}>
                      <div style={{ flex: 1 }}>
                        <span style={S.paramLabel}>Type</span>
                        <select value={p.type} onChange={(e) => updateParam(i, { type: e.target.value as any })} style={S.paramInput}>
                          <option value="string">string</option>
                          <option value="number">number</option>
                          <option value="boolean">boolean</option>
                          <option value="array">Array&lt;Item&gt;</option>
                        </select>
                      </div>
                      <div style={{ flex: 1 }}>
                        <span style={S.paramLabel}>Required</span>
                        <select value={String(p.required)} onChange={(e) => updateParam(i, { required: e.target.value === 'true' ? true : e.target.value === 'rec' ? 'rec' : false })} style={S.paramInput}>
                          <option value="false">Optional</option>
                          <option value="true">Required</option>
                          <option value="rec">Recommended</option>
                        </select>
                      </div>
                    </div>
                    {p.type === 'array' ? (
                      <ExtItemsEditor value={p.example_value || '[]'} onChange={(v) => updateParam(i, { example_value: v })} S={S} />
                    ) : (
                      <div>
                        <span style={S.paramLabel}>Example Value</span>
                        <input value={p.example_value} onChange={(e) => updateParam(i, { example_value: e.target.value })} style={S.paramInput} />
                      </div>
                    )}
                    <div>
                      <span style={S.paramLabel}>Description</span>
                      <input value={p.description} onChange={(e) => updateParam(i, { description: e.target.value })} style={S.paramInput} />
                    </div>
                    <button onClick={() => removeParam(i)} style={S.removeBtn}>Remove parameter</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Event name (manual mode — no detection) */}
      {!detection && (
        <div style={{ position: 'relative' }}>
          <span style={S.label}>Event Name</span>
          <input
            value={eventName}
            onChange={(e) => { setEventName(toSnakeCase(e.target.value)); setShowAutocomplete(true); setEventType('CUSTOM'); }}
            onFocus={() => setShowAutocomplete(true)}
            onBlur={() => setTimeout(() => setShowAutocomplete(false), 200)}
            style={S.input}
            placeholder="e.g. purchase, page_view"
          />
          {showAutocomplete && suggestions.length > 0 && (
            <div style={S.autocomplete}>
              {suggestions.map((ev: any) => (
                <div key={ev.name} style={S.acItem} onMouseDown={() => selectEvent(ev)}>
                  <span style={{ fontFamily: 'monospace' }}>{ev.name}</span>
                  <span style={S.badge(TYPE_COLORS[ev.eventType] || TYPE_COLORS.CUSTOM)}>
                    {TYPE_LABELS[ev.eventType] || 'Custom'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Goal selector */}
      {goals.length > 0 && (
        <div>
          <span style={S.label}>Goal</span>
          <select value={selectedGoalId} onChange={async (e) => {
            setSelectedGoalId(e.target.value);
            setSelectedJourneyId(''); setSelectedFunnelId('');
            if (e.target.value) {
              const j = await extensionApi.getJourneys(e.target.value);
              setJourneys(j);
            } else { setJourneys([]); }
          }} style={S.select}>
            <option value="">Select a goal...</option>
            {goals.map((g: any) => <option key={g.id} value={g.id}>{g.name} ({g.type})</option>)}
          </select>
        </div>
      )}

      {/* Journey selector (flattened tree with indentation) */}
      <div>
        <span style={S.label}>Journey</span>
        <select value={selectedJourneyId} onChange={(e) => { setSelectedJourneyId(e.target.value); setSelectedFunnelId(''); }} style={S.select}>
          <option value="">Select a journey...</option>
          {flattenJourneys(journeys)}
        </select>
      </div>

      {funnels.length > 0 && (
        <div>
          <span style={S.label}>Funnel (optional)</span>
          <select value={selectedFunnelId} onChange={(e) => setSelectedFunnelId(e.target.value)} style={S.select}>
            <option value="">Standalone event</option>
            {funnels.map((f) => <option key={f.id} value={f.id}>{f.name} ({f.eventCount} slots)</option>)}
          </select>
        </div>
      )}

      {/* Actions */}
      <div style={{ display: 'flex', gap: 6 }}>
        <button
          onClick={handleSave}
          style={{ ...S.btn(detection ? '#16a34a' : '#2563eb', 'white'), ...(!eventName.trim() || !selectedJourneyId ? S.btnDisabled : {}) }}
        >
          {detection ? 'Save Event' : 'Add Event'}
        </button>
        <button onClick={handleScreenshot} style={{ ...S.btn('#f1f5f9', '#475569'), ...(!connected ? S.btnDisabled : {}) }}>
          Screenshot
        </button>
      </div>

      {/* Status */}
      {status && <div style={S.statusBar}>{status}</div>}

      {/* Open in app */}
      <button onClick={() => window.open(`https://event-manager-theta-blue.vercel.app${selectedJourneyId ? `/?journey=${selectedJourneyId}` : ''}`, '_blank')} style={S.link}>
        Open in full app &rarr;
      </button>
    </div>
  );
}
