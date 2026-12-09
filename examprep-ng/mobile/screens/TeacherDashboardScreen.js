import React, { useCallback, useContext, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useScreenTheme } from '../theme';
import { AuthContext } from '../App';
import { teacherAPI, unwrapList } from '../services/api';
import { nameOf } from '../services/ui';
import { formatDateTime, isApprovedTeacher, modeLabel, plural, serverMessage, shareJoinCode } from '../services/teacher';

export default function TeacherDashboardScreen({ navigation }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  const { user, refreshUser } = useContext(AuthContext);
  const [classes, setClasses] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const approved = isApprovedTeacher(user);

  useFocusEffect(useCallback(() => {
    let active = true;
    (async () => {
      // An admin may have approved the account since the last visit
      const fresh = (await refreshUser?.()) || user;
      if (!isApprovedTeacher(fresh)) { if (active) setLoading(false); return; }
      try {
        const list = unwrapList(await teacherAPI.listClasses(), 'classes');
        const results = await Promise.all(list.map((c) => teacherAPI.results(c._id, { limit: 100 }).catch(() => null)));
        const all = results.flatMap((r, i) => (r?.data?.data?.assignments || []).map((a) => ({ ...a, className: list[i].name })));
        if (!active) return;
        setClasses(list);
        setAssignments(all);
        setError('');
      } catch (err) {
        if (active) setError(serverMessage(err, 'Could not load your classes. Try again.'));
      } finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []));

  if (!approved) {
    const rejected = user?.teacher_status === 'rejected';
    return (
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }}>
        <Text style={styles.eyebrow}>TEACHER</Text>
        <Text style={styles.title}>Welcome {user?.full_name || ''}</Text>
        <View style={styles.waitCard}>
          <Ionicons name={rejected ? 'close-circle-outline' : 'hourglass-outline'} size={30} color={rejected ? colors.danger : colors.amberStrong} />
          <Text style={styles.waitTitle}>{rejected ? 'Your teacher account was not approved' : 'Your account is waiting for approval'}</Text>
          <Text style={styles.waitText}>
            {rejected
              ? 'An admin looked at your account and did not approve it. Kindly contact support if you think this is a mistake.'
              : 'An admin needs to approve your teacher account before you can create classes. Check back soon.'}
          </Text>
        </View>
      </ScrollView>
    );
  }

  const students = classes.reduce((sum, c) => sum + (Number(c.student_count) || 0), 0);
  const scored = assignments.filter((a) => a.average_percentage != null);
  const average = scored.length ? `${Math.round(scored.reduce((sum, a) => sum + a.average_percentage, 0) / scored.length)}%` : '-';
  const upcoming = assignments
    .filter((a) => a.is_open)
    .sort((a, b) => new Date(a.deadline) - new Date(b.deadline))
    .slice(0, 5);

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }}>
      <Text style={styles.eyebrow}>TEACHER</Text>
      <Text style={styles.title}>Welcome {user?.full_name || ''}</Text>
      <Text style={styles.subtext}>Manage your classes, assignments, and student performance.</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.stats}>
        <Stat label="Classes" value={classes.length} icon="school-outline" colors={colors} styles={styles} />
        <Stat label="Students" value={students} icon="people-outline" colors={colors} styles={styles} />
      </View>
      <View style={styles.stats}>
        <Stat label="Assignments" value={assignments.length} icon="document-text-outline" colors={colors} styles={styles} />
        <Stat label="Average" value={average} icon="stats-chart-outline" colors={colors} styles={styles} />
      </View>

      <View style={styles.actions}>
        <Action title="Create Class" icon="people-circle-outline" onPress={() => navigation.navigate('CreateClass')} colors={colors} styles={styles} />
        <Action title="Set Assignment" icon="add-circle-outline" onPress={() => navigation.navigate('CreateAssignment')} colors={colors} styles={styles} />
      </View>
      <View style={[styles.actions, { marginTop: -6 }]}>
        <Action title="Results" icon="bar-chart-outline" onPress={() => navigation.navigate('StudentPerformance', { classId: classes[0]?._id })} colors={colors} styles={styles} />
      </View>

      <Text style={styles.section}>Upcoming deadlines</Text>
      {loading ? null : upcoming.length === 0 ? (
        <View style={styles.empty}><Text style={styles.emptyText}>No open assignments.</Text></View>
      ) : upcoming.map((a) => (
        <View key={a._id} style={styles.card}>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>{a.title} · {modeLabel(a.mode)}</Text>
            <Text style={styles.cardMeta}>{a.className} · Due {formatDateTime(a.deadline)}</Text>
          </View>
          <Text style={styles.doneText}>{a.completed_count} of {a.student_count} done</Text>
        </View>
      ))}

      <Text style={styles.section}>Your classes</Text>
      {loading ? <ActivityIndicator color={colors.brand} /> : classes.length === 0 ? (
        <View style={styles.empty}><Text style={styles.emptyText}>No classes yet. Create one and share its join code with your students.</Text></View>
      ) : classes.map((cls) => (
        <TouchableOpacity key={cls._id} style={styles.card} onPress={() => navigation.navigate('TeacherClass', { classId: cls._id })}>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>{cls.name}</Text>
            <Text style={styles.cardMeta}>{cls.subject ? nameOf(cls.subject) : 'All subjects'} · {plural(cls.student_count || 0, 'student')}</Text>
            <Text style={styles.code}>Code {cls.join_code}</Text>
          </View>
          <TouchableOpacity onPress={() => shareJoinCode(cls)} style={styles.shareBtn} accessibilityLabel="Share join code">
            <Ionicons name="share-outline" size={18} color={colors.brand} />
          </TouchableOpacity>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

function Stat({ label, value, icon, colors, styles }) {
  return <View style={styles.statCard}><View style={styles.statIcon}><Ionicons name={icon} size={18} color={colors.brand} /></View><Text style={styles.statValue}>{value}</Text><Text style={styles.statLabel}>{label}</Text></View>;
}
function Action({ title, icon, onPress, colors, styles }) {
  return <TouchableOpacity style={styles.actionCard} onPress={onPress} activeOpacity={0.85}><Ionicons name={icon} size={22} color={colors.brand} /><Text style={styles.actionText}>{title}</Text></TouchableOpacity>;
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white, padding: 16 },
  eyebrow: { color: colors.brand, fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: 6, marginTop: 8 },
  title: { fontSize: 28, fontWeight: '700', color: colors.primaryDark, marginBottom: 4 },
  subtext: { color: colors.muted, fontSize: 13, lineHeight: 20, marginBottom: 16 },
  error: { color: colors.danger, fontSize: 13, marginBottom: 12 },
  stats: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  statCard: { flex: 1, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 14 },
  statIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  statValue: { fontSize: 24, fontWeight: '700', color: colors.primaryDark },
  statLabel: { color: colors.muted, fontSize: 12, marginTop: 2 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 8, marginBottom: 18 },
  actionCard: { flex: 1, backgroundColor: colors.surfaceAlt, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: colors.line },
  actionText: { color: colors.primaryDark, fontSize: 14, fontWeight: '700', marginTop: 10 },
  section: { fontSize: 18, fontWeight: '700', color: colors.primaryDark, marginBottom: 10, marginTop: 4 },
  empty: { backgroundColor: colors.surfaceAlt, borderRadius: 16, padding: 20, borderWidth: 1, borderColor: colors.line, marginBottom: 14 },
  emptyText: { color: colors.muted, lineHeight: 20 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.white, borderRadius: 16, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: colors.line },
  cardTitle: { color: colors.primaryDark, fontSize: 15, fontWeight: '700' },
  cardMeta: { color: colors.muted, fontSize: 12, marginTop: 4 },
  code: { color: colors.primaryDark, fontSize: 13, fontWeight: '700', letterSpacing: 1.5, marginTop: 6 },
  doneText: { color: colors.primaryDark, fontSize: 13, fontWeight: '700' },
  shareBtn: { padding: 8, borderRadius: 10, backgroundColor: colors.primarySoft },
  waitCard: { backgroundColor: colors.surfaceAlt, borderRadius: 18, padding: 22, borderWidth: 1, borderColor: colors.line, alignItems: 'center', marginTop: 18 },
  waitTitle: { color: colors.primaryDark, fontSize: 17, fontWeight: '700', textAlign: 'center', marginTop: 12, marginBottom: 8 },
  waitText: { color: colors.muted, fontSize: 14, lineHeight: 21, textAlign: 'center' },
});
