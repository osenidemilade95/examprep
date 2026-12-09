import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert, TextInput } from 'react-native';
import { useScreenTheme } from '../theme';
import { teacherAPI, unwrapList, catalogAPI } from '../services/api';
import { idOf, nameOf } from '../services/ui';
import FigmaButton from '../components/FigmaButton';
import FigmaInput from '../components/FigmaInput';

export default function CreateAssignmentScreen({ route, navigation }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  const [classes, setClasses] = useState(route.params?.classes || []);
  const [classId, setClassId] = useState(route.params?.classId || '');
  const [title, setTitle] = useState('');
  const [mode, setMode] = useState('practice');
  const [questionCount, setQuestionCount] = useState('10');
  const [deadline, setDeadline] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (classes.length) return;
    teacherAPI.listClasses().then((res) => setClasses(unwrapList(res, 'classes'))).catch(() => {});
  }, []);

  const submit = async () => {
    if (!classId) return Alert.alert('Choose class', 'Select a class for this assignment.');
    if (!title.trim()) return Alert.alert('Title required', 'Enter an assignment title.');
    const count = Number(questionCount);
    if (!Number.isInteger(count) || count < 1) return Alert.alert('Question count', 'Enter a valid question count.');
    setLoading(true);
    try {
      await teacherAPI.createAssignment(classId, {
        title: title.trim(),
        mode,
        question_count: count,
        ...(deadline ? { deadline: new Date(deadline).toISOString() } : {}),
      });
      Alert.alert('Assignment created', 'Your assignment has been set.', [{ text: 'OK', onPress: () => navigation.goBack() }]);
    } catch (e) {
      Alert.alert('Could not create assignment', e?.response?.data?.error?.message || 'Please try again.');
    } finally { setLoading(false); }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }}>
      <Text style={styles.eyebrow}>TEACHER</Text>
      <Text style={styles.title}>Create Assignment</Text>
      <Text style={styles.subtext}>Set practice or mock work for your class.</Text>

      <Text style={styles.label}>Class</Text>
      <View style={styles.chipRow}>
        {classes.map((c) => {
          const active = String(classId) === String(c._id);
          return <TouchableOpacity key={c._id} style={[styles.chip, active && styles.chipActive]} onPress={() => setClassId(c._id)}><Text style={[styles.chipText, active && styles.chipTextActive]}>{nameOf(c)}</Text></TouchableOpacity>;
        })}
      </View>

      <FigmaInput label="Title" value={title} onChangeText={setTitle} placeholder="e.g. Algebra practice" autoCapitalize="words" />
      <Text style={styles.label}>Mode</Text>
      <View style={styles.chipRow}>
        {['practice', 'cbt'].map((m) => {
          const active = mode === m;
          return <TouchableOpacity key={m} style={[styles.chip, active && styles.chipActive]} onPress={() => setMode(m)}><Text style={[styles.chipText, active && styles.chipTextActive]}>{m === 'cbt' ? 'CBT' : 'Practice'}</Text></TouchableOpacity>;
        })}
      </View>
      <FigmaInput label="Question count" value={questionCount} onChangeText={(v) => setQuestionCount(v.replace(/[^\d]/g, ''))} placeholder="10" keyboardType="number-pad" />
      <FigmaInput label="Deadline (YYYY-MM-DD, optional)" value={deadline} onChangeText={setDeadline} placeholder="2026-12-31" />
      <FigmaButton title="Create Assignment" onPress={submit} loading={loading} style={{ marginTop: 10 }} />
    </ScrollView>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white, padding: 16 },
  eyebrow: { color: colors.brand, fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: 6, marginTop: 8 },
  title: { fontSize: 30, fontWeight: '700', color: colors.primaryDark, marginBottom: 4 },
  subtext: { color: colors.muted, fontSize: 13, lineHeight: 20, marginBottom: 16 },
  label: { color: colors.primaryDark, fontSize: 15, fontWeight: '700', marginTop: 8, marginBottom: 10 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  chipActive: { backgroundColor: colors.primarySoft, borderColor: colors.brand },
  chipText: { color: colors.textBody, fontSize: 13, fontWeight: '500' },
  chipTextActive: { color: colors.primaryDark, fontWeight: '700' },
});
