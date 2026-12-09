import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'examprep_usage_v1';

const todayKey = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const load = async () => {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

const save = async (data) => {
  try { await AsyncStorage.setItem(KEY, JSON.stringify(data)); } catch {}
};

const userKey = (user) => String(user?._id || user?.id || user?.email || 'anon');

export const isProUser = (user) => {
  if (!user) return false;
  if (user.is_premium === true || user.isPremium === true) return true;
  if (user.is_pro === true || user.isPro === true) return true;
  const plan = String(user.plan || user.subscription_plan || user.subscription?.plan || '').toLowerCase();
  if (['pro', 'premium', 'paid'].includes(plan)) return true;
  const status = String(user.subscription_status || user.subscription?.status || '').toLowerCase();
  if (['active', 'premium', 'pro'].includes(status) && plan) return true;
  return false;
};

export const getUsage = async (user) => {
  const all = await load();
  const k = `${userKey(user)}:${todayKey()}`;
  return all[k] || { practiceBySubject: {}, mockBySubject: {} };
};

export const getPracticeRemaining = async (user, subjectId, limit = 50) => {
  if (isProUser(user)) return { remaining: Infinity, used: 0, limit: Infinity, isPro: true };
  const usage = await getUsage(user);
  const used = Number(usage.practiceBySubject?.[String(subjectId)] || 0);
  return { remaining: Math.max(0, limit - used), used, limit, isPro: false };
};

export const consumePractice = async (user, subjectId, count, limit = 50) => {
  if (isProUser(user)) return { allowed: true, remaining: Infinity, used: 0, limit: Infinity, isPro: true };
  const all = await load();
  const k = `${userKey(user)}:${todayKey()}`;
  const entry = all[k] || { practiceBySubject: {}, mockBySubject: {} };
  const used = Number(entry.practiceBySubject?.[String(subjectId)] || 0);
  const remaining = Math.max(0, limit - used);
  const allowedCount = Math.min(Number(count) || 0, remaining);
  if (allowedCount <= 0) return { allowed: false, remaining: 0, used, limit, isPro: false, allowedCount: 0 };
  entry.practiceBySubject[String(subjectId)] = used + allowedCount;
  all[k] = entry;
  await save(all);
  return { allowed: true, remaining: Math.max(0, limit - (used + allowedCount)), used: used + allowedCount, limit, isPro: false, allowedCount };
};

export const canTakeMock = async (user, subjectId) => {
  if (isProUser(user)) return { allowed: true, used: 0, limit: Infinity, isPro: true };
  const usage = await getUsage(user);
  const used = Number(usage.mockBySubject?.[String(subjectId)] || 0);
  return { allowed: used < 1, used, limit: 1, isPro: false };
};

export const consumeMock = async (user, subjectId) => {
  if (isProUser(user)) return { allowed: true, used: 0, limit: Infinity, isPro: true };
  const all = await load();
  const k = `${userKey(user)}:${todayKey()}`;
  const entry = all[k] || { practiceBySubject: {}, mockBySubject: {} };
  const used = Number(entry.mockBySubject?.[String(subjectId)] || 0);
  if (used >= 1) return { allowed: false, used, limit: 1, isPro: false };
  entry.mockBySubject[String(subjectId)] = used + 1;
  all[k] = entry;
  await save(all);
  return { allowed: true, used: used + 1, limit: 1, isPro: false };
};
