import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useScreenTheme } from '../theme';
import { checkForUpdate, downloadAndInstall, currentVersion } from '../services/appUpdate';

export default function UpdatePrompt() {
  const { colors, styles } = useScreenTheme(makeStyles);
  const [info, setInfo] = useState(null);
  const [progress, setProgress] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const checkedRef = useRef(false);

  const runCheck = useCallback(async (force = false) => {
    const found = await checkForUpdate({ force });
    if (found) setInfo(found);
  }, []);

  useEffect(() => {
    if (checkedRef.current) return;
    checkedRef.current = true;
    runCheck(true);
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') runCheck(false);
    });
    return () => sub.remove();
  }, [runCheck]);

  if (!info) return null;

  const install = async () => {
    setBusy(true); setError(''); setProgress(0);
    const res = await downloadAndInstall(info.apkUrl, setProgress).catch(() => ({ ok: false }));
    setBusy(false);
    if (!res.ok) {
      setError(res.reason === 'install-launch-failed'
        ? 'Download finished, but Android blocked the installer. Allow "Install via unknown apps" for ExamPrep NG in Settings, then tap Install again.'
        : 'Download failed. Check your connection and try again.');
    }
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => { if (!info.required) setInfo(null); }}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.eyebrow}>Update available</Text>
          <Text style={styles.title}>ExamPrep NG v{info.latestVersion} is ready</Text>
          <Text style={styles.body}>
            {info.notes || 'This update includes fixes and improvements. You are on v' + currentVersion() + '.'}
          </Text>
          {progress != null && busy ? (
            <View style={styles.progressWrap}>
              <View style={styles.track}><View style={[styles.fill, { width: `${progress}%` }]} /></View>
              <Text style={styles.progressText}>Downloading… {progress}%</Text>
            </View>
          ) : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <TouchableOpacity onPress={install} disabled={busy} style={styles.primaryBtn} accessibilityLabel={`Download and install version ${info.latestVersion}`}>
            {busy ? <ActivityIndicator color={colors.white} /> : <Text style={styles.primaryText}>Download & install</Text>}
          </TouchableOpacity>
          {!info.required ? (
            <TouchableOpacity onPress={() => setInfo(null)} disabled={busy} style={styles.laterBtn}>
              <Text style={styles.laterText}>Later</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(3,29,87,0.55)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  card: { width: '100%', maxWidth: 420, backgroundColor: colors.surface, borderRadius: 24, padding: 26, borderWidth: 1, borderColor: colors.line },
  eyebrow: { color: colors.brand, fontSize: 12, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' },
  title: { color: colors.primaryDark, fontSize: 23, lineHeight: 29, fontWeight: '700', marginTop: 8 },
  body: { color: colors.textBody, fontSize: 14, lineHeight: 21, marginTop: 10 },
  progressWrap: { marginTop: 16 },
  track: { height: 8, borderRadius: 999, backgroundColor: colors.line, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.brand, borderRadius: 999 },
  progressText: { color: colors.muted, fontSize: 12, marginTop: 8, textAlign: 'center' },
  error: { color: colors.danger, fontSize: 13, lineHeight: 18, marginTop: 14 },
  primaryBtn: { backgroundColor: colors.brand, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 20 },
  primaryText: { color: colors.white, fontSize: 15, fontWeight: '700' },
  laterBtn: { alignItems: 'center', paddingVertical: 12, marginTop: 6 },
  laterText: { color: colors.muted, fontSize: 14, fontWeight: '600' },
});
