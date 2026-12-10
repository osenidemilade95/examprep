import AsyncStorage from '@react-native-async-storage/async-storage';

const SEEN_KEY = 'tour_seen_v1';

export const hasSeenTour = async (role) => {
  try {
    const raw = await AsyncStorage.getItem(SEEN_KEY);
    if (!raw) return false;
    const seen = JSON.parse(raw);
    return Boolean(seen?.[role || 'student']);
  } catch (_) {
    return false;
  }
};

export const markTourSeen = async (role) => {
  try {
    const raw = await AsyncStorage.getItem(SEEN_KEY);
    const seen = raw ? JSON.parse(raw) : {};
    seen[role || 'student'] = true;
    await AsyncStorage.setItem(SEEN_KEY, JSON.stringify(seen));
  } catch (_) {}
};
