import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_SETTINGS } from '../constants/models';
import {
  AppSettings,
  ExplanationStyle,
  SolverProvider,
  SubjectFilter,
} from '../types/solver';

const SETTINGS_STORAGE_KEY = 'snapsolve_settings_v1';

const VALID_PROVIDERS: SolverProvider[] = ['gemini', 'openai', 'offline'];
const VALID_SUBJECTS: SubjectFilter[] = [
  'auto',
  'math',
  'physics',
  'chemistry',
  'biology',
  'general-stem',
];
const VALID_STYLES: ExplanationStyle[] = ['concise', 'detailed', 'beginner'];

export async function loadSettings(): Promise<AppSettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;

    return {
      provider:
        parsed.provider && VALID_PROVIDERS.includes(parsed.provider)
          ? parsed.provider
          : DEFAULT_SETTINGS.provider,
      geminiModel:
        typeof parsed.geminiModel === 'string' && parsed.geminiModel.trim()
          ? parsed.geminiModel.trim()
          : DEFAULT_SETTINGS.geminiModel,
      openaiModel:
        typeof parsed.openaiModel === 'string' && parsed.openaiModel.trim()
          ? parsed.openaiModel.trim()
          : DEFAULT_SETTINGS.openaiModel,
      defaultSubject:
        parsed.defaultSubject && VALID_SUBJECTS.includes(parsed.defaultSubject)
          ? parsed.defaultSubject
          : DEFAULT_SETTINGS.defaultSubject,
      explanationStyle:
        parsed.explanationStyle && VALID_STYLES.includes(parsed.explanationStyle)
          ? parsed.explanationStyle
          : DEFAULT_SETTINGS.explanationStyle,
      autoSolveOnCapture:
        typeof parsed.autoSolveOnCapture === 'boolean'
          ? parsed.autoSolveOnCapture
          : DEFAULT_SETTINGS.autoSolveOnCapture,
      saveThumbnails:
        typeof parsed.saveThumbnails === 'boolean'
          ? parsed.saveThumbnails
          : DEFAULT_SETTINGS.saveThumbnails,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}
