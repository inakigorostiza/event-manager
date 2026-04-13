import { useState, useEffect } from 'react';
import { EventAutocomplete } from './EventAutocomplete';
import { ParameterEditor } from './ParameterEditor';
import { EventTypeBadge } from './EventTypeBadge';
import { ScreenshotUpload } from '../screenshot/ScreenshotUpload';
import { validateEventName } from '@journey-map/shared';
import { useCreateEvent, useUpdateEvent } from '../../hooks/useEvents';
import { useJourneyStore } from '../../store/journeyStore';
import { api } from '../../api/client';

interface Props {
  event?: any; // existing event for editing
  journeyId?: string;
  funnelId?: string;
  onDone?: () => void;
}

function parseParams(p: any): any[] {
  if (Array.isArray(p)) return p;
  if (typeof p === 'string') { try { const r = JSON.parse(p); return Array.isArray(r) ? r : []; } catch { return []; } }
  return [];
}

export function EventEditor({ event, journeyId, funnelId, onDone }: Props) {
  const [name, setName] = useState(event?.name || '');
  const [eventType, setEventType] = useState(event?.eventType || 'CUSTOM');
  const [parameters, setParameters] = useState<any[]>(parseParams(event?.parameters));
  const [comment, setComment] = useState(event?.comment || '');
  const [screenshotUrl, setScreenshotUrl] = useState(event?.screenshotUrl || '');
  const [isKeyEvent, setIsKeyEvent] = useState(event?.isKeyEvent || false);

  const createEvent = useCreateEvent();
  const updateEvent = useUpdateEvent();
  const showToast = useJourneyStore((s) => s.showToast);

  useEffect(() => {
    if (event) {
      setName(event.name);
      setEventType(event.eventType);
      setParameters(parseParams(event.parameters));
      setComment(event.comment || '');
      setScreenshotUrl(event.screenshotUrl || '');
      setIsKeyEvent(event.isKeyEvent || false);
    }
  }, [event]);

  function handleAutocompleteChange(selectedName: string, type: string, params: any[]) {
    setName(selectedName);
    setEventType(type);
    if (params.length > 0) setParameters(params);
  }

  async function handleSave() {
    const validation = validateEventName(name);
    if (!validation.valid) {
      showToast(validation.error!);
      return;
    }

    const isCustom = eventType === 'CUSTOM';

    if (event) {
      await updateEvent.mutateAsync({
        id: event.id,
        data: { name, eventType, parameters, comment: comment || null, screenshotUrl: screenshotUrl || null, isNewCustom: isCustom, isKeyEvent },
      });
    } else {
      await createEvent.mutateAsync({
        journeyId: journeyId || undefined,
        funnelId: funnelId || undefined,
        name,
        eventType,
        parameters,
        comment: comment || undefined,
        isNewCustom: isCustom,
        isKeyEvent,
      });
    }

    if (isCustom) {
      showToast(`"${name}" is a new custom event. Saving to your library...`);
      await api.saveCustomEvent({ name, parameters });
    } else {
      showToast(event ? 'Event updated' : 'Event created');
    }

    onDone?.();
  }

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Event name</label>
        <EventAutocomplete value={name} onChange={handleAutocompleteChange} />
      </div>

      <div className="flex items-center gap-2">
        <span className="text-sm text-gray-500">Type:</span>
        <EventTypeBadge type={eventType} />
        {eventType === 'CUSTOM' && name && (
          <span className="text-xs text-amber-600">New custom event</span>
        )}
      </div>

      {/* Key Event toggle */}
      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={isKeyEvent}
          onChange={(e) => setIsKeyEvent(e.target.checked)}
          className="w-4 h-4 rounded border-gray-300 text-amber-500 focus:ring-amber-400"
        />
        <span className="text-sm text-gray-700">&#9733; Key Event</span>
        <span className="text-xs text-gray-400">(marks this event as a goal achievement)</span>
      </label>

      <ParameterEditor parameters={parameters} onChange={setParameters} />

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Comment</label>
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={2}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="Add a comment..."
        />
      </div>

      <ScreenshotUpload
        url={screenshotUrl}
        onUpload={setScreenshotUrl}
        onRemove={() => setScreenshotUrl('')}
      />

      <div className="flex justify-end gap-2 pt-2">
        {onDone && (
          <button onClick={onDone} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800">
            Cancel
          </button>
        )}
        <button
          onClick={handleSave}
          disabled={!name || createEvent.isPending || updateEvent.isPending}
          className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 disabled:opacity-50"
        >
          {event ? 'Update' : 'Add'} Event
        </button>
      </div>
    </div>
  );
}
