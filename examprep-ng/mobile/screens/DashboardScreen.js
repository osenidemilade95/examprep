import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AuthContext, useTabBarScroll } from '../App';
import { useFocusEffect } from '@react-navigation/native';
import { analyticsAPI, unwrap } from '../services/api';
import { fetchHistory, findRunningMock, findRunningPractice, resumeSession, averageScore, finishedSessions } from '../services/history';
import { fetchUsage, isProUser } from '../services/usageLimits';
import { examNameOf, nameOf } from '../services/ui';
import { radius, spacing, type, useScreenTheme } from '../theme';
import { useEnterAnimation, useReducedMotion } from '../motion';
import BrandMark from '../components/BrandMark';
import ProfileAvatar from '../components/ProfileAvatar';
import { registerTourAnchor } from '../components/AppTour';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { computeStreak, sessionDateOf, daysUntil } from '../services/streaks';

function AnimFill({ pct, styles }) {
  const reduced = useReducedMotion();
  const v = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) { v.setValue(1); return undefined; }
    const a = Animated.timing(v, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    a.start();
    return () => a.stop();
  }, [reduced, v]);
  const width = v.interpolate({ inputRange: [0, 1], outputRange: ['0%', `${Math.max(0, Math.min(100, pct || 0))}%`] });
  return <Animated.View style={[styles.fill, { width }]} />;
}

export default function DashboardScreen({ navigation }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  const { user, confirmLogout, refreshUser } = useContext(AuthContext);
  const onScroll = useTabBarScroll();
  const [stats, setStats] = useState({ sessions: null, strong: null, weak: null });
  const [running, setRunning] = useState(null);
  const [runningPractice, setRunningPractice] = useState(null);
  const [usage, setUsage] = useState(null);
  const [streak, setStreak] = useState(null);
  const [avgScore, setAvgScore] = useState(null);
  const [overall, setOverall] = useState(null);
  const [trend, setTrend] = useState(null);
  const [nextStep, setNextStep] = useState(null);
  const [subjectStats, setSubjectStats] = useState([]);
  const [examDate, setExamDate] = useState(null);
  const isPro = isProUser(user);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      refreshUser?.().catch(() => {});
      (async () => {
        const [history, mastery, today] = await Promise.all([
          fetchHistory().catch(() => null),
          analyticsAPI.mastery().catch(() => null),
          fetchUsage().catch(() => null),
        ]);
        if (!active) return;
        const masteryData = mastery ? unwrap(mastery) : null;
        const rows = (masteryData?.subjects || []).flatMap((group) => group.topics || []);
        setStats({
          sessions: history ? history.total : null,
          strong: masteryData ? rows.filter((row) => row.status === 'strong').length : null,
          weak: masteryData ? rows.filter((row) => row.status === 'weak').length : null,
        });
        setRunning(history ? findRunningMock(history.sessions) || null : null);
        setRunningPractice(history ? findRunningPractice(history.sessions) || null : null);
        setUsage(today);
        setStreak(computeStreak((history?.sessions || []).map(sessionDateOf)));
        setAvgScore(averageScore(history?.sessions || []));
        {
          const groups = masteryData?.subjects || [];
          const allTopics = groups.flatMap((g) => g.topics || []);
          const sN = allTopics.filter((x) => x.status === 'strong').length;
          const dN = allTopics.filter((x) => x.status === 'developing').length;
          const wN = allTopics.filter((x) => x.status === 'weak').length;
          const rated = sN + dN + wN;
          setOverall(rated ? Math.round(((sN + dN * 0.5) / rated) * 100) : null);
          let step = null;
          for (const g of groups) {
            const wt = (g.topics || []).find((x) => x.status === 'weak');
            if (wt) {
              step = {
                subjectId: g.subject?._id || g.subject_id || null,
                topicId: wt._id || wt.id || null,
                subjectName: nameOf(g.subject),
                topicName: nameOf(wt),
              };
              break;
            }
          }
          setNextStep(step);
          setSubjectStats(groups.map((g) => {
            const topics = g.topics || [];
            const strongN2 = topics.filter((x) => x.status === 'strong').length;
            const weakest = topics.find((x) => x.status === 'weak') || topics.find((x) => x.status === 'developing') || topics[0] || null;
            return {
              subjectId: g.subject?._id || g.subject_id || null,
              subjectName: nameOf(g.subject),
              pct: topics.length ? Math.round((strongN2 / topics.length) * 100) : 0,
              weakestTopicId: weakest ? (weakest._id || weakest.id || null) : null,
              weakestTopicName: weakest ? nameOf(weakest) : null,
            };
          }).filter((s) => s.subjectName).sort((a, b) => a.pct - b.pct).slice(0, 4));
          const done = finishedSessions(history?.sessions || []);
          const bars = [];
          for (let i = 6; i >= 0; i -= 1) {
            const dayStart = new Date(); dayStart.setHours(0, 0, 0, 0); dayStart.setDate(dayStart.getDate() - i);
            const dayEnd = dayStart.getTime() + 86400000;
            const vals = done.filter((s) => { const ts = new Date(sessionDateOf(s)).getTime(); return ts >= dayStart.getTime() && ts < dayEnd; }).map((s) => Number(s.percentage));
            bars.push(vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null);
          }
          const scored = bars.filter((v) => v != null);
          setTrend({ bars, avg: scored.length ? Math.round(scored.reduce((a, b) => a + b, 0) / scored.length) : null });
        }
        AsyncStorage.getItem('exam_date_v1').then((v) => { if (active) setExamDate(v || null); }).catch(() => {});
      })();
      return () => {
        active = false;
      };
    }, []),
  );

  const firstName = (user?.full_name || user?.name || 'Student').split(' ')[0];
  const subjects = (user?.selected_subjects || []).map(nameOf).slice(0, 3).join(' · ');
  const daysLeft = daysUntil(examDate);
  const reducedMotion = useReducedMotion();
  const enter = useEnterAnimation(reducedMotion);

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} onScroll={onScroll} onScrollEventThrottle={16}>
      <Animated.View style={{ opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.navigate('Settings')}
          accessibilityLabel="Open your profile in Settings"
          onLayout={(e) => registerTourAnchor('dash-avatar', e.nativeEvent.layout)}
        >
          <ProfileAvatar user={user} size={44} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.hello}>Hello, {firstName}!</Text>
          <Text style={styles.meta}>{examNameOf(user)} · {isPro ? 'Pro plan' : 'Free plan'}</Text>
        </View>
        {user?.plan_tier !== 'pro' ? (
          <TouchableOpacity style={styles.premiumBtn} onPress={() => navigation.navigate('Premium')}>
            <Text style={styles.premiumBtnText}>Go Premium</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={styles.heroCard} onLayout={(e) => registerTourAnchor('dash-hero', e.nativeEvent.layout)}>
        <View style={styles.heroTop}>
          <View style={styles.heroBadge}><Text style={styles.heroBadgeText}>Ready to practice</Text></View>
          <BrandMark width={110} height={28} />
        </View>
        <Text style={styles.heroTitle}>Practice smarter for your exam</Text>
        <Text style={styles.heroSub}>Track progress, practice questions, and improve weak topics.</Text>
        <TouchableOpacity style={styles.heroBtn} activeOpacity={0.85} onPress={() => navigation.navigate('CBT', { mode: 'study' })}>
          <Text style={styles.heroBtnText}>Start Practice</Text>
          <Ionicons name="arrow-forward" size={18} color={colors.white} />
        </TouchableOpacity>
      </View>

      {running ? (
        <TouchableOpacity style={styles.runningCard} activeOpacity={0.85} onPress={() => resumeSession(navigation, running)}>
          <Ionicons name="time-outline" size={20} color={colors.amberStrong} />
          <View style={{ flex: 1 }}>
            <Text style={styles.runningTitle}>Your {nameOf(running.subject)} mock is still running</Text>
            <Text style={styles.runningText}>Tap to continue. The timer keeps going.</Text>
          </View>
          <Ionicons name="arrow-forward" size={18} color={colors.primaryDark} />
        </TouchableOpacity>
      ) : null}

      {runningPractice ? (
        <TouchableOpacity style={[styles.runningCard, { marginTop: running ? 0 : 0 }]} activeOpacity={0.85} onPress={() => resumeSession(navigation, runningPractice)}>
          <Ionicons name="bulb-outline" size={20} color={colors.brand} />
          <View style={{ flex: 1 }}>
            <Text style={styles.runningTitle}>Your {nameOf(runningPractice.subject)} practice is still running</Text>
            <Text style={styles.runningText}>Tap to continue where you stopped. Your answers are saved.</Text>
          </View>
          <Ionicons name="arrow-forward" size={18} color={colors.primaryDark} />
        </TouchableOpacity>
      ) : null}

      {usage ? (
        <View style={styles.usageCard} onLayout={(e) => registerTourAnchor('dash-today', e.nativeEvent.layout)}>
          <Text style={styles.usageTitle}>Today</Text>
          {isPro ? (
            <Text style={styles.usageLine}>Pro plan: no daily limits. {usage.mocks?.started || 0} mock(s) started today.</Text>
          ) : (
            <>
              <Text style={styles.usageLine}>Mocks remaining today: {usage.mocks?.remaining != null ? usage.mocks.remaining : '—'} (1 mock per subject per day)</Text>
              {(usage.practice || []).map((row) => (
                <Text key={row.subject_id} style={styles.usageLine}>
                  {row.subject_name}: {row.answered}/{row.limit} practice questions{row.mock?.remaining != null ? (row.mock.remaining > 0 ? ` · ${row.mock.remaining} mock(s) left today` : ' · mock done today') : ''}
                </Text>
              ))}
              <Text style={styles.usageHint}>Free limits reset at midnight.</Text>
            </>
          )}
        </View>
      ) : null}

      {streak || examDate ? (
        <View style={styles.streakRow}>
          <TouchableOpacity style={styles.streakCard} activeOpacity={0.85} onPress={() => navigation.navigate('Progress')}>
            <Ionicons name="flame-outline" size={20} color={colors.amberStrong} />
            <Text style={styles.streakValue}>{streak?.current ?? 0} day{(streak?.current ?? 0) === 1 ? '' : 's'}</Text>
            <Text style={styles.streakLabel}>Study streak</Text>
            <Text style={styles.streakMeta}>Best {streak?.longest ?? 0} · {streak?.thisWeek ?? 0} active in last 7 days{avgScore != null ? ` · Avg ${avgScore}%` : ''}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.streakCard} activeOpacity={0.85} onPress={() => navigation.navigate('Settings')}>
            <Ionicons name="calendar-outline" size={20} color={colors.brand} />
            {daysLeft == null ? (<>
              <Text style={styles.streakValue}>Set date</Text>
              <Text style={styles.streakLabel}>Exam countdown</Text>
              <Text style={styles.streakMeta}>Tap to add your exam date</Text>
            </>) : daysLeft < 0 ? (<>
              <Text style={styles.streakValue}>Done</Text>
              <Text style={styles.streakLabel}>Exam date passed</Text>
              <Text style={styles.streakMeta}>{examDate}</Text>
            </>) : (<>
              <Text style={styles.streakValue}>{daysLeft} day{daysLeft === 1 ? '' : 's'}</Text>
              <Text style={styles.streakLabel}>to your exam</Text>
              <Text style={styles.streakMeta}>{daysLeft === 0 ? 'Exam day is today!' : examDate}</Text>
            </>)}
          </TouchableOpacity>
        </View>
      ) : null}

      {(overall != null || trend?.avg != null) ? (
        <View style={styles.streakCard}>
          <Text style={styles.streakLabel}>Overall progress</Text>
          <Text style={styles.streakValue}>{overall != null ? `${overall}%` : '—'}</Text>
          <View style={styles.track}><AnimFill pct={overall || 0} styles={styles} /></View>
          {trend ? (
            <>
              <View style={styles.barsRow}>
                {trend.bars.map((v, i) => (
                  <View key={i} style={styles.barWrap}>
                    <View style={[styles.bar, { height: v == null ? 6 : Math.max(8, Math.round((v / 100) * 44)) }]} />
                  </View>
                ))}
              </View>
              <Text style={styles.streakMeta}>Average score, last 7 days: {trend.avg != null ? `${trend.avg}%` : '—'}</Text>
            </>
          ) : null}
        </View>
      ) : null}

      {nextStep ? (
        <View style={styles.nextCard}>
          <Text style={styles.streakLabel}>Your next step</Text>
          <Text style={styles.nextTitle}>Give {nextStep.subjectName || 'this subject'} a boost</Text>
          <Text style={styles.streakMeta}>Weakest topic: {nextStep.topicName || '—'}</Text>
          <TouchableOpacity
            style={styles.nextBtn}
            activeOpacity={0.85}
            onPress={() => navigation.navigate('Practice', { subjectId: nextStep.subjectId || undefined, topicId: nextStep.topicId || undefined })}
          >
            <Text style={styles.nextBtnText}>Practice {nextStep.subjectName || ''}</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {subjectStats.length ? (
        <>
          <Text style={styles.sectionLabel}>Practice next, by subject</Text>
          {subjectStats.map((s) => (
            <View key={s.subjectId || s.subjectName} style={styles.subjectCard}>
              <View style={styles.subjectRow}>
                <Text style={styles.subjectName}>{s.subjectName}</Text>
                <Text style={styles.subjectPct}>{s.pct}%</Text>
              </View>
              <View style={styles.track}><AnimFill pct={s.pct} styles={styles} /></View>
              <View style={styles.subjectMetaRow}>
                <Text style={styles.streakMeta} numberOfLines={1}>{s.weakestTopicName ? `Next: ${s.weakestTopicName}` : 'Keep practising'}</Text>
                <TouchableOpacity onPress={() => navigation.navigate('Practice', { subjectId: s.subjectId || undefined, topicId: s.weakestTopicId || undefined })}>
                  <Text style={styles.subjectPractice}>Practice →</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </>
      ) : null}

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
        onPress={confirmLogout}
      >
        <Ionicons name="log-out-outline" size={16} color={colors.muted} />
        <Text style={styles.logoutText}>Log out</Text>
      </TouchableOpacity>
      </Animated.View>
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
    root: { flex: 1, backgroundColor: colors.surface },
    content: { padding: 20, paddingBottom: 32 },
    header: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, marginTop: 8 },
    hello: { fontSize: 28, fontWeight: '700', color: colors.primaryDark },
    meta: { color: colors.muted, fontSize: 13, marginTop: 4 },
    avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
    streakRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
    streakCard: { flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 14 },
    streakValue: { fontSize: 20, fontWeight: '700', color: colors.primaryDark, marginTop: 8 },
    streakLabel: { color: colors.primaryDark, fontSize: 12, fontWeight: '600', marginTop: 2 },
    streakMeta: { color: colors.muted, fontSize: 11, marginTop: 3, lineHeight: 15 },
    track: { height: 8, borderRadius: 999, backgroundColor: colors.line, overflow: 'hidden', marginTop: 10 },
  fill: { height: '100%', backgroundColor: colors.brand, borderRadius: 999 },
  barsRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginTop: 14, height: 48 },
  barWrap: { flex: 1, justifyContent: 'flex-end', height: 48 },
  bar: { backgroundColor: colors.primaryMid, borderRadius: 4, width: '100%' },
  nextCard: { backgroundColor: colors.primarySoft, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: colors.lineSoft, marginBottom: 14 },
  nextTitle: { color: colors.primaryDark, fontSize: 17, fontWeight: '700', marginTop: 4 },
  nextBtn: { backgroundColor: colors.brand, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, alignSelf: 'flex-start', marginTop: 12 },
  nextBtnText: { color: colors.white, fontSize: 13, fontWeight: '700' },
  subjectCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 14, marginBottom: 10 },
  subjectRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  subjectName: { color: colors.primaryDark, fontSize: 15, fontWeight: '700' },
  subjectPct: { color: colors.brand, fontSize: 15, fontWeight: '700' },
  subjectMetaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 },
  subjectPractice: { color: colors.brand, fontSize: 13, fontWeight: '700' },
  heroCard: {
      backgroundColor: colors.primaryDark,
      borderRadius: 20,
      padding: 20,
      marginBottom: 20,
      overflow: 'hidden',
    },
    heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
    heroBadge: { backgroundColor: 'rgba(255,255,255,0.14)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
    heroBadgeText: { color: colors.primaryPale, fontSize: 11, fontWeight: '600' },
    heroTitle: { color: colors.white, fontSize: 24, fontWeight: '700', lineHeight: 32, marginBottom: 8 },
    heroSub: { color: '#D7E3FF', fontSize: 13, lineHeight: 20, marginBottom: 18 },
    heroBtn: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', backgroundColor: colors.brand, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 12, gap: 8 },
    heroBtnText: { color: colors.white, fontSize: 15, fontWeight: '700' },
    stats: { flexDirection: 'row', gap: 10, marginBottom: 22 },
    stat: { flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 14, alignItems: 'flex-start' },
    statIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
    statValue: { fontSize: 24, fontWeight: '700' },
    statLabel: { color: colors.muted, fontSize: 12, marginTop: 2 },
    sectionLabel: { color: colors.primaryDark, fontSize: 18, fontWeight: '700', marginBottom: 12 },
    runningCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, backgroundColor: colors.amberSoft, borderWidth: 1, borderColor: colors.amber, marginBottom: 16 },
    runningTitle: { color: colors.primaryDark, fontSize: 14, fontWeight: '700' },
    runningText: { color: colors.textBody, fontSize: 12, marginTop: 2 },
    usageCard: { padding: 16, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, marginBottom: 16, gap: 4 },
    usageTitle: { color: colors.primaryDark, fontSize: 16, fontWeight: '700', marginBottom: 4 },
    usageLine: { color: colors.textBody, fontSize: 13, lineHeight: 19 },
    usageHint: { color: colors.muted, fontSize: 12, marginTop: 4 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    actionCard: { width: '48%', backgroundColor: colors.surfaceAlt, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E8EEF8', minHeight: 132 },
    actionIcon: { width: 42, height: 42, borderRadius: 12, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', marginBottom: 14, borderWidth: 1, borderColor: colors.line },
    actionTitle: { color: colors.primaryDark, fontSize: 15, fontWeight: '700', marginBottom: 4 },
    actionDetail: { color: colors.muted, fontSize: 12, lineHeight: 17 },
    logout: { marginTop: 24, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, padding: 10 },
    logoutText: { color: colors.muted, fontSize: 13, fontWeight: '500' },
  });
