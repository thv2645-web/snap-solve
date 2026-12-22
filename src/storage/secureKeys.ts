import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { ApiKeyMap, VisionProvider } from '../types/solver';

const STORAGE_KEYS: Record<VisionProvider, string> = {
  gemini: 'snapsolve_gemini_api_key_v1',
  openai: 'snapsolve_openai_api_key_v1',
};

function getEnvFallbackKey(provider: VisionProvider): string | null {
  const value =
    provider === 'gemini'
      ? process.env.EXPO_PUBLIC_GEMINI_API_KEY
      : process.env.EXPO_PUBLIC_OPENAI_API_KEY;
  if (typeof value === 'string' && value.trim().length > 0) {
    return value.trim();
  }
  return null;
}

export async function getApiKey(provider: VisionProvider): Promise<string | null> {
  const storageKey = STORAGE_KEYS[provider];
  try {
    const stored =
      Platform.OS === 'web'
        ? await AsyncStorage.getItem(storageKey)
        : await SecureStore.getItemAsync(storageKey);

    if (stored && stored.trim().length > 0) {
      return stored.trim();
    }
  } catch {
    // Fall back to optional env var if secure storage read fails
  }
  return getEnvFallbackKey(provider);
}

export async function setApiKey(
  provider: VisionProvider,
  rawKey: string
): Promise<void> {
  const storageKey = STORAGE_KEYS[provider];
  const trimmed = rawKey.trim();
  if (!trimmed) {
    await deleteApiKey(provider);
    return;
  }

  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(storageKey, trimmed);
    return;
  }

  await SecureStore.setItemAsync(storageKey, trimmed, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED,
  });
}

export async function deleteApiKey(provider: VisionProvider): Promise<void> {
  const storageKey = STORAGE_KEYS[provider];
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem(storageKey);
    return;
  }
  await SecureStore.deleteItemAsync(storageKey);
}

export async function getAllApiKeys(): Promise<ApiKeyMap> {
  const [gemini, openai] = await Promise.all([
    getApiKey('gemini'),
    getApiKey('openai'),
  ]);
  return { gemini, openai };
}
