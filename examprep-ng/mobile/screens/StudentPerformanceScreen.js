import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useScreenTheme } from '../theme';
import { teacherAPI, unwrapList } from '../services/api';
import { nameOf } from '../services/ui';
import { downloadResultsCsv, formatDateTime, modeLabel, plural, serverMessage } from '../services/teacher';

const PAGE_SIZE = 5;
const STATUS = {
  not_started: { label: 'Not started', tone: 'grey' },
  in_progress: { label: 'In progress', tone: 'amber' },
  completed: { label: 'Completed', tone: 'green' },
  missed: { label: 'Missed', tone: 'red' },
};

export default function StudentPerformanceScreen({ route }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  const [classes, setClasses] = useState(null);
  const [classId, setClassId] = useState(route.params?.classId || '');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    teacherAPI.listClasses().then((res) => {
      const list = unwrapList(res, 'classes');
      setClasses(list);
      if (!list.some((c) => String(c._id) === String(classId))) setClassId(list[0]?._id || '');
    }).catch((err) => { setClasses([]); setError(serverMessage(err, 'Could not load your classes. Try again.')); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!classId || !classes) return undefined;
    let active = true;
    setLoading(true);
    (async () => {
      try {
        const res = await teacherAPI.results(classId, { limit: PAGE_SIZE, page });
        if (!active) return;
        setData(res?.data?.data || null);
        setPages(res?.data?.pagination?.pages || 1);
        setTotal(res?.data?.pagination?.total || 0);
        setError('');
      } catch (err) {
        if (active) { setData(null); setError(serverMessage(err, 'Could not load results. Try again.')); }
      } finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [classId, page, classes]);

  const pickClass = (id) => { setClassId(id); setPage(1); };

  const download = async () => {
    setDownloading(true);
    setError('');
    try { await downloadResultsCsv(data.class); }
    catch (err) { setError(err?.message || 'Could not download the results. Try again.'); }
    finally { setDownloading(false); }
  };

  const completedStudents = (data?.assignments || []).flatMap((a) => (a.students || []).filter((s) => s.status === 'completed' && s.percentage != null));
  const topStudent = completedStudents.reduce((best, s) => (best == null || Number(s.percentage) > Number(best.percentage) ? s : best), null);
  const avgScore = completedStudents.length ? Math.round(completedStudents.reduce((sum, s) => sum + Number(s.percentage || 0), 0) / completedStudents.length) : null;

  const scoreColor = (p) => (p >= 70 ? colors.success : p >= 50 ? colors.amberStrong : colors.danger);
  const tone = { grey: colors.surfaceAlt, amber: colors.amberSoft || colors.surfaceAlt, green: colors.successSoft, red: colors.dangerSoft || colors.surfaceAlt };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }}>
      <Text style={styles.eyebrow}>TEACHER</Text>
      <Text style={styles.title}>{data?.class ? `Results for ${data.class.name}` : 'Results'}</Text>
      <Text style={styles.subtext}>{data ? `${plural(data.student_count, 'student')} · ${plural(total, 'assignment')}` : 'See how each student did on every assignment.'}</Text>

      {classes && classes.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 16 }}>
          {classes.map((c) => {
            const active = String(classId) === String(c._id);
            return <TouchableOpacity key={c._id} style={[styles.chip, active && styles.chipActive]} onPress={() => pickClass(c._id)}><Text style={[styles.chipText, active && styles.chipTextActive]}>{c.name}</Text></TouchableOpacity>;
          })}
        </ScrollView>
      ) : null}

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {classes && !classes.length ? <Text style={styles.muted}>No classes yet. Create a class to see results here.</Text> : null}

      {data ? (
        <>
          <DownloadButton onPress={download} busy={downloading} colors={colors} styles={styles} />

          {completedStudents.length ? (
            <View style={styles.topRow}>
              <View style={styles.topCard}>
                <Text style={styles.topLabel}>Top performer</Text>
                <Text style={styles.topName}>{topStudent?.full_name || '—'}</Text>
                <Text style={styles.topScore}>{topStudent ? `${Math.round(topStudent.percentage)}%` : '—'}</Text>
              </View>
              <View style={styles.topCard}>
                <Text style={styles.topLabel}>Class average</Text>
                <Text style={styles.topName}>{avgScore != null ? `${avgScore}%` : '—'}</Text>
                <Text style={styles.topMeta}>{completedStudents.length} completed attempt{completedStudents.length === 1 ? '' : 's'}</Text>
              </View>
            </View>
          ) : null}

          <Text style={styles.section}>Weak topics</Text>
          <View style={styles.box}>
            {data.weak_topics?.length ? data.weak_topics.map((w) => (
              <View key={`${w.topic?._id}`} style={styles.weakRow}>
                <Text style={styles.weakName}>{nameOf(w.topic)} <Text style={styles.muted}>{nameOf(w.subject)}</Text></Text>
                <Text style={styles.weakCount}>{w.weak_count} of {data.student_count} weak</Text>
              </View>
            )) : <Text style={styles.muted}>No weak topics yet. They show once students have answered enough questions.</Text>}
          </View>

          <Text style={styles.section}>Assignments</Text>
          {loading ? <ActivityIndicator color={colors.brand} /> : data.assignments.length === 0 ? (
            <View style={styles.box}><Ionicons name="bar-chart-outline" size={28} color={colors.primaryMid} /><Text style={styles.muted}>No assignments yet. Set one from the class page.</Text></View>
          ) : data.assignments.map((a) => (
            <View key={a._id} style={styles.card}>
              <Text style={styles.cardTitle}>{a.title} · {modeLabel(a.mode)}</Text>
              <Text style={styles.cardMeta}>{nameOf(a.subject)}{a.topic ? ` · ${nameOf(a.topic)}` : ''} · {a.question_count} questions · Due {formatDateTime(a.deadline)}</Text>
              <View style={styles.summary}>
                <View style={styles.summaryItem}><Text style={styles.summaryValue}>{a.completed_count}/{a.student_count}</Text><Text style={styles.muted}>Completed</Text></View>
                <View style={styles.summaryItem}><Text style={styles.summaryValue}>{a.average_percentage == null ? '-' : `${Math.round(a.average_percentage)}%`}</Text><Text style={styles.muted}>Average</Text></View>
              </View>
              {!(a.students || []).length ? <Text style={styles.muted}>No students were in the class before the deadline.</Text> : (a.students || []).map((s) => {
                const status = STATUS[s.status] || STATUS.not_started;
                const done = s.status === 'completed';
                return (
                  <View key={s._id} style={styles.studentRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.studentName}>{s.full_name}</Text>
                      <Text style={styles.muted}>{done ? `${s.raw_score}/${s.total_questions} · ${formatDateTime(s.submitted_at)}` : ' '}</Text>
                    </View>
                    {done ? <Text style={[styles.percent, { color: scoreColor(s.percentage) }]}>{Math.round(s.percentage)}%</Text> : null}
                    <View style={[styles.badge, { backgroundColor: tone[status.tone] }]}><Text style={styles.badgeText}>{status.label}</Text></View>
                  </View>
                );
              })}
            </View>
          ))}

          {pages > 1 ? (
            <View style={styles.pager}>
              <TouchableOpacity disabled={page <= 1} onPress={() => setPage(page - 1)} style={[styles.pageBtn, page <= 1 && styles.disabled]}><Text style={styles.pageText}>Previous</Text></TouchableOpacity>
              <Text style={styles.muted}>Page {page} of {pages}</Text>
              <TouchableOpacity disabled={page >= pages} onPress={() => setPage(page + 1)} style={[styles.pageBtn, page >= pages && styles.disabled]}><Text style={styles.pageText}>Next</Text></TouchableOpacity>
            </View>
          ) : null}
        </>
      ) : loading ? <ActivityIndicator color={colors.brand} /> : null}
    </ScrollView>
  );
}

function DownloadButton({ onPress, busy, colors, styles }) {
  return (
    <TouchableOpacity style={styles.download} onPress={onPress} disabled={busy} activeOpacity={0.85}>
      {busy ? <ActivityIndicator color={colors.brand} /> : <Ionicons name="download-outline" size={18} color={colors.brand} />}
      <Text style={styles.downloadText}>{busy ? 'Downloading...' : 'Download results (CSV)'}</Text>
    </TouchableOpacity>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface, padding: 16 },
  eyebrow: { color: colors.brand, fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: 6, marginTop: 8 },
  title: { fontSize: 28, fontWeight: '700', color: colors.primaryDark, marginBottom: 4 },
  subtext: { color: colors.muted, fontSize: 13, lineHeight: 20, marginBottom: 16 },
  error: { color: colors.danger, fontSize: 13, marginBottom: 12 },
  muted: { color: colors.muted, fontSize: 12 },
  chip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  chipActive: { backgroundColor: colors.primarySoft, borderColor: colors.brand },
  chipText: { color: colors.textBody, fontSize: 13, fontWeight: '500' },
  chipTextActive: { color: colors.primaryDark, fontWeight: '700' },
  download: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: colors.brand, marginBottom: 6 },
  topRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  topCard: { flex: 1, backgroundColor: colors.primarySoft, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: colors.lineSoft },
  topLabel: { color: colors.brand, fontSize: 11, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase' },
  topName: { color: colors.primaryDark, fontSize: 16, fontWeight: '700', marginTop: 6 },
  topScore: { color: colors.successDeep, fontSize: 22, fontWeight: '800', marginTop: 2 },
  topMeta: { color: colors.muted, fontSize: 12, marginTop: 2 },
  downloadText: { color: colors.brand, fontSize: 14, fontWeight: '700' },
  section: { fontSize: 18, fontWeight: '700', color: colors.primaryDark, marginTop: 14, marginBottom: 10 },
  box: { backgroundColor: colors.surfaceAlt, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: colors.line, gap: 8, alignItems: 'stretch' },
  weakRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  weakName: { color: colors.primaryDark, fontSize: 14, fontWeight: '700', flex: 1 },
  weakCount: { color: colors.primaryDark, fontSize: 13 },
  card: { backgroundColor: colors.surface, borderRadius: 16, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: colors.line },
  cardTitle: { color: colors.primaryDark, fontSize: 15, fontWeight: '700' },
  cardMeta: { color: colors.muted, fontSize: 12, marginTop: 4 },
  summary: { flexDirection: 'row', gap: 24, marginVertical: 12 },
  summaryItem: { alignItems: 'flex-start' },
  summaryValue: { color: colors.primaryDark, fontSize: 20, fontWeight: '800' },
  studentRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.line },
  studentName: { color: colors.primaryDark, fontSize: 14, fontWeight: '600' },
  percent: { fontSize: 15, fontWeight: '800' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeText: { color: colors.primaryDark, fontSize: 11, fontWeight: '700' },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  pageBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.line },
  pageText: { color: colors.primaryDark, fontSize: 13, fontWeight: '700' },
  disabled: { opacity: 0.4 },
});
