import React, { useContext, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useScreenTheme } from '../theme';
import FigmaButton from '../components/FigmaButton';
import { AuthContext } from '../App';
import { authAPI } from '../services/api';

const ITEMS = [
  'The tab bar is hidden while you practice or take a mock',
  'Fewer ways to wander off mid session',
  'Saved to your account, so it follows you to the web app',
];

export default function FocusScreen({ navigation }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  const { user, refreshUser, showFlash } = useContext(AuthContext);
  const [enabled, setEnabled] = useState(Boolean(user?.focus_mode_enabled));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      await authAPI.updateSettings({ focus_mode_enabled: enabled });
      await refreshUser?.();
      showFlash?.(enabled ? 'Focus mode is on' : 'Focus mode is off');
      navigation.goBack();
    } catch (err) {
      setError(err?.response?.data?.error?.message || 'Could not save focus mode. Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.white }} contentContainerStyle={styles.container}>
      <Text style={styles.title}>Focus Mode</Text>
      <Text style={styles.subtitle}>Minimize distractions and{'\n'}focus on your studies.</Text>

      <View style={styles.card}>
        {ITEMS.map((item) => (
          <View key={item} style={styles.row}>
            <View style={styles.bullet}><Ionicons name="checkmark" size={14} color={colors.white} /></View>
            <Text style={styles.rowText}>{item}</Text>
          </View>
        ))}
      </View>

      <View style={styles.toggleRow}>
        <Text style={styles.toggleLabel}>Enable focus mode</Text>
        <Switch testID="focus-switch" value={enabled} onValueChange={setEnabled} trackColor={{ false: colors.line, true: colors.primarySoft }} thumbColor={enabled ? colors.brand : colors.faint} />
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <FigmaButton testID="focus-save" title={saving ? 'Saving...' : 'Save'} onPress={save} disabled={saving} style={{ marginTop: 8 }} />
      <TouchableOpacity style={styles.later} onPress={() => navigation.goBack()}>
        <Text style={styles.laterText}>Maybe Later</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: colors.white, padding: 24, paddingTop: 32, paddingBottom: 40 },
  title: { fontSize: 36, lineHeight: 44, fontWeight: '700', color: colors.primaryDark, textAlign: 'center', marginBottom: 10 },
  subtitle: { fontSize: 15, lineHeight: 24, color: colors.textBody, textAlign: 'center', marginBottom: 28 },
  card: { backgroundColor: colors.surfaceAlt, borderRadius: 20, padding: 20, borderWidth: 1, borderColor: colors.line, marginBottom: 24 },
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  bullet: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  rowText: { flex: 1, color: colors.primaryDark, fontSize: 15, lineHeight: 22, fontWeight: '500' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, marginBottom: 12 },
  toggleLabel: { color: colors.primaryDark, fontSize: 15, fontWeight: '600' },
  error: { color: colors.danger || '#C0392B', fontSize: 13, marginBottom: 8 },
  later: { marginTop: 18, alignItems: 'center', paddingVertical: 10 },
  laterText: { color: colors.muted, fontSize: 15, fontWeight: '600' },
});
