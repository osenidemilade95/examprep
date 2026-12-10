import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useScreenTheme } from '../theme';
import { useReducedMotion } from '../motion';

export const TOUR_STEPS = {
  student: [
    {
      icon: 'home-outline',
      title: 'Welcome home',
      body: 'Your dashboard shows your streak, today’s remaining practice and mocks, your exam countdown, and quick shortcuts. Everything important lives here.',
    },
    {
      icon: 'stopwatch-outline',
      title: 'Mock & Study',
      body: 'Practice instantly with feedback, or take a timed CBT mock just like exam day. You can pause, come back later, and resume exactly where you stopped.',
    },
    {
      icon: 'analytics-outline',
      title: 'Progress & Weak Topics',
      body: 'See your subject mastery, weakest topics, and your next practice step. Weak topics move to the front so you fix what costs marks.',
    },
    {
      icon: 'flag-outline',
      title: 'Flag & report questions',
      body: 'Flag a question during a mock, and in Review you’ll see the correct answer, an explanation, and a Report button if an answer looks wrong.',
    },
    {
      icon: 'eye-outline',
      title: 'Focus Mode',
      body: 'Turn on Focus Mode in Settings to hide distractions, let only your chosen people and apps through, and keep screenshots blocked during mocks.',
    },
  ],
  teacher: [
    {
      icon: 'school-outline',
      title: 'Your classes',
      body: 'Create a class and share its 6-character join code. Students enrol themselves — no manual adding needed.',
    },
    {
      icon: 'add-circle-outline',
      title: 'Set assignments',
      body: 'Pick the class, exam, subject, topic, question count and deadline. Practice is untimed; CBT mocks are timed at exam pace, and every student gets the same set.',
    },
    {
      icon: 'bar-chart-outline',
      title: 'Results that work',
      body: 'Track completion and scores per assignment, see class weak topics and the top performer, and download results as CSV.',
    },
  ],
  admin: [
    {
      icon: 'grid-outline',
      title: 'Admin home',
      body: 'Everything starts here: users, teachers, reports, the question bank, payments and analytics — all in plain cards.',
    },
    {
      icon: 'library-outline',
      title: 'Question bank',
      body: 'Add questions, import them by CSV, draft explanations with AI, and move them Draft → Reviewed → Published after a second pair of eyes.',
    },
    {
      icon: 'flag-outline',
      title: 'Reports & users',
      body: 'Fix questions students flag, resolve reports with a note they receive by email, and manage plans and approvals from the same screens.',
    },
  ],
};

const roleSteps = (role) => TOUR_STEPS[role] || TOUR_STEPS.student;

/**
 * First-run coach marks: swipeable highlight pages (dots, Next/Back/Skip).
 * Rendered by the app shell; `visible` + `onDone` controlled by the parent.
 */
export default function AppTour({ visible, role, onDone }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  const reduced = useReducedMotion();
  const steps = roleSteps(role);
  const [index, setIndex] = useState(0);
  const fade = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (visible) setIndex(0);
  }, [visible]);

  const goTo = useCallback((next) => {
    if (reduced) { setIndex(next); return; }
    Animated.timing(fade, { toValue: 0, duration: 120, useNativeDriver: true }).start(() => {
      setIndex(next);
      Animated.timing(fade, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    });
  }, [fade, reduced]);

  if (!visible) return null;
  const step = steps[index];
  const isLast = index === steps.length - 1;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onDone}>
      <View style={styles.backdrop}>
        <Animated.View style={[styles.card, reduced ? null : { opacity: fade }]}>
          <View style={styles.iconWrap}><Ionicons name={step.icon} size={30} color={colors.brand} /></View>
          <Text style={styles.title}>{step.title}</Text>
          <Text style={styles.body}>{step.body}</Text>

          <View style={styles.dots}>
            {steps.map((_, i) => (
              <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
            ))}
          </View>

          <View style={styles.actions}>
            <TouchableOpacity onPress={onDone} style={styles.skipBtn} accessibilityLabel="Skip tour">
              <Text style={styles.skipText}>Skip tour</Text>
            </TouchableOpacity>
            <View style={styles.navBtns}>
              {index > 0 ? (
                <TouchableOpacity onPress={() => goTo(index - 1)} style={styles.backBtn} accessibilityLabel="Previous tour step">
                  <Text style={styles.backText}>Back</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                onPress={() => (isLast ? onDone() : goTo(index + 1))}
                style={styles.nextBtn}
                accessibilityLabel={isLast ? 'Finish tour' : 'Next tour step'}
              >
                <Text style={styles.nextText}>{isLast ? "Let's go" : 'Next'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(3,29,87,0.55)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  card: { width: '100%', maxWidth: 420, backgroundColor: colors.surface, borderRadius: 24, padding: 26, alignItems: 'center', borderWidth: 1, borderColor: colors.line },
  iconWrap: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  title: { color: colors.primaryDark, fontSize: 24, lineHeight: 30, fontWeight: '700', textAlign: 'center' },
  body: { color: colors.textBody, fontSize: 15, lineHeight: 23, textAlign: 'center', marginTop: 12 },
  dots: { flexDirection: 'row', gap: 7, marginTop: 22 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.line },
  dotActive: { backgroundColor: colors.brand, width: 22 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%', marginTop: 22 },
  skipBtn: { paddingVertical: 10, paddingHorizontal: 4 },
  skipText: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  navBtns: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: { borderWidth: 1, borderColor: colors.line, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 11 },
  backText: { color: colors.textBody, fontSize: 14, fontWeight: '600' },
  nextBtn: { backgroundColor: colors.brand, borderRadius: 12, paddingHorizontal: 20, paddingVertical: 11 },
  nextText: { color: colors.white, fontSize: 14, fontWeight: '700' },
});
