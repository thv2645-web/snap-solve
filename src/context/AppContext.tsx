import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { DEFAULT_SETTINGS } from '../constants/models';
import { loadHistory, saveHistory } from '../storage/historyStorage';
import {
  deleteApiKey,
  getAllApiKeys,
  getApiKey,
  setApiKey,
} from '../storage/secureKeys';
import { loadSettings, saveSettings } from '../storage/settingsStorage';
import {
  ApiKeyMap,
  AppSettings,
  SolveResult,
  VisionProvider,
} from '../types/solver';

interface AppContextValue {
  isReady: boolean;
  settings: AppSettings;
  apiKeys: ApiKeyMap;
  history: SolveResult[];
  activeResult: SolveResult | null;
  hasActiveVisionKey: boolean;
  setActiveResult: (result: SolveResult | null) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  saveProviderApiKey: (provider: VisionProvider, key: string) => Promise<void>;
  clearProviderApiKey: (provider: VisionProvider) => Promise<void>;
  addResult: (result: SolveResult) => void;
  updateResult: (result: SolveResult) => void;
  deleteResult: (id: string) => void;
  toggleFavorite: (id: string) => void;
  clearHistory: () => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [apiKeys, setApiKeys] = useState<ApiKeyMap>({
    gemini: null,
    openai: null,
  });
  const [history, setHistory] = useState<SolveResult[]>([]);
  const [activeResult, setActiveResult] = useState<SolveResult | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const [loadedSettings, loadedKeys, loadedHistory] = await Promise.all([
        loadSettings(),
        getAllApiKeys(),
        loadHistory(),
      ]);
      if (!mounted) return;
      setSettings(loadedSettings);
      setApiKeys(loadedKeys);
      setHistory(loadedHistory);
      setIsReady(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Only persist after initial load completes to avoid overwriting stored data
  useEffect(() => {
    if (!isReady) return;
    void saveSettings(settings);
  }, [isReady, settings]);

  useEffect(() => {
    if (!isReady) return;
    void saveHistory(history);
  }, [isReady, history]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const saveProviderApiKey = useCallback(
    async (provider: VisionProvider, key: string) => {
      await setApiKey(provider, key);
      const updated = await getApiKey(provider);
      setApiKeys((prev) => ({ ...prev, [provider]: updated }));
    },
    []
  );

  const clearProviderApiKey = useCallback(async (provider: VisionProvider) => {
    await deleteApiKey(provider);
    const fallback = await getApiKey(provider);
    setApiKeys((prev) => ({ ...prev, [provider]: fallback }));
  }, []);

  const addResult = useCallback((result: SolveResult) => {
    setHistory((prev) => [result, ...prev.filter((r) => r.id !== result.id)].slice(0, 100));
    setActiveResult(result);
  }, []);

  const updateResult = useCallback((result: SolveResult) => {
    setHistory((prev) => prev.map((item) => (item.id === result.id ? result : item)));
    setActiveResult((prev) => (prev?.id === result.id ? result : prev));
  }, []);

  const deleteResult = useCallback((id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
    setActiveResult((prev) => (prev?.id === id ? null : prev));
  }, []);

  const toggleFavorite = useCallback((id: string) => {
    setHistory((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, isFavorite: !item.isFavorite } : item
      )
    );
    setActiveResult((prev) =>
      prev?.id === id ? { ...prev, isFavorite: !prev.isFavorite } : prev
    );
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    setActiveResult(null);
  }, []);

  const hasActiveVisionKey = useMemo(() => {
    if (settings.provider === 'gemini') return Boolean(apiKeys.gemini?.trim());
    if (settings.provider === 'openai') return Boolean(apiKeys.openai?.trim());
    return false;
  }, [settings.provider, apiKeys]);

  const value = useMemo<AppContextValue>(
    () => ({
      isReady,
      settings,
      apiKeys,
      history,
      activeResult,
      hasActiveVisionKey,
      setActiveResult,
      updateSettings,
      saveProviderApiKey,
      clearProviderApiKey,
      addResult,
      updateResult,
      deleteResult,
      toggleFavorite,
      clearHistory,
    }),
    [
      isReady,
      settings,
      apiKeys,
      history,
      activeResult,
      hasActiveVisionKey,
      updateSettings,
      saveProviderApiKey,
      clearProviderApiKey,
      addResult,
      updateResult,
      deleteResult,
      toggleFavorite,
      clearHistory,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used inside an AppProvider.');
  }
  return ctx;
}
