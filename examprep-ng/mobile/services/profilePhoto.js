import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';

// The backend has no avatar endpoint (settings API only accepts
// focus_mode_enabled), so the profile photo is kept on this device.
const KEY = 'profile_photo_v1';

export const loadProfilePhoto = async () => {
  try {
    const uri = await AsyncStorage.getItem(KEY);
    if (!uri) return null;
    const info = await FileSystem.getInfoAsync(uri).catch(() => null);
    return info?.exists ? uri : null;
  } catch (_) {
    return null;
  }
};

export const pickProfilePhoto = async () => {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync().catch(() => null);
  if (!perm?.granted) return { ok: false, reason: 'denied' };
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.7,
  }).catch(() => null);
  if (!result || result.canceled || !result.assets?.[0]) return { ok: false, reason: 'canceled' };
  const src = result.assets[0].uri;
  let saved = src;
  try {
    const dest = `${FileSystem.documentDirectory}profile-photo.jpg`;
    await FileSystem.copyAsync({ from: src, to: dest });
    saved = dest;
  } catch (_) {
    // Keep the picked uri if copying into app storage fails.
  }
  await AsyncStorage.setItem(KEY, saved).catch(() => {});
  return { ok: true, uri: saved };
};

export const clearProfilePhoto = async (uri) => {
  try {
    if (uri) await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
  } catch (_) {}
  await AsyncStorage.removeItem(KEY).catch(() => {});
};
