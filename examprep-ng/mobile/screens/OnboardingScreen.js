import React, { useCallback, useContext, useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Image,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useScreenTheme } from '../theme';
import { AuthContext } from '../App';
import { authAPI, catalogAPI, unwrap, unwrapList } from '../services/api';
import { needsStudentOnboarding } from '../services/authGate';
import FigmaButton from '../components/FigmaButton';
import BrandMark from '../components/BrandMark';
import { idOf, nameOf } from '../services/ui';

const JAMB_LOGO = require('../assets/jamb-logo.png');
const WAEC_LOGO = require('../assets/waec-logo.png');
const logoForExam = (exam) => {
  const text = `${exam?.name || ''} ${exam?.code || ''}`.toLowerCase();
  if (text.includes('waec')) return WAEC_LOGO;
  if (text.includes('jamb')) return JAMB_LOGO;
  return null;
};
import AsyncStorage from '@react-native-async-storage/async-storage';

const err = (e, fallback) => e?.response?.data?.error?.message || fallback;
const GOALS = ['Improve my understanding', 'Pass my exam', 'Practice daily', 'Build confidence'];
const TIMES = ['15 min', '30 min', '1 hour', '2+ hours'];

export default function OnboardingScreen({ navigation, route }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  const { refreshUser, logout } = useContext(AuthContext);
  const [step, setStep] = useState('exam'); // exam | subjects | prefs | success
  const [exams, setExams] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [examId, setExamId] = useState('');
  const [selectedSubjects, setSelectedSubjects] = useState([]);
  const [goal, setGoal] = useState('');
  const [studyTime, setStudyTime] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [attempt, setAttempt] = useState(0);

  const loadExams = useCallback(async () => {
    setLoading(true);
    try {
      setExams(unwrapList(await catalogAPI.exams(), 'exams'));
    } catch (e) {
      setExams([]);
      setMessage(err(e, 'Could not load exams. Check your connection.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadExams(); }, [loadExams, attempt]);

  const chooseExam = async (id) => {
    if (!id) {
      setMessage('Choose an exam to continue.');
      return;
    }
    setExamId(id);
    setSelectedSubjects([]);
    setMessage('');
    try {
      const list = unwrapList(await catalogAPI.subjects(id), 'subjects');
      setSubjects(list);
      // English is required and pre-selected (per the student guide).
      const english = list.find((s) => String(nameOf(s) || s.name || '').toLowerCase().includes('english'));
      if (english) setSelectedSubjects((prev) => (prev.includes(idOf(english)) ? prev : [...prev, idOf(english)]));
    } catch (e) {
      setSubjects([]);
      const serverMsg = e?.response?.data?.error?.message;
      setMessage(serverMsg || (e?.code === 'ECONNABORTED' || !e?.response
        ? 'Could not reach the server for subjects. Check your connection and tap Retry below.'
        : 'Could not load subjects for this exam.'));
    }
  };

  const toggleSubject = (id) => {
    setMessage('');
    setSelectedSubjects((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      const examNow = exams.find((e) => String(idOf(e)) === String(examId));
      const jambNow = /jamb/i.test(`${examNow?.name || ''} ${examNow?.code || ''}`);
      const maxNow = jambNow ? 4 : 6;
      if (prev.length >= maxNow) {
        setMessage(jambNow ? 'JAMB allows a maximum of 4 subjects. Deselect one to choose another.' : 'You can choose up to 6 subjects. Deselect one to choose another.');
        return prev;
      }
      return [...prev, id];
    });
  };

  const submit = async () => {
    const examNow = exams.find((e) => String(idOf(e)) === String(examId));
    const jambNow = /jamb/i.test(`${examNow?.name || ''} ${examNow?.code || ''}`);
    if (!examId || selectedSubjects.length < 4 || (jambNow && selectedSubjects.length !== 4)) {
      setMessage(jambNow ? 'Choose exactly 4 subjects for JAMB.' : 'Choose an exam and between 4 and 6 subjects.');
      return;
    }
    setSaving(true);
    setMessage('');
    try {
      const res = await authAPI.completeOnboarding(examId, selectedSubjects);
      // The settings API only accepts focus_mode_enabled, so goal/time are kept on this device.
      await AsyncStorage.setItem('study_prefs_v1', JSON.stringify({ goal, studyTime })).catch(() => {});
      const saved = unwrap(res).user;
      let fresh = await refreshUser();
      if (!fresh || needsStudentOnboarding(fresh)) fresh = saved;
      if (fresh && !needsStudentOnboarding(fresh)) {
        setStep('success');
        return;
      }
      setMessage('Setup saved, but we could not confirm it. Please try again.');
    } catch (e) {
      setMessage(err(e, 'Could not save your setup. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator color={colors.brand} size="large" />
        <Text style={styles.subtitle}>Getting your exams ready…</Text>
      </View>
    );
  }

  if (step === 'success') {
    return (
      <View style={[styles.container, styles.successWrap]}>
        <View style={styles.successIcon}>
          <Ionicons name="checkmark" size={44} color={colors.white} />
        </View>
        <Text style={styles.title}>You're all set!</Text>
        <Text style={styles.subtitle}>Your learning journey starts here. Let's help you prepare confidently for your examinations.</Text>
        <View style={styles.profileCard}>
          <Text style={styles.profileTitle}>Your learning profile</Text>
          <Text style={styles.profileLine}>Examinations   {exams.find((e)=>String(idOf(e))===String(examId))?.name || exams.find((e)=>String(idOf(e))===String(examId))?.code || 'Selected exam'}</Text>
          <Text style={styles.profileLine}>Subjects             {subjects.filter((s)=>selectedSubjects.includes(idOf(s))).map((s)=>s.name).slice(0,3).join(', ') || 'Selected subjects'}</Text>
          <Text style={styles.profileLine}>Study goals      {goal || 'Set your goal'}</Text>
        </View>
        <FigmaButton title="Continue" onPress={() => navigation.replace('Main')} style={{ width: '100%', marginTop: 24 }} />
      </View>
    );
  }

  const selectedExam = exams.find((e) => String(idOf(e)) === String(examId));
  const isJamb = /jamb/i.test(`${selectedExam?.name || ''} ${selectedExam?.code || ''}`);
  const maxSubjects = isJamb ? 4 : 6;

  const stepIndex = step === 'exam' ? 1 : step === 'subjects' ? 2 : 3;
  const stepTotal = 3;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.top}>
        <BrandMark width={180} height={45} style={{ marginBottom: 24 }} />
        <Text style={styles.step}>STEP {stepIndex} OF {stepTotal}</Text>
        <Text style={styles.title}>
          {step === 'exam' ? 'Examination Selection' : step === 'subjects' ? 'Choose your subjects' : 'Learning preferences'}
        </Text>
        <Text style={styles.subtitle}>
          {step === 'exam' && 'Choose the exam you are preparing for.'}
          {step === 'subjects' && (isJamb ? 'Choose exactly 4 subjects for JAMB (English included).' : 'Pick between 4 and 6 subjects you want to study.')}
          {step === 'prefs' && "Let's create a study routine that works for you."}
        </Text>
      </View>

      {message ? <View style={styles.notice}><Text style={styles.noticeText}>{message}</Text></View> : null}

      {step === 'exam' && (
        <>
          <View style={styles.row}>
            {exams.map((exam) => {
              const active = String(examId) === String(idOf(exam));
              const logo = logoForExam(exam);
              return (
                <TouchableOpacity key={idOf(exam)} style={[styles.examCard, active && styles.examCardActive]} onPress={() => chooseExam(idOf(exam))} activeOpacity={0.85}>
                  <View style={[styles.radio, active && styles.radioActive]}>{active ? <View style={styles.radioDot} /> : null}</View>
                  {logo ? <Image source={logo} style={styles.examLogo} resizeMode="contain" /> : null}
                  <Text style={[styles.examText, active && styles.examTextActive]}>{exam.name || exam.code}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {exams.length === 0 ? (
            <TouchableOpacity style={styles.retry} onPress={() => { setMessage(''); setAttempt((v) => v + 1); }}><Text style={styles.retryText}>Retry exams</Text></TouchableOpacity>
          ) : null}
          <FigmaButton title="Continue" onPress={() => examId ? setStep('subjects') : setMessage('Choose an exam to continue.')} style={{ marginTop: 24 }} />
          {route.params?.fromSettings ? (
            <TouchableOpacity style={styles.secondaryLink} onPress={() => navigation.goBack()}><Text style={styles.secondaryText}>Back</Text></TouchableOpacity>
          ) : null}
        </>
      )}

      {step === 'subjects' && (
        <>
          <View style={styles.row}>
            {subjects.map((subject) => {
              const active = selectedSubjects.includes(idOf(subject));
              return (
                <TouchableOpacity key={idOf(subject)} style={[styles.subjectChip, active && styles.subjectChipActive]} onPress={() => toggleSubject(idOf(subject))} activeOpacity={0.85}>
                  <Text style={[styles.subjectText, active && styles.subjectTextActive]}>{subject.name}</Text>
                  {active ? <Ionicons name="checkmark-circle" size={16} color={colors.brand} style={{ marginLeft: 6 }} /> : null}
                </TouchableOpacity>
              );
            })}
          </View>
          {subjects.length === 0 && examId ? (
            <TouchableOpacity style={styles.retry} onPress={() => chooseExam(examId)}><Text style={styles.retryText}>Retry subjects</Text></TouchableOpacity>
          ) : null}
          <Text style={styles.counter}>{selectedSubjects.length} of {maxSubjects} selected</Text>
          <FigmaButton title="Continue" onPress={() => (isJamb ? selectedSubjects.length === 4 : selectedSubjects.length >= 4 && selectedSubjects.length <= 6) ? setStep('prefs') : setMessage(isJamb ? 'Choose exactly 4 subjects for JAMB.' : 'Choose between 4 and 6 subjects.')} style={{ marginTop: 18 }} />
          <TouchableOpacity style={styles.secondaryLink} onPress={() => setStep('exam')}><Text style={styles.secondaryText}>Back</Text></TouchableOpacity>
        </>
      )}

      {step === 'prefs' && (
        <>
          <Text style={styles.label}>Your preparation goal</Text>
          <View style={styles.row}>
            {GOALS.map((g) => {
              const active = goal === g;
              return (
                <TouchableOpacity key={g} style={[styles.subjectChip, active && styles.subjectChipActive]} onPress={() => setGoal(g)}>
                  <Text style={[styles.subjectText, active && styles.subjectTextActive]}>{g}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={styles.label}>How much time can you study daily</Text>
          <View style={styles.row}>
            {TIMES.map((t) => {
              const active = studyTime === t;
              return (
                <TouchableOpacity key={t} style={[styles.examCard, active && styles.examCardActive, { minWidth: '47%' }]} onPress={() => setStudyTime(t)}>
                  <View style={[styles.radio, active && styles.radioActive]}>{active ? <View style={styles.radioDot} /> : null}</View>
                  <Text style={[styles.examText, active && styles.examTextActive]}>{t}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <FigmaButton title="Finish setup" onPress={submit} loading={saving} style={{ marginTop: 24 }} />
          <TouchableOpacity style={styles.secondaryLink} onPress={() => setStep('subjects')} disabled={saving}><Text style={styles.secondaryText}>Back</Text></TouchableOpacity>
        </>
      )}

      <TouchableOpacity style={styles.secondaryLink} onPress={logout} disabled={saving}>
        <Text style={styles.secondaryText}>Use another account</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.surface },
    content: { padding: 24, paddingTop: 48, paddingBottom: 40 },
    centered: { justifyContent: 'center', alignItems: 'center' },
    top: { alignItems: 'center', marginBottom: 8 },
    step: { color: colors.brand, fontSize: 12, fontWeight: '700', letterSpacing: 1.5, marginBottom: 10 },
    title: { color: colors.primaryDark, fontSize: 32, fontWeight: '700', marginBottom: 10, textAlign: 'center' },
    subtitle: { color: colors.textBody, fontSize: 14, lineHeight: 21, marginBottom: 20, textAlign: 'center' },
    notice: { backgroundColor: colors.dangerSoft, borderLeftWidth: 3, borderLeftColor: colors.danger, padding: 12, borderRadius: 8, marginBottom: 16 },
    noticeText: { color: colors.danger, fontSize: 13, lineHeight: 18 },
    label: { color: colors.primaryDark, fontSize: 16, fontWeight: '700', marginTop: 16, marginBottom: 12 },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    examCard: { minWidth: '47%', flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
    examLogo: { width: 44, height: 44, marginRight: 10 },
    examCardActive: { borderColor: colors.brand, backgroundColor: colors.primarySoft },
    radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.line, marginRight: 10, alignItems: 'center', justifyContent: 'center' },
    radioActive: { borderColor: colors.brand },
    radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.brand },
    examText: { color: colors.textBody, fontSize: 14, fontWeight: '600', flexShrink: 1 },
    examTextActive: { color: colors.primaryDark },
    subjectChip: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, marginBottom: 4 },
    subjectChipActive: { borderColor: colors.brand, backgroundColor: colors.primarySoft },
    subjectText: { color: colors.textBody, fontSize: 13, fontWeight: '500' },
    subjectTextActive: { color: colors.primaryDark, fontWeight: '700' },
    counter: { color: colors.muted, fontSize: 12, marginTop: 10 },
    retry: { paddingVertical: 10 },
    retryText: { color: colors.brand, fontWeight: '600' },
    secondaryLink: { marginTop: 18, alignItems: 'center' },
    secondaryText: { color: colors.muted, fontSize: 14 },
    successWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
    successIcon: { width: 88, height: 88, borderRadius: 44, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
    profileCard: { width: '100%', backgroundColor: colors.surfaceAlt, borderRadius: 16, padding: 18, borderWidth: 1, borderColor: colors.line, marginTop: 8 },
    profileTitle: { color: colors.primaryDark, fontSize: 16, fontWeight: '700', marginBottom: 10, textAlign: 'center' },
    profileLine: { color: colors.textBody, fontSize: 13, lineHeight: 22 },
  });
