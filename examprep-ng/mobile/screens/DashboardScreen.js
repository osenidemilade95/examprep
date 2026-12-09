import React, { useContext, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AuthContext } from '../App';
import { analyticsAPI, sessionAPI, unwrap } from '../services/api';
import { examNameOf, nameOf } from '../services/ui';
import { radius, spacing, type, useScreenTheme } from '../theme';
import BrandMark from '../components/BrandMark';

export default function DashboardScreen({ navigation }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  const { user, logout } = useContext(AuthContext);
  const [stats, setStats] = useState({ sessions: null, strong: null, weak: null });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [history, mastery] = await Promise.all([
          sessionAPI.history().catch(() => null),
          analyticsAPI.mastery().catch(() => null),
        ]);
        if (!active) return;
        const historyData = history ? unwrap(history) : null;
        const sessions = historyData
          ? Array.isArray(historyData)
            ? historyData.length
            : historyData?.sessions?.length || 0
          : null;
        const masteryData = mastery ? unwrap(mastery) : null;
        const groups = masteryData?.subjects || [];
        const rows = groups.flatMap((group) => group.topics || []);
        setStats({
          sessions,
          strong: masteryData ? rows.filter((row) => row.status === 'strong').length : null,
          weak: masteryData ? rows.filter((row) => row.status === 'weak').length : null,
        });
      } catch (_) {
        if (active) setStats({ sessions: null, strong: null, weak: null });
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const firstName = (user?.full_name || user?.name || 'Student').split(' ')[0];
  const subjects = (user?.selected_subjects || []).map(nameOf).slice(0, 3).join(' · ');

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.hello}>Hello, {firstName}!</Text>
          <Text style={styles.meta}>Keep going! You're on track</Text>
        </View>
        <TouchableOpacity style={styles.premiumBtn} onPress={() => navigation.navigate('Premium')}>
          <Text style={styles.premiumBtnText}>Go Premium</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.heroCard}>
        <View style={styles.heroTop}>
          <View style={styles.heroBadge}><Text style={styles.heroBadgeText}>READY TO PRACTICE</Text></View>
          <BrandMark width={110} height={28} />
        </View>
        <Text style={styles.heroTitle}>Practice smarter for your exam</Text>
        <Text style={styles.heroSub}>Track progress, practice questions, and improve weak topics.</Text>
        <TouchableOpacity style={styles.heroBtn} activeOpacity={0.85} onPress={() => navigation.navigate('Practice')}>
          <Text style={styles.heroBtnText}>Start Practice</Text>
          <Ionicons name="arrow-forward" size={18} color={colors.white} />
        </TouchableOpacity>
      </View>

      <View style={styles.stats}>
        <Stat label="Sessions" value={stats.sessions} icon="time-outline" color={colors.brand} bg={colors.primarySoft} />
        <Stat label="Strong" value={stats.strong} icon="checkmark-circle-outline" color={colors.successDeep} bg={colors.successSoft} />
        <Stat label="To fix" value={stats.weak} icon="alert-circle-outline" color={colors.amberStrong} bg={colors.amberSoft} />
      </View>

      <Text style={styles.sectionLabel}>Quick actions</Text>
      <View style={styles.grid}>
        <ActionCard title="Mock & Study" detail="Exam or instant feedback" icon="stopwatch-outline" onPress={() => navigation.navigate('CBT')} colors={colors} styles={styles} />
        <ActionCard title="Weak Topics" detail="Fix what costs marks" icon="analytics-outline" onPress={() => navigation.navigate('WeakTopics')} colors={colors} styles={styles} />
        <ActionCard title="Progress" detail="Track your mastery" icon="trending-up-outline" onPress={() => navigation.navigate('Progress')} colors={colors} styles={styles} />
        <ActionCard title="Syllabus" detail="Browse subjects/topics" icon="list-outline" onPress={() => navigation.navigate('Syllabus')} colors={colors} styles={styles} />
        <ActionCard title="Bookmarks" detail="Saved questions" icon="bookmark-outline" onPress={() => navigation.navigate('Bookmarks')} colors={colors} styles={styles} />
        <ActionCard title="Join a Class" detail="Use teacher code" icon="people-outline" onPress={() => navigation.navigate('ClassJoin')} colors={colors} styles={styles} />
      </View>

      <TouchableOpacity
        style={styles.logout}
        activeOpacity={0.8}
        onPress={() =>
          Alert.alert('Log out?', 'You will need to log in again to continue studying.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Log out', style: 'destructive', onPress: logout },
          ])
        }
      >
        <Ionicons name="log-out-outline" size={16} color={colors.muted} />
        <Text style={styles.logoutText}>Log out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function Stat({ label, value, icon, color, bg }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  return (
    <View style={styles.stat}>
      <View style={[styles.statIcon, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <Text style={[styles.statValue, { color: colors.primaryDark }]}>{value == null ? '—' : value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function ActionCard({ title, detail, icon, onPress, colors, styles }) {
  return (
    <TouchableOpacity style={styles.actionCard} activeOpacity={0.85} onPress={onPress}>
      <View style={styles.actionIcon}>
        <Ionicons name={icon} size={22} color={colors.brand} />
      </View>
      <Text style={styles.actionTitle}>{title}</Text>
      <Text style={styles.actionDetail}>{detail}</Text>
    </TouchableOpacity>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.white },
    content: { padding: 20, paddingBottom: 32 },
    header: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, marginTop: 8 },
    hello: { fontSize: 28, fontWeight: '700', color: colors.primaryDark },
    meta: { color: colors.muted, fontSize: 13, marginTop: 4 },
    avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
    heroCard: {
      backgroundColor: colors.primaryDark,
      borderRadius: 20,
      padding: 20,
      marginBottom: 20,
      overflow: 'hidden',
    },
    heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
    heroBadge: { backgroundColor: 'rgba(255,255,255,0.14)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
    heroBadgeText: { color: colors.primaryPale, fontSize: 10, fontWeight: '700', letterSpacing: 1 },
    heroTitle: { color: colors.white, fontSize: 24, fontWeight: '700', lineHeight: 32, marginBottom: 8 },
    heroSub: { color: '#D7E3FF', fontSize: 13, lineHeight: 20, marginBottom: 18 },
    heroBtn: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', backgroundColor: colors.brand, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 12, gap: 8 },
    heroBtnText: { color: colors.white, fontSize: 15, fontWeight: '700' },
    stats: { flexDirection: 'row', gap: 10, marginBottom: 22 },
    stat: { flex: 1, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 14, alignItems: 'flex-start' },
    statIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
    statValue: { fontSize: 24, fontWeight: '700' },
    statLabel: { color: colors.muted, fontSize: 12, marginTop: 2 },
    sectionLabel: { color: colors.primaryDark, fontSize: 18, fontWeight: '700', marginBottom: 12 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    actionCard: { width: '48%', backgroundColor: colors.surfaceAlt, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E8EEF8', minHeight: 132 },
    actionIcon: { width: 42, height: 42, borderRadius: 12, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', marginBottom: 14, borderWidth: 1, borderColor: colors.line },
    actionTitle: { color: colors.primaryDark, fontSize: 15, fontWeight: '700', marginBottom: 4 },
    actionDetail: { color: colors.muted, fontSize: 12, lineHeight: 17 },
    logout: { marginTop: 24, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, padding: 10 },
    logoutText: { color: colors.muted, fontSize: 13, fontWeight: '500' },
  });
