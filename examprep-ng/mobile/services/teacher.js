import { Platform, Share } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { File, Paths } from 'expo-file-system';
import { API_URL, teacherAPI } from './api';
import { APP_DOWNLOAD_LINK } from './links';

export const serverMessage = (err, fallback) => err?.response?.data?.error?.message || fallback;

export const isApprovedTeacher = (user) => user?.teacher_status === 'approved';

export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

export const modeLabel = (mode) => (mode === 'cbt' ? 'Timed' : 'Practice');

export const formatDateTime = (value) => {
  if (!value) return '';
  return new Date(value).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export const shareJoinCode = (cls) =>
  Share.share({
    message: `Join my class "${cls.name}" on ExamPrep NG with the code ${cls.join_code}.\nDownload ExamPrep NG and start practicing: ${APP_DOWNLOAD_LINK}`,
  }).catch(() => {});

// The export needs the login token, so a plain link would not work
export async function downloadResultsCsv(cls) {
  const token = await SecureStore.getItemAsync('token');
  const url = `${API_URL}/api/v1${teacherAPI.exportPath(cls._id)}`;
  const name = `${(cls.name || 'class').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'class'}-results.csv`;

  if (Platform.OS === 'web') {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error('Could not download the results. Try again.');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(await res.blob());
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    return;
  }

  const file = await File.downloadFileAsync(url, new File(Paths.cache, name), {
    headers: { Authorization: `Bearer ${token}` },
    idempotent: true,
  });
  await file.preview();
}
