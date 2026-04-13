import { create } from 'zustand';

interface Selection {
  type: 'domain' | 'goal' | 'journey' | 'funnel' | 'event';
  id: string;
}

interface JourneyStore {
  selectedDomainId: string | null;
  selectedGoalId: string | null;
  selection: Selection | null;
  sidebarCollapsed: boolean;
  toastMessage: string | null;
  selectDomain: (id: string | null) => void;
  selectGoal: (id: string | null) => void;
  select: (sel: Selection | null) => void;
  toggleSidebar: () => void;
  showToast: (msg: string) => void;
  hideToast: () => void;
}

export const useJourneyStore = create<JourneyStore>((set) => ({
  selectedDomainId: null,
  selectedGoalId: null,
  selection: null,
  sidebarCollapsed: false,
  toastMessage: null,
  selectDomain: (id) => set({ selectedDomainId: id, selectedGoalId: null, selection: id ? { type: 'domain', id } : null }),
  selectGoal: (id) => set({ selectedGoalId: id, selection: id ? { type: 'goal', id } : null }),
  select: (selection) => set({ selection }),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  showToast: (msg) => set({ toastMessage: msg }),
  hideToast: () => set({ toastMessage: null }),
}));
