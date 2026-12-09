import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { useScreenTheme } from '../theme';
import FigmaInput from '../components/FigmaInput';
import FigmaButton from '../components/FigmaButton';
import { catalogAPI, teacherAPI, unwrapList } from '../services/api';
import { serverMessage, shareJoinCode } from '../services/teacher';

export default function CreateClassScreen({ navigation }) {
  const { styles } = useScreenTheme(makeStyles);
  const [name, setName] = useState('');
  const [subjects, setSubjects] = useState([]);
  const [subjectId, setSubjectId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState(null);

  useEffect(() => {
    catalogAPI.subjects().then((res) => setSubjects(unwrapList(res, 'subjects'))).catch(() => {});
  }, []);

  const submit = async () => {
    setError('');
    if (!name.trim()) return setError('Enter a class name.');
    setLoading(true);
    try {
      const res = await teacherAPI.createClass({ name: name.trim(), ...(subjectId ? { subject_id: subjectId } : {}) });
      setCreated(res?.data?.data);
    } catch (err) {
      setError(serverMessage(err, 'Could not create the class. Try again.'));
    } finally { setLoading(false); }
  };

  if (created) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }}>
        <Text style={styles.eyebrow}>TEACHER</Text>
        <Text style={styles.title}>Class created</Text>
        <Text style={styles.subtext}>Share this join code with your students so they can join {created.name}.</Text>
        <View style={styles.codeCard}>
          <Text style={styles.codeLabel}>Join code</Text>
          <Text style={styles.code} testID="new-join-code">{created.join_code}</Text>
        </View>
        <FigmaButton title="Share join code" onPress={() => shareJoinCode(created)} style={{ marginTop: 16 }} />
        <FigmaButton title="Open class" variant="secondary" onPress={() => navigation.replace('TeacherClass', { classId: created._id })} style={{ marginTop: 10 }} />
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }}>
      <Text style={styles.eyebrow}>TEACHER</Text>
      <Text style={styles.title}>Create Class</Text>
      <Text style={styles.subtext}>Create a class and share the join code with students.</Text>
      <FigmaInput testID="class-name" label="Class name" value={name} onChangeText={setName} placeholder="e.g. SS3 Physics" autoCapitalize="words" maxLength={80} />

      <Text style={styles.label}>Subject (optional)</Text>
      <View style={styles.chipRow}>
        {[{ _id: null, name: 'All subjects' }, ...subjects].map((s) => {
          const active = String(subjectId) === String(s._id);
          return (
            <TouchableOpacity key={s._id || 'all'} style={[styles.chip, active && styles.chipActive]} onPress={() => setSubjectId(s._id)}>
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{s.name}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <FigmaButton title="Create Class" onPress={submit} loading={loading} style={{ marginTop: 10 }} />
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
  error: { color: colors.danger, fontSize: 13, marginTop: 8 },
  codeCard: { backgroundColor: colors.primarySoft, borderRadius: 18, padding: 22, alignItems: 'center', borderWidth: 1, borderColor: colors.line },
  codeLabel: { color: colors.muted, fontSize: 13, marginBottom: 6 },
  code: { color: colors.primaryDark, fontSize: 30, fontWeight: '800', letterSpacing: 4 },
});
