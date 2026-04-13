import { useState } from 'react';
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor,
  useSensor, useSensors, DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useDomains } from '../../hooks/useDomains';
import { useGoals } from '../../hooks/useGoals';
import { useJourneys } from '../../hooks/useJourneys';
import { useJourneyStore } from '../../store/journeyStore';
import { EventTypeBadge } from '../event/EventTypeBadge';
import { api } from '../../api/client';
import { useQueryClient } from '@tanstack/react-query';

// ─── Recursive Journey Tree ─────────────────────────────────────

function JourneyTreeItem({ journey, depth, expanded, selection, select, toggle }: any) {
  const isSelected = selection?.type === 'journey' && selection.id === journey.id;
  const isOpen = expanded.has(journey.id);
  const subs = journey.subJourneys || [];

  return (
    <div>
      <button
        onClick={() => { select({ type: 'journey', id: journey.id }); toggle(journey.id); }}
        className={`w-full text-left text-xs py-1 rounded flex items-center gap-1 ${isSelected ? 'bg-blue-50 text-blue-700' : 'hover:bg-gray-50'}`}
        style={{ paddingLeft: `${8 + depth * 10}px` }}
      >
        <span className="text-gray-400 text-[10px]">{isOpen ? '\u25BC' : '\u25B6'}</span>
        <span className="truncate">{journey.name}</span>
      </button>
      {isOpen && (
        <div>
          {subs.map((s: any) => <JourneyTreeItem key={s.id} journey={s} depth={depth + 1} expanded={expanded} selection={selection} select={select} toggle={toggle} />)}
          {(journey.events || []).map((e: any) => (
            <button key={e.id} onClick={() => select({ type: 'event', id: e.id })}
              className={`w-full text-left text-[11px] py-0.5 rounded flex items-center gap-1 ${selection?.type === 'event' && selection.id === e.id ? 'bg-blue-50 text-blue-700' : 'hover:bg-gray-50 text-gray-500'}`}
              style={{ paddingLeft: `${18 + depth * 10}px` }}>
              {e.isKeyEvent && <span title="Key Event" className="text-amber-500">&#9733;</span>}
              <span className="font-mono truncate">{e.name}</span>
              <EventTypeBadge type={e.eventType} />
            </button>
          ))}
          {(journey.funnels || []).map((f: any) => {
            const fOpen = expanded.has(f.id);
            return (
              <div key={f.id}>
                <button onClick={() => { select({ type: 'funnel', id: f.id }); toggle(f.id); }}
                  className={`w-full text-left text-[11px] py-0.5 rounded flex items-center gap-1 ${selection?.type === 'funnel' && selection.id === f.id ? 'bg-blue-50 text-blue-700' : 'hover:bg-gray-50 text-gray-500'}`}
                  style={{ paddingLeft: `${18 + depth * 10}px` }}>
                  <span className="text-gray-400">{fOpen ? '\u25BC' : '\u25B6'}</span>
                  <span className="truncate">{f.name}</span>
                  <span className="text-gray-400 text-[10px]">({f.eventCount})</span>
                </button>
                {fOpen && Array.from({ length: f.eventCount }, (_, i) => {
                  const ev = (f.events || []).find((e: any) => e.position === i);
                  return (
                    <div key={i} className="text-[10px] py-0.5 text-gray-400" style={{ paddingLeft: `${28 + depth * 10}px` }}>
                      {ev ? <button onClick={() => select({ type: 'event', id: ev.id })} className={`font-mono hover:text-blue-600 ${selection?.type === 'event' && selection.id === ev.id ? 'text-blue-700' : ''}`}>
                        {ev.isKeyEvent && <span className="text-amber-500 mr-0.5">&#9733;</span>}{i + 1}. {ev.name}
                      </button> : <span>{i + 1}. (empty)</span>}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SortableJourney({ journey, expanded, selection, select, toggle }: any) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: journey.id });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 }}>
      <div className="flex items-center">
        <span {...attributes} {...listeners} className="cursor-grab text-gray-300 hover:text-gray-500 px-0.5 text-[10px] select-none">&#x2807;</span>
        <div className="flex-1"><JourneyTreeItem journey={journey} depth={0} expanded={expanded} selection={selection} select={select} toggle={toggle} /></div>
      </div>
    </div>
  );
}

// ─── Sidebar ────────────────────────────────────────────────────

export function Sidebar() {
  const { data: domains = [], isLoading: loadingDomains } = useDomains();
  const { selectedDomainId, selectDomain, selectedGoalId, selectGoal, selection, select, sidebarCollapsed, toggleSidebar } = useJourneyStore();
  const { data: goals = [] } = useGoals(selectedDomainId);
  const { data: journeys = [], isLoading: loadingJ } = useJourneys(selectedGoalId);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const qc = useQueryClient();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function toggle(id: string) {
    setExpanded((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }

  async function handleDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oi = journeys.findIndex((j: any) => j.id === active.id);
    const ni = journeys.findIndex((j: any) => j.id === over.id);
    if (oi === -1 || ni === -1) return;
    const r = [...journeys]; const [m] = r.splice(oi, 1); r.splice(ni, 0, m);
    await api.reorderJourneys(r.map((j: any, i: number) => ({ id: j.id, position: i })));
    qc.invalidateQueries({ queryKey: ['journeys'] });
  }

  if (sidebarCollapsed) {
    return <div className="w-10 border-r border-gray-200 flex flex-col items-center pt-4">
      <button onClick={toggleSidebar} className="text-gray-400 hover:text-gray-600">&raquo;</button>
    </div>;
  }

  return (
    <div className="w-72 border-r border-gray-200 flex flex-col h-full">
      <div className="flex items-center justify-between p-3 border-b border-gray-100">
        <h2 className="text-sm font-semibold text-gray-700">Navigation</h2>
        <button onClick={toggleSidebar} className="text-gray-400 hover:text-gray-600 text-sm">&laquo;</button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
        {loadingDomains && <p className="text-xs text-gray-400 p-2">Loading...</p>}

        {domains.map((domain: any) => {
          const domExpanded = expanded.has(domain.id);
          const isDomSel = selectedDomainId === domain.id;

          return (
            <div key={domain.id}>
              {/* Domain */}
              <button
                onClick={() => { selectDomain(domain.id); toggle(domain.id); }}
                className={`w-full text-left text-sm px-2 py-1.5 rounded flex items-center gap-1.5 ${isDomSel ? 'bg-indigo-50 text-indigo-700 font-medium' : 'hover:bg-gray-50'}`}
              >
                <span className="text-xs text-gray-400">{domExpanded ? '\u25BC' : '\u25B6'}</span>
                <span className="w-2 h-2 rounded-full bg-indigo-400 shrink-0" />
                <span className="truncate">{domain.name}</span>
                <span className="text-[10px] text-gray-400 ml-auto">{domain.hostname}</span>
              </button>

              {/* Goals under domain */}
              {domExpanded && isDomSel && (
                <div className="ml-3 mt-0.5 space-y-0.5">
                  {goals.map((goal: any) => {
                    const goalExpanded = expanded.has(goal.id);
                    const isGoalSel = selectedGoalId === goal.id;

                    return (
                      <div key={goal.id}>
                        <button
                          onClick={() => { selectGoal(goal.id); toggle(goal.id); }}
                          className={`w-full text-left text-xs px-2 py-1 rounded flex items-center gap-1.5 ${isGoalSel ? 'bg-emerald-50 text-emerald-700 font-medium' : 'hover:bg-gray-50 text-gray-600'}`}
                        >
                          <span className="text-gray-400 text-[10px]">{goalExpanded ? '\u25BC' : '\u25B6'}</span>
                          <span className="truncate">{goal.name}</span>
                          <span className={`text-[9px] px-1 py-0.5 rounded-full shrink-0 ${goal.type === 'macro' ? 'bg-emerald-100 text-emerald-700' : 'bg-sky-100 text-sky-700'}`}>
                            {goal.type}
                          </span>
                        </button>

                        {/* Journeys under goal */}
                        {goalExpanded && isGoalSel && (
                          <div className="ml-2 mt-0.5">
                            {loadingJ && <p className="text-[10px] text-gray-400 px-2">Loading...</p>}
                            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                              <SortableContext items={journeys.map((j: any) => j.id)} strategy={verticalListSortingStrategy}>
                                {journeys.map((j: any) => <SortableJourney key={j.id} journey={j} expanded={expanded} selection={selection} select={select} toggle={toggle} />)}
                              </SortableContext>
                            </DndContext>
                            {journeys.length === 0 && !loadingJ && <p className="text-[10px] text-gray-400 px-2 italic">No journeys</p>}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {goals.length === 0 && <p className="text-[10px] text-gray-400 px-2 italic">No goals yet</p>}
                </div>
              )}
            </div>
          );
        })}

        {domains.length === 0 && !loadingDomains && <p className="text-xs text-gray-400 p-2 text-center">No domains yet</p>}
      </div>
    </div>
  );
}
