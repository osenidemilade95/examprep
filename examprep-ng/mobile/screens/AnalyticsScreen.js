import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useScreenTheme } from '../theme';
import { analyticsAPI, sessionAPI, unwrap } from '../services/api';
import { nameOf } from '../services/ui';

export default function AnalyticsScreen() {
  const { colors, styles } = useScreenTheme(makeStyles);
  const [loading, setLoading] = useState(true);
  const [mastery, setMastery] = useState({ subjects: [] });
  const [sessions, setSessions] = useState([]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [m, h] = await Promise.all([analyticsAPI.mastery().catch(() => null), sessionAPI.history().catch(() => null)]);
        if (!active) return;
        setMastery((m ? unwrap(m) : null) || { subjects: [] });
        const hd = h ? unwrap(h) : null;
        setSessions(Array.isArray(hd) ? hd : hd?.sessions || []);
      } finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, []);

  const groups = mastery.subjects || [];
  const recent = sessions.slice(0, 5);
  const avg = sessions.length ? Math.round(sessions.reduce((a, s) => a + (Number(s.percentage) || 0), 0) / sessions.length) : null;

  if (loading) return <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}><ActivityIndicator color={colors.brand} size="large" /></View>;

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }}>
      <Text style={styles.eyebrow}>ANALYTICS</Text>
      <Text style={styles.title}>Analytics</Text>
      <Text style={styles.subtext}>Track your performance and learning trends.</Text>

      <View style={styles.hero}>
        <View>
          <Text style={styles.heroLabel}>Average score</Text>
          <Text style={styles.heroValue}>{avg == null ? '—' : `${avg}%`}</Text>
          <Text style={styles.heroMeta}>{sessions.length} total sessions</Text>
        </View>
        <View style={styles.heroIcon}><Ionicons name="stats-chart" size={28} color={colors.white} /></View>
      </View>

      <Text style={styles.section}>Recent sessions</Text>
      {recent.length === 0 ? <Text style={styles.muted}>No sessions yet.</Text> : recent.map((s) => {
        const pct = Number(s.percentage);
        return (
          <View key={s._id} style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>{nameOf(s.subject) || 'General'}</Text>
              <Text style={styles.rowMeta}>{(s.mode === 'cbt' ? 'CBT' : 'Practice')} · {new Date(s.started_at).toLocaleDateString()}</Text>
            </View>
            <Text style={[styles.rowScore, { color: Number.isFinite(pct) ? (pct >= 50 ? colors.success : colors.danger) : colors.muted }]}>{Number.isFinite(pct) ? `${pct}%` : '—'}</Text>
          </View>
        );
      })}

      <Text style={styles.section}>Subject performance</Text>
      {groups.map((group) => {
        const topics = group.topics || [];
        const s = topics.filter((t) => t.status === 'strong').length;
        const pct = topics.length ? Math.round((s / topics.length) * 100) : 0;
        return (
          <View key={group.subject?._id || nameOf(group.subject)} style={styles.barCard}>
            <View style={styles.rowBetween}><Text style={styles.rowTitle}>{nameOf(group.subject)}</Text><Text style={styles.rowMeta}>{pct}%</Text></View>
            <View style={styles.track}><View style={[styles.fill, { width: `${pct}%` }]} /></View>
          </View>
        );
      })}
    </ScrollView>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white, padding: 16 },
  eyebrow: { color: colors.brand, fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: 6, marginTop: 8 },
  title: { fontSize: 30, fontWeight: '700', color: colors.primaryDark, marginBottom: 4 },
  subtext: { color: colors.muted, fontSize: 13, lineHeight: 20, marginBottom: 16 },
  hero: { backgroundColor: colors.primaryDark, borderRadius: 20, padding: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  heroLabel: { color: '#D7E3FF', fontSize: 13, marginBottom: 6 },
  heroValue: { color: colors.white, fontSize: 36, fontWeight: '700' },
  heroMeta: { color: '#BFD1FF', fontSize: 12, marginTop: 6 },
  heroIcon: { width: 56, height: 56, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  section: { fontSize: 18, fontWeight: '700', color: colors.primaryDark, marginTop: 18, marginBottom: 12 },
  muted: { color: colors.muted, fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.line },
  rowTitle: { color: colors.primaryDark, fontSize: 14, fontWeight: '600' },
  rowMeta: { color: colors.muted, fontSize: 12, marginTop: 3 },
  rowScore: { fontSize: 16, fontWeight: '700' },
  barCard: { marginBottom: 14 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  track: { height: 8, borderRadius: 999, backgroundColor: '#E8EEF8', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 999, backgroundColor: colors.brand },
});
