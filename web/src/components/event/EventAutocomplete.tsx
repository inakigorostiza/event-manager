import { useState, useRef, useEffect, useMemo } from 'react';
import { useGA4Library, useCustomEvents } from '../../hooks/useGA4Library';
import { createEventSearch } from '../../lib/fuzzySearch';
import { enforceSnakeCase } from '../../lib/snakeCase';
import { EventTypeBadge } from './EventTypeBadge';

interface Props {
  value: string;
  onChange: (name: string, eventType: string, parameters: any[]) => void;
}

export function EventAutocomplete({ value, onChange }: Props) {
  const [input, setInput] = useState(value);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const { data: ga4Events = [] } = useGA4Library();
  const { data: customEvents = [] } = useCustomEvents();

  const allEvents = useMemo(() => {
    const custom = customEvents.map((e: any) => ({ ...e, eventType: 'CUSTOM' }));
    return [...ga4Events, ...custom];
  }, [ga4Events, customEvents]);

  const fuse = useMemo(() => createEventSearch(allEvents), [allEvents]);

  const results = useMemo(() => {
    if (!input.trim()) return allEvents.slice(0, 20);
    return fuse.search(input, { limit: 20 }).map((r) => r.item);
  }, [input, fuse, allEvents]);

  // Group results by eventType
  const grouped = useMemo(() => {
    const groups: Record<string, any[]> = {};
    for (const r of results) {
      const key = r.eventType;
      if (!groups[key]) groups[key] = [];
      groups[key].push(r);
    }
    return groups;
  }, [results]);

  const flatResults = results;

  useEffect(() => {
    setInput(value);
  }, [value]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function handleSelect(event: any) {
    setInput(event.name);
    onChange(event.name, event.eventType, event.parameters || []);
    setOpen(false);
  }

  function handleInputChange(raw: string) {
    const snaked = enforceSnakeCase(raw);
    setInput(snaked);
    setOpen(true);
    setActiveIndex(0);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (!open) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, flatResults.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (flatResults[activeIndex]) {
        handleSelect(flatResults[activeIndex]);
      } else if (input.trim()) {
        onChange(input, 'CUSTOM', []);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  }

  const isCustom = input.trim() && !allEvents.some((e: any) => e.name === input);
  const hasInput = input.trim().length > 0;

  function handleCreateCustom() {
    onChange(input, 'CUSTOM', []);
    setOpen(false);
  }

  return (
    <div ref={wrapperRef} className="relative">
      <input
        type="text"
        value={input}
        onChange={(e) => handleInputChange(e.target.value)}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && isCustom && activeIndex === -1) {
            e.preventDefault();
            handleCreateCustom();
            return;
          }
          handleKeyDown(e);
        }}
        placeholder="Search events (e.g. purchase, page_view)..."
        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
      {open && (hasInput || flatResults.length > 0) && (
        <div className="absolute z-30 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-64 overflow-y-auto">
          {/* Create custom event option */}
          {isCustom && (
            <button
              onClick={handleCreateCustom}
              onMouseEnter={() => setActiveIndex(-1)}
              className={`w-full text-left px-3 py-2.5 flex items-center gap-2 border-b border-amber-100 bg-amber-50 hover:bg-amber-100 transition-colors ${
                activeIndex === -1 ? 'bg-amber-100' : ''
              }`}
            >
              <span className="flex items-center justify-center w-5 h-5 rounded-full bg-amber-500 text-white text-xs font-bold shrink-0">+</span>
              <div className="flex-1 min-w-0">
                <span className="text-sm font-medium text-amber-900">Create custom event </span>
                <span className="font-mono text-sm font-bold text-amber-800">{input}</span>
              </div>
              <EventTypeBadge type="CUSTOM" />
            </button>
          )}

          {/* GA4 event results */}
          {Object.entries(grouped).map(([type, events]) => (
            <div key={type}>
              <div className="px-3 py-1.5 text-xs font-semibold text-gray-500 bg-gray-50 sticky top-0">
                {type === 'ENHANCED_MEASUREMENT' ? 'Enhanced Measurement' : type === 'RECOMMENDED' ? 'Recommended' : 'Custom Library'}
              </div>
              {events.map((event: any) => {
                const idx = flatResults.indexOf(event);
                return (
                  <button
                    key={event.name}
                    className={`w-full text-left px-3 py-2 text-sm hover:bg-blue-50 flex items-center justify-between ${
                      idx === activeIndex ? 'bg-blue-50' : ''
                    }`}
                    onClick={() => handleSelect(event)}
                    onMouseEnter={() => setActiveIndex(idx)}
                  >
                    <div>
                      <span className="font-mono">{event.name}</span>
                      {event.description && (
                        <span className="ml-2 text-gray-400 text-xs">{event.description}</span>
                      )}
                    </div>
                    <EventTypeBadge type={event.eventType} />
                  </button>
                );
              })}
            </div>
          ))}

          {/* No results message */}
          {flatResults.length === 0 && !isCustom && hasInput && (
            <div className="px-3 py-3 text-xs text-gray-400 text-center">No matching events</div>
          )}
        </div>
      )}
    </div>
  );
}
