import { useState } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { MainPanel } from './components/layout/MainPanel';
import { Toast } from './components/ui/Toast';
import { Modal } from './components/ui/Modal';
import { JourneyForm } from './components/journey/JourneyForm';
import { useCreateJourney } from './hooks/useJourneys';
import { useCreateDomain } from './hooks/useDomains';
import { useCreateGoal } from './hooks/useGoals';
import { useJourneyStore } from './store/journeyStore';

export default function App() {
  const [showNewJourney, setShowNewJourney] = useState(false);
  const [showNewDomain, setShowNewDomain] = useState(false);
  const [showNewGoal, setShowNewGoal] = useState(false);
  const [domainName, setDomainName] = useState('');
  const [domainHostname, setDomainHostname] = useState('');
  const [goalName, setGoalName] = useState('');
  const [goalType, setGoalType] = useState<'macro' | 'micro'>('macro');
  const [goalDesc, setGoalDesc] = useState('');
  const createJourney = useCreateJourney();
  const createDomain = useCreateDomain();
  const createGoal = useCreateGoal();
  const { select, selectDomain, selectGoal, selectedDomainId, selectedGoalId } = useJourneyStore();

  return (
    <div className="h-screen flex flex-col bg-white">
      <header className="h-12 border-b border-gray-200 flex items-center justify-between px-4 shrink-0">
        <h1 className="text-sm font-bold text-gray-800">Journey Map Tool</h1>
        <div className="flex gap-2">
          <button onClick={() => setShowNewDomain(true)} className="px-3 py-1.5 bg-indigo-600 text-white text-xs rounded-lg hover:bg-indigo-700">+ Domain</button>
          <button onClick={() => setShowNewGoal(true)} disabled={!selectedDomainId} className="px-3 py-1.5 bg-emerald-600 text-white text-xs rounded-lg hover:bg-emerald-700 disabled:opacity-50">+ Goal</button>
          <button onClick={() => setShowNewJourney(true)} disabled={!selectedGoalId} className="px-3 py-1.5 bg-blue-600 text-white text-xs rounded-lg hover:bg-blue-700 disabled:opacity-50">+ Journey</button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <Sidebar />
        <MainPanel />
      </div>

      <Toast />

      {/* New Domain */}
      <Modal open={showNewDomain} onClose={() => setShowNewDomain(false)} title="New Domain">
        <div className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
            <input value={domainName} onChange={(e) => setDomainName(e.target.value)} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" placeholder="e.g. My Site" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Hostname *</label>
            <input value={domainHostname} onChange={(e) => setDomainHostname(e.target.value)} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" placeholder="e.g. www.example.com" />
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setShowNewDomain(false)} className="px-4 py-2 text-sm text-gray-600">Cancel</button>
            <button disabled={!domainName.trim() || !domainHostname.trim()} onClick={async () => {
              const d = await createDomain.mutateAsync({ name: domainName.trim(), hostname: domainHostname.trim().toLowerCase() });
              setDomainName(''); setDomainHostname(''); setShowNewDomain(false); selectDomain(d.id);
            }} className="px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 disabled:opacity-50">Create</button>
          </div>
        </div>
      </Modal>

      {/* New Goal */}
      <Modal open={showNewGoal} onClose={() => setShowNewGoal(false)} title="New Goal">
        <div className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Goal name *</label>
            <input value={goalName} onChange={(e) => setGoalName(e.target.value)} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" placeholder="e.g. Purchase Completion" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
            <div className="flex gap-3">
              <label className="flex items-center gap-1.5 text-sm">
                <input type="radio" checked={goalType === 'macro'} onChange={() => setGoalType('macro')} /> Macro
              </label>
              <label className="flex items-center gap-1.5 text-sm">
                <input type="radio" checked={goalType === 'micro'} onChange={() => setGoalType('micro')} /> Micro
              </label>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea value={goalDesc} onChange={(e) => setGoalDesc(e.target.value)} rows={2} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" placeholder="Optional" />
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setShowNewGoal(false)} className="px-4 py-2 text-sm text-gray-600">Cancel</button>
            <button disabled={!goalName.trim()} onClick={async () => {
              const g = await createGoal.mutateAsync({ name: goalName.trim(), domainId: selectedDomainId, type: goalType, description: goalDesc.trim() || undefined });
              setGoalName(''); setGoalType('macro'); setGoalDesc(''); setShowNewGoal(false); selectGoal(g.id);
            }} className="px-4 py-2 bg-emerald-600 text-white text-sm rounded-lg hover:bg-emerald-700 disabled:opacity-50">Create Goal</button>
          </div>
        </div>
      </Modal>

      {/* New Journey */}
      <Modal open={showNewJourney} onClose={() => setShowNewJourney(false)} title="New Journey">
        <JourneyForm
          onSubmit={async (data) => {
            const j = await createJourney.mutateAsync({ ...data, goalId: selectedGoalId });
            setShowNewJourney(false); select({ type: 'journey', id: j.id });
          }}
          onCancel={() => setShowNewJourney(false)}
          submitLabel="Create Journey"
        />
      </Modal>
    </div>
  );
}
