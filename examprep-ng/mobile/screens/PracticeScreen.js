import React, { useState, useContext, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useScreenTheme } from '../theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthContext } from '../App';
import { catalogAPI, sessionAPI, unwrap, unwrapList } from '../services/api';
import { applySessionDnd } from '../services/focusDnd';
import { confirmAction, examIdOf, idOf, nameOf, optionRows, resolveExamId, selectedSubjectIds } from '../services/ui';
import { fetchUsage, isProUser, isQuotaError, subjectUsage } from '../services/usageLimits';

const COUNT_CHOICES = [10, 20, 30, 50];
const FINISHED_CODES = ['SESSION_EXPIRED', 'SESSION_FINISHED'];
import FigmaButton from '../components/FigmaButton';

export default function PracticeScreen({ route, navigation }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  const insets = useSafeAreaInsets();
  const { user, setSessionActive } = useContext(AuthContext);
  const params = route.params || {};
  const initialTopicId = params.topicId || null;
  const lockedSelection = Boolean(params.subjectId && params.topicId) || Boolean(params.assignmentId);

  const [exams, setExams] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [examId, setExamId] = useState(params.examId || examIdOf(user));
  const [subjectId, setSubjectId] = useState(params.subjectId || null);
  const [topicId, setTopicId] = useState(initialTopicId);
  const [topics, setTopics] = useState([]);
  const [years, setYears] = useState([]);
  const [year, setYear] = useState(null);
  const [questionCount, setQuestionCount] = useState(params.questionCount || 10);
  const [weakTopics, setWeakTopics] = useState(Boolean(params.weakTopics));
  const [todayLeft, setTodayLeft] = useState(null);
  const [questions, setQuestions] = useState([]);

  // Tells App.js to hide the tab bar in Focus Mode
  useEffect(() => {
    setSessionActive?.(questions.length > 0);
  }, [questions.length, setSessionActive]);
  useEffect(() => () => setSessionActive?.(false), [setSessionActive]);
  const [sessionId, setSessionId] = useState(null);
  const [currentQ, setCurrentQ] = useState(0);
  const [answers, setAnswers] = useState({});
  const [feedback, setFeedback] = useState(null);
  const [flags, setFlags] = useState({});
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(false);

  const returningFromResult = useRef(false);
  const assignmentMode = Boolean(params.assignmentId);

  const loadTodayLeft = useCallback(() => {
    if (isProUser(user) || !examId || !subjectId) { setTodayLeft(null); return; }
    fetchUsage(examId)
      .then((usage) => setTodayLeft(subjectUsage(usage, subjectId)?.remaining ?? null))
      .catch(() => setTodayLeft(null));
  }, [user, examId, subjectId]);
  useEffect(() => { loadTodayLeft(); }, [loadTodayLeft]);

  useEffect(() => {
    catalogAPI.exams().then((res) => {
      const list = unwrapList(res, 'exams');
      setExams(list);
      setExamId((current) => {
        if (current && list.some((e) => String(idOf(e)) === String(current))) return current;
        return resolveExamId(list, user) || idOf(list[0]) || current;
      });
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!examId) return;
    catalogAPI.subjects(examId).then((res) => {
      const list = unwrapList(res, 'subjects');
      const reg = selectedSubjectIds(user);
      const visibleList = (!assignmentMode && !params.subjectId && reg.length)
        ? list.filter((s) => reg.map(String).includes(String(idOf(s))))
        : list;
      setSubjects(visibleList.length ? visibleList : list);
      if (!assignmentMode && !params.subjectId) {
        const english = (visibleList.length ? visibleList : list).find((s) => String(s.name || s.code || '').toLowerCase().includes('english'));
        if (english) setSubjectId((cur) => cur || idOf(english));
      }
    }).catch(() => setSubjects([]));
  }, [examId]);

  useEffect(() => {
    setTopicId(initialTopicId);
    setTopics([]);
    if (!subjectId) return;
    catalogAPI.topics(subjectId).then((res) => setTopics(unwrapList(res, 'topics'))).catch(() => setTopics([]));
  }, [subjectId, initialTopicId]);

  useEffect(() => {
    setYear(params.year || null);
    setYears([]);
    if (!examId || !subjectId) return undefined;
    let active = true;
    catalogAPI.years(examId, subjectId).then((res) => {
      if (!active) return;
      const list = unwrapList(res, 'years');
      setYears([...new Set(list.map(String).filter(Boolean))]);
    }).catch(() => {});
    return () => { active = false; };
  }, [examId, subjectId]);

  const begin = ({ list, id }) => {
    applySessionDnd(user);
    const saved = list.filter((q) => q.selected_option);
    const firstOpen = list.findIndex((q) => !q.selected_option);
    const at = firstOpen >= 0 ? firstOpen : list.length - 1;
    const current = list[at];
    setQuestions(list);
    setSessionId(id);
    setCurrentQ(at);
    setAnswers(Object.fromEntries(saved.map((q) => [q._id, q.selected_option])));
    setFlags(Object.fromEntries(list.filter((q) => q.is_flagged_for_review).map((q) => [q._id, true])));
    setFeedback(current?.selected_option ? { isCorrect: current.is_correct, correctAnswer: current.correct_option, explanation: current.explanation_text } : null);
  };
  const resetToSetup = useCallback(() => { setQuestions([]); setSessionId(null); setCurrentQ(0); setAnswers({}); setFeedback(null); setFlags({}); setChecking(false); setLoading(false); }, []);
  // Only coming back from the result resets the screen. Switching tabs keeps the session.
  useFocusEffect(useCallback(() => {
    if (returningFromResult.current) { resetToSetup(); returningFromResult.current = false; }
    loadTodayLeft();
  }, [resetToSetup, loadTodayLeft]));

  const openSession = async (id) => {
    setLoading(true);
    try {
      const session = unwrap(await sessionAPI.get(id)).session;
      if (!session || session.status !== 'in_progress') {
        returningFromResult.current = true;
        navigation.navigate('Result', { sessionId: id });
        return;
      }
      begin({ list: session.questions || [], id: session._id });
    } catch (err) {
      Alert.alert('Could not open session', err?.response?.data?.error?.message || 'Check your connection and try again.');
    } finally { setLoading(false); }
  };

  useEffect(() => {
    if (!params.resumeSessionId) return;
    openSession(params.resumeSessionId);
    navigation.setParams({ resumeSessionId: undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.resumeSessionId]);

  const startPractice = async () => {
    if (!assignmentMode && (!examId || !subjectId)) { Alert.alert('Choose a subject', 'Pick an exam subject before starting practice.'); return; }
    setLoading(true);
    try {
      // An assignment sets its own questions. Otherwise the server enforces the free limit and trims the count.
      const body = assignmentMode
        ? { assignment_id: params.assignmentId }
        : {
            mode: 'practice',
            exam_id: examId,
            subject_id: subjectId,
            question_count: questionCount,
            ...(year ? { year: Number(year) } : {}),
            ...(weakTopics ? { weak_topics: true } : topicId ? { topic_id: topicId } : {}),
          };
      const payload = unwrap(await sessionAPI.start(body));
      const session = payload.session;
      if (session?.questions?.length) begin({ list: session.questions, id: session._id });
      else Alert.alert('No questions yet', 'Try another subject or topic.');
    } catch (err) {
      const code = err?.response?.data?.error?.code;
      const message = err?.response?.data?.error?.message || 'Failed to load questions.';
      if (code === 'MOCK_IN_PROGRESS') {
        confirmAction({ title: 'Your mock is still running', message, confirmText: 'Go to my mock', onConfirm: () => navigation.navigate('CBT') });
      } else {
        Alert.alert(isQuotaError(err) ? 'Daily limit reached' : 'Practice unavailable', message);
      }
    } finally { setLoading(false); }
  };

  const submitAnswer = async (option) => {
    const q = questions[currentQ];
    if (feedback || checking || !sessionId) return;
    setChecking(true);
    try {
      const payload = unwrap(await sessionAPI.answer(sessionId, { question_id: q._id, selected_option: option }));
      setAnswers((prev) => ({ ...prev, [q._id]: option }));
      setFeedback({ isCorrect: payload.is_correct, correctAnswer: payload.correct_option, explanation: payload.explanation_text });
      loadTodayLeft();
    } catch (err) {
      if (FINISHED_CODES.includes(err?.response?.data?.error?.code)) { completeSession(); return; }
      Alert.alert(isQuotaError(err) ? 'Daily limit reached' : 'Could not check answer', err?.response?.data?.error?.message || 'Check your connection and try again.');
    }
    finally { setChecking(false); }
  };

  const completeSession = async () => {
    if (!sessionId) return;
    try {
      const payload = unwrap(await sessionAPI.submit(sessionId));
      returningFromResult.current = true;
      navigation.navigate('Result', { sessionId, result: payload.result });
    } catch (_) { Alert.alert('Could not finish practice', 'Check your connection and try again.'); }
  };

  const toggleFlag = async (question) => {
    if (!sessionId || checking) return;
    const next = !flags[question._id];
    setFlags((prev) => ({ ...prev, [question._id]: next }));
    try {
      await sessionAPI.answer(sessionId, { question_id: question._id, is_flagged_for_review: next });
    } catch (_) {
      setFlags((prev) => ({ ...prev, [question._id]: !next }));
      Alert.alert('Flag was not saved', 'Check your connection and tap Flag again.');
    }
  };

  const jumpTo = (index) => {
    const target = questions[index];
    if (!target) return;
    setCurrentQ(index);
    if (target.selected_option) {
      setFeedback({ isCorrect: target.is_correct, correctAnswer: target.correct_option, explanation: target.explanation_text });
    } else {
      setFeedback(null);
    }
  };

  const nextQuestion = () => {
    if (currentQ < questions.length - 1) { setCurrentQ(currentQ + 1); setFeedback(null); }
    else completeSession();
  };

  const pickedSubjectName = params.subjectName || nameOf(subjects.find((item) => String(idOf(item)) === String(subjectId)) || 'Subject');
  const pickedTopicName = params.topicName || nameOf(topics.find((item) => String(idOf(item)) === String(topicId)) || 'Topic');

  const targetExamId = resolveExamId(exams, user);
  const visibleExams = assignmentMode || params.examId
    ? exams
    : (targetExamId ? exams.filter((e) => String(idOf(e)) === String(targetExamId)) : exams);

  if (questions.length > 0) {
    const q = questions[currentQ];
    const progress = ((currentQ + 1) / questions.length) * 100;
    return (
      <View style={styles.container}>
        <View style={styles.qTop}>
          <View style={styles.qTopRow}>
            <TouchableOpacity onPress={() => confirmAction({ title: 'Leave practice?', message: 'Your answers so far are saved. You can carry on from Review.', confirmText: 'Leave', onConfirm: resetToSetup })} style={styles.backBtn} testID="leave-practice" accessibilityLabel="Leave practice">
              <Ionicons name="arrow-back" size={22} color={colors.primaryDark} />
            </TouchableOpacity>
            <Text style={styles.qCounter}>Question {currentQ + 1} of {questions.length}</Text>
            <TouchableOpacity onPress={() => toggleFlag(q)} style={[styles.backBtn, flags[q._id] && styles.flagBtnActive]} accessibilityLabel={flags[q._id] ? 'Unflag this question' : 'Flag this question for review'} testID="practice-flag">
              <Ionicons name={flags[q._id] ? 'flag' : 'flag-outline'} size={20} color={flags[q._id] ? colors.amberStrong : colors.primaryDark} />
            </TouchableOpacity>
          </View>
          <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${progress}%` }]} /></View>
          <Text style={styles.topic}>{nameOf(q.topic || pickedSubjectName || 'Practice')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.jumpStrip} contentContainerStyle={{ gap: 6, paddingHorizontal: 2 }}>
            {questions.map((item, index) => {
              const active = index === currentQ;
              const answered = Boolean(answers[item._id]);
              return (
                <TouchableOpacity
                  key={item._id}
                  style={[styles.jumpBtn, active && styles.jumpBtnActive, answered && !active && styles.jumpBtnAnswered, flags[item._id] && styles.jumpBtnFlagged]}
                  onPress={() => jumpTo(index)}
                  accessibilityLabel={`Go to question ${index + 1}`}
                >
                  <Text style={[styles.jumpBtnText, (active || answered) && styles.jumpBtnTextActive]}>{index + 1}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        <ScrollView style={styles.qArea} contentContainerStyle={styles.qAreaContent}>
          <View style={styles.questionCard}>
            <Text style={styles.qText}>{q.stem_text || q.question}</Text>
          </View>

          {optionRows(q.options).map((option) => {
            const selected = answers[q._id] === option.label;
            const isCorrect = feedback && option.label === feedback.correctAnswer;
            const isWrong = feedback && selected && !feedback.isCorrect;
            return (
              <TouchableOpacity
                key={option.label}
                activeOpacity={0.85}
                style={[styles.option, selected && styles.optionSelected, isCorrect && styles.optionCorrect, isWrong && styles.optionWrong]}
                onPress={() => submitAnswer(option.label)}
                disabled={Boolean(feedback) || checking}
              >
                <View style={[styles.optionBadge, selected && styles.optionBadgeSelected, isCorrect && styles.optionBadgeCorrect, isWrong && styles.optionBadgeWrong]}>
                  <Text style={[styles.optionKey, (selected || isCorrect || isWrong) && styles.optionKeyActive]}>{option.label}</Text>
                </View>
                <Text style={styles.optionVal}>{option.text}</Text>
                {isCorrect ? <Ionicons name="checkmark-circle" size={20} color={colors.success} style={{ marginLeft: 8 }} /> : null}
                {isWrong ? <Ionicons name="close-circle" size={20} color={colors.danger} style={{ marginLeft: 8 }} /> : null}
              </TouchableOpacity>
            );
          })}
          {checking ? <ActivityIndicator color={colors.brand} style={{ marginTop: 12 }} /> : null}
        </ScrollView>

        {feedback && (
          <View style={[styles.feedback, feedback.isCorrect ? styles.feedbackCorrect : styles.feedbackWrong, { paddingBottom: 16 + insets.bottom }]}>
            <Text style={styles.feedbackTitle}>{feedback.isCorrect ? 'Correct!' : 'Not quite'}</Text>
            {feedback.correctAnswer ? <Text style={styles.explanation}>Correct answer: {feedback.correctAnswer}</Text> : null}
            {feedback.explanation ? <Text style={styles.explanation}>{feedback.explanation}</Text> : null}
            <FigmaButton title={currentQ < questions.length - 1 ? 'Next' : 'Finish'} onPress={nextQuestion} style={{ marginTop: 14 }} />
          </View>
        )}
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.setupContent}>
      <Text style={styles.kicker}>PRACTICE</Text>
      <Text style={styles.setupTitle}>Practice Questions</Text>
      <Text style={styles.setupSub}>Choose a subject and start practicing at your own pace.</Text>

      {lockedSelection ? (
        <View style={styles.lockCard}>
          <Text style={styles.lockLabel}>{assignmentMode ? 'Class assignment' : 'Selected for you'}</Text>
          <Text style={styles.lockValue}>{assignmentMode ? `${pickedSubjectName} · ${params.questionCount || ''} questions` : `${pickedSubjectName}${pickedTopicName ? ` · ${pickedTopicName}` : ''}`}</Text>
        </View>
      ) : (
        <>
          <Text style={styles.label}>Exam</Text>
          <View style={styles.chipRow}>
            {visibleExams.map((exam) => {
              const active = String(examId) === String(idOf(exam));
              return (
                <TouchableOpacity key={idOf(exam)} style={[styles.chip, active && styles.chipActive]} onPress={() => { setExamId(idOf(exam)); setSubjectId(null); setTopicId(null); }}>
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{exam.name || exam.code}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>Subject</Text>
          <View style={styles.chipRow}>
            {subjects.map((subject) => {
              const active = String(subjectId) === String(idOf(subject));
              return (
                <TouchableOpacity key={idOf(subject)} style={[styles.chip, active && styles.chipActive]} onPress={() => { setSubjectId(idOf(subject)); setTopicId(null); }}>
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{subject.name || subject.code}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {topics.length > 0 ? (
            <>
              <Text style={styles.label}>Topic (optional)</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
                <TouchableOpacity style={[styles.chip, !topicId && !weakTopics && styles.chipActive]} onPress={() => { setTopicId(null); setWeakTopics(false); }}><Text style={[styles.chipText, !topicId && !weakTopics && styles.chipTextActive]}>All topics</Text></TouchableOpacity>
                <TouchableOpacity style={[styles.chip, weakTopics && styles.chipActive]} onPress={() => { setTopicId(null); setWeakTopics(true); }}><Text style={[styles.chipText, weakTopics && styles.chipTextActive]}>My weak topics</Text></TouchableOpacity>
                {topics.map((topic) => {
                  const active = !weakTopics && String(topicId) === String(idOf(topic));
                  return <TouchableOpacity key={idOf(topic)} style={[styles.chip, active && styles.chipActive]} onPress={() => { setTopicId(idOf(topic)); setWeakTopics(false); }}><Text style={[styles.chipText, active && styles.chipTextActive]}>{topic.name}</Text></TouchableOpacity>;
                })}
              </ScrollView>
            </>
          ) : null}

          {years.length > 0 ? (
            <>
              <Text style={styles.label}>Year (optional)</Text>
              <View style={styles.chipRow}>
                <TouchableOpacity style={[styles.chip, !year && styles.chipActive]} onPress={() => setYear(null)}><Text style={[styles.chipText, !year && styles.chipTextActive]}>Any</Text></TouchableOpacity>
                {years.map((y) => (
                  <TouchableOpacity key={y} style={[styles.chip, String(year) === String(y) && styles.chipActive]} onPress={() => setYear(y)}><Text style={[styles.chipText, String(year) === String(y) && styles.chipTextActive]}>{y}</Text></TouchableOpacity>
                ))}
              </View>
            </>
          ) : null}
        </>
      )}

      {!assignmentMode ? (
        <>
          <Text style={styles.label}>Questions</Text>
          <View style={styles.chipRow}>
            {COUNT_CHOICES.map((n) => (
              <TouchableOpacity key={n} style={[styles.chip, questionCount === n && styles.chipActive]} onPress={() => setQuestionCount(n)}>
                <Text style={[styles.chipText, questionCount === n && styles.chipTextActive]}>{n}</Text>
              </TouchableOpacity>
            ))}
          </View>
          {todayLeft != null ? (
            <Text style={styles.todayLeft}>
              {todayLeft === 0
                ? `You've used today's 50 free questions in ${pickedSubjectName}. Try another subject, come back tomorrow, or go Premium.`
                : `${todayLeft} of 50 free questions left today in ${pickedSubjectName}.${todayLeft < questionCount ? ` You'll get ${todayLeft}.` : ''}`}
            </Text>
          ) : null}
        </>
      ) : null}

      <FigmaButton title="Start Practice" onPress={startPractice} loading={loading} style={{ marginTop: 24 }} />
    </ScrollView>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.surface },
    setupContent: { padding: 20, paddingBottom: 40 },
    kicker: { color: colors.brand, fontSize: 12, fontWeight: '700', letterSpacing: 1.5, marginBottom: 8, marginTop: 8 },
    setupTitle: { fontSize: 30, fontWeight: '700', color: colors.primaryDark, marginBottom: 8 },
    setupSub: { fontSize: 14, lineHeight: 21, color: colors.muted, marginBottom: 20 },
    label: { color: colors.primaryDark, fontSize: 15, fontWeight: '700', marginTop: 16, marginBottom: 10 },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
    chipActive: { backgroundColor: colors.primarySoft, borderColor: colors.brand },
    chipText: { color: colors.textBody, fontSize: 13, fontWeight: '500' },
    chipTextActive: { color: colors.primaryDark, fontWeight: '700' },
    todayLeft: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 10 },
    lockCard: { backgroundColor: colors.primarySoft, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: colors.lineSoft },
    lockLabel: { color: colors.muted, fontSize: 12, marginBottom: 4 },
    lockValue: { color: colors.primaryDark, fontSize: 16, fontWeight: '700' },
    qTop: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 10, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.line },
    qTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
    backBtn: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt },
    qCounter: { color: colors.primaryDark, fontSize: 16, fontWeight: '700' },
  jumpStrip: { marginTop: 12 },
  jumpBtn: { width: 38, height: 38, borderRadius: 10, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  jumpBtnActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  jumpBtnAnswered: { backgroundColor: colors.primarySoft, borderColor: colors.brand },
  jumpBtnFlagged: { borderColor: colors.amber },
  jumpBtnText: { color: colors.textBody, fontSize: 13, fontWeight: '700' },
  jumpBtnTextActive: { color: colors.white },
    flagBtnActive: { backgroundColor: colors.amberSoft, borderColor: colors.amber } ,
    progressTrack: { height: 8, borderRadius: 999, backgroundColor: '#E8EEF8', overflow: 'hidden' },
    progressFill: { height: '100%', borderRadius: 999, backgroundColor: colors.brand },
    topic: { color: colors.muted, fontSize: 12, marginTop: 10 },
    qArea: { flex: 1 },
    qAreaContent: { padding: 20, paddingBottom: 24 },
    questionCard: { backgroundColor: colors.surfaceAlt, borderRadius: 16, padding: 18, borderWidth: 1, borderColor: colors.line, marginBottom: 18 },
    qText: { color: colors.primaryDark, fontSize: 18, lineHeight: 28, fontWeight: '600' },
    option: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, marginBottom: 10 },
    optionSelected: { borderColor: colors.brand, backgroundColor: colors.primarySoft },
    optionCorrect: { borderColor: colors.success, backgroundColor: colors.successSoft },
    optionWrong: { borderColor: colors.danger, backgroundColor: colors.dangerSoft },
    optionBadge: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    optionBadgeSelected: { backgroundColor: colors.brand, borderColor: colors.brand },
    optionBadgeCorrect: { backgroundColor: colors.success, borderColor: colors.success },
    optionBadgeWrong: { backgroundColor: colors.danger, borderColor: colors.danger },
    optionKey: { color: colors.primaryDark, fontSize: 13, fontWeight: '700' },
    optionKeyActive: { color: colors.white },
    optionVal: { flex: 1, color: colors.textBody, fontSize: 14, lineHeight: 20 },
    feedback: { padding: 20, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.surface },
    feedbackCorrect: { backgroundColor: '#F7FCF8' },
    feedbackWrong: { backgroundColor: '#FFF9F9' },
    feedbackTitle: { color: colors.primaryDark, fontSize: 18, fontWeight: '700', marginBottom: 6 },
    explanation: { color: colors.textBody, fontSize: 14, lineHeight: 20, marginTop: 4 },
  });
