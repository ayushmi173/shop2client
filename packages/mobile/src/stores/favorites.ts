import { create } from 'zustand';
import { api } from '../lib/api';
import { Favorite } from '../types';

interface FavoriteState {
  ids: string[];
  loaded: boolean;
  isLoading: boolean;
  togglingId: string | null;
  fetchFavoriteIds: () => Promise<void>;
  toggleFavorite: (workerId: string) => Promise<void>;
  reset: () => void;
}

export const useFavoritesStore = create<FavoriteState>((set, get) => ({
  ids: [],
  loaded: false,
  isLoading: false,
  togglingId: null,

  fetchFavoriteIds: async () => {
    set({ isLoading: true });
    try {
      const response = await api.get<Favorite[]>('/favorites');
      const list = Array.isArray(response.data) ? response.data : [];
      set({
        ids: list.flatMap((favorite) =>
          [favorite.worker?.id, (favorite.worker as any)?.profileId].filter(
            Boolean,
          ),
        ) as string[],
        loaded: true,
      });
    } catch {
      set({ loaded: true });
    } finally {
      set({ isLoading: false });
    }
  },

  toggleFavorite: async (workerId: string) => {
    const previous = get().ids;
    const saved = previous.includes(workerId);
    const next = saved
      ? previous.filter((id) => id !== workerId)
      : [...previous, workerId];

    set({ ids: next, togglingId: workerId });
    try {
      if (saved) {
        await api.delete(`/favorites/${workerId}`);
      } else {
        await api.post('/favorites', { workerId });
      }
    } catch (error) {
      set({ ids: previous });
      throw error;
    } finally {
      set({ togglingId: null });
    }
  },

  reset: () => set({ ids: [], loaded: false }),
}));
