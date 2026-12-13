import { create } from 'zustand';

interface AiIntakeState {
  draft: string | null;
  sitePhoto: string | null;
  setDraft: (draft: string) => void;
  setSitePhoto: (photo: string | null) => void;
  clearDraft: () => void;
}

export const useAiIntakeStore = create<AiIntakeState>((set) => ({
  draft: null,
  sitePhoto: null,
  setDraft: (draft) => set({ draft }),
  setSitePhoto: (sitePhoto) => set({ sitePhoto }),
  clearDraft: () => set({ draft: null, sitePhoto: null }),
}));
