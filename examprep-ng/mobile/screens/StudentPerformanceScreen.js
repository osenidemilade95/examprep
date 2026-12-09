import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useScreenTheme } from '../theme';
import { teacherAPI, unwrapList } from '../services/api';
import { nameOf } from '../services/ui';

export default function StudentPerformanceScreen({ route }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  const [classes, setClasses] = useState(route.params?.classes || []);
  const [classId, setClassId] = useState(route.params?.classes?.[0]?._id || '');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (classes.length) return;
    teacherAPI.listClasses().then((res) => { const list = unwrapList(res, 'classes'); setClasses(list); if (list[0]?._id) setClassId(list[0]._id); }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!classId) return;
    let active = true;
    setLoading(true);
    (async () => {
      try { const list = unwrapList(await teacherAPI.results(classId), 'results'); if (active) setResults(list); }
      catch (_) { if (active) setResults([]); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [classId]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }}>
      <Text style={styles.eyebrow}>TEACHER</Text>
      <Text style={styles.title}>Student Performance</Text>
      <Text style={styles.subtext}>View class results and track progress.</Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 16 }}>
        {classes.map((c) => {
          const active = String(classId) === String(c._id);
          return <TouchableOpacity key={c._id} style={[styles.chip, active && styles.chipActive]} onPress={() => setClassId(c._id)}><Text style={[styles.chipText, active && styles.chipTextActive]}>{nameOf(c)}</Text></TouchableOpacity>;
        })}
      </ScrollView>

      {loading ? <ActivityIndicator color={colors.brand} /> : results.length === 0 ? (
        <View style={styles.empty}><Ionicons name="bar-chart-outline" size={34} color={colors.primaryMid} /><Text style={styles.emptyTitle}>No results yet</Text><Text style={styles.emptyText}>Student results will appear here after assignments/sessions.</Text></View>
      ) : results.map((r, i) => (
        <View key={r._id || i} style={styles.card}>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>{r.student?.full_name || r.student_name || r.full_name || 'Student'}</Text>
            <Text style={styles.cardMeta}>{r.assignment?.title || r.title || 'Assignment'} · {r.percentage != null ? `${r.percentage}%` : '—'}</Text>
          </View>
          <Text style={[styles.score, { color: (Number(r.percentage) || 0) >= 50 ? colors.success : colors.danger }]}>{r.percentage != null ? `${r.percentage}%` : '—'}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white, padding: 16 },
  eyebrow: { color: colors.brand, fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: 6, marginTop: 8 },
  title: { fontSize: 30, fontWeight: '700', color: colors.primaryDark, marginBottom: 4 },
  subtext: { color: colors.muted, fontSize: 13, lineHeight: 20, marginBottom: 16 },
  chip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  chipActive: { backgroundColor: colors.primarySoft, borderColor: colors.brand },
  chipText: { color: colors.textBody, fontSize: 13, fontWeight: '500' },
  chipTextActive: { color: colors.primaryDark, fontWeight: '700' },
  empty: { backgroundColor: colors.surfaceAlt, borderRadius: 16, padding: 24, alignItems: 'center', borderWidth: 1, borderColor: colors.line },
  emptyTitle: { color: colors.primaryDark, fontSize: 17, fontWeight: '700', marginTop: 10, marginBottom: 4 },
  emptyText: { color: colors.muted, textAlign: 'center' },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white, borderRadius: 16, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: colors.line },
  cardTitle: { color: colors.primaryDark, fontSize: 15, fontWeight: '700' },
  cardMeta: { color: colors.muted, fontSize: 12, marginTop: 4 },
  score: { fontSize: 18, fontWeight: '700' },
});
