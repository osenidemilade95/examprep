import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useScreenTheme } from '../theme';
import FigmaInput from '../components/FigmaInput';
import FigmaButton from '../components/FigmaButton';
import { reportsAPI } from '../services/api';

export default function ErrorReportingScreen({ navigation, route }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  // The server hides a reported question until an admin reviews it
  const questionId = route?.params?.questionId || null;
  const questionText = route?.params?.questionText || '';
  const [issue, setIssue] = useState('');
  const [details, setDetails] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async () => {
    const reason = [issue.trim(), details.trim()].filter(Boolean).join(' — ');
    if (!questionId) return;
    if (!reason) { Alert.alert('Missing info', 'Please describe the issue.'); return; }
    setLoading(true);
    try {
      await reportsAPI.reportQuestion(questionId, reason.slice(0, 1000));
      setSent(true);
    } catch (e) {
      const msg = e?.response?.data?.error?.message || 'Could not send report. Please try again.';
      Alert.alert('Report not sent', msg);
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <View style={styles.container}>
        <View style={[styles.iconWrap, { backgroundColor: colors.successSoft }]}>
          <Ionicons name="checkmark" size={34} color={colors.successDeep} />
        </View>
        <Text style={styles.title}>Report Sent!</Text>
        <Text style={styles.subtext}>Thank you. Your report has been received. An admin will review this question and email you the outcome.</Text>
        <FigmaButton title="Done" onPress={() => navigation.goBack()} style={{ marginTop: 8 }} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={styles.iconWrap}><Ionicons name="warning" size={34} color={colors.amber} /></View>
      <Text style={styles.title}>Report an Issue</Text>
      {questionId ? (
        <>
          <Text style={styles.subtext}>Report this question so an admin can review it.</Text>
          {questionText ? <Text style={styles.question} numberOfLines={4}>{questionText}</Text> : null}
          <FigmaInput label="Issue" value={issue} onChangeText={setIssue} placeholder="e.g. The marked answer is wrong" />
          <FigmaInput label="Details (optional)" value={details} onChangeText={setDetails} placeholder="Add more details..." multiline />
          {sent ? <Text style={styles.sent}>Report sent. Thank you.</Text> : null}
          <FigmaButton title="Submit Report" onPress={submit} loading={loading} disabled={sent} style={{ marginTop: 8 }} />
        </>
      ) : (
        <Text style={styles.subtext}>To report a wrong question or answer, open it from your results and tap Report under the question.</Text>
      )}
    </ScrollView>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface, padding: 16 },
  iconWrap: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.amberSoft, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginTop: 20, marginBottom: 16 },
  title: { fontSize: 30, fontWeight: '700', color: colors.primaryDark, marginBottom: 8, textAlign: 'center' },
  subtext: { color: colors.muted, fontSize: 13, lineHeight: 20, marginBottom: 20, textAlign: 'center' },
  question: { color: colors.primaryDark, fontSize: 14, lineHeight: 21, backgroundColor: colors.surfaceAlt, borderRadius: 12, padding: 12, marginBottom: 16 },
  sent: { color: colors.success, fontSize: 13, fontWeight: '600', textAlign: 'center', marginBottom: 8 },
});
