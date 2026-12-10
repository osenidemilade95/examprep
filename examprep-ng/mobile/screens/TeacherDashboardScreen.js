import React, { useCallback, useContext, useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useScreenTheme } from '../theme';
import { useFocusEffect } from '@react-navigation/native';
import { teacherAPI, unwrapList } from '../services/api';
import { nameOf } from '../services/ui';
import { AuthContext, useTabBarScroll } from '../App';
import { formatDateTime, isApprovedTeacher, modeLabel, plural, shareJoinCode } from '../services/teacher';
import { registerTourAnchor } from '../components/AppTour';

export default function TeacherDashboardScreen({ navigation }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  const { user, refreshUser } = useContext(AuthContext);
  const onScroll = useTabBarScroll();
  const approved = isApprovedTeacher(user);
  const [classes, setClasses] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    try {
      // An admin may have approved the account since the last visit
      const fresh = (await refreshUser?.()) || user;
      if (!isApprovedTeacher(fresh)) { setLoading(false); return; }
      const list = unwrapList(await teacherAPI.listClasses(), 'classes');
      setClasses(list);
      const results = await Promise.all(list.map((c) => teacherAPI.results(c._id, { limit: 100 }).catch(() => null)));
      setAssignments(results.flatMap((r, i) => (r?.data?.data?.assignments || []).map((a) => ({ ...a, className: list[i]?.name }))));
    }
    catch (_) { setClasses([]); setAssignments([]); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { reload(); }, [reload]);
  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  if (!approved) {
    const rejected = user?.teacher_status === 'rejected';
    return (
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }} onScroll={onScroll} onScrollEventThrottle={16}>
        <Text style={styles.eyebrow}>TEACHER</Text>
        <Text style={styles.title}>Welcome {user?.full_name || ''}</Text>
        <View style={styles.waitCard}>
          <Ionicons name={rejected ? 'close-circle-outline' : 'hourglass-outline'} size={30} color={rejected ? colors.danger : colors.amberStrong} />
          <Text style={styles.waitTitle}>{rejected ? 'Your teacher account has been discontinued' : 'Your account is waiting for approval'}</Text>
          <Text style={styles.waitText}>
            {rejected
              ? 'An admin reviewed your teacher account and discontinued it. Contact support if you think this is a mistake. You can still log in, but teacher tools stay locked.'
              : 'An admin needs to approve your teacher account before you can create classes. Check back soon.'}
          </Text>
        </View>
      </ScrollView>
    );
  }

  const totalStudents = classes.reduce((a, c) => a + (Number(c.student_count || c.member_count) || 0), 0);
  const scoredAssignments = assignments.filter((a) => a.average_percentage != null);
  const averageScore = scoredAssignments.length ? `${Math.round(scoredAssignments.reduce((s, a) => s + Number(a.average_percentage || 0), 0) / scoredAssignments.length)}%` : '—';
  const upcomingAssignments = assignments.filter((a) => a.is_open).sort((x, y) => new Date(x.deadline) - new Date(y.deadline)).slice(0, 5);

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }} onScroll={onScroll} onScrollEventThrottle={16}>
      <Text style={styles.eyebrow}>TEACHER</Text>
      <Text style={styles.title}>Dashboard</Text>
      <Text style={styles.subtext}>Manage your classes, assignments, and student performance.</Text>

      <View style={styles.stats} onLayout={(e) => registerTourAnchor('teacher-classes', e.nativeEvent.layout)}>
        <Stat label="Classes" value={classes.length} icon="school-outline" colors={colors} styles={styles} />
        <Stat label="Students" value={totalStudents} icon="people-outline" colors={colors} styles={styles} />
      </View>

      <View style={styles.stats}>
        <Stat label="Avg assignment score" value={averageScore} icon="bar-chart-outline" colors={colors} styles={styles} />
        <Stat label="Upcoming" value={upcomingAssignments.length} icon="time-outline" colors={colors} styles={styles} />
      </View>

      {upcomingAssignments.length ? (
        <>
          <Text style={styles.section}>Upcoming deadlines</Text>
          {upcomingAssignments.map((a) => (
            <View key={a._id} style={styles.card}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{a.title || 'Assignment'}</Text>
                <Text style={styles.cardMeta}>{a.className || ''}{a.className ? ' · ' : ''}{modeLabel(a.mode)} · Due {formatDateTime(a.deadline)}</Text>
              </View>
            </View>
          ))}
        </>
      ) : null}

      <View style={styles.actions}>
        <Action title="Create Class" icon="people-circle-outline" onPress={() => navigation.navigate('CreateClass')} colors={colors} styles={styles} />
        <Action title="Create Assignment" icon="add-circle-outline" onPress={() => navigation.navigate('CreateAssignment', { classes })} colors={colors} styles={styles} onLayout={(e) => registerTourAnchor('teacher-assign', e.nativeEvent.layout)} />
      </View>
      <View style={[styles.actions, { marginTop: -6 }]}>
        <Action title="Student Performance" icon="bar-chart-outline" onPress={() => navigation.navigate('StudentPerformance', { classes })} colors={colors} styles={styles} onLayout={(e) => registerTourAnchor('teacher-results', e.nativeEvent.layout)} />
      </View>

      <Text style={styles.section}>Your classes</Text>
      {loading ? <ActivityIndicator color={colors.brand} /> : classes.length === 0 ? (
        <View style={styles.empty}><Text style={styles.emptyText}>No classes yet. Tap Create Class to make your first class and share the join code with your students.</Text></View>
      ) : classes.map((cls) => (
        <TouchableOpacity key={cls._id} style={styles.card} onPress={() => navigation.navigate('TeacherClass', { classItem: cls })}>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>{nameOf(cls)}</Text>
            <Text style={styles.cardMeta}>{cls.subject ? `${nameOf(cls.subject)} · ` : ''}{cls.student_count ?? cls.member_count ?? 0} students · Code {cls.join_code || '—'}</Text>
          </View>
          <TouchableOpacity style={styles.shareBtn} onPress={() => shareJoinCode(cls)} accessibilityLabel="Share join code">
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
function Action({ title, icon, onPress, colors, styles, onLayout }) {
  return <TouchableOpacity onLayout={onLayout} style={styles.actionCard} onPress={onPress} activeOpacity={0.85}><Ionicons name={icon} size={22} color={colors.brand} /><Text style={styles.actionText}>{title}</Text></TouchableOpacity>;
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface, padding: 16 },
  eyebrow: { color: colors.brand, fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: 6, marginTop: 8 },
  title: { fontSize: 30, fontWeight: '700', color: colors.primaryDark, marginBottom: 4 },
  subtext: { color: colors.muted, fontSize: 13, lineHeight: 20, marginBottom: 16 },
  stats: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  statCard: { flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 14 },
  statIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  statValue: { fontSize: 24, fontWeight: '700', color: colors.primaryDark },
  statLabel: { color: colors.muted, fontSize: 12, marginTop: 2 },
  actions: { flexDirection: 'row', gap: 10, marginBottom: 18 },
  actionCard: { flex: 1, backgroundColor: colors.surfaceAlt, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: colors.line },
  actionText: { color: colors.primaryDark, fontSize: 14, fontWeight: '700', marginTop: 10 },
  section: { fontSize: 18, fontWeight: '700', color: colors.primaryDark, marginBottom: 10 },
  waitCard: { backgroundColor: colors.surfaceAlt, borderRadius: 16, padding: 20, borderWidth: 1, borderColor: colors.line, alignItems: 'flex-start', gap: 8 },
  waitTitle: { color: colors.primaryDark, fontSize: 17, fontWeight: '700' },
  waitText: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  shareBtn: { padding: 8, marginRight: 2 },
  empty: { backgroundColor: colors.surfaceAlt, borderRadius: 16, padding: 20, borderWidth: 1, borderColor: colors.line },
  emptyText: { color: colors.muted, lineHeight: 20 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 16, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: colors.line },
  cardTitle: { color: colors.primaryDark, fontSize: 15, fontWeight: '700' },
  cardMeta: { color: colors.muted, fontSize: 12, marginTop: 4 },
});
