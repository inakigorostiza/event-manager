import { useState } from 'react';
import { useJourneyStore } from '../../store/journeyStore';
import { useJourneys, useCreateJourney, useUpdateJourney, useDeleteJourney } from '../../hooks/useJourneys';
import { useDomains, useUpdateDomain, useDeleteDomain } from '../../hooks/useDomains';
import { useGoals, useUpdateGoal, useDeleteGoal } from '../../hooks/useGoals';
import { useCreateFunnel } from '../../hooks/useFunnels';
import { JourneyForm } from '../journey/JourneyForm';
import { FunnelBuilder } from '../funnel/FunnelBuilder';
import { EventEditor } from '../event/EventEditor';
import { EventTypeBadge } from '../event/EventTypeBadge';
import { Modal } from '../ui/Modal';

function findInJourneys(journeys: any[], type: string, id: string): { journey?: any; funnel?: any; event?: any; parent?: any } {
  for (const j of journeys) {
    if (type === 'journey' && j.id === id) return { journey: j };
    if (type === 'event') {
      const e = (j.events || []).find((e: any) => e.id === id);
      if (e) return { event: e, parent: j };
      for (const f of (j.funnels || [])) {
        const e2 = (f.events || []).find((e: any) => e.id === id);
        if (e2) return { event: e2, funnel: f, parent: j };
      }
    }
    if (type === 'funnel') {
      const f = (j.funnels || []).find((f: any) => f.id === id);
      if (f) return { funnel: f, parent: j };
    }
    const sub = findInJourneys(j.subJourneys || [], type, id);
    if (Object.keys(sub).length > 0) return sub;
  }
  return {};
}

export function MainPanel() {
  const { selection, select, selectedDomainId, selectedGoalId } = useJourneyStore();
  const { data: journeys = [] } = useJourneys(selectedGoalId);
  const { data: domains = [] } = useDomains();
  const { data: goals = [] } = useGoals(selectedDomainId);
  const updateDomain = useUpdateDomain();
  const deleteDomain = useDeleteDomain();
  const updateGoal = useUpdateGoal();
  const deleteGoal = useDeleteGoal();
  const createJourney = useCreateJourney();
  const updateJourney = useUpdateJourney();
  const deleteJourney = useDeleteJourney();
  const createFunnel = useCreateFunnel();

  const [showNewFunnel, setShowNewFunnel] = useState(false);
  const [showAddEvent, setShowAddEvent] = useState(false);
  const [showNewSubJourney, setShowNewSubJourney] = useState(false);
  const [newFunnelCount, setNewFunnelCount] = useState(3);
  const [newFunnelName, setNewFunnelName] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [editingDesc, setEditingDesc] = useState(false);
  const [editingComment, setEditingComment] = useState(false);

  const found = selection ? findInJourneys(journeys, selection.type, selection.id) : {};
  const selectedJourney = found.journey || null;
  const selectedFunnel = found.funnel || null;
  const selectedEvent = found.event || null;
  const parentJourney = found.parent || null;

  // ─── No selection ─────────────────────────────────────────────
  if (!selection) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
        <h1 className="text-2xl font-bold text-gray-800 mb-2">Journey Map Tool</h1>
        <p className="text-gray-500">Select or create a domain to get started.</p>
      </div>
    );
  }

  // ─── Domain selected ──────────────────────────────────────────
  if (selection.type === 'domain') {
    const domain = domains.find((d: any) => d.id === selection.id);
    if (!domain) return null;
    return (
      <div className="flex-1 overflow-y-auto p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            {editingName ? (
              <input autoFocus defaultValue={domain.name}
                onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== domain.name) updateDomain.mutate({ id: domain.id, data: { name: v } }); setEditingName(false); }}
                onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setEditingName(false); }}
                className="text-xl font-bold w-full border-b-2 border-indigo-400 outline-none bg-transparent" />
            ) : (
              <h2 className="text-xl font-bold cursor-pointer hover:text-indigo-600" onClick={() => setEditingName(true)}>{domain.name}</h2>
            )}
            {editingDesc ? (
              <input autoFocus defaultValue={domain.hostname}
                onBlur={(e) => { const v = e.target.value.trim().toLowerCase(); if (v && v !== domain.hostname) updateDomain.mutate({ id: domain.id, data: { hostname: v } }); setEditingDesc(false); }}
                onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setEditingDesc(false); }}
                className="text-sm font-mono w-full border-b-2 border-indigo-400 outline-none bg-transparent mt-1" />
            ) : (
              <p className="text-sm text-gray-500 mt-1 cursor-pointer hover:text-indigo-600" onClick={() => setEditingDesc(true)}>
                <span className="font-mono bg-gray-100 px-1.5 py-0.5 rounded text-xs">{domain.hostname}</span>
              </p>
            )}
          </div>
          <button onClick={() => { if (confirm(`Delete domain "${domain.name}"?`)) { deleteDomain.mutate(domain.id); select(null); } }}
            className="text-xs text-red-500 hover:text-red-700 shrink-0">Delete Domain</button>
        </div>
        <div className="border-t pt-4">
          <h3 className="text-sm font-semibold text-gray-700 mb-2">Goals ({goals.length})</h3>
          {goals.length === 0 && <p className="text-xs text-gray-400 italic">No goals yet. Click "+ Goal" to create one.</p>}
          {goals.map((g: any) => (
            <button key={g.id} onClick={() => select({ type: 'goal', id: g.id })}
              className="w-full text-left flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2 mb-1 hover:bg-gray-100">
              <span className="text-sm font-medium">{g.name}</span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${g.type === 'macro' ? 'bg-emerald-100 text-emerald-700' : 'bg-sky-100 text-sky-700'}`}>{g.type}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // ─── Goal selected ────────────────────────────────────────────
  if (selection.type === 'goal') {
    const goal = goals.find((g: any) => g.id === selection.id);
    if (!goal) return null;
    return (
      <div className="flex-1 overflow-y-auto p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            {editingName ? (
              <input autoFocus defaultValue={goal.name}
                onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== goal.name) updateGoal.mutate({ id: goal.id, data: { name: v } }); setEditingName(false); }}
                onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setEditingName(false); }}
                className="text-xl font-bold w-full border-b-2 border-emerald-400 outline-none bg-transparent" />
            ) : (
              <h2 className="text-xl font-bold cursor-pointer hover:text-emerald-600" onClick={() => setEditingName(true)}>{goal.name}</h2>
            )}
            <div className="flex items-center gap-2 mt-2">
              <span className="text-xs text-gray-500">Type:</span>
              <button onClick={() => updateGoal.mutate({ id: goal.id, data: { type: goal.type === 'macro' ? 'micro' : 'macro' } })}
                className={`text-xs px-2 py-0.5 rounded-full cursor-pointer ${goal.type === 'macro' ? 'bg-emerald-100 text-emerald-700' : 'bg-sky-100 text-sky-700'}`}>
                {goal.type} (click to toggle)
              </button>
            </div>
            {editingDesc ? (
              <textarea autoFocus defaultValue={goal.description || ''} rows={2}
                onBlur={(e) => { updateGoal.mutate({ id: goal.id, data: { description: e.target.value.trim() || null } }); setEditingDesc(false); }}
                className="text-sm text-gray-600 w-full border border-gray-300 rounded px-2 py-1 mt-2 outline-none" placeholder="Add description..." />
            ) : (
              <p className="text-sm text-gray-500 mt-2 cursor-pointer hover:text-gray-700" onClick={() => setEditingDesc(true)}>
                {goal.description || <span className="italic text-gray-400">Add description...</span>}
              </p>
            )}
          </div>
          <button onClick={() => { if (confirm(`Delete goal "${goal.name}"?`)) { deleteGoal.mutate(goal.id); select({ type: 'domain', id: selectedDomainId! }); } }}
            className="text-xs text-red-500 hover:text-red-700 shrink-0">Delete Goal</button>
        </div>
        <div className="border-t pt-4">
          <h3 className="text-sm font-semibold text-gray-700 mb-2">Journeys ({journeys.length})</h3>
          {journeys.length === 0 && <p className="text-xs text-gray-400 italic">No journeys yet. Click "+ Journey" to create one.</p>}
          {journeys.map((j: any) => (
            <button key={j.id} onClick={() => select({ type: 'journey', id: j.id })}
              className="w-full text-left flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2 mb-1 hover:bg-gray-100">
              <span className="text-sm font-medium">{j.name}</span>
              <span className="text-xs text-gray-400">
                {(j.events || []).length} events{(j.subJourneys || []).length > 0 && `, ${j.subJourneys.length} sub`}
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // ─── Journey selected ─────────────────────────────────────────
  if (selectedJourney) {
    const subJourneys = selectedJourney.subJourneys || [];
    return (
      <div className="flex-1 overflow-y-auto p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            {editingName ? (
              <input autoFocus defaultValue={selectedJourney.name}
                onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== selectedJourney.name) updateJourney.mutate({ id: selectedJourney.id, data: { name: v } }); setEditingName(false); }}
                onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setEditingName(false); }}
                className="text-xl font-bold w-full border-b-2 border-blue-400 outline-none bg-transparent" />
            ) : (
              <h2 className="text-xl font-bold cursor-pointer hover:text-blue-600" onClick={() => setEditingName(true)}>{selectedJourney.name}</h2>
            )}
            {editingDesc ? (
              <textarea autoFocus defaultValue={selectedJourney.description || ''} rows={2}
                onBlur={(e) => { updateJourney.mutate({ id: selectedJourney.id, data: { description: e.target.value.trim() || null } }); setEditingDesc(false); }}
                className="text-sm w-full border border-gray-300 rounded px-2 py-1 mt-1 outline-none" placeholder="Add description..." />
            ) : (
              <p className="text-sm text-gray-500 mt-1 cursor-pointer hover:text-gray-700" onClick={() => setEditingDesc(true)}>
                {selectedJourney.description || <span className="italic text-gray-400">Add description...</span>}
              </p>
            )}
          </div>
          <button onClick={() => { if (confirm('Delete this journey?')) { deleteJourney.mutate(selectedJourney.id); select(null); } }}
            className="text-xs text-red-500 hover:text-red-700 shrink-0">Delete</button>
        </div>

        {/* Sub-journeys */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-gray-700">Sub-journeys</h3>
            <button onClick={() => setShowNewSubJourney(true)} className="text-xs text-blue-600 hover:text-blue-800">+ Add Sub-journey</button>
          </div>
          {subJourneys.length === 0 && <p className="text-xs text-gray-400 italic">No sub-journeys</p>}
          {subJourneys.map((s: any) => (
            <button key={s.id} onClick={() => select({ type: 'journey', id: s.id })}
              className="w-full text-left flex items-center justify-between bg-indigo-50 rounded-lg px-3 py-2 mb-1 hover:bg-indigo-100">
              <span className="text-sm font-medium">{s.name}</span>
              <span className="text-xs text-gray-400">{(s.events || []).length} events</span>
            </button>
          ))}
        </div>

        {/* Events (with key event indicator) */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-gray-700">Events</h3>
            <button onClick={() => setShowAddEvent(true)} className="text-xs text-blue-600 hover:text-blue-800">+ Add Event</button>
          </div>
          {(selectedJourney.events || []).length === 0 && <p className="text-xs text-gray-400 italic">No events</p>}
          {(selectedJourney.events || []).map((event: any) => (
            <button key={event.id} onClick={() => select({ type: 'event', id: event.id })}
              className="w-full text-left flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2 mb-1 hover:bg-gray-100">
              <div className="flex items-center gap-1.5">
                {event.isKeyEvent && <span className="text-amber-500" title="Key Event (Goal Achievement)">&#9733;</span>}
                <span className="font-mono text-sm">{event.name}</span>
              </div>
              <EventTypeBadge type={event.eventType} />
            </button>
          ))}
        </div>

        {/* Funnels */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-gray-700">Funnels</h3>
            <button onClick={() => setShowNewFunnel(true)} className="text-xs text-blue-600 hover:text-blue-800">+ Add Funnel</button>
          </div>
          {(selectedJourney.funnels || []).length === 0 && <p className="text-xs text-gray-400 italic">No funnels</p>}
          {(selectedJourney.funnels || []).map((f: any) => <FunnelBuilder key={f.id} funnel={f} onSelectEvent={(e: any) => select({ type: 'event', id: e.id })} />)}
        </div>

        {/* Modals */}
        <Modal open={showAddEvent} onClose={() => setShowAddEvent(false)} title="Add Event">
          <EventEditor journeyId={selectedJourney.id} onDone={() => setShowAddEvent(false)} />
        </Modal>
        <Modal open={showNewFunnel} onClose={() => setShowNewFunnel(false)} title="Add Funnel">
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
              <input value={newFunnelName} onChange={(e) => setNewFunnelName(e.target.value)} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" placeholder="e.g. Checkout Flow" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Event slots (fixed)</label>
              <input type="number" min={1} max={20} value={newFunnelCount} onChange={(e) => setNewFunnelCount(Number(e.target.value))} className="w-24 border border-gray-300 rounded-lg px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowNewFunnel(false)} className="px-4 py-2 text-sm text-gray-600">Cancel</button>
              <button disabled={!newFunnelName.trim()} onClick={async () => {
                await createFunnel.mutateAsync({ journeyId: selectedJourney.id, data: { name: newFunnelName.trim(), eventCount: newFunnelCount } });
                setNewFunnelName(''); setNewFunnelCount(3); setShowNewFunnel(false);
              }} className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 disabled:opacity-50">Create</button>
            </div>
          </div>
        </Modal>
        <Modal open={showNewSubJourney} onClose={() => setShowNewSubJourney(false)} title="Add Sub-journey">
          <JourneyForm onSubmit={async (data) => {
            const j = await createJourney.mutateAsync({ ...data, goalId: selectedGoalId, parentJourneyId: selectedJourney.id });
            setShowNewSubJourney(false); select({ type: 'journey', id: j.id });
          }} onCancel={() => setShowNewSubJourney(false)} submitLabel="Create Sub-journey" />
        </Modal>
      </div>
    );
  }

  // ─── Funnel selected ──────────────────────────────────────────
  if (selectedFunnel) {
    return (
      <div className="flex-1 overflow-y-auto p-6">
        <p className="text-xs text-gray-400 mb-2">{parentJourney?.name} &gt; {selectedFunnel.name}</p>
        <FunnelBuilder funnel={selectedFunnel} onSelectEvent={(e: any) => select({ type: 'event', id: e.id })} />
      </div>
    );
  }

  // ─── Event selected (inline editor with Key Event toggle) ─────
  if (selectedEvent) {
    return (
      <div className="flex-1 overflow-y-auto p-6">
        <p className="text-xs text-gray-400 mb-3">
          {parentJourney?.name}{selectedFunnel && ` > ${selectedFunnel.name}`} &gt; {selectedEvent.name}
        </p>
        <EventEditor
          event={selectedEvent}
          journeyId={selectedEvent.journeyId}
          funnelId={selectedEvent.funnelId}
          onDone={() => select(parentJourney ? { type: 'journey', id: parentJourney.id } : null)}
        />
      </div>
    );
  }

  return null;
}
