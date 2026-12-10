import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useScreenTheme } from '../theme';
import {
  Animated,
  Easing,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Share,
} from 'react-native';
import { bookmarksAPI, sessionAPI, unwrap } from '../services/api';
import { optionRows, idOf } from '../services/ui';
import { APP_DOWNLOAD_LINK, resultDeepLink, createSharedResult } from '../services/links';

const CONFETTI_COLORS = ['#0866F5', '#2456D8', '#83B7FF', '#F59E0B', '#43A047', '#031D57'];

function Confetti({ show }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => ({
        id: i,
        left: (i * 37) % 100,
        delay: (i % 8) * 120,
        size: 6 + (i % 4) * 3,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        rotate: i % 2 === 0 ? '180deg' : '-180deg',
      })),
    [],
  );
  const anims = useRef(pieces.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    if (!show) return;
    anims.forEach((a) => a.setValue(0));
    Animated.stagger(
      40,
      anims.map((a) =>
        Animated.timing(a, {
          toValue: 1,
          duration: 2200,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ),
    ).start();
  }, [show, anims]);

  if (!show) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((p, i) => {
        const t = anims[i];
        const translateY = t.interpolate({ inputRange: [0, 1], outputRange: [-20, 260] });
        const opacity = t.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] });
        const rotate = t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', p.rotate] });
        return (
          <Animated.View
            key={p.id}
            style={{
              position: 'absolute',
              top: 0,
              left: `${p.left}%`,
              width: p.size,
              height: p.size * 1.4,
              backgroundColor: p.color,
              borderRadius: 2,
              opacity,
              transform: [{ translateY }, { rotate }],
            }}
          />
        );
      })}
    </View>
  );
}

export default function ResultScreen({ route, navigation }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  const { sessionId, sessionIds, result: passedResult, reviewQuestions } = route.params || {};
  const [result, setResult] = useState(passedResult || null);
  const [questions, setQuestions] = useState(reviewQuestions || passedResult?.items || []);
  const [loading, setLoading] = useState(Boolean(sessionId) || (Array.isArray(sessionIds) && sessionIds.length > 0));
  const [bookmarked, setBookmarked] = useState({});
  const [filter, setFilter] = useState('all');
  const [retakeInfo, setRetakeInfo] = useState(null);
  const [sharing, setSharing] = useState(false);
  const retakeInfoRef = useRef(null);

  useEffect(() => {
    bookmarksAPI
      .list({ limit: 50 })
      .then((res) => {
        const rows = Array.isArray(res?.data?.data) ? res.data.data : [];
        setBookmarked(Object.fromEntries(rows.map((row) => [String(row.question?._id), true])));
      })
      .catch(() => {});
  }, []);

  const toggleBookmark = async (questionId) => {
    try {
      const payload = unwrap(await bookmarksAPI.toggle(questionId));
      setBookmarked((prev) => ({ ...prev, [String(questionId)]: Boolean(payload.bookmarked) }));
    } catch (_) {
      // Leave the button as it was so tapping again retries
    }
  };

  useEffect(() => {
    const ids = Array.isArray(sessionIds) && sessionIds.length ? sessionIds : sessionId ? [sessionId] : [];
    if (!ids.length) return;
    let active = true;
    setLoading(true);
    (async () => {
      try {
        const reviews = await Promise.all(ids.map((id) => sessionAPI.review(id).then(unwrap).catch(() => null)));
        if (!active) return;
        const mergedQuestions = [];
        const agg = { raw_score: 0, total_questions: 0, correct: 0, wrong: 0, skipped: 0 };
        reviews.forEach((payload) => {
          if (!payload) return;
          if (!retakeInfoRef.current) {
            const meta = payload.session || payload.result || {};
            retakeInfoRef.current = {
              mode: meta.mode || payload.mode || null,
              examId: idOf(meta.exam) || meta.exam_id || null,
              subjectId: idOf(meta.subject) || meta.subject_id || null,
              assignmentId: meta.assignment_id || meta.assignment?._id || meta.assignment?.id || null,
            };
          }
          const r = payload.result || {};
          agg.raw_score += Number(r.raw_score ?? r.correct ?? 0);
          agg.total_questions += Number(r.total_questions ?? 0);
          agg.correct += Number(r.correct ?? r.raw_score ?? 0);
          agg.wrong += Number(r.wrong ?? 0);
          agg.skipped += Number(r.skipped ?? 0);
          (payload.questions || []).forEach((q) => mergedQuestions.push(q));
        });
        if (retakeInfoRef.current) setRetakeInfo(retakeInfoRef.current);
        const computed = agg.total_questions ? Math.round((agg.raw_score / agg.total_questions) * 100) : null;
        setResult((current) => current || { ...agg, percentage: computed });
        setQuestions(mergedQuestions);
      } catch (_) {
        // Keep the score that was passed in; the empty review below stays honest.
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [sessionId, Array.isArray(sessionIds) ? sessionIds.join(',') : '']);

  if (loading) {
    return (
      <View style={[styles.container, styles.centred]}>
        <ActivityIndicator color={colors.brand} size="large" />
        <Text style={styles.subtext}>Loading your result…</Text>
      </View>
    );
  }

  const correct = result?.raw_score ?? result?.correct ?? 0;
  const total = result?.total_questions ?? 0;
  const percentage = result?.percentage ?? (total ? Math.round((correct / total) * 100) : null);
  const strongPass = percentage != null && percentage >= 75;
  const passed = percentage != null && percentage >= 50;
  const celebration = strongPass
    ? { icon: '🏆', title: 'Outstanding!', text: 'You smashed it - cup is yours! 🎉🎊', color: '#f59e0b' }
    : passed
      ? { icon: '🎉', title: 'Nice work!', text: 'You got over half - keep the streak going! 🎊', color: colors.teal }
      : { icon: '💪', title: 'Keep pushing', text: "Not there yet - review the misses and run it back.", color: colors.amber };

  const rows = questions.map((q, i) => ({
    id: String(q._id || i),
    number: q.number || i + 1,
    stem: q.stem_text || q.question || q.stem || '',
    options: optionRows(q.options),
    selected: q.selected_option || q.selectedAnswer || null,
    correct: q.correct_option || q.correctAnswer || null,
    isCorrect: q.is_correct ?? q.isCorrect ?? false,
    explanation: q.explanation_text || q.explanation || '',
    topic: q.topic?.name || '',
    flagged: Boolean(q.is_flagged_for_review ?? q.isFlagged),
  }));

  return (
    <ScrollView style={styles.container}>
      <View style={styles.scoreCard}>
        <Confetti show={passed} />
        <Text style={styles.celebrationIcon}>{celebration.icon}</Text>
        <Text style={[styles.celebrationTitle, { color: celebration.color }]}>{celebration.title}</Text>
        <Text style={styles.score}>
          {correct}/{total}
        </Text>
        <Text style={styles.percentage}>{percentage == null ? '—' : `${percentage}%`}</Text>
        <Text style={styles.celebrationText}>{celebration.text}</Text>
        <View style={styles.breakdown}>
          <Text style={[styles.breakdownText, styles.green]}>{result?.correct ?? correct} correct</Text>
          <Text style={[styles.breakdownText, styles.red]}>{result?.wrong ?? 0} wrong</Text>
          <Text style={[styles.breakdownText, styles.grey]}>
            {result?.skipped ?? 0} skipped
          </Text>
        </View>
      </View>

      <TouchableOpacity
        style={styles.shareBtn}
        activeOpacity={0.85}
        onPress={async () => {
            if (sharing) return;
            setSharing(true);
            let webUrl = resultDeepLink(sessionId || sessionIds?.[0]);
            try {
              webUrl = await createSharedResult({
                name: result?.student_name || result?.user_name || undefined,
                correct, total, percentage,
                questions: rows.map((r) => ({ stem: r.stem, selected: r.selected, correct: r.correct, is_correct: r.isCorrect, explanation: r.explanation, topic: r.topic })),
              });
            } catch (_) {}
            setSharing(false);
            Share.share({
              message: `I scored ${correct}/${total}${percentage != null ? ` (${percentage}%)` : ''} on ExamPrep NG! ${passed ? 'Practice is paying off.' : 'Reviewing my mistakes and going again.'}\nSee my result: ${webUrl}\nDownload ExamPrep NG and start practicing: ${APP_DOWNLOAD_LINK}`,
            }).catch(() => {});
          }}
      >
        <Text style={styles.shareBtnText}>{sharing ? 'Creating link…' : 'Share result'}</Text>
      </TouchableOpacity>

      <Text style={styles.sectionTitle}>Answer Review</Text>
      <View style={styles.filterRow}>
        {[
          { key: 'all', label: `All (${rows.length})` },
          { key: 'correct', label: `Correct (${rows.filter((r) => r.isCorrect).length})` },
          { key: 'wrong', label: `Wrong (${rows.filter((r) => !r.isCorrect).length})` },
          { key: 'flagged', label: `Flagged (${rows.filter((r) => r.flagged).length})` },
        ].map((f) => (
          <TouchableOpacity
            key={f.key}
            style={[styles.filterChip, filter === f.key && styles.filterChipActive]}
            onPress={() => setFilter(f.key)}
          >
            <Text style={[styles.filterChipText, filter === f.key && styles.filterChipTextActive]}>{f.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {filter !== 'all' && rows.length > 0 && rows.filter((row) => filter === 'correct' ? row.isCorrect : filter === 'wrong' ? !row.isCorrect : row.flagged).length === 0 ? (
        <Text style={styles.emptyFilter}>No {filter} answers in this session.</Text>
      ) : null}
      {rows.length === 0 && (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No answer details available for this session.</Text>
        </View>
      )}
      {rows
        .filter((row) => filter === 'all' || (filter === 'correct' && row.isCorrect) || (filter === 'wrong' && !row.isCorrect) || (filter === 'flagged' && row.flagged))
        .map((row) => (
        <View
          key={row.id}
          style={[styles.reviewCard, row.isCorrect ? styles.correctCard : styles.wrongCard]}
        >
          <Text style={styles.qNumber}>
            Q{row.number}
            {row.topic ? ` · ${row.topic}` : ''}
          </Text>
          <Text style={styles.qText}>{row.stem}</Text>
          {row.options.map((option) => (
            <Text
              key={option.label}
              style={[
                styles.option,
                option.label === row.correct && styles.correctOption,
                option.label === row.selected && option.label !== row.correct && styles.wrongOption,
              ]}
            >
              {option.label}. {option.text}
            </Text>
          ))}
          <Text style={styles.answerLine}>
            Yours: {row.selected || 'Skipped'} · Correct: {row.correct || '—'}{' '}
            {row.isCorrect ? '✅' : '❌'}
            {row.flagged ? '  🚩 Flagged' : ''}
          </Text>
          <Text style={styles.explanation}>
            {row.explanation || 'Explanation not available for this question'}
          </Text>
          <View style={styles.rowActions}>
            <TouchableOpacity onPress={() => toggleBookmark(row.id)} activeOpacity={0.8} testID={`bookmark-${row.id}`}>
              <Text style={styles.rowAction}>{bookmarked[row.id] ? '🔖 Bookmarked' : '🔖 Bookmark'}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => navigation.navigate('ErrorReport', { questionId: row.id, questionText: row.stem })} activeOpacity={0.8} testID={`report-${row.id}`}>
              <Text style={styles.rowAction}>⚠️ Report</Text>
            </TouchableOpacity>
          </View>
        </View>
      ))}

      {retakeInfo && !retakeInfo.assignmentId ? (
        <TouchableOpacity
          style={[styles.button, styles.retakeBtn]}
          activeOpacity={0.85}
          onPress={() => {
            if (retakeInfo.mode === 'cbt') {
              navigation.replace('CBT', { mode: 'exam', examId: retakeInfo.examId || undefined, subjectId: retakeInfo.subjectId || undefined });
            } else {
              navigation.replace('Practice', { examId: retakeInfo.examId || undefined, subjectId: retakeInfo.subjectId || undefined });
            }
          }}
        >
          <Text style={styles.buttonText}>{retakeInfo.mode === 'cbt' ? 'Retake mock' : 'Practice again'}</Text>
        </TouchableOpacity>
      ) : null}

      <TouchableOpacity
        style={styles.button}
        onPress={() => navigation.navigate('Main', { screen: 'Dashboard' })}
      >
        <Text style={styles.buttonText}>Back to Dashboard</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface, padding: 16 },
  centred: { justifyContent: 'center', alignItems: 'center' },
  subtext: { color: colors.muted, marginTop: 12 },
  scoreCard: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.lineSoft,
    marginBottom: 20,
    overflow: 'hidden',
  },
  celebrationIcon: { fontSize: 44, marginBottom: 4 },
  celebrationTitle: { fontSize: 24, fontWeight: '800', marginBottom: 4 },
  celebrationText: { color: colors.muted, fontSize: 13, textAlign: 'center', marginTop: 6, marginBottom: 2 },
  score: { fontSize: 48, fontWeight: '700', color: colors.primaryDark },
  percentage: { fontSize: 22, color: colors.brand, marginTop: 2, fontWeight: '700' },
  breakdown: { flexDirection: 'row', gap: 16, marginTop: 16 },
  breakdownText: { fontSize: 13, fontWeight: '700' },
  green: { color: colors.success },
  red: { color: colors.danger },
  grey: { color: colors.muted },
  sectionTitle: { fontSize: 20, fontWeight: '700', color: colors.primaryDark, marginBottom: 12 },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  filterChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  filterChipActive: { backgroundColor: colors.primarySoft, borderColor: colors.brand },
  filterChipText: { color: colors.textBody, fontSize: 12, fontWeight: '600' },
  filterChipTextActive: { color: colors.primaryDark, fontWeight: '700' },
  emptyFilter: { color: colors.muted, fontSize: 13, marginBottom: 12 },
  shareBtn: { backgroundColor: colors.brand, borderRadius: 12, paddingVertical: 13, alignItems: 'center', marginBottom: 18 },
  shareBtnText: { color: colors.white, fontSize: 14, fontWeight: '700' },
  emptyCard: { backgroundColor: colors.surfaceAlt, borderRadius: 12, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: colors.line },
  emptyText: { color: colors.muted, textAlign: 'center' },
  reviewCard: { borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, backgroundColor: colors.surface },
  correctCard: { borderColor: '#BFE7C5', backgroundColor: '#F8FCF8' },
  wrongCard: { borderColor: '#F2CACA', backgroundColor: '#FFF9F9' },
  qNumber: { color: colors.brand, fontWeight: '700', marginBottom: 6 },
  qText: { color: colors.primaryDark, fontSize: 15, lineHeight: 22, marginBottom: 8, fontWeight: '500' },
  option: { color: colors.textBody, fontSize: 13, paddingVertical: 2 },
  correctOption: { color: colors.successDeep, fontWeight: '700' },
  wrongOption: { color: colors.danger, fontWeight: '700' },
  answerLine: { color: colors.muted, fontSize: 13, marginTop: 8 },
  rowActions: { flexDirection: 'row', gap: 18, marginTop: 10 },
  rowAction: { color: colors.brand, fontSize: 13, fontWeight: '600' },
  explanation: { color: colors.muted, fontSize: 12, fontStyle: 'italic', marginTop: 6, lineHeight: 18 },
  button: { backgroundColor: colors.primaryDark, borderRadius: 12, padding: 16, alignItems: 'center', marginTop: 8, marginBottom: 24 },
  retakeBtn: { backgroundColor: colors.brand, marginBottom: 10 },
  buttonText: { color: colors.white, fontWeight: '700', fontSize: 16 },
});