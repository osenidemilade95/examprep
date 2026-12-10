import * as FileSystem from 'expo-file-system/legacy';
import { NativeModules, Platform } from 'react-native';
import Constants from 'expo-constants';
import { APP_DOWNLOAD_LINK } from './links';

const RELEASES_API = 'https://api.github.com/repos/osenidemilade95/examprep/releases/latest';
const CHECK_THROTTLE_MS = 6 * 60 * 60 * 1000;
let lastCheckAt = 0;

export const currentVersion = () => Constants.expoConfig?.version || '1.2.0';
export const currentVersionCode = () => Constants.expoConfig?.android?.versionCode || 3;

const parseVersion = (v) => String(v || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
const isNewer = (a, b) => {
  const pa = parseVersion(a); const pb = parseVersion(b);
  for (let i = 0; i < 3; i += 1) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
  }
  return false;
};

// Returns { latestVersion, notes, apkUrl, assetName } or null when up to date / unreachable.
export const checkForUpdate = async ({ force = false } = {}) => {
  const now = Date.now();
  if (!force && now - lastCheckAt < CHECK_THROTTLE_MS) return null;
  lastCheckAt = now;
  try {
    const res = await fetch(RELEASES_API, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined,
    });
    if (!res.ok) return null;
    const rel = await res.json();
    const latest = String(rel.tag_name || '').replace(/^v/i, '');
    if (!latest || !isNewer(latest, currentVersion())) return null;
    const asset = (rel.assets || []).find((a) => /\.apk$/i.test(a.name || ''));
    return {
      latestVersion: latest,
      notes: String(rel.body || '').slice(0, 600),
      apkUrl: asset?.browser_download_url || APP_DOWNLOAD_LINK,
      assetName: asset?.name || 'examprep-ng.apk',
      required: /required/i.test(String(rel.body || '')),
    };
  } catch (_) {
    return null;
  }
};

// Downloads the APK to cache and prompts the system installer via native helper.
export const downloadAndInstall = async (url, onProgress) => {
  if (Platform.OS !== 'android') return { ok: false, reason: 'unsupported' };
  const mod = NativeModules.FocusDnd;
  if (!mod?.downloadAndInstallApk) return { ok: false, reason: 'native-missing' };
  const dest = `${FileSystem.cacheDirectory}update.apk`;
  const task = FileSystem.createDownloadResumable(url, dest, {}, (p) => {
    const pct = p?.totalBytesExpectedToWrite ? Math.round((p.totalBytesWrittenToSend / p.totalBytesExpectedToWrite) * 100) : 0;
    onProgress?.(pct > 100 ? 100 : pct);
  });
  const result = await task.downloadAsync();
  if (!result?.uri) return { ok: false, reason: 'download-failed' };
  onProgress?.(100);
  const launched = await mod.downloadAndInstallApk(result.uri).catch(() => false);
  return { ok: Boolean(launched), reason: launched ? undefined : 'install-launch-failed' };
};
