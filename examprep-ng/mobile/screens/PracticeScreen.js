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
import { AuthContext } from '../App';
import { catalogAPI, sessionAPI, unwrap, unwrapList } from '../services/api';
import { examIdOf, idOf, nameOf, optionRows } from '../services/ui';
import { getPracticeRemaining, consumePractice, isProUser } from '../services/usageLimits';
import FigmaButton from '../components/FigmaButton';

export default function PracticeScreen({ route, navigation }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  const { user } = useContext(AuthContext);
  const params = route.params || {};
  const initialTopicId = params.topicId || null;
  const lockedSelection = Boolean(params.subjectId && params.topicId);

  const [exams, setExams] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [examId, setExamId] = useState(params.examId || examIdOf(user));
  const [subjectId, setSubjectId] = useState(params.subjectId || null);
  const [topicId, setTopicId] = useState(initialTopicId);
  const [topics, setTopics] = useState([]);
  const [years, setYears] = useState([]);
  const [year, setYear] = useState(null);
  const questionCount = 50; // free-user default: 50 per subject
  const [questions, setQuestions] = useState([]);
  const [sessionId, setSessionId] = useState(null);
  const [currentQ, setCurrentQ] = useState(0);
  const [answers, setAnswers] = useState({});
  const [feedback, setFeedback] = useState(null);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(false);

  const inSessionRef = useRef(false);
  const returningFromResult = useRef(false);

  useEffect(() => {
    catalogAPI.exams().then((res) => {
      const list = unwrapList(res, 'exams');
      setExams(list);
      setExamId((current) => current || list[0]?._id || null);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!examId) return;
    catalogAPI.subjects(examId).then((res) => setSubjects(unwrapList(res, 'subjects'))).catch(() => setSubjects([]));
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

  const begin = ({ list, id }) => { setQuestions(list); setSessionId(id); setCurrentQ(0); setAnswers({}); setFeedback(null); };
  const resetToSetup = useCallback(() => { setQuestions([]); setSessionId(null); setCurrentQ(0); setAnswers({}); setFeedback(null); setChecking(false); setLoading(false); }, []);
  useEffect(() => { inSessionRef.current = questions.length > 0; }, [questions.length]);
  useFocusEffect(useCallback(() => {
    if (returningFromResult.current) { resetToSetup(); returningFromResult.current = false; }
    return () => { if (inSessionRef.current) returningFromResult.current = true; };
  }, [resetToSetup]));

  const startPractice = async () => {
    if (!examId || !subjectId) { Alert.alert('Choose a subject', 'Pick an exam subject before starting practice.'); return; }
    setLoading(true);
    try {
      const requested = questionCount || params.questionCount || 50;
      let count = requested;
      if (!isProUser(user)) {
        const remaining = await getPracticeRemaining(user, subjectId, 50);
        if (remaining.remaining <= 0) {
          Alert.alert('Daily limit reached', 'Free users can practice 50 questions per subject per day. Try another subject or come back tomorrow.');
          setLoading(false);
          return;
        }
        count = Math.min(requested, remaining.remaining);
      }
      const payload = unwrap(await sessionAPI.start({ mode: 'practice', exam_id: examId, subject_id: subjectId, question_count: count, ...(year ? { year: Number(year) } : {}), ...(topicId ? { topic_id: topicId } : {}), ...(params.assignmentId ? { assignment_id: params.assignmentId } : {}) }));
      if (!isProUser(user)) {
        await consumePractice(user, subjectId, (payload.session?.questions || []).length || count, 50);
      }
      const session = payload.session;
      if (session?.questions?.length) begin({ list: session.questions, id: session._id });
      else Alert.alert('No questions yet', 'Try another subject or topic.');
    } catch (err) {
      Alert.alert('Practice unavailable', err?.response?.data?.error?.message || 'Failed to load questions.');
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
    } catch (_) { Alert.alert('Could not check answer', 'Check your connection and try again.'); }
    finally { setChecking(false); }
  };

  const completeSession = async () => {
    if (!sessionId) return;
    try {
      const payload = unwrap(await sessionAPI.submit(sessionId));
      navigation.navigate('Result', { sessionId, result: payload.result });
    } catch (_) { Alert.alert('Could not finish practice', 'Check your connection and try again.'); }
  };

  const nextQuestion = () => {
    if (currentQ < questions.length - 1) { setCurrentQ(currentQ + 1); setFeedback(null); }
    else completeSession();
  };

  const pickedSubjectName = params.subjectName || nameOf(subjects.find((item) => String(idOf(item)) === String(subjectId)) || 'Subject');
  const pickedTopicName = params.topicName || nameOf(topics.find((item) => String(item._id) === String(topicId)) || 'Topic');

  if (questions.length > 0) {
    const q = questions[currentQ];
    const progress = ((currentQ + 1) / questions.length) * 100;
    return (
      <View style={styles.container}>
        <View style={styles.qTop}>
          <View style={styles.qTopRow}>
            <TouchableOpacity onPress={() => Alert.alert('Leave practice?', 'Your current answers are saved for this session.', [{ text: 'Stay', style: 'cancel' }, { text: 'Leave', style: 'destructive', onPress: resetToSetup }])} style={styles.backBtn}>
              <Ionicons name="arrow-back" size={22} color={colors.primaryDark} />
            </TouchableOpacity>
            <Text style={styles.qCounter}>Question {currentQ + 1} of {questions.length}</Text>
            <View style={{ width: 36 }} />
          </View>
          <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${progress}%` }]} /></View>
          <Text style={styles.topic}>{nameOf(q.topic || pickedSubjectName || 'Practice')}</Text>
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
          <View style={[styles.feedback, feedback.isCorrect ? styles.feedbackCorrect : styles.feedbackWrong]}>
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
          <Text style={styles.lockLabel}>Selected for you</Text>
          <Text style={styles.lockValue}>{pickedSubjectName}{pickedTopicName ? ` · ${pickedTopicName}` : ''}</Text>
        </View>
      ) : (
        <>
          <Text style={styles.label}>Exam</Text>
          <View style={styles.chipRow}>
            {exams.map((exam) => {
              const active = String(examId) === String(exam._id);
              return (
                <TouchableOpacity key={exam._id} style={[styles.chip, active && styles.chipActive]} onPress={() => { setExamId(exam._id); setSubjectId(null); setTopicId(null); }}>
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{exam.name || exam.code}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>Subject</Text>
          <View style={styles.chipRow}>
            {subjects.map((subject) => {
              const active = String(subjectId) === String(subject._id);
              return (
                <TouchableOpacity key={subject._id} style={[styles.chip, active && styles.chipActive]} onPress={() => { setSubjectId(subject._id); setTopicId(null); }}>
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{subject.name || subject.code}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {topics.length > 0 ? (
            <>
              <Text style={styles.label}>Topic (optional)</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
                <TouchableOpacity style={[styles.chip, !topicId && styles.chipActive]} onPress={() => setTopicId(null)}><Text style={[styles.chipText, !topicId && styles.chipTextActive]}>All topics</Text></TouchableOpacity>
                {topics.map((topic) => {
                  const active = String(topicId) === String(topic._id);
                  return <TouchableOpacity key={topic._id} style={[styles.chip, active && styles.chipActive]} onPress={() => setTopicId(topic._id)}><Text style={[styles.chipText, active && styles.chipTextActive]}>{topic.name}</Text></TouchableOpacity>;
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


      <FigmaButton title="Start Practice" onPress={startPractice} loading={loading} style={{ marginTop: 24 }} />
    </ScrollView>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.white },
    setupContent: { padding: 20, paddingBottom: 40 },
    kicker: { color: colors.brand, fontSize: 12, fontWeight: '700', letterSpacing: 1.5, marginBottom: 8, marginTop: 8 },
    setupTitle: { fontSize: 30, fontWeight: '700', color: colors.primaryDark, marginBottom: 8 },
    setupSub: { fontSize: 14, lineHeight: 21, color: colors.muted, marginBottom: 20 },
    label: { color: colors.primaryDark, fontSize: 15, fontWeight: '700', marginTop: 16, marginBottom: 10 },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
    chipActive: { backgroundColor: colors.primarySoft, borderColor: colors.brand },
    chipText: { color: colors.textBody, fontSize: 13, fontWeight: '500' },
    chipTextActive: { color: colors.primaryDark, fontWeight: '700' },
    lockCard: { backgroundColor: colors.primarySoft, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: colors.lineSoft },
    lockLabel: { color: colors.muted, fontSize: 12, marginBottom: 4 },
    lockValue: { color: colors.primaryDark, fontSize: 16, fontWeight: '700' },
    qTop: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 10, backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.line },
    qTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
    backBtn: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt },
    qCounter: { color: colors.primaryDark, fontSize: 16, fontWeight: '700' },
    progressTrack: { height: 8, borderRadius: 999, backgroundColor: '#E8EEF8', overflow: 'hidden' },
    progressFill: { height: '100%', borderRadius: 999, backgroundColor: colors.brand },
    topic: { color: colors.muted, fontSize: 12, marginTop: 10 },
    qArea: { flex: 1 },
    qAreaContent: { padding: 20, paddingBottom: 24 },
    questionCard: { backgroundColor: colors.surfaceAlt, borderRadius: 16, padding: 18, borderWidth: 1, borderColor: colors.line, marginBottom: 18 },
    qText: { color: colors.primaryDark, fontSize: 18, lineHeight: 28, fontWeight: '600' },
    option: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, marginBottom: 10 },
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
    feedback: { padding: 20, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.white },
    feedbackCorrect: { backgroundColor: '#F7FCF8' },
    feedbackWrong: { backgroundColor: '#FFF9F9' },
    feedbackTitle: { color: colors.primaryDark, fontSize: 18, fontWeight: '700', marginBottom: 6 },
    explanation: { color: colors.textBody, fontSize: 14, lineHeight: 20, marginTop: 4 },
  });
