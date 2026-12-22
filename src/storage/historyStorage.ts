import AsyncStorage from '@react-native-async-storage/async-storage';
import { SolveResult } from '../types/solver';

const HISTORY_STORAGE_KEY = 'snapsolve_history_v1';
const MAX_HISTORY_ITEMS = 100;

export async function loadHistory(): Promise<SolveResult[]> {
  try {
    const raw = await AsyncStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is SolveResult =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as SolveResult).id === 'string' &&
          typeof (item as SolveResult).finalAnswer === 'string'
      )
      .slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

export async function saveHistory(items: SolveResult[]): Promise<void> {
  const capped = items.slice(0, MAX_HISTORY_ITEMS);
  await AsyncStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(capped));
}
