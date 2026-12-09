import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useScreenTheme } from '../theme';
import BrandMark from '../components/BrandMark';

const SECTIONS = [
  {
    title: 'Who this covers',
    body: 'ExamPrep NG is for SS1 to SS3 students and UTME candidates, many of whom are under 18. This page explains what we collect about you, why, who sees it and how we protect it. It follows the Nigeria Data Protection Act (NDPA) 2023, which treats anyone under 18 as a child.',
  },
  {
    title: 'What we collect',
    points: [
      'Account: full name, email address, optional phone number, role (student or teacher), and whether your email is verified. Your password is stored hashed (scrambled), never as plain text.',
      'Profile: your exams, your subjects, and your study preferences (goal and daily study time, kept on your device).',
      'Study data: practice and mock sessions, answers, scores, time taken, topic mastery and bookmarks.',
      'Settings: whether Focus Mode is on, plus the people and apps you allow to reach you in Focus Mode.',
      'Class data: the classes you join and your assignment results.',
      'Reports: the written reason you send when you report a question.',
      'Emails: verification and reset codes, assignment notices and report outcomes sent to you.',
      'Payments: after launch, when you subscribe. Until then, plans are changed by an admin.',
      'We do not ask for your home address, photos, location or government ID numbers.',
    ],
  },
  {
    title: 'Why we collect it',
    points: [
      'To mark your practice and mocks, and to recommend weak topics.',
      'To show teachers the results they are entitled to see.',
      'To fix wrong questions and improve the question bank.',
      'To send you the emails you need to use the app.',
    ],
  },
  {
    title: 'Who sees your data',
    points: [
      'You see your own records.',
      'Approved teachers see results for their classes only.',
      'Admins manage accounts and access operational reports.',
    ],
  },
  {
    title: 'Services that help us run the app',
    points: [
      'Email provider (Gmail): sends verification, reset and notice emails.',
      'Database and hosting (MongoDB and the live API host): stores and serves the data the app needs.',
      'AI service (Groq, backend only): receives question text only — never student data — to help admins draft explanations.',
    ],
  },
  {
    title: 'Your rights and questions',
    body: 'You can ask us to see, correct or delete your personal data. Contact ExamPrep NG support through your school or the admin who manages your account, and we will help. Parent summaries are a planned feature.',
  },
];

export default function PrivacyPolicyScreen() {
  const { styles } = useScreenTheme(makeStyles);
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.top}>
        <BrandMark width={180} height={45} style={{ marginBottom: 20 }} />
        <Text style={styles.title}>Privacy Policy</Text>
        <Text style={styles.subtitle}>How ExamPrep NG handles your data, in plain language.</Text>
      </View>
      {SECTIONS.map((s) => (
        <View key={s.title} style={styles.card}>
          <Text style={styles.cardTitle}>{s.title}</Text>
          {s.body ? <Text style={styles.body}>{s.body}</Text> : null}
          {(s.points || []).map((pt) => (
            <View key={pt} style={styles.pointRow}>
              <Text style={styles.bullet}>•</Text>
              <Text style={styles.point}>{pt}</Text>
            </View>
          ))}
        </View>
      ))}
      <Text style={styles.footer}>ExamPrep NG · Last updated December 2026</Text>
    </ScrollView>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 20, paddingBottom: 40 },
  top: { alignItems: 'center', marginBottom: 8 },
  title: { fontSize: 32, lineHeight: 40, fontWeight: '700', color: colors.primaryDark, textAlign: 'center' },
  subtitle: { fontSize: 14, lineHeight: 21, color: colors.textBody, textAlign: 'center', marginTop: 8, paddingHorizontal: 12 },
  card: { backgroundColor: colors.surfaceAlt, borderRadius: 16, padding: 18, borderWidth: 1, borderColor: colors.line, marginTop: 14 },
  cardTitle: { color: colors.primaryDark, fontSize: 17, fontWeight: '700', marginBottom: 8 },
  body: { color: colors.textBody, fontSize: 14, lineHeight: 22 },
  pointRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
  bullet: { color: colors.brand, fontSize: 14, lineHeight: 22, fontWeight: '700' },
  point: { flex: 1, color: colors.textBody, fontSize: 14, lineHeight: 22 },
  footer: { color: colors.faint, fontSize: 12, textAlign: 'center', marginTop: 22 },
});
