import AsyncStorage from '@react-native-async-storage/async-storage';
export const cache = {
  get: async <T>(k: string): Promise<T | null> => {
    const raw = await AsyncStorage.getItem(k);
    return raw ? (JSON.parse(raw) as T) : null;
  },
  set: (k: string, v: unknown) => AsyncStorage.setItem(k, JSON.stringify(v)),
};