import { useState } from 'react';
import { EventEditor } from '../event/EventEditor';
import { EventTypeBadge } from '../event/EventTypeBadge';
import { ScreenshotUpload } from '../screenshot/ScreenshotUpload';
import { useUpdateFunnel, useDeleteFunnel } from '../../hooks/useFunnels';
import { useDeleteEvent } from '../../hooks/useEvents';

interface Props {
  funnel: any;
  onSelectEvent?: (event: any) => void;
}

export function FunnelBuilder({ funnel, onSelectEvent }: Props) {
  const [addingSlot, setAddingSlot] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const updateFunnel = useUpdateFunnel();
  const deleteFunnel = useDeleteFunnel();
  const deleteEvent = useDeleteEvent();

  const events = funnel.events || [];
  const slots = Array.from({ length: funnel.eventCount }, (_, i) => {
    return events.find((e: any) => e.position === i) || null;
  });

  return (
    <div className="border border-gray-200 rounded-lg p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="font-medium text-sm">{funnel.name}</h4>
          <span className="text-xs text-gray-400">{funnel.eventCount} slots</span>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setEditing(!editing)} className="text-xs text-blue-600 hover:text-blue-800">
            {editing ? 'Done' : 'Edit'}
          </button>
          <button
            onClick={() => { if (confirm('Delete this funnel?')) deleteFunnel.mutate(funnel.id); }}
            className="text-xs text-red-500 hover:text-red-700"
          >
            Delete
          </button>
        </div>
      </div>

      {editing && (
        <div className="space-y-2 border-t pt-2">
          <input
            defaultValue={funnel.name}
            onBlur={(e) => updateFunnel.mutate({ id: funnel.id, data: { name: e.target.value } })}
            className="w-full border border-gray-300 rounded px-2 py-1 text-sm"
          />
          <textarea
            defaultValue={funnel.description || ''}
            onBlur={(e) => updateFunnel.mutate({ id: funnel.id, data: { description: e.target.value || null } })}
            rows={2}
            className="w-full border border-gray-300 rounded px-2 py-1 text-sm"
            placeholder="Description"
          />
          <textarea
            defaultValue={funnel.comment || ''}
            onBlur={(e) => updateFunnel.mutate({ id: funnel.id, data: { comment: e.target.value || null } })}
            rows={2}
            className="w-full border border-gray-300 rounded px-2 py-1 text-sm"
            placeholder="Comment"
          />
          <ScreenshotUpload
            url={funnel.screenshotUrl || ''}
            onUpload={(url) => updateFunnel.mutate({ id: funnel.id, data: { screenshotUrl: url } })}
            onRemove={() => updateFunnel.mutate({ id: funnel.id, data: { screenshotUrl: null } })}
          />
        </div>
      )}

      {funnel.screenshotUrl && !editing && (
        <img src={funnel.screenshotUrl} alt="Funnel screenshot" className="max-h-24 rounded border" />
      )}

      <div className="space-y-2">
        {slots.map((event, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <span className="text-xs text-gray-400 w-6 text-right">{idx + 1}.</span>
            {event ? (
              <div className="flex-1 flex items-center justify-between bg-gray-50 rounded px-3 py-2">
                <button
                  onClick={() => onSelectEvent?.(event)}
                  className="text-sm font-mono hover:text-blue-600"
                >
                  {event.name}
                </button>
                <div className="flex items-center gap-2">
                  <EventTypeBadge type={event.eventType} />
                  <button
                    onClick={() => { if (confirm('Remove this event?')) deleteEvent.mutate(event.id); }}
                    className="text-xs text-red-400 hover:text-red-600"
                  >
                    &times;
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setAddingSlot(addingSlot === idx ? null : idx)}
                className="flex-1 border-2 border-dashed border-gray-300 rounded px-3 py-2 text-sm text-gray-400 hover:border-blue-400 hover:text-blue-600 text-left"
              >
                + Add event to slot {idx + 1}
              </button>
            )}
          </div>
        ))}
      </div>

      {addingSlot !== null && (
        <div className="border-t pt-3">
          <p className="text-xs text-gray-500 mb-2">Adding event to slot {addingSlot + 1}</p>
          <EventEditor
            funnelId={funnel.id}
            onDone={() => setAddingSlot(null)}
          />
        </div>
      )}
    </div>
  );
}
