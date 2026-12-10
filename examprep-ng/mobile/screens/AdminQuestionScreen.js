import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert, Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { useScreenTheme } from '../theme';
import { adminAPI, catalogAPI, unwrapList, unwrap } from '../services/api';
import { idOf, nameOf } from '../services/ui';
import FigmaButton from '../components/FigmaButton';
import FigmaInput from '../components/FigmaInput';

const LETTERS = ['A', 'B', 'C', 'D'];

export default function AdminQuestionScreen({ route, navigation }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  const question = route.params?.question || null;
  const [savedId, setSavedId] = useState(question?._id || '');
  const editing = Boolean(savedId);
  const [exams, setExams] = useState([]);
  const [examId, setExamId] = useState(question?.exam?._id || question?.exam_id || '');
  const [subjects, setSubjects] = useState([]);
  const [subjectId, setSubjectId] = useState(question?.subject?._id || question?.subject_id || '');
  const [topics, setTopics] = useState([]);
  const [topicId, setTopicId] = useState(question?.topic?._id || question?.topic_id || '');
  const [year, setYear] = useState(question?.year ? String(question.year) : '');
  const [stem, setStem] = useState(question?.stem_text || '');
  const [opts, setOpts] = useState(() => {
    const out = { A: '', B: '', C: '', D: '' };
    (question?.options || []).forEach((o) => { if (o?.label && out[o.label] !== undefined) out[o.label] = o.text || ''; });
    if (!question?.options?.length) {
      out.A = question?.option_a || ''; out.B = question?.option_b || '';
      out.C = question?.option_c || ''; out.D = question?.option_d || '';
    }
    return out;
  });
  const [correct, setCorrect] = useState(question?.correct_option || 'A');
  const [explanation, setExplanation] = useState(question?.explanation_text || '');
  const [reason, setReason] = useState('');
  const [csv, setCsv] = useState('');
  const [pickedFile, setPickedFile] = useState(null);
  const [versions, setVersions] = useState([]);
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);

  useEffect(() => {
    catalogAPI.exams().then((res) => {
      const list = unwrapList(res, 'exams');
      setExams(list);
      if (!examId && list[0]) setExamId(idOf(list[0]) || '');
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!examId) { setSubjects([]); return; }
    catalogAPI.subjects(examId)
      .then((res) => { const list = unwrapList(res, 'subjects'); setSubjects(list); if (!subjectId && list[0]) setSubjectId(idOf(list[0]) || ''); })
      .catch(() => setSubjects([]));
  }, [examId]);

  useEffect(() => {
    if (!subjectId) { setTopics([]); return; }
    catalogAPI.topics(subjectId)
      .then((res) => setTopics(unwrapList(res, 'topics')))
      .catch(() => setTopics([]));
  }, [subjectId]);

  useEffect(() => {
    if (!savedId) return;
    adminAPI.question(savedId)
      .then((res) => {
        const d = unwrap(res);
        setVersions(d.versions || d.question?.versions || d.history || []);
      })
      .catch(() => setVersions([]));
  }, [savedId]);

  const Chip = ({ active, label, onPress }) => (
    <TouchableOpacity style={[styles.chip, active && styles.chipActive]} onPress={onPress}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </TouchableOpacity>
  );

  const buildPayload = () => {
    const payload = buildPayload();
    return payload;
  };

  const draftWithAi = async () => {
    if (!examId || !subjectId) return Alert.alert('Exam and subject', 'Pick an exam and a subject first.');
    if (!stem.trim() || !opts.A.trim() || !opts.B.trim() || !opts[correct]?.trim()) {
      return Alert.alert('Add the question first', 'AI needs the question text, options A and B, and the correct answer.');
    }
    setAiBusy(true);
    let createdNow = false;
    try {
      let id = savedId;
      if (!id) {
        // The AI endpoint needs a saved question, so create the draft first.
        const created = unwrap(await adminAPI.createQuestion(buildPayload()));
        id = created._id || created.question?._id || created.id;
        createdNow = Boolean(id);
        if (!id) {
          Alert.alert('Draft saved', 'The question was saved as a draft, but the server did not return its id. Open it from Exam Management and tap Draft with AI there.');
          setAiBusy(false);
          return;
        }
        setSavedId(id);
      }
      const data = unwrap(await adminAPI.draftExplanation(id));
      if (data.explanation) setExplanation(data.explanation);
      if (data.suggested_topic?._id) setTopicId(data.suggested_topic._id);
      Alert.alert(
        data.agrees_with_answer === false ? 'AI disagrees with the answer key' : 'Draft ready',
        data.warning || 'Check the draft, edit it if needed, then tap Save changes.',
      );
    } catch (e) {
      Alert.alert(
        'AI unavailable',
        createdNow
          ? 'Draft saved, but AI could not run right now. Write the explanation yourself, or retry from Exam Management.'
          : (e?.response?.data?.error?.message || 'Write the explanation yourself.'),
      );
    } finally { setAiBusy(false); }
  };

  const doSubmit = async () => {
    if (!examId || !subjectId) return Alert.alert('Exam and subject', 'Pick an exam and a subject first.');
    if (!stem.trim()) return Alert.alert('Question text', 'Enter the question.');
    if (!opts.A.trim() || !opts.B.trim()) return Alert.alert('Options', 'Options A and B are required.');
    if (!opts[correct]?.trim()) return Alert.alert('Correct answer', 'The correct option needs text.');
    const options = LETTERS.filter((l) => opts[l].trim()).map((l) => ({ label: l, text: opts[l].trim() }));
    const payload = {
      exam_id: examId,
      subject_id: subjectId,
      ...(topicId ? { topic_id: topicId } : {}),
      ...(year.trim() ? { year: Number(year) } : {}),
      stem_text: stem.trim(),
      options,
      correct_option: correct,
      explanation_text: explanation.trim(),
    };
    if (editing && reason.trim()) payload.reason = reason.trim();
    setBusy(true);
    try {
      if (editing) await adminAPI.updateQuestion(savedId, payload);
      else await adminAPI.createQuestion(payload);
      Alert.alert(editing ? 'Question saved' : 'Question saved as draft', editing ? 'Your changes are saved.' : 'It stays a draft until it is reviewed and published in Exam Management.', [{ text: 'OK', onPress: () => navigation.goBack() }]);
    } catch (e) {
      Alert.alert('Could not save question', e?.response?.data?.error?.message || 'Please try again.');
    } finally { setBusy(false); }
  };

  const pickCsv = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: 'text/csv', copyToCacheDirectory: true });
      if (result.canceled || !result.assets?.length) return;
      const asset = result.assets[0];
      if (Platform.OS === 'web') {
        const text = await (await fetch(asset.uri)).text();
        if (text) {
          setCsv(text);
          setPickedFile(null);
          Alert.alert('CSV loaded', `${asset.name || 'File'} loaded. Tap Import CSV to upload.`);
        }
      } else {
        setPickedFile(asset);
        setCsv('');
        Alert.alert('CSV selected', `${asset.name || 'File'} selected. Tap Import CSV to upload.`);
      }
    } catch (_) {
      Alert.alert('Could not read file', 'Use Paste CSV below instead.');
    }
  };

  const submit = () => {
    const missing = [];
    if (!topicId) missing.push('topic');
    if (!year.trim()) missing.push('exam year');
    if (!explanation.trim()) missing.push('explanation');
    if (!opts.C.trim() || !opts.D.trim()) missing.push('options C and D');
    if (!missing.length) { doSubmit(); return; }
    Alert.alert(
      'Save incomplete question?',
      `The PRD requires every question to have a topic, year, explanation and four options (A to D). Missing: ${missing.join(', ')}. You can still save it as an incomplete draft.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Save draft anyway', onPress: doSubmit },
      ],
    );
  };

  const uploadCsv = async () => {
    if (!pickedFile && !csv.trim()) return Alert.alert('CSV required', 'Pick a CSV file or paste CSV rows first (with the header row).');
    setBusy(true);
    try {
      const res = pickedFile ? await adminAPI.bulkQuestionsFile(pickedFile) : await adminAPI.bulkQuestions(csv);
      const data = unwrap(res);
      const errs = Array.isArray(data?.errors) ? data.errors.length : 0;
      Alert.alert('Import finished', `${res?.data?.message || 'Done.'}${errs ? ` (${errs} row problem${errs === 1 ? '' : 's'} listed by the server after saving good rows.)` : ''}`, [{ text: 'OK', onPress: () => navigation.goBack() }]);
    } catch (e) {
      Alert.alert('Import failed', e?.response?.data?.error?.message || 'Check the CSV header and try again.');
    } finally { setBusy(false); }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <Text style={styles.eyebrow}>ADMIN</Text>
      <Text style={styles.title}>{editing ? 'Edit Question' : 'New Question'}</Text>
      <Text style={styles.subtext}>{editing ? `Status: ${question.status || 'draft'}. ${question.status === 'published' ? 'Published questions may be locked by the server.' : ''}` : 'Saved as a draft. Review and publish it from Exam Management.'}</Text>

      <Text style={styles.label}>Exam type (JAMB / WAEC)</Text>
      <View style={styles.chipRow}>{exams.map((e) => <Chip key={idOf(e)} active={String(examId) === String(idOf(e))} label={nameOf(e)} onPress={() => setExamId(idOf(e))} />)}</View>

      <Text style={styles.label}>Subject</Text>
      <View style={styles.chipRow}>{subjects.map((s) => <Chip key={idOf(s)} active={String(subjectId) === String(idOf(s))} label={nameOf(s)} onPress={() => { setSubjectId(idOf(s)); setTopicId(''); }} />)}</View>

      {topics.length ? (<>
        <Text style={styles.label}>Topic (needed to publish)</Text>
        <View style={styles.chipRow}>
          <Chip active={!topicId} label="No topic" onPress={() => setTopicId('')} />
          {topics.map((t) => <Chip key={idOf(t)} active={String(topicId) === String(idOf(t))} label={nameOf(t)} onPress={() => setTopicId(idOf(t))} />)}
        </View>
      </>) : null}

      <FigmaInput label="Year (optional)" value={year} onChangeText={(v) => setYear(v.replace(/[^\d]/g, ''))} placeholder="e.g. 2024" keyboardType="number-pad" />
      <FigmaInput label="Question" value={stem} onChangeText={setStem} placeholder="What is the SI unit of force?" multiline />
      {LETTERS.map((l) => (
        <FigmaInput key={l} label={`Option ${l}`} value={opts[l]} onChangeText={(v) => setOpts((s) => ({ ...s, [l]: v }))} placeholder={`Option ${l} text`} multiline />
      ))}

      <Text style={styles.label}>Correct answer</Text>
      <View style={styles.chipRow}>{LETTERS.map((l) => <Chip key={l} active={correct === l} label={l} onPress={() => setCorrect(l)} />)}</View>

      <FigmaInput label="Explanation" value={explanation} onChangeText={setExplanation} placeholder="Why this answer is correct…" multiline />
      <FigmaButton title={aiBusy ? 'Drafting…' : 'Draft explanation with AI'} onPress={draftWithAi} loading={aiBusy} />
      {editing ? <FigmaInput label="Reason for change (optional)" value={reason} onChangeText={setReason} placeholder="e.g. The answer key was wrong" /> : null}

      {question?._id ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Question details</Text>
          <Text style={styles.cardMeta}>Source: {String(question.source || 'manual').toUpperCase()} · Status: {question.status || 'draft'}{question.version != null ? ` · Version ${question.version}` : question.version_number != null ? ` · Version ${question.version_number}` : ''}</Text>
          <Text style={styles.cardMeta}>Added by: {question.created_by?.full_name || question.created_by?.email || question.author_name || 'ExamPrep NG team'}</Text>
          <Text style={styles.cardMeta}>{[question.exam?.name, question.subject?.name, question.topic?.name, question.year].filter(Boolean).join(' · ')}</Text>
        </View>
      ) : null}

      <FigmaButton title={editing ? 'Save changes' : 'Save as draft'} onPress={submit} loading={busy} style={{ marginTop: 8 }} />

      {editing ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Version history</Text>
          {versions.length === 0 ? (
            <Text style={styles.cardMeta}>No previous versions recorded.</Text>
          ) : versions.map((v, i) => (
            <View key={v._id || i} style={styles.versionRow}>
              <Text style={styles.versionTitle}>{v.status || 'Saved'} · {v.created_at || v.updated_at ? new Date(v.created_at || v.updated_at).toLocaleString('en-GB') : '—'}</Text>
              <Text style={styles.cardMeta}>
                {[v.editor?.full_name || v.editor?.email || v.updated_by_name, Array.isArray(v.changed_fields) ? v.changed_fields.join(', ') : v.summary].filter(Boolean).join(' · ') || 'No details recorded.'}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {!editing ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Bulk import (CSV)</Text>
          <Text style={styles.cardMeta}>Paste CSV with header: exam, subject, topic, year, stem_text, option_a, option_b, option_c, option_d, correct_option, explanation_text. Good rows are saved as drafts.</Text>
          <FigmaButton title="Pick CSV file" onPress={pickCsv} style={{ marginTop: 12, marginBottom: 12 }} />
          <FigmaInput label="CSV content" value={csv} onChangeText={setCsv} placeholder={"exam,subject,stem_text,option_a,option_b,correct_option\nJAMB,Physics,What is…?,A,B,B"} multiline />
          <FigmaButton title={busy ? 'Importing…' : 'Import CSV'} onPress={uploadCsv} loading={busy} />
        </View>
      ) : null}
    </ScrollView>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface, padding: 16 },
  eyebrow: { color: colors.brand, fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: 6, marginTop: 8 },
  title: { fontSize: 30, fontWeight: '700', color: colors.primaryDark, marginBottom: 4 },
  subtext: { color: colors.muted, fontSize: 13, lineHeight: 20, marginBottom: 16 },
  label: { color: colors.primaryDark, fontSize: 15, fontWeight: '700', marginTop: 8, marginBottom: 10 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  chip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  chipActive: { backgroundColor: colors.primarySoft, borderColor: colors.brand },
  chipText: { color: colors.textBody, fontSize: 13, fontWeight: '500' },
  chipTextActive: { color: colors.primaryDark, fontWeight: '700' },
  card: { backgroundColor: colors.surfaceAlt, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: colors.line, marginTop: 24 },
  cardTitle: { color: colors.primaryDark, fontSize: 16, fontWeight: '700', marginBottom: 4 },
  cardMeta: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  versionRow: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.line },
  versionTitle: { color: colors.primaryDark, fontSize: 13, fontWeight: '700' },
});
