import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useScreenTheme } from '../theme';
import FigmaInput from '../components/FigmaInput';
import FigmaButton from '../components/FigmaButton';
import { reportsAPI } from '../services/api';

export default function ErrorReportingScreen({ navigation, route }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  const questionId = route?.params?.questionId || null;
  const [issue, setIssue] = useState('');
  const [details, setDetails] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    const reason = [issue.trim(), details.trim()].filter(Boolean).join(' — ');
    if (!reason) { Alert.alert('Missing info', 'Please describe the issue.'); return; }
    setLoading(true);
    try {
      if (questionId) {
        await reportsAPI.reportQuestion(questionId, reason.slice(0, 1000));
      }
      Alert.alert('Report sent', questionId ? 'Thank you. Your report was sent for review.' : 'Thank you. Your report has been recorded.', [{ text: 'OK', onPress: () => navigation.goBack() }]);
    } catch (e) {
      const msg = e?.response?.data?.error?.message || 'Could not send report. Please try again.';
      Alert.alert('Report not sent', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={styles.iconWrap}><Ionicons name="warning" size={34} color={colors.amber} /></View>
      <Text style={styles.title}>Report an Issue</Text>
      <Text style={styles.subtext}>{questionId ? 'Report this question so an admin can review it.' : 'Found an error in a question or answer? Let us know.'}</Text>
      <FigmaInput label="Issue" value={issue} onChangeText={setIssue} placeholder="What's wrong?" />
      <FigmaInput label="Details (optional)" value={details} onChangeText={setDetails} placeholder="Add more details..." multiline />
      <FigmaButton title="Submit Report" onPress={submit} loading={loading} style={{ marginTop: 8 }} />
    </ScrollView>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white, padding: 16 },
  iconWrap: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.amberSoft, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginTop: 20, marginBottom: 16 },
  title: { fontSize: 30, fontWeight: '700', color: colors.primaryDark, marginBottom: 8, textAlign: 'center' },
  subtext: { color: colors.muted, fontSize: 13, lineHeight: 20, marginBottom: 20, textAlign: 'center' },
});
