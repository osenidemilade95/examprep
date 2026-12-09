import React, { useCallback, useState } from 'react';
import { useTabBarScroll } from '../App';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useScreenTheme } from '../theme';
import { useFocusEffect } from '@react-navigation/native';
import { nameOf } from '../services/ui';
import { averageScore, fetchHistory, resumeSession } from '../services/history';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'practice', label: 'Practice' },
  { key: 'cbt', label: 'CBT' },
];

const modeLabel = (mode) => (mode === 'cbt' ? 'CBT Mock' : 'Practice');

export default function ReviewScreen({ navigation }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  const onScroll = useTabBarScroll();
  const [sessions, setSessions] = useState([]);
  const [total, setTotal] = useState(0);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const history = await fetchHistory();
      setSessions(history.sessions);
      setTotal(history.total);
    } catch (_) {
      setSessions([]);
      setTotal(0);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(useCallback(() => { load(); }, []));

  const average = averageScore(sessions);
  const visibleSessions = sessions.filter((s) => (filter === 'all' ? true : filter === 'cbt' ? s.mode === 'cbt' : s.mode !== 'cbt'));

  return (
    <ScrollView
      onScroll={onScroll}
      onScrollEventThrottle={16}
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.brand} />}
    >
      <Text style={styles.eyebrow}>SESSION HISTORY</Text>
      <Text style={styles.title}>Review</Text>
      <Text style={styles.subtext}>Tap any session to see answers, explanations, and what to fix next.</Text>

      <View style={styles.summaryRow}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{total}</Text>
          <Text style={styles.summaryLabel}>Sessions</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={[styles.summaryValue, { color: colors.brand }]}>{average == null ? '—' : `${average}%`}</Text>
          <Text style={styles.summaryLabel}>Avg score</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{sessions.filter((s) => s.status !== 'in_progress').length}</Text>
          <Text style={styles.summaryLabel}>Finished</Text>
        </View>
      </View>

      <View style={styles.filterRow}>
        {FILTERS.map((option) => {
          const active = filter === option.key;
          return (
            <TouchableOpacity key={option.key} activeOpacity={0.8} style={[styles.filterChip, active && styles.filterChipActive]} onPress={() => setFilter(option.key)}>
              <Text style={[styles.filterText, active && styles.filterTextActive]}>{option.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {loading ? (
        <ActivityIndicator color={colors.brand} style={styles.loader} />
      ) : visibleSessions.length === 0 ? (
        <View style={styles.emptyCard}>
          <Ionicons name="book-outline" size={34} color={colors.primaryMid} />
          <Text style={styles.emptyTitle}>No sessions here yet</Text>
          <Text style={styles.emptyText}>Start a practice round or CBT mock and your results will show up here.</Text>
        </View>
      ) : (
        visibleSessions.map((session) => {
          const running = session.status === 'in_progress';
          const pct = running ? NaN : Number(session.percentage);
          const pctColor = !Number.isFinite(pct) ? colors.muted : pct >= 75 ? colors.success : pct >= 50 ? colors.brand : colors.danger;
          return (
            <TouchableOpacity key={session._id} activeOpacity={0.85} style={styles.card} onPress={() => (running ? resumeSession(navigation, session) : navigation.navigate('Result', { sessionId: session._id }))}>
              <View style={styles.cardLeft}>
                <Text style={[styles.scoreBig, { color: pctColor }]}>{Number.isFinite(pct) ? `${pct}%` : '—'}</Text>
                <Text style={styles.scoreSmall}>{running ? 'Tap to continue' : `${session.raw_score ?? 0}/${session.total_questions ?? 0}`}</Text>
              </View>
              <View style={styles.cardBody}>
                <View style={styles.cardTop}>
                  <Text style={styles.mode}>{modeLabel(session.mode)}</Text>
                  <Text style={[styles.status, session.status === 'in_progress' ? styles.statusRunning : styles.statusDone]}>
                    {session.status === 'in_progress' ? 'In progress' : 'Finished'}
                  </Text>
                </View>
                <Text style={styles.subject} numberOfLines={1}>{nameOf(session.subject) || 'General'}</Text>
                <Text style={styles.meta}>{new Date(session.started_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </TouchableOpacity>
          );
        })
      )}
      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 16, paddingBottom: 32 },
  eyebrow: { color: colors.brand, fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: 6, marginTop: 8 },
  title: { fontSize: 30, fontWeight: '700', color: colors.primaryDark, marginBottom: 4 },
  subtext: { color: colors.muted, fontSize: 13, lineHeight: 19, marginBottom: 16 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surfaceAlt, borderRadius: 16, borderWidth: 1, borderColor: colors.line, paddingVertical: 16, marginBottom: 14 },
  summaryItem: { flex: 1, alignItems: 'center' },
  summaryValue: { color: colors.primaryDark, fontSize: 20, fontWeight: '800' },
  summaryLabel: { color: colors.muted, fontSize: 11, marginTop: 3 },
  summaryDivider: { width: 1, height: 34, backgroundColor: colors.line },
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  filterChipActive: { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark },
  filterText: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  filterTextActive: { color: colors.white },
  loader: { marginTop: 40 },
  emptyCard: { backgroundColor: colors.surfaceAlt, borderRadius: 16, padding: 28, alignItems: 'center', borderWidth: 1, borderColor: colors.line },
  emptyTitle: { color: colors.primaryDark, fontSize: 17, fontWeight: '700', marginTop: 10, marginBottom: 6 },
  emptyText: { color: colors.muted, textAlign: 'center', lineHeight: 20 },
  card: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 16, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: colors.line, alignItems: 'center' },
  cardLeft: { width: 64, alignItems: 'center', justifyContent: 'center', marginRight: 12, paddingRight: 12, borderRightWidth: 1, borderRightColor: colors.line },
  scoreBig: { fontSize: 20, fontWeight: '800' },
  scoreSmall: { color: colors.muted, fontSize: 11, marginTop: 2 },
  cardBody: { flex: 1 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  mode: { fontSize: 15, fontWeight: '700', color: colors.primaryDark },
  status: { fontSize: 10, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, overflow: 'hidden' },
  statusRunning: { color: colors.amberStrong, backgroundColor: colors.amberSoft },
  statusDone: { color: colors.successDeep, backgroundColor: colors.successSoft },
  subject: { color: colors.muted, fontSize: 13, marginTop: 2 },
  meta: { color: colors.faint, fontSize: 12, marginTop: 4 },
});
