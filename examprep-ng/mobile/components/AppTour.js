import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useScreenTheme } from '../theme';
import { useReducedMotion } from '../motion';

// Spotlight registry: screens register element measurements by tour anchor id.
const anchors = new Map();
export const registerTourAnchor = (id, layout) => { anchors.set(id, layout); };
export const getTourAnchor = (id) => anchors.get(id) || null;

const STEPS = {
  student: [
    {
      anchor: 'dash-avatar',
      screen: 'Dashboard',
      title: 'Your profile',
      body: 'Your photo lives here. Tap it anytime to open Settings — where you can change your exam and subjects.',
    },
    {
      anchor: 'dash-hero',
      screen: 'Dashboard',
      title: 'Start practicing',
      body: 'One tap opens Study mode with instant feedback. Your registered exam and subjects are already selected.',
    },
    {
      anchor: 'dash-today',
      screen: 'Dashboard',
      title: "Today's limits",
      body: 'See exactly how many practice questions and mocks you have left today, per subject. They reset at midnight.',
    },
    {
      anchor: 'tab-study',
      screen: 'Mock & Study tab',
      title: 'Mocks & Study',
      body: 'Practice untimed here, or switch to Exam mode for a timed CBT mock. Leave mid-test and resume right where you stopped.',
    },
    {
      anchor: 'settings-tour',
      screen: 'Settings',
      title: 'Replay anytime',
      body: 'Open Settings → Replay app tour whenever you need a refresher. Focus Mode controls also live in Settings.',
    },
  ],
  teacher: [
    {
      anchor: 'teacher-classes',
      screen: 'Teacher home',
      title: 'Your classes',
      body: 'Create a class and share its 6-character join code. Students enrol themselves with that code.',
    },
    {
      anchor: 'teacher-assign',
      screen: 'Teacher home',
      title: 'Set assignments',
      body: 'Choose exam, subject, topic, question count and deadline. Practice is untimed; CBT mocks run at exam pace.',
    },
    {
      anchor: 'teacher-results',
      screen: 'Teacher home',
      title: 'Real results',
      body: 'Completion, scores, weak topics and top performer per assignment — with CSV export for your records.',
    },
  ],
  admin: [
    {
      anchor: 'admin-home',
      screen: 'Admin home',
      title: 'Admin controls',
      body: 'Users, teachers, reports, the question bank, payments and analytics — every sensitive action asks for confirmation first.',
    },
    {
      anchor: 'admin-questions',
      screen: 'Admin home',
      title: 'Question bank',
      body: 'Add questions manually or by CSV, draft explanations with AI, then review and publish Draft → Reviewed → Published.',
    },
  ],
};

export default function AppTour({ visible, role, onDone }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  const reduced = useReducedMotion();
  const { width } = useWindowDimensions();
  const steps = STEPS[role] || STEPS.student;
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState(null);
  const fade = useRef(new Animated.Value(1)).current;

  const measure = useCallback((i) => {
    const step = steps[i];
    setRect(step ? getTourAnchor(step.anchor) : null);
  }, [steps]);

  useEffect(() => {
    if (!visible) return undefined;
    setIndex(0);
    measure(0);
    return undefined;
  }, [visible, measure]);

  const goTo = useCallback((next) => {
    if (reduced) { setIndex(next); measure(next); return; }
    Animated.timing(fade, { toValue: 0, duration: 120, useNativeDriver: true }).start(() => {
      setIndex(next);
      measure(next);
      Animated.timing(fade, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    });
  }, [fade, measure, reduced]);

  if (!visible) return null;
  const step = steps[index];
  const isLast = index === steps.length - 1;
  const pad = 10;
  const top = rect ? Math.max(8, rect.y - pad) : null;
  const left = rect ? Math.max(8, rect.x - pad) : 24;
  const holeW = rect ? rect.width + pad * 2 : width - 48;
  const holeH = rect ? rect.height + pad * 2 : 120;
  const tooltipBelow = !rect || top < 320;

  return (
    <View style={styles.root} pointerEvents="box-none">
      {/* dim layers around the spotlight hole */}
      <View style={[styles.dim, { top: 0, left: 0, right: 0, height: top ?? 0 }]} />
      <View style={[styles.dim, { top: (top ?? 0) + holeH, left: 0, right: 0, bottom: 0 }]} />
      <View style={[styles.dim, { top: top ?? 0, left: 0, width: left, height: holeH }]} />
      <View style={[styles.dim, { top: top ?? 0, right: 0, width: Math.max(0, width - left - holeW), height: holeH }]} />
      {rect ? <View style={[styles.ring, { top, left, width: holeW, height: holeH }]} pointerEvents="none" /> : null}

      <Animated.View
        style={[
          styles.card,
          reduced ? null : { opacity: fade },
          tooltipBelow
            ? { top: (top ?? 0) + holeH + 16 }
            : { bottom: 96 },
        ]}
      >
        <Text style={styles.kicker}>{step.screen} · {index + 1} of {steps.length}</Text>
        <Text style={styles.title}>{step.title}</Text>
        <Text style={styles.body}>{step.body}</Text>
        <View style={styles.dots}>
          {steps.map((_, i) => (<View key={i} style={[styles.dot, i === index && styles.dotActive]} />))}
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
  );
}

const makeStyles = (colors) => StyleSheet.create({
  root: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 999 },
  dim: { position: 'absolute', backgroundColor: 'rgba(3,29,87,0.62)' },
  ring: { position: 'absolute', borderWidth: 2.5, borderColor: colors.brand, borderRadius: 16 },
  card: {
    position: 'absolute', left: 20, right: 20,
    backgroundColor: colors.surface, borderRadius: 20, padding: 22,
    borderWidth: 1, borderColor: colors.line,
    shadowColor: '#031D57', shadowOpacity: 0.25, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 10,
  },
  kicker: { color: colors.brand, fontSize: 12, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase' },
  title: { color: colors.primaryDark, fontSize: 22, lineHeight: 28, fontWeight: '700', marginTop: 6 },
  body: { color: colors.textBody, fontSize: 15, lineHeight: 22, marginTop: 8 },
  dots: { flexDirection: 'row', gap: 7, marginTop: 18 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.line },
  dotActive: { backgroundColor: colors.brand, width: 22 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 18 },
  skipBtn: { paddingVertical: 10, paddingHorizontal: 4 },
  skipText: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  navBtns: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: { borderWidth: 1, borderColor: colors.line, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 11 },
  backText: { color: colors.textBody, fontSize: 14, fontWeight: '600' },
  nextBtn: { backgroundColor: colors.brand, borderRadius: 12, paddingHorizontal: 20, paddingVertical: 11 },
  nextText: { color: colors.white, fontSize: 14, fontWeight: '700' },
});
