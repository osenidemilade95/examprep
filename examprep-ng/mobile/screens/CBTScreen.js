import React, { useState, useEffect, useContext, useRef, useCallback } from 'react';
import { useScreenTheme } from '../theme';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { AuthContext } from '../App';
import { catalogAPI, sessionAPI, unwrap, unwrapList } from '../services/api';
import { examIdOf, idOf, nameOf, optionRows } from '../services/ui';
import { fetchUsage, isProUser, isQuotaError, subjectUsage } from '../services/usageLimits';
import { Ionicons } from '@expo/vector-icons';
import FigmaButton from '../components/FigmaButton';

const DEFAULT_MOCK_SECONDS = 30 * 60;
const COUNT_CHOICES = [10, 20, 40, null];

const formatTime = (seconds) => {
  if (seconds == null) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

export default function CBTScreen({ route, navigation }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  const { user } = useContext(AuthContext);
  const params = route.params || {};
  const assignmentMode = Boolean(params.assignmentId);
  const [mode, setMode] = useState(
    !assignmentMode && params.mode === 'study' ? 'study' : 'exam',
  );
  const isStudy = mode === 'study';

  const [exams, setExams] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const initialExamId = params.examId || examIdOf(user);
  const [examIds, setExamIds] = useState(params.examIds || (initialExamId ? [initialExamId] : []));
  const [subjectIds, setSubjectIds] = useState(
    params.subjectIds || (params.subjectId ? [params.subjectId] : []),
  );
  const [years, setYears] = useState([]);
  const [year, setYear] = useState(null);
  const questionCount = 50;
  const [customCount] = useState('');

  const [customMinutes, setCustomMinutes] = useState('');
  const [questions, setQuestions] = useState([]);
  const [sessionId, setSessionId] = useState(null);
  const [sessionIds, setSessionIds] = useState([]);
  const [questionSessionMap, setQuestionSessionMap] = useState({});
  const [currentQ, setCurrentQ] = useState(0);
  const [answers, setAnswers] = useState({});
  const [flags, setFlags] = useState({});
  const [timeRemaining, setTimeRemaining] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [studySession, setStudySession] = useState(isStudy);
  const [feedbackByQuestion, setFeedbackByQuestion] = useState({});

  const deadlineRef = useRef(0);
  const submittedRef = useRef(false);
  const submitRef = useRef(async () => {});
  const inSessionRef = useRef(false);
  const returningFromResult = useRef(false);

  const examKey = examIds.map(String).join(',');

  useEffect(() => {
    catalogAPI
      .exams()
      .then((res) => {
        const list = unwrapList(res, 'exams');
        setExams(list);
        setExamIds((current) => {
          if (current.length > 0) return current;
          return list[0]?._id ? [list[0]._id] : [];
        });
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!examKey) {
      setSubjects([]);
      return undefined;
    }
    let active = true;
    Promise.all(
      examKey
        .split(',')
        .filter(Boolean)
        .map((id) =>
          catalogAPI
            .subjects(id)
            .then((res) => unwrapList(res, 'subjects'))
            .catch(() => []),
        ),
    ).then((lists) => {
      if (!active) return;
      const merged = [];
      const seen = new Set();
      lists.flat().forEach((subject) => {
        const key = String(idOf(subject));
        if (!key || seen.has(key)) return;
        seen.add(key);
        merged.push(subject);
      });
      setSubjects(merged);
      setSubjectIds((current) =>
        current.filter((id) => merged.some((s) => String(idOf(s)) === String(id))),
      );
    });
    return () => {
      active = false;
    };
  }, [examKey]);

  useEffect(() => {
    setYears([]);
    setYear(null);
    if (!examIds[0] || !subjectIds[0]) return undefined;
    let active = true;
    catalogAPI
      .years(examIds[0], subjectIds[0])
      .then((res) => {
        if (!active) return;
        const list = unwrapList(res, 'years');
        setYears([...new Set(list.map(String).filter(Boolean))]);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examIds[0], subjectIds[0]]);


  const customNumber = Number(customCount);
  const hasCustomCount =
    customCount !== '' && Number.isInteger(customNumber) && customNumber >= 1;
  const customInvalid = customCount !== '' && !hasCustomCount;
  const chosenCount = hasCustomCount ? customNumber : questionCount;

  // Exam time is configurable in exam mode only; study sessions are always untimed.
  const minutesNumber = Number(customMinutes);
  const hasCustomMinutes =
    customMinutes !== '' &&
    Number.isInteger(minutesNumber) &&
    minutesNumber >= 1 &&
    minutesNumber <= 300;
  const minutesInvalid = customMinutes !== '' && !hasCustomMinutes;
  const chosenMinutes = hasCustomMinutes ? minutesNumber : null;

  const chosenExams = exams.filter((exam) =>
    examIds.some((id) => String(id) === String(exam._id)),
  );
  const defaultCount = chosenExams.length
    ? Math.max(
        ...chosenExams.map((exam) =>
          Number(exam.cbt_question_count || exam.default_question_count || 60),
        ),
      )
    : 60;
  const defaultMinutes = chosenExams.length
    ? Math.max(
        ...chosenExams.map((exam) =>
          Number(exam.cbt_duration_minutes || exam.duration_minutes || 45),
        ),
      )
    : 45;

  const finishSession = async () => {
    const ids = sessionIds.length ? sessionIds : sessionId ? [sessionId] : [];
    if (submittedRef.current || !ids.length) return;
    submittedRef.current = true;
    setSubmitting(true);

    try {
      const results = await Promise.all(ids.map((id) => sessionAPI.submit(id).then(unwrap).catch((e) => ({ error: e }))));
      const ok = results.filter((r) => !r?.error);
      if (!ok.length) throw (results[0]?.error || new Error('Submit failed'));
      const agg = { raw_score: 0, total_questions: 0, correct: 0, wrong: 0, skipped: 0 };
      ok.forEach((p) => {
        const r = p.result || {};
        agg.raw_score += Number(r.raw_score ?? r.correct ?? 0);
        agg.total_questions += Number(r.total_questions ?? 0);
        agg.correct += Number(r.correct ?? r.raw_score ?? 0);
        agg.wrong += Number(r.wrong ?? 0);
        agg.skipped += Number(r.skipped ?? 0);
      });
      const percentage = agg.total_questions ? Math.round((agg.raw_score / agg.total_questions) * 100) : 0;
      setSubmitting(false);
      navigation.navigate('Result', { sessionId: ids[0], sessionIds: ids, result: { ...agg, percentage } });
    } catch (err) {
      submittedRef.current = false;
      setSubmitting(false);
      const message = err?.response?.data?.error?.message || err?.message || 'Please try again.';
      Alert.alert('Could not submit', message);
    }
  };

  // The timer always calls the latest finishSession, so auto-submit cannot use a stale closure.
  useEffect(() => {
    submitRef.current = finishSession;
  });

  useEffect(() => {
    if (!sessionId || timeRemaining == null) return undefined;
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000));
      setTimeRemaining(left);
      if (left === 0) {
        clearInterval(timer);
        submitRef.current();
      }
    }, 1000);
    return () => clearInterval(timer);
    // Only restart this timer for a different session, not on every tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  const beginSession = ({ list, id, ids = [], qMap = {}, seconds, study = false }) => {
    setQuestions(list);
    setSessionId(id);
    setSessionIds(ids.length ? ids : id ? [id] : []);
    setQuestionSessionMap(qMap);
    setCurrentQ(0);
    setAnswers({});
    setFlags({});
    setFeedbackByQuestion({});
    setStudySession(study);
    setTimeRemaining(study ? null : seconds);
    setSaveError('');
    setSubmitting(false);
    submittedRef.current = false;
    deadlineRef.current = study ? 0 : Date.now() + seconds * 1000;
  };

  const resetToSetup = useCallback(() => {
    setQuestions([]);
    setSessionId(null);
    setSessionIds([]);
    setQuestionSessionMap({});
    setCurrentQ(0);
    setAnswers({});
    setFlags({});
    setFeedbackByQuestion({});
    setStudySession(false);
    setTimeRemaining(null);
    setSaveError('');
    setSubmitting(false);
    setLoading(false);
    submittedRef.current = false;
    deadlineRef.current = 0;
  }, []);

  useEffect(() => {
    inSessionRef.current = questions.length > 0;
  }, [questions.length]);

  useFocusEffect(
    useCallback(() => {
      if (returningFromResult.current) {
        resetToSetup();
        returningFromResult.current = false;
      }
      return () => {
        if (inSessionRef.current) returningFromResult.current = true;
      };
    }, [resetToSetup]),
  );

  const toggleExam = (id) => {
    const key = String(id);
    const selected = examIds.some((examId) => String(examId) === key);
    if (assignmentMode) {
      setExamIds([id]);
    } else {
      setExamIds(selected ? examIds.filter((examId) => String(examId) !== key) : [...examIds, id]);
    }
    // Subjects belong to an exam: clear the selection whenever exams change.
    setSubjectIds([]);
    setYear(null);
  };

  const toggleSubject = (id) => {
    const key = String(id);
    const selected = subjectIds.some((subjectId) => String(subjectId) === key);
    if (assignmentMode) {
      setSubjectIds(selected ? [] : [id]);
    } else {
      setSubjectIds(
        selected ? subjectIds.filter((subjectId) => String(subjectId) !== key) : [...subjectIds, id],
      );
    }
    setYear(null);
  };

  const startCBT = async () => {
    if (examIds.length === 0 || subjectIds.length === 0) {
      Alert.alert('Choose a subject', 'Pick at least one exam and subject before starting.');
      return;
    }
    if (customInvalid) {
      Alert.alert('Question count', 'Enter a valid number of questions.');
      return;
    }
    if (!isStudy && minutesInvalid) {
      Alert.alert('Exam time', 'Enter an exam time between 1 and 300 minutes.');
      return;
    }
    // Free users get 1 mock a day per exam and subject. Check before starting any of them.
    if (!isStudy && !params.assignmentId && !isProUser(user)) {
      try {
        const usedUp = [];
        for (const examId of examIds) {
          const usage = await fetchUsage(examId);
          subjectIds.forEach((sid) => {
            const row = subjectUsage(usage, sid);
            if (row?.mock?.remaining === 0) usedUp.push(row.subject_name);
          });
        }
        if (usedUp.length) {
          Alert.alert(
            'Daily mock limit reached',
            `You've already done today's mock in ${[...new Set(usedUp)].join(', ')}. Free users get 1 mock a day in each subject. Pick another subject, come back tomorrow, or go Premium.`,
          );
          return;
        }
      } catch (_) {
        // the server still refuses anything over the limit
      }
    }

    // Backend supports single exam_id/subject_id. For multiple selections, split into
    // combos, start a session per combo, and merge questions client-side.
    const combos = [];
    for (const examId of examIds) {
      for (const subjectId of subjectIds) {
        combos.push({ examId, subjectId });
      }
    }
    const uniqueCombos = combos.filter(
      (c, i, arr) => arr.findIndex((x) => String(x.examId) === String(c.examId) && String(x.subjectId) === String(c.subjectId)) === i,
    );

    setLoading(true);
    try {
      const totalCount = chosenCount || (isStudy ? 10 : 50); // free-user default: 50 for mock mode
      const base = Math.max(1, Math.floor(totalCount / uniqueCombos.length));
      let remainder = Math.max(0, totalCount - base * uniqueCombos.length);

      const requests = uniqueCombos.map(async (combo) => {
        const count = base + (remainder > 0 ? 1 : 0);
        if (remainder > 0) remainder -= 1;
        const payload = unwrap(
          await sessionAPI.start({
            mode: isStudy ? 'practice' : 'cbt',
            exam_id: combo.examId,
            subject_id: combo.subjectId,
            ...(year ? { year: Number(year) } : {}),
            ...(count ? { question_count: count } : {}),
            ...(!isStudy && !assignmentMode && chosenMinutes ? { duration_minutes: chosenMinutes } : {}),
            ...(params.assignmentId ? { assignment_id: params.assignmentId } : {}),
          }),
        );
        return payload.session;
      });

      const settled = await Promise.allSettled(requests);
      const sessions = settled
        .filter((r) => r.status === 'fulfilled' && r.value?.questions?.length)
        .map((r) => r.value);

      if (!sessions.length) {
        const firstErr = settled.find((r) => r.status === 'rejected')?.reason;
        // keep the server error so QUOTA_EXCEEDED is recognised below
        if (firstErr?.response) throw firstErr;
        throw new Error(firstErr?.message || 'No questions are available for this selection yet.');
      }

      const qMap = {};
      const merged = [];
      sessions.forEach((session) => {
        (session.questions || []).forEach((q) => {
          merged.push({ ...q, _sessionId: session._id });
          qMap[q._id] = session._id;
        });
      });

      // De-dupe by question id if backend returns overlaps
      const seenQ = new Set();
      const deduped = merged.filter((q) => {
        const k = String(q._id);
        if (seenQ.has(k)) return false;
        seenQ.add(k);
        return true;
      });

      const seconds = isStudy ? null : Math.max(...sessions.map((s) => Number(s.seconds_remaining) || DEFAULT_MOCK_SECONDS));
      beginSession({
        list: deduped,
        id: sessions[0]._id,
        ids: sessions.map((s) => s._id),
        qMap,
        seconds,
        study: isStudy,
      });
    } catch (err) {
      const message = err?.response?.data?.error?.message || err?.message || 'Check your connection.';
      const title = isQuotaError(err) ? 'Daily limit reached' : isStudy ? 'Study session unavailable' : 'Mock unavailable';
      Alert.alert(title, message);
    } finally {
      setLoading(false);
    }
  };

  const selectAnswer = async (question, option) => {
    if (submitting) return;
    if (studySession && feedbackByQuestion[question._id]) return;
    setAnswers((prev) => ({ ...prev, [question._id]: option }));
    setSaveError('');

    const sid = questionSessionMap[question._id] || question._sessionId || sessionId;
    try {
      const payload = unwrap(
        await sessionAPI.answer(sid, {
          question_id: question._id,
          selected_option: option,
        }),
      );
      if (studySession) {
        // Practice answers already carry the answer key. Exam answers do not.
        setFeedbackByQuestion((prev) => ({
          ...prev,
          [question._id]: {
            isCorrect: payload.is_correct,
            correctAnswer: payload.correct_option,
            explanation: payload.explanation_text,
          },
        }));
      }
    } catch (err) {
      // A lost response can make a retry hit the practice answer lock. The answer
      // is already saved, so read the revealed feedback back instead of failing.
      if (studySession && err?.response?.data?.error?.code === 'ANSWER_LOCKED') {
        try {
          const payload = unwrap(await sessionAPI.get(sid));
          const saved = payload.questions?.find(
            (item) => String(item._id) === String(question._id),
          );
          if (saved?.correct_option) {
            setFeedbackByQuestion((prev) => ({
              ...prev,
              [question._id]: {
                isCorrect: saved.is_correct ?? option === saved.correct_option,
                correctAnswer: saved.correct_option,
                explanation: saved.explanation_text || '',
              },
            }));
            setSaveError('');
            return;
          }
        } catch (_) {
          // Fall through to the honest retry message below.
        }
      }
      setSaveError(
        studySession
          ? 'Answer was not saved. Tap the option again.'
          : 'That answer was not saved. Tap the option again.',
      );
    }
  };

  const toggleFlag = async (question) => {
    if (submitting) return;
    const next = !flags[question._id];
    setFlags((prev) => ({ ...prev, [question._id]: next }));
    try {
      const sid = questionSessionMap[question._id] || question._sessionId || sessionId;
      await sessionAPI.answer(sid, {
        question_id: question._id,
        ...(answers[question._id] ? { selected_option: answers[question._id] } : {}),
        is_flagged_for_review: next,
      });
    } catch (_) {
      setSaveError('Flag was not saved. Tap it again.');
    }
  };


  if (questions.length > 0) {
    const question = questions[currentQ];
    const currentFeedback = feedbackByQuestion[question._id];
    const atLast = currentQ === questions.length - 1;
    const answeredCount = Object.keys(answers).length;
    const progress = ((currentQ + 1) / questions.length) * 100;
    return (
      <View style={styles.container}>
        <View style={styles.topBar}>
          <View style={styles.topRow}>
            <View>
              <Text style={styles.modeTitle}>{studySession ? 'Study Mode' : 'CBT Mock'}</Text>
              <Text style={styles.qCounter}>Question {currentQ + 1} of {questions.length}</Text>
            </View>
            {studySession ? (
              <View style={styles.studyPill}><Text style={styles.studyPillText}>No timer</Text></View>
            ) : (
              <View style={[styles.timerBox, timeRemaining <= 300 && styles.timerBoxDanger]}>
                <Ionicons name="time-outline" size={16} color={timeRemaining <= 300 ? colors.danger : colors.primaryDark} />
                <Text style={[styles.timer, timeRemaining <= 300 && styles.timerDanger]}>{formatTime(timeRemaining)}</Text>
              </View>
            )}
          </View>
          <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${progress}%` }]} /></View>
          <View style={styles.metaRow}>
            <Text style={styles.metaText}>{answeredCount} answered</Text>
            <Text style={styles.metaText}>{questions.length - answeredCount} left</Text>
          </View>
        </View>
        {saveError ? <Text style={styles.saveError}>{saveError}</Text> : null}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.navigator} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
          {questions.map((item, index) => (
            <TouchableOpacity
              key={item._id}
              activeOpacity={0.8}
              style={[
                styles.gridBtn,
                index === currentQ && styles.gridBtnActive,
                answers[item._id] && styles.gridBtnAnswered,
                flags[item._id] && styles.gridBtnFlagged,
              ]}
              onPress={() => setCurrentQ(index)}
            >
              <Text style={[styles.gridBtnText, (index === currentQ || answers[item._id]) && styles.gridBtnTextActive]}>{index + 1}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <ScrollView style={styles.qArea} contentContainerStyle={styles.qAreaContent}>
          <View style={styles.questionCard}>
            <Text style={styles.qText}>{question.stem_text || question.questionText}</Text>
          </View>
          {optionRows(question.options).map((option) => {
            const selected = answers[question._id] === option.label;
            const isCorrect = studySession && currentFeedback && option.label === currentFeedback.correctAnswer;
            const isWrong = studySession && currentFeedback && selected && !currentFeedback.isCorrect;
            return (
              <TouchableOpacity
                key={option.label}
                activeOpacity={0.85}
                disabled={submitting || Boolean(studySession && currentFeedback)}
                style={[styles.option, selected && styles.optionSelected, isCorrect && styles.optionCorrect, isWrong && styles.optionWrong, submitting && styles.buttonDisabled]}
                onPress={() => selectAnswer(question, option.label)}
              >
                <View style={[styles.optionBadge, selected && styles.optionBadgeSelected, isCorrect && styles.optionBadgeCorrect, isWrong && styles.optionBadgeWrong]}>
                  <Text style={[styles.optionKey, (selected || isCorrect || isWrong) && styles.optionKeyWhite]}>{option.label}</Text>
                </View>
                <Text style={styles.optionVal}>{option.text}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {studySession && currentFeedback ? (
          <View style={[styles.feedback, currentFeedback.isCorrect ? styles.feedbackCorrect : styles.feedbackWrong]}>
            <Text style={styles.feedbackTitle}>{currentFeedback.isCorrect ? 'Correct!' : 'Not quite'}</Text>
            {currentFeedback.correctAnswer ? <Text style={styles.explanation}>Correct answer: {currentFeedback.correctAnswer}</Text> : null}
            <Text style={styles.explanation}>{currentFeedback.explanation || 'Explanation not available for this question'}</Text>
          </View>
        ) : null}

        <View style={styles.navBar}>
          <TouchableOpacity activeOpacity={0.8} style={[styles.navBtn, styles.navBtnGhost, currentQ === 0 && styles.navBtnDisabled]} onPress={() => setCurrentQ(Math.max(0, currentQ - 1))} disabled={currentQ === 0}>
            <Text style={[styles.navBtnText, styles.navBtnTextGhost]}>Prev</Text>
          </TouchableOpacity>

          {!studySession && (
            <TouchableOpacity activeOpacity={0.8} disabled={submitting} style={[styles.flagBtn, flags[question._id] && styles.flagBtnActive]} onPress={() => toggleFlag(question)}>
              <Ionicons name={flags[question._id] ? 'flag' : 'flag-outline'} size={16} color={flags[question._id] ? colors.amberStrong : colors.muted} />
              <Text style={[styles.flagBtnText, flags[question._id] && styles.flagBtnTextActive]}>{flags[question._id] ? 'Flagged' : 'Flag'}</Text>
            </TouchableOpacity>
          )}

          {studySession ? (
            <TouchableOpacity activeOpacity={0.8} disabled={submitting} style={[styles.navBtn, styles.submitBtn]} onPress={finishSession}>
              {submitting ? <ActivityIndicator color={colors.white} /> : <Text style={styles.navBtnText}>Finish</Text>}
            </TouchableOpacity>
          ) : atLast ? (
            <TouchableOpacity activeOpacity={0.8} style={[styles.navBtn, styles.submitBtn, submitting && styles.buttonDisabled]} onPress={() =>
              Alert.alert('Submit Exam', `You answered ${answeredCount} of ${questions.length} questions. Submit now?`, [
                { text: 'Keep working', style: 'cancel' },
                { text: 'Submit', style: 'destructive', onPress: finishSession },
              ])
            } disabled={submitting}>
              {submitting ? <ActivityIndicator color={colors.white} /> : <Text style={styles.navBtnText}>Submit</Text>}
            </TouchableOpacity>
          ) : (
            <TouchableOpacity activeOpacity={0.8} style={[styles.navBtn, styles.submitBtn]} onPress={() => setCurrentQ(currentQ + 1)}>
              <Text style={styles.navBtnText}>Next</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  }

  // Setup screen (Figma: CBT/Mock setup)
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.setupContent}>
      <Text style={styles.kicker}>MOCK & STUDY</Text>
      <Text style={styles.setupTitle}>CBT Mock</Text>
      <Text style={styles.setupSub}>Practice in exam conditions or study with instant feedback.</Text>

      <View style={styles.modeRow}>
        <TouchableOpacity style={[styles.modeCard, !isStudy && styles.modeCardActive]} onPress={() => setMode('exam')} activeOpacity={0.85}>
          <Ionicons name="stopwatch-outline" size={22} color={!isStudy ? colors.brand : colors.muted} />
          <Text style={[styles.modeTitleCard, !isStudy && styles.modeTitleCardActive]}>Exam mode</Text>
          <Text style={styles.modeDesc}>Timed, submit at the end</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.modeCard, isStudy && styles.modeCardActive]} onPress={() => setMode('study')} activeOpacity={0.85}>
          <Ionicons name="book-outline" size={22} color={isStudy ? colors.brand : colors.muted} />
          <Text style={[styles.modeTitleCard, isStudy && styles.modeTitleCardActive]}>Study mode</Text>
          <Text style={styles.modeDesc}>Instant feedback, no timer</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.label}>Exam</Text>
      <View style={styles.chipRow}>
        {exams.map((exam) => {
          const active = examIds.some((id) => String(id) === String(exam._id));
          return (
            <TouchableOpacity key={exam._id} style={[styles.chip, active && styles.chipActive]} onPress={() => toggleExam(exam._id)}>
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{exam.name || exam.code}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={styles.label}>Subject</Text>
      <View style={styles.chipRow}>
        {subjects.map((subject) => {
          const active = subjectIds.some((id) => String(id) === String(subject._id));
          return (
            <TouchableOpacity key={subject._id} style={[styles.chip, active && styles.chipActive]} onPress={() => toggleSubject(subject._id)}>
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{subject.name || subject.code}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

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
{customInvalid ? <Text style={styles.errorText}>Enter a valid number of questions.</Text> : null}

      {!isStudy && !assignmentMode ? (
        <>
          <Text style={styles.label}>Exam time (minutes)</Text>
          <View style={styles.chipRow}>
            {[15, 30, 45, 60].map((m) => {
              const active = !hasCustomMinutes && (chosenMinutes === m || (chosenMinutes == null && m === defaultMinutes));
              return (
                <TouchableOpacity key={m} style={[styles.chip, active && styles.chipActive]} onPress={() => { setCustomMinutes(String(m)); }}>
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{m} min</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <TextInput style={styles.input} placeholder={`Custom minutes (default ${defaultMinutes})`} placeholderTextColor={colors.faint} keyboardType="number-pad" value={customMinutes} onChangeText={(v) => setCustomMinutes(v.replace(/[^\d]/g, ''))} />
          {minutesInvalid ? <Text style={styles.errorText}>Enter a number between 1 and 300.</Text> : null}
        </>
      ) : null}

      <FigmaButton title={isStudy ? 'Start Study' : 'Start Mock Exam'} onPress={startCBT} loading={loading} style={{ marginTop: 24, marginBottom: 32 }} />
    </ScrollView>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white },
  setupContent: { padding: 20, paddingBottom: 40 },
  kicker: { color: colors.brand, fontSize: 12, fontWeight: '700', letterSpacing: 1.5, marginBottom: 8, marginTop: 8 },
  setupTitle: { fontSize: 30, fontWeight: '700', color: colors.primaryDark, marginBottom: 8 },
  setupSub: { fontSize: 14, lineHeight: 21, color: colors.muted, marginBottom: 20 },
  modeRow: { flexDirection: 'row', gap: 12, marginBottom: 8 },
  modeCard: { flex: 1, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 16 },
  modeCardActive: { backgroundColor: colors.primarySoft, borderColor: colors.brand },
  modeTitleCard: { color: colors.primaryDark, fontSize: 15, fontWeight: '700', marginTop: 10, marginBottom: 4 },
  modeTitleCardActive: { color: colors.primaryDark },
  modeDesc: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  label: { color: colors.primaryDark, fontSize: 15, fontWeight: '700', marginTop: 16, marginBottom: 10 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  chipActive: { backgroundColor: colors.primarySoft, borderColor: colors.brand },
  chipText: { color: colors.textBody, fontSize: 13, fontWeight: '500' },
  chipTextActive: { color: colors.primaryDark, fontWeight: '700' },
  input: { marginTop: 10, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, color: colors.textBody, fontSize: 14 },
  errorText: { color: colors.danger, fontSize: 12, marginTop: 6 },

  topBar: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 10, backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.line },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  modeTitle: { color: colors.primaryDark, fontSize: 20, fontWeight: '700' },
  qCounter: { color: colors.muted, fontSize: 12, marginTop: 4 },
  timerBox: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.primarySoft, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: colors.lineSoft },
  timerBoxDanger: { backgroundColor: colors.dangerSoft, borderColor: '#F2CACA' },
  timer: { color: colors.primaryDark, fontSize: 16, fontWeight: '700' },
  timerDanger: { color: colors.danger },
  studyPill: { backgroundColor: colors.primarySoft, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.lineSoft },
  studyPillText: { color: colors.brand, fontSize: 12, fontWeight: '700' },
  progressTrack: { height: 8, borderRadius: 999, backgroundColor: '#E8EEF8', overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 999, backgroundColor: colors.brand },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  metaText: { color: colors.muted, fontSize: 12 },
  saveError: { color: colors.danger, fontSize: 12, paddingHorizontal: 20, paddingTop: 8 },
  navigator: { maxHeight: 56, borderBottomWidth: 1, borderBottomColor: colors.line },
  gridBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', marginVertical: 10 },
  gridBtnActive: { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark },
  gridBtnAnswered: { backgroundColor: colors.primarySoft, borderColor: colors.brand },
  gridBtnFlagged: { borderColor: colors.amber },
  gridBtnText: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  gridBtnTextAnswered: { color: colors.primaryDark },
  gridBtnTextCurrent: { color: colors.white },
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
  optionKeyWhite: { color: colors.white },
  optionVal: { flex: 1, color: colors.textBody, fontSize: 14, lineHeight: 20 },
  buttonDisabled: { opacity: 0.6 },
  feedback: { padding: 16, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.white },
  feedbackCorrect: { backgroundColor: '#F7FCF8' },
  feedbackWrong: { backgroundColor: '#FFF9F9' },
  feedbackTitle: { color: colors.primaryDark, fontSize: 17, fontWeight: '700', marginBottom: 6 },
  explanation: { color: colors.textBody, fontSize: 14, lineHeight: 20, marginTop: 4 },
  navBar: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 16, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.white },
  navBtn: { flex: 1, minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primaryDark },
  navBtnGhost: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  navBtnDisabled: { opacity: 0.45 },
  navBtnText: { color: colors.white, fontSize: 15, fontWeight: '700' },
  navBtnTextGhost: { color: colors.primaryDark },
  submitBtn: { backgroundColor: colors.primaryDark },
  flagBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  flagBtnActive: { backgroundColor: colors.amberSoft, borderColor: colors.amber },
  flagBtnText: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  flagBtnTextActive: { color: colors.amberStrong },
});
