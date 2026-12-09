import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useScreenTheme } from '../theme';
import { teacherAPI, unwrapList, catalogAPI } from '../services/api';
import { idOf } from '../services/ui';
import { serverMessage } from '../services/teacher';
import FigmaButton from '../components/FigmaButton';
import FigmaInput from '../components/FigmaInput';

const pad = (n) => String(n).padStart(2, '0');
const dateText = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const daysFromNow = (days) => { const d = new Date(); d.setDate(d.getDate() + days); return dateText(d); };
const QUICK_DEADLINES = [
  { label: 'Tomorrow', days: 1 },
  { label: 'In 3 days', days: 3 },
  { label: 'In a week', days: 7 },
];

// Local time on the phone, or null when the date or time is not real
const parseDeadline = (day, time) => {
  const d = day.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const t = time.match(/^(\d{1,2}):(\d{2})$/);
  if (!d || !t) return null;
  const value = new Date(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Number(t[1]), Number(t[2]));
  if (value.getMonth() !== Number(d[2]) - 1 || Number(t[1]) > 23 || Number(t[2]) > 59) return null;
  return value;
};

export default function CreateAssignmentScreen({ route, navigation }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  const [classes, setClasses] = useState(null);
  const [classId, setClassId] = useState(route.params?.classId || '');
  const [exams, setExams] = useState([]);
  const [examId, setExamId] = useState('');
  const [subjects, setSubjects] = useState([]);
  const [subjectId, setSubjectId] = useState('');
  const [topics, setTopics] = useState([]);
  const [topicId, setTopicId] = useState(null);
  const [title, setTitle] = useState('');
  const [mode, setMode] = useState('practice');
  const [questionCount, setQuestionCount] = useState('');
  const [day, setDay] = useState(daysFromNow(3));
  const [time, setTime] = useState('18:00');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [c, e] = await Promise.all([teacherAPI.listClasses(), catalogAPI.exams()]);
        const list = unwrapList(c, 'classes');
        const examList = unwrapList(e, 'exams');
        setClasses(list);
        setExams(examList);
        if (!classId && list[0]) setClassId(list[0]._id);
        if (examList[0]) setExamId(examList[0]._id);
      } catch (err) {
        setClasses([]);
        setError(serverMessage(err, 'Could not load your classes. Try again.'));
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pickedClass = (classes || []).find((c) => String(c._id) === String(classId));
  const exam = exams.find((e) => String(e._id) === String(examId));

  // Start on the class's own subject when the exam offers it
  useEffect(() => {
    if (!examId) return;
    catalogAPI.subjects(examId).then((res) => {
      const list = unwrapList(res, 'subjects');
      setSubjects(list);
      setSubjectId((current) => {
        const classSubject = idOf(pickedClass?.subject);
        if (classSubject && list.some((s) => String(s._id) === String(classSubject))) return classSubject;
        if (list.some((s) => String(s._id) === String(current))) return current;
        return list[0]?._id || '';
      });
    }).catch(() => setSubjects([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examId, classId]);

  useEffect(() => {
    setTopicId(null);
    if (!subjectId) { setTopics([]); return; }
    catalogAPI.topics(subjectId).then((res) => setTopics(unwrapList(res, 'topics'))).catch(() => setTopics([]));
  }, [subjectId]);

  const isTimed = mode === 'cbt';
  const count = Number(questionCount) || (isTimed ? exam?.cbt_question_count || 0 : 10);
  const minutes = exam ? Math.max(1, Math.round((count * exam.cbt_duration_minutes) / exam.cbt_question_count)) : 0;
  const hint = isTimed
    ? `${count} questions in about ${minutes} minutes, the same pace as ${exam?.name || 'the exam'}.`
    : `${count} questions, with the answer shown after each one. Leave it empty for 10.`;

  const submit = async () => {
    setError('');
    if (!classId) return setError('Choose a class.');
    if (!subjectId) return setError('Choose a subject.');
    const deadline = parseDeadline(day.trim(), time.trim());
    if (!deadline) return setError('Enter the deadline as a date like 2026-12-05 and a time like 18:00.');
    if (deadline <= new Date()) return setError('The deadline must be in the future.');
    if (questionCount && (Number(questionCount) < 1 || Number(questionCount) > 100)) return setError('Question count must be between 1 and 100.');

    setLoading(true);
    try {
      await teacherAPI.createAssignment(classId, {
        exam_id: examId,
        subject_id: subjectId,
        mode,
        deadline: deadline.toISOString(),
        ...(title.trim() ? { title: title.trim() } : {}),
        ...(topicId ? { topic_id: topicId } : {}),
        ...(questionCount ? { question_count: Number(questionCount) } : {}),
      });
      navigation.replace('TeacherClass', { classId, created: true });
    } catch (err) {
      setError(serverMessage(err, 'Could not set the assignment. Try again.'));
    } finally { setLoading(false); }
  };

  if (classes === null) return <View style={styles.center}><ActivityIndicator color={colors.brand} /></View>;

  if (!classes.length) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }}>
        <Text style={styles.eyebrow}>TEACHER</Text>
        <Text style={styles.title}>Set Assignment</Text>
        <Text style={styles.subtext}>Create a class first, then set its assignments.</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <FigmaButton title="Create Class" onPress={() => navigation.replace('CreateClass')} />
      </ScrollView>
    );
  }

  const chips = (items, value, onPick, keyOf = (i) => i._id, labelOf = (i) => i.name) => (
    <View style={styles.chipRow}>
      {items.map((item) => {
        const active = String(value) === String(keyOf(item));
        return (
          <TouchableOpacity key={String(keyOf(item))} style={[styles.chip, active && styles.chipActive]} onPress={() => onPick(keyOf(item))}>
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{labelOf(item)}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
      <Text style={styles.eyebrow}>TEACHER</Text>
      <Text style={styles.title}>Set Assignment</Text>
      <Text style={styles.subtext}>Your students get an email when you set it.</Text>

      <Text style={styles.label}>Class</Text>
      {chips(classes, classId, setClassId)}

      <Text style={styles.label}>Exam</Text>
      {chips(exams, examId, setExamId)}

      <Text style={styles.label}>Subject</Text>
      {chips(subjects, subjectId, setSubjectId)}

      {topics.length ? (
        <>
          <Text style={styles.label}>Topic (optional)</Text>
          {chips([{ _id: null, name: 'All topics' }, ...topics], topicId, setTopicId)}
        </>
      ) : null}

      <Text style={styles.label}>Type</Text>
      {chips([{ _id: 'practice', name: 'Practice' }, { _id: 'cbt', name: 'Timed test' }], mode, setMode)}

      <FigmaInput testID="assignment-count" label="Number of questions (optional)" value={questionCount} onChangeText={(v) => setQuestionCount(v.replace(/[^\d]/g, '').slice(0, 3))} placeholder={String(isTimed ? exam?.cbt_question_count || '' : 10)} keyboardType="number-pad" />
      <Text style={styles.hint}>{hint}</Text>

      <FigmaInput testID="assignment-title" label="Title (optional)" value={title} onChangeText={setTitle} placeholder="We make one if you leave it empty" autoCapitalize="sentences" maxLength={120} />

      <Text style={styles.label}>Deadline</Text>
      {chips(QUICK_DEADLINES, day, setDay, (q) => daysFromNow(q.days), (q) => q.label)}
      <View style={styles.dateRow}>
        <FigmaInput testID="assignment-day" label="Date" value={day} onChangeText={setDay} placeholder="2026-12-05" style={{ flex: 1.4 }} maxLength={10} />
        <FigmaInput testID="assignment-time" label="Time" value={time} onChangeText={setTime} placeholder="18:00" style={{ flex: 1 }} maxLength={5} />
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <FigmaButton title="Set Assignment" onPress={submit} loading={loading} style={{ marginTop: 10 }} />
    </ScrollView>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white, padding: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
  eyebrow: { color: colors.brand, fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: 6, marginTop: 8 },
  title: { fontSize: 30, fontWeight: '700', color: colors.primaryDark, marginBottom: 4 },
  subtext: { color: colors.muted, fontSize: 13, lineHeight: 20, marginBottom: 16 },
  label: { color: colors.primaryDark, fontSize: 15, fontWeight: '700', marginTop: 8, marginBottom: 10 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  chipActive: { backgroundColor: colors.primarySoft, borderColor: colors.brand },
  chipText: { color: colors.textBody, fontSize: 13, fontWeight: '500' },
  chipTextActive: { color: colors.primaryDark, fontWeight: '700' },
  hint: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: -6, marginBottom: 12 },
  dateRow: { flexDirection: 'row', gap: 10 },
  error: { color: colors.danger, fontSize: 13, marginTop: 8 },
});
