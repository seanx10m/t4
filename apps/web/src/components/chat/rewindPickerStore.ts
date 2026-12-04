import { create } from "zustand";

interface RewindPickerState {
  readonly openThreadKey: string | null;
}

const useRewindPickerStore = create<RewindPickerState>(() => ({ openThreadKey: null }));

export function useRewindPickerOpen(threadKey: string | null): boolean {
  return useRewindPickerStore((state) => threadKey !== null && state.openThreadKey === threadKey);
}

export function openRewindPicker(threadKey: string): void {
  useRewindPickerStore.setState({ openThreadKey: threadKey });
}

export function closeRewindPicker(): void {
  useRewindPickerStore.setState({ openThreadKey: null });
}
