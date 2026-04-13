import { useState, useEffect, useMemo } from 'react';
import Fuse from 'fuse.js';
import { extensionApi } from '../api/client';
import { enqueue, getQueueSize } from '../lib/offlineQueue';
import { toSnakeCase } from '@journey-map/shared';

interface Journey {
  id: string;
  name: string;
  funnels?: { id: string; name: string; eventCount: number }[];
}

interface DetectedParam {
  name: string;
  type: string;
  required: boolean | 'rec';
  example_value: string;
  description: string;
}

interface DetectionData {
  detected: {
    eventName: string;
    eventType: string;
    confidence: 'high' | 'medium' | 'low';
    parameters: DetectedParam[];
    reasoning: string;
  };
  screenshotDataUrl: string | null;
  pageUrl: string;
  pageTitle: string;
  timestamp: number;
}

const CONFIDENCE_COLORS: Record<string, string> = {
  high: 'bg-green-100 text-green-700',
  medium: 'bg-yellow-100 text-yellow-700',
  low: 'bg-red-100 text-red-700',
};

export default function App() {
  const [connected, setConnected] = useState(true);
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [ga4Events, setGa4Events] = useState<any[]>([]);
  const [selectedJourneyId, setSelectedJourneyId] = useState('');
  const [selectedFunnelId, setSelectedFunnelId] = useState('');
  const [eventName, setEventName] = useState('');
  const [eventType, setEventType] = useState('CUSTOM');
  const [parameters, setParameters] = useState<any[]>([]);
  const [status, setStatus] = useState('');
  const [queueSize, setQueueSize] = useState(0);
  const [showAutocomplete, setShowAutocomplete] = useState(false);

  // Inspect mode
  const [inspectActive, setInspectActive] = useState(false);
  const [detection, setDetection] = useState<DetectionData | null>(null);

  useEffect(() => {
    loadData();
    checkInspectState();
    loadPendingDetection();
  }, []);

  async function loadData() {
    try {
      const available = await extensionApi.isAvailable();
      setConnected(available);
      if (available) {
        const [j, ga4] = await Promise.all([
          extensionApi.getJourneys(),
          extensionApi.getGA4Events(),
        ]);
        setJourneys(j);
        setGa4Events(ga4);
      }
    } catch {
      setConnected(false);
    }
    const size = await getQueueSize();
    setQueueSize(size);
  }

  function checkInspectState() {
    chrome.runtime.sendMessage({ type: 'GET_INSPECT_STATE' }, (response) => {
      if (chrome.runtime.lastError) return;
      setInspectActive(response?.active || false);
    });
  }

  async function loadPendingDetection() {
    // Read from chrome.storage.local — survives popup close + service worker restarts
    const result = await chrome.storage.local.get('jm_pending_detection');
    const data = result.jm_pending_detection as DetectionData | undefined;
    if (data && data.detected) {
      applyDetection(data);
    }
  }

  function applyDetection(data: DetectionData) {
    setDetection(data);
    setEventName(data.detected.eventName);
    setEventType(data.detected.eventType);
    setParameters(data.detected.parameters || []);
  }

  function toggleInspect() {
    chrome.runtime.sendMessage({ type: 'TOGGLE_INSPECT' }, (response) => {
      if (chrome.runtime.lastError) {
        setStatus('Cannot inspect this page');
        setTimeout(() => setStatus(''), 3000);
        return;
      }
      const active = response?.active || false;
      setInspectActive(active);
      if (active) {
        setStatus('Inspect mode on — click any element on the page');
        setTimeout(() => setStatus(''), 3000);
      }
    });
  }

  function dismissDetection() {
    setDetection(null);
    setEventName('');
    setEventType('CUSTOM');
    setParameters([]);
    chrome.runtime.sendMessage({ type: 'CLEAR_DETECTION' });
  }

  const fuse = useMemo(() => new Fuse(ga4Events, {
    keys: ['name', 'description'],
    threshold: 0.4,
  }), [ga4Events]);

  const suggestions = useMemo(() => {
    if (!eventName.trim()) return ga4Events.slice(0, 10);
    return fuse.search(eventName, { limit: 10 }).map((r) => r.item);
  }, [eventName, fuse, ga4Events]);

  const selectedJourney = journeys.find((j) => j.id === selectedJourneyId);
  const funnels = selectedJourney?.funnels || [];

  function handleSelectEvent(ev: any) {
    setEventName(ev.name);
    setEventType(ev.eventType);
    setParameters(ev.parameters || []);
    setShowAutocomplete(false);
  }

  async function handleAddEvent() {
    if (!eventName.trim() || !selectedJourneyId) return;

    const data: any = {
      name: eventName,
      eventType,
      parameters,
      isNewCustom: eventType === 'CUSTOM',
    };
    if (selectedFunnelId) {
      data.funnelId = selectedFunnelId;
    } else {
      data.journeyId = selectedJourneyId;
    }

    try {
      if (connected) {
        const event = await extensionApi.createEvent(data);

        // Upload element screenshot if present
        if (detection?.screenshotDataUrl) {
          try {
            const res = await fetch(detection.screenshotDataUrl);
            const blob = await res.blob();
            const { url } = await extensionApi.uploadScreenshot(blob, 'element-screenshot.png');
            await fetch(`http://localhost:3001/api/events/${event.id}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ screenshotUrl: url }),
            });
          } catch {
            // Screenshot upload failed, event still saved
          }
        }

        if (eventType === 'CUSTOM') {
          await extensionApi.saveCustomEvent({ name: eventName, parameters });
        }
        setStatus('Event added!');
      } else {
        await enqueue({ method: 'POST', url: '/events', body: JSON.stringify(data) });
        setQueueSize((s) => s + 1);
        setStatus('Queued for sync');
      }
    } catch (err: any) {
      setStatus(`Error: ${err.message}`);
    }

    dismissDetection();
    setTimeout(() => setStatus(''), 3000);
  }

  async function handleScreenshot() {
    try {
      const response = await chrome.runtime.sendMessage({ type: 'CAPTURE_SCREENSHOT' });
      if (response.error) {
        setStatus(`Screenshot error: ${response.error}`);
        return;
      }
      const res = await fetch(response.dataUrl);
      const blob = await res.blob();
      const { url } = await extensionApi.uploadScreenshot(blob, 'screenshot.png');
      setStatus(`Screenshot saved: ${url}`);
      setTimeout(() => setStatus(''), 3000);
    } catch (err: any) {
      setStatus(`Screenshot error: ${err.message}`);
    }
  }

  function handleFlushQueue() {
    chrome.runtime.sendMessage({ type: 'FLUSH_QUEUE' }, (response) => {
      if (response?.flushed > 0) {
        setStatus(`Synced ${response.flushed} queued items`);
        setQueueSize((s) => Math.max(0, s - response.flushed));
      } else {
        setStatus('Nothing to sync');
      }
      setTimeout(() => setStatus(''), 3000);
    });
  }

  function openInApp() {
    const path = selectedJourneyId ? `/?journey=${selectedJourneyId}` : '/';
    chrome.tabs.create({ url: `http://localhost:5173${path}` });
  }

  return (
    <div className="p-4 space-y-3 text-sm" style={{ width: 380 }}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="font-bold text-base">Journey Map</h1>
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${connected ? 'bg-green-500' : 'bg-yellow-500'}`} />
          <span className="text-xs text-gray-500">{connected ? 'Connected' : 'Offline'}</span>
          {queueSize > 0 && (
            <button onClick={handleFlushQueue} className="text-xs text-blue-600 hover:text-blue-800">
              Sync ({queueSize})
            </button>
          )}
        </div>
      </div>

      {/* Inspect Mode Toggle */}
      <button
        onClick={toggleInspect}
        className={`w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-xs font-medium transition-all ${
          inspectActive
            ? 'bg-green-600 text-white ring-2 ring-green-300'
            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
        }`}
      >
        <span style={{ fontSize: 14 }}>{inspectActive ? '\u25CE' : '\u2316'}</span>
        {inspectActive ? 'Inspecting... (click element on page)' : 'Inspect Element'}
      </button>

      {/* Detection Result Card */}
      {detection && (
        <div className="border border-blue-200 rounded-lg bg-blue-50 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-blue-800">Detected Event</span>
            <button onClick={dismissDetection} className="text-gray-400 hover:text-gray-600 text-sm leading-none">&times;</button>
          </div>

          {/* Event name + type + confidence */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono font-bold text-sm">{detection.detected.eventName}</span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
              detection.detected.eventType === 'ENHANCED_MEASUREMENT' ? 'bg-blue-100 text-blue-700' :
              detection.detected.eventType === 'RECOMMENDED' ? 'bg-green-100 text-green-700' :
              'bg-amber-100 text-amber-700'
            }`}>
              {detection.detected.eventType === 'ENHANCED_MEASUREMENT' ? 'Enhanced' :
               detection.detected.eventType === 'RECOMMENDED' ? 'Recommended' : 'Custom'}
            </span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${CONFIDENCE_COLORS[detection.detected.confidence]}`}>
              {detection.detected.confidence}
            </span>
          </div>

          {/* Reasoning */}
          <p className="text-[11px] text-gray-600 italic">{detection.detected.reasoning}</p>

          {/* Element screenshot */}
          {detection.screenshotDataUrl && (
            <div className="border border-gray-200 rounded overflow-hidden bg-white">
              <img
                src={detection.screenshotDataUrl}
                alt="Element screenshot"
                className="max-h-32 w-full object-contain"
              />
            </div>
          )}

          {/* Parameters preview */}
          {detection.detected.parameters.length > 0 && (
            <div className="space-y-1">
              <span className="text-[10px] font-semibold text-gray-500 uppercase">Parameters ({detection.detected.parameters.length})</span>
              <div className="max-h-24 overflow-y-auto space-y-0.5">
                {detection.detected.parameters.map((param, i) => (
                  <div key={i} className="flex items-center gap-1 text-[11px]">
                    <span className="font-mono text-gray-700">{param.name}</span>
                    {param.example_value && (
                      <span className="text-gray-400 truncate">= "{param.example_value}"</span>
                    )}
                    {param.required === true && <span className="text-red-400">*</span>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Page context */}
          <div className="text-[10px] text-gray-400 truncate">
            {detection.pageTitle} — {detection.pageUrl}
          </div>
        </div>
      )}

      {/* Journey selector */}
      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">Journey</label>
        <select
          value={selectedJourneyId}
          onChange={(e) => { setSelectedJourneyId(e.target.value); setSelectedFunnelId(''); }}
          className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm"
        >
          <option value="">Select a journey...</option>
          {journeys.map((j) => (
            <option key={j.id} value={j.id}>{j.name}</option>
          ))}
        </select>
      </div>

      {/* Funnel selector */}
      {funnels.length > 0 && (
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Funnel (optional)</label>
          <select
            value={selectedFunnelId}
            onChange={(e) => setSelectedFunnelId(e.target.value)}
            className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm"
          >
            <option value="">Standalone event</option>
            {funnels.map((f) => (
              <option key={f.id} value={f.id}>{f.name} ({f.eventCount} slots)</option>
            ))}
          </select>
        </div>
      )}

      {/* Event name with autocomplete (hidden when detection is active to avoid confusion) */}
      {!detection && (
        <div className="relative">
          <label className="block text-xs font-medium text-gray-600 mb-1">Event name</label>
          <input
            value={eventName}
            onChange={(e) => {
              setEventName(toSnakeCase(e.target.value));
              setShowAutocomplete(true);
              setEventType('CUSTOM');
            }}
            onFocus={() => setShowAutocomplete(true)}
            onBlur={() => setTimeout(() => setShowAutocomplete(false), 200)}
            className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm font-mono"
            placeholder="e.g. purchase, page_view"
          />
          {showAutocomplete && suggestions.length > 0 && (
            <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded shadow-lg max-h-40 overflow-y-auto">
              {suggestions.map((ev: any) => (
                <button
                  key={ev.name}
                  className="w-full text-left px-2 py-1.5 text-xs hover:bg-blue-50 flex justify-between"
                  onMouseDown={() => handleSelectEvent(ev)}
                >
                  <span className="font-mono">{ev.name}</span>
                  <span className={`text-[10px] px-1.5 rounded-full ${
                    ev.eventType === 'ENHANCED_MEASUREMENT' ? 'bg-blue-100 text-blue-700' :
                    ev.eventType === 'RECOMMENDED' ? 'bg-green-100 text-green-700' :
                    'bg-amber-100 text-amber-700'
                  }`}>
                    {ev.eventType === 'ENHANCED_MEASUREMENT' ? 'Enhanced' : ev.eventType === 'RECOMMENDED' ? 'Recommended' : 'Custom'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Type display (only when manually entering) */}
      {!detection && eventName && (
        <div className="text-xs text-gray-500">
          Type: <span className="font-medium">{
            eventType === 'ENHANCED_MEASUREMENT' ? 'Enhanced Measurement' :
            eventType === 'RECOMMENDED' ? 'Recommended' : 'Custom'
          }</span>
          {eventType === 'CUSTOM' && (
            <span className="ml-2 text-amber-600">New custom event</span>
          )}
        </div>
      )}

      {/* Parameters summary (only when manually entering) */}
      {!detection && parameters.length > 0 && (
        <div className="text-xs text-gray-500">
          {parameters.length} parameter{parameters.length !== 1 ? 's' : ''} pre-filled
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-2">
        <button
          onClick={handleAddEvent}
          disabled={!eventName.trim() || !selectedJourneyId}
          className={`flex-1 px-3 py-2 text-white rounded text-xs font-medium disabled:opacity-50 ${
            detection ? 'bg-green-600 hover:bg-green-700' : 'bg-blue-600 hover:bg-blue-700'
          }`}
        >
          {detection ? 'Accept & Add' : 'Add Event'}
        </button>
        <button
          onClick={handleScreenshot}
          disabled={!connected}
          className="px-3 py-2 bg-gray-100 text-gray-700 rounded hover:bg-gray-200 disabled:opacity-50 text-xs"
          title="Capture full page screenshot"
        >
          Screenshot
        </button>
      </div>

      {/* Status */}
      {status && (
        <div className="text-xs text-center text-gray-600 bg-gray-50 rounded px-2 py-1.5">
          {status}
        </div>
      )}

      {/* Open in app */}
      <button
        onClick={openInApp}
        className="w-full text-xs text-blue-600 hover:text-blue-800 text-center py-1"
      >
        Open in full app &rarr;
      </button>
    </div>
  );
}
