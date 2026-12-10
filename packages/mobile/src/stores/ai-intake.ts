import { create } from 'zustand';

interface AiIntakeState {
  draft: string | null;
  setDraft: (draft: string) => void;
  clearDraft: () => void;
}

export const useAiIntakeStore = create<AiIntakeState>((set) => ({
  draft: null,
  setDraft: (draft) => set({ draft }),
  clearDraft: () => set({ draft: null }),
}));
