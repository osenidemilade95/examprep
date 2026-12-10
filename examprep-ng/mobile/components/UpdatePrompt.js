import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useScreenTheme } from '../theme';
import { checkForUpdate, downloadAndInstall, currentVersion } from '../services/appUpdate';

export default function UpdatePrompt() {
  const { colors, styles } = useScreenTheme(makeStyles);
  const [info, setInfo] = useState(null);
  const [progress, setProgress] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [minimized, setMinimized] = useState(false);
  const checkedRef = useRef(false);

  const runCheck = useCallback(async (force = false) => {
    const found = await checkForUpdate({ force });
    if (found) { setInfo(found); setMinimized(false); }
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

  const install = async () => {
    setBusy(true); setError(''); setProgress(0);
    const res = await downloadAndInstall(info.apkUrl, setProgress).catch(() => ({ ok: false }));
    setBusy(false);
    if (!res.ok) {
      setMinimized(false);
      setError(res.reason === 'install-launch-failed'
        ? 'Download finished, but Android blocked the installer. Allow "Install via unknown apps" for ExamPrep NG in Settings, then tap Install again.'
        : 'Download failed. Check your connection and try again.');
    }
  };

  if (!info) return null;

  const showBar = minimized || progress != null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => { if (!info.required) setInfo(null); }}>
      <View style={styles.backdrop} pointerEvents="box-none">
        {showBar ? (
          <View style={styles.barCard}>
            <View style={styles.barTop}>
              <Text style={styles.barTitle} numberOfLines={1}>
                {busy ? 'Updating ExamPrep NG…' : `v${info.latestVersion} ready`}
              </Text>
              <View style={styles.barActions}>
                <TouchableOpacity onPress={() => setMinimized((m) => !m)} accessibilityLabel={minimized ? 'Expand update prompt' : 'Minimize update prompt'} style={styles.iconBtn}>
                  <Ionicons name={minimized ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
                </TouchableOpacity>
                {!info.required && !busy ? (
                  <TouchableOpacity onPress={() => setInfo(null)} accessibilityLabel="Dismiss update" style={styles.iconBtn}>
                    <Ionicons name="close" size={18} color={colors.muted} />
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${progress ?? 0}%` }]} />
            </View>
            <Text style={styles.barMeta}>
              {busy ? `Downloading… ${progress ?? 0}% — you can keep using the app` : 'Tap the chevron to expand, or download now.'}
            </Text>
            {!minimized && !busy ? (
              <TouchableOpacity onPress={install} style={styles.primaryBtn} accessibilityLabel={`Download and install version ${info.latestVersion}`}>
                <Text style={styles.primaryText}>Download & install</Text>
              </TouchableOpacity>
            ) : null}
            {error && !minimized ? <Text style={styles.error}>{error}</Text> : null}
          </View>
        ) : (
          <View style={styles.cardWrap}>
            <View style={styles.card}>
              <View style={styles.cardTopRow}>
                <Text style={styles.eyebrow}>Update available</Text>
                <TouchableOpacity onPress={() => setMinimized(true)} accessibilityLabel="Minimize update prompt" style={styles.iconBtn}>
                  <Ionicons name="chevron-down" size={20} color={colors.muted} />
                </TouchableOpacity>
              </View>
              <Text style={styles.title}>ExamPrep NG v{info.latestVersion} is ready</Text>
              <Text style={styles.body}>
                {info.notes || 'This update includes fixes and improvements. You are on v' + currentVersion() + '.'}
              </Text>
              {error ? <Text style={styles.error}>{error}</Text> : null}
              <TouchableOpacity onPress={install} disabled={busy} style={styles.primaryBtn} accessibilityLabel={`Download and install version ${info.latestVersion}`}>
                {busy ? <ActivityIndicator color={colors.white} /> : <Text style={styles.primaryText}>Download & install</Text>}
              </TouchableOpacity>
              <Text style={styles.minHint}>You can minimize this and keep using the app — the download continues in the bar below.</Text>
              {!info.required ? (
                <TouchableOpacity onPress={() => setInfo(null)} disabled={busy} style={styles.laterBtn}>
                  <Text style={styles.laterText}>Later</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  cardWrap: { flex: 1, backgroundColor: 'rgba(3,29,87,0.55)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  card: { width: '100%', maxWidth: 420, backgroundColor: colors.surface, borderRadius: 24, padding: 26, borderWidth: 1, borderColor: colors.line },
  cardTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  eyebrow: { color: colors.brand, fontSize: 12, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' },
  title: { color: colors.primaryDark, fontSize: 23, lineHeight: 29, fontWeight: '700', marginTop: 8 },
  body: { color: colors.textBody, fontSize: 14, lineHeight: 21, marginTop: 10 },
  minHint: { color: colors.muted, fontSize: 12, lineHeight: 17, textAlign: 'center', marginTop: 12 },
  primaryBtn: { backgroundColor: colors.brand, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 18 },
  primaryText: { color: colors.white, fontSize: 15, fontWeight: '700' },
  laterBtn: { alignItems: 'center', paddingVertical: 12, marginTop: 6 },
  laterText: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  error: { color: colors.danger, fontSize: 13, lineHeight: 18, marginTop: 14 },
  iconBtn: { padding: 6 },
  barCard: { margin: 16, marginBottom: 20, backgroundColor: colors.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: colors.line, shadowColor: '#031D57', shadowOpacity: 0.22, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
  barTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  barTitle: { color: colors.primaryDark, fontSize: 14, fontWeight: '700', flex: 1, marginRight: 8 },
  barActions: { flexDirection: 'row', alignItems: 'center' },
  track: { height: 8, borderRadius: 999, backgroundColor: colors.line, overflow: 'hidden', marginTop: 12 },
  fill: { height: '100%', backgroundColor: colors.brand, borderRadius: 999 },
  barMeta: { color: colors.muted, fontSize: 12, marginTop: 8 },
});
