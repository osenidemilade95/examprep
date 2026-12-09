import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useScreenTheme } from '../theme';
import { teacherAPI, unwrapList } from '../services/api';
import { nameOf } from '../services/ui';

export default function TeacherClassScreen({ route, navigation }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  const cls = route.params?.classItem || route.params?.class;
  const classId = cls?._id;
  const [students, setStudents] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!classId) return;
    let active = true;
    (async () => {
      try {
        const [s, a] = await Promise.all([
          teacherAPI.classStudents(classId).catch(() => null),
          teacherAPI.assignments(classId).catch(() => null),
        ]);
        if (!active) return;
        setStudents(s ? unwrapList(s, 'students') : []);
        setAssignments(a ? unwrapList(a, 'assignments') : []);
      } finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [classId]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }}>
      <Text style={styles.eyebrow}>CLASS</Text>
      <Text style={styles.title}>{nameOf(cls)}</Text>
      <Text style={styles.subtext}>Join code: {cls?.join_code || '—'} · {cls?.student_count ?? cls?.member_count ?? students.length} students</Text>

      <View style={styles.actions}>
        <TouchableOpacity style={styles.action} onPress={() => navigation.navigate('CreateAssignment', { classId, classes: [cls] })}><Ionicons name="add-circle-outline" size={20} color={colors.brand} /><Text style={styles.actionText}>Create assignment</Text></TouchableOpacity>
        <TouchableOpacity style={styles.action} onPress={() => navigation.navigate('StudentPerformance', { classes: [cls] })}><Ionicons name="bar-chart-outline" size={20} color={colors.brand} /><Text style={styles.actionText}>View results</Text></TouchableOpacity>
      </View>

      <Text style={styles.section}>Assignments</Text>
      {loading ? <ActivityIndicator color={colors.brand} /> : assignments.length === 0 ? <Text style={styles.muted}>No assignments yet.</Text> : assignments.map((a) => (
        <View key={a._id} style={styles.card}><Text style={styles.cardTitle}>{a.title || 'Assignment'}</Text><Text style={styles.cardMeta}>{nameOf(a.subject) || 'Subject'} · {a.question_count} questions · {a.mode === 'cbt' ? 'CBT' : 'Practice'}</Text></View>
      ))}

      <Text style={styles.section}>Students</Text>
      {loading ? null : students.length === 0 ? <Text style={styles.muted}>No students yet.</Text> : students.map((s, i) => (
        <View key={s._id || i} style={styles.card}><Text style={styles.cardTitle}>{s.full_name || s.name || 'Student'}</Text></View>
      ))}
    </ScrollView>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white, padding: 16 },
  eyebrow: { color: colors.brand, fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: 6, marginTop: 8 },
  title: { fontSize: 30, fontWeight: '700', color: colors.primaryDark, marginBottom: 4 },
  subtext: { color: colors.muted, fontSize: 13, lineHeight: 20, marginBottom: 16 },
  actions: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  action: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.primarySoft, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: colors.lineSoft },
  actionText: { color: colors.primaryDark, fontSize: 13, fontWeight: '700', flex: 1 },
  section: { fontSize: 18, fontWeight: '700', color: colors.primaryDark, marginTop: 14, marginBottom: 10 },
  muted: { color: colors.muted, fontSize: 13 },
  card: { backgroundColor: colors.white, borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: colors.line },
  cardTitle: { color: colors.primaryDark, fontSize: 14, fontWeight: '700' },
  cardMeta: { color: colors.muted, fontSize: 12, marginTop: 4 },
});
