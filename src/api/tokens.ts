import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const ACCESS_KEY = 'spacehack_access_token';
const REFRESH_KEY = 'spacehack_refresh_token';
const DEMO_KEY = 'spacehack_demo_session';

// expo-secure-store не работает в web — там используем AsyncStorage.
const isWeb = Platform.OS === 'web';

async function read(key: string): Promise<string | null> {
  try {
    return isWeb ? await AsyncStorage.getItem(key) : await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function write(key: string, value: string): Promise<void> {
  if (isWeb) {
    await AsyncStorage.setItem(key, value);
  } else {
    await SecureStore.setItemAsync(key, value);
  }
}

async function remove(key: string): Promise<void> {
  if (isWeb) {
    await AsyncStorage.removeItem(key);
  } else {
    await SecureStore.deleteItemAsync(key);
  }
}

export const tokenStorage = {
  getAccess: () => read(ACCESS_KEY),
  getRefresh: () => read(REFRESH_KEY),
  getDemo: () => read(DEMO_KEY),

  async setTokens(accessToken: string, refreshToken: string) {
    await Promise.all([
      write(ACCESS_KEY, accessToken),
      write(REFRESH_KEY, refreshToken),
      remove(DEMO_KEY),
    ]);
  },

  /** Демо-режим переживает перезапуск: помним, что входа в API не было. */
  setDemo() {
    return write(DEMO_KEY, '1');
  },

  async clear() {
    await Promise.all([remove(ACCESS_KEY), remove(REFRESH_KEY), remove(DEMO_KEY)]);
  },
};
