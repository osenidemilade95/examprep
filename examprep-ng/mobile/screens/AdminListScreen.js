import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator, TouchableOpacity, Alert, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useScreenTheme } from '../theme';
import { adminAPI, unwrapList } from '../services/api';

const planOf = (u) => String(u?.plan_tier || 'free').toLowerCase();
const isActive = (u) => u?.is_active !== false && u?.active !== false;
const statusOf = (u) => u?.teacher_status || u?.approval_status || u?.status || '';

export default function AdminListScreen({ route, navigation }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  const { title, subtitle, type } = route.params || {};
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [resolution, setResolution] = useState('');
  const [qSource, setQSource] = useState('');
  const [rStatus, setRStatus] = useState('open');
  const [tStatus, setTStatus] = useState('');
  const [qStatus, setQStatus] = useState('');
  const [qSearch, setQSearch] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      let res; let key = 'users';
      if (type === 'teachers') { res = await adminAPI.teachers({ limit: 100, ...(tStatus ? { status: tStatus } : {}) }); key = 'users'; }
      else if (type === 'reports') { res = await adminAPI.reports({ status: rStatus, limit: 100 }); key = 'reports'; }
      else if (type === 'activity') { res = await adminAPI.reports({ status: 'resolved', limit: 50 }); key = 'reports'; }
      else if (type === 'payments') { res = await adminAPI.users({ limit: 100 }); key = 'users'; }
      else if (type === 'questions') { res = await adminAPI.questions({ limit: 100, ...(qSource ? { source: qSource } : {}), ...(qStatus ? { status: qStatus } : {}), ...(qSearch.trim() ? { search: qSearch.trim() } : {}) }); key = 'questions'; }
      else if (type === 'students') { res = await adminAPI.users({ role: 'student', limit: 100 }); key = 'users'; }
      else { res = await adminAPI.users({ limit: 100 }); key = 'users'; }
      let list = unwrapList(res, key);
      if (!list.length && key === 'users') list = unwrapList(res, 'teachers');
      setItems(list);
    } catch (e) {
      setError(e?.response?.data?.error?.message || 'Could not load data.');
    } finally { setLoading(false); }
  }, [type]);

  useEffect(() => { load(); }, [load]);

  const act = async (id, fn, doneMsg) => {
    setBusyId(id);
    try { await fn(); if (doneMsg) Alert.alert('Done', doneMsg); await load(); }
    catch (e) { Alert.alert('Could not save', e?.response?.data?.error?.message || 'Please try again.'); }
    finally { setBusyId(null); }
  };

  const confirm = (titleMsg, body, fn, opts = {}) => Alert.alert(titleMsg, body, [
    { text: 'Cancel', style: 'cancel' },
    { text: opts.confirmLabel || 'Confirm', style: opts.destructive ? 'destructive' : 'default', onPress: fn },
  ]);
  const who = (u) => `${u.full_name || u.name || 'this user'}${u.email ? ` (${u.email})` : ''}`;

  const togglePlan = (u) => {
    const next = planOf(u) === 'pro' ? 'free' : 'pro';
    confirm(
      'Change plan',
      `Change ${who(u)} from ${planOf(u).toUpperCase()} to ${next.toUpperCase()}? ${next === 'pro' ? 'They get unlimited access straight away.' : 'They return to the free plan limits straight away.'}`,
      () => act(u._id, () => adminAPI.updateUser(u._id, { plan_tier: next }), `Plan set to ${next}.`),
      { confirmLabel: next === 'pro' ? 'Make Pro' : 'Make Free', destructive: next === 'free' },
    );
  };

  const toggleActive = (u) => {
    const next = !isActive(u);
    confirm(next ? 'Activate account' : 'Deactivate account',
      next
        ? `${who(u)} will be able to log in again.`
        : `${who(u)} will be logged out everywhere straight away and see an "account no longer available" screen. This does not delete their data.`,
      () => act(u._id, () => adminAPI.updateUser(u._id, { is_active: next }), next ? 'Account activated.' : 'Account deactivated.'),
      { confirmLabel: next ? 'Activate' : 'Deactivate', destructive: !next });
  };

  const decideTeacher = (u, decision) => confirm(
    decision === 'approved' ? 'Approve teacher' : 'Reject teacher',
    `${decision === 'approved' ? 'Approve' : 'Reject'} ${who(u)}? ${decision === 'approved' ? 'Teacher tools unlock straight away.' : 'Teacher tools stay locked and their account is marked discontinued.'} They will be emailed.`,
    () => act(u._id, () => adminAPI.approveTeacher(u._id, decision), `Teacher ${decision}.`),
    { confirmLabel: decision === 'approved' ? 'Approve' : 'Reject', destructive: decision !== 'approved' });

  const closeReport = (r, action) => confirm(
    action === 'resolve' ? 'Resolve report' : 'Reject report',
    'The resolution note is emailed to the student who reported it. Make sure the note explains the outcome clearly.',
    () => act(r._id, () => adminAPI.resolveReport(r._id, action, resolution.trim() || 'Reviewed by an admin.'), 'Report closed.'),
    { confirmLabel: action === 'resolve' ? 'Resolve' : 'Reject', destructive: action === 'reject' });

  const siblingsOf = (r) => {
    const qid = String(r.question?._id || r.question_id || '');
    if (!qid) return [r];
    return items.filter((x) => String(x.question?._id || x.question_id || '') === qid && (x.status || 'open') === 'open');
  };

  const closeAllReports = (r) => {
    const group = siblingsOf(r);
    confirm(
      'Resolve all reports for this question',
      `${group.length} students reported this question. Fix it first if needed, then close every report with the same note.`,
      () => act(r._id, async () => {
        for (const sib of group) {
          await adminAPI.resolveReport(sib._id, 'resolve', resolution.trim() || 'Reviewed by an admin.');
        }
      }, 'All reports closed.'),
    );
  };

  const setQuestionStatus = (q, status) => confirm(
    'Change question status', `Move this question to ${status}? Publishing needs an explanation and a topic.`,
    () => act(q._id, () => adminAPI.questionStatus(q._id, status), `Question is now ${status}.`));

  const invite = () => {
    const email = inviteEmail.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return Alert.alert('Admin invite', 'Enter a valid email address.');
    act('invite', () => adminAPI.inviteAdmin(email), `Invite sent to ${email}. They will receive an email with a sign-up link (valid 48 hours) — they can open it on the web, or paste the token in the app under Log in > Accept invite.`)
      .then(() => setInviteEmail(''));
  };

  const Btn = ({ label, onPress, disabled, danger }) => (
    <TouchableOpacity disabled={disabled} onPress={onPress} style={[styles.btn, danger && styles.btnDanger]}>
      <Text style={[styles.btnText, danger && styles.btnDangerText]}>{label}</Text>
    </TouchableOpacity>
  );

  const proCount = items.filter((u) => planOf(u) === 'pro').length;

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }}>
      <Text style={styles.eyebrow}>ADMIN</Text>
      <Text style={styles.title}>{title || 'Management'}</Text>
      <Text style={styles.subtext}>{subtitle || 'Manage records.'}</Text>

      {type === 'teachers' ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Invite an admin</Text>
          <Text style={styles.cardMeta}>Sends a sign-up link that lasts 48 hours.</Text>
          <TextInput style={styles.input} value={inviteEmail} onChangeText={setInviteEmail} placeholder="Email address" placeholderTextColor={colors.muted} keyboardType="email-address" autoCapitalize="none" />
          <Btn label={busyId === 'invite' ? 'Sending…' : 'Send invite'} disabled={busyId === 'invite'} onPress={invite} />
          <Text style={[styles.cardMeta, { marginTop: 14 }]}>Review applications</Text>
          <View style={styles.btnRow}>
            {[['', 'All'], ['pending', 'Pending review'], ['approved', 'Approved'], ['rejected', 'Rejected']].map(([v, label]) => (
              <TouchableOpacity key={v} style={[styles.chip, tStatus === v && styles.chipActive]} onPress={() => setTStatus(v)}>
                <Text style={[styles.chipText, tStatus === v && styles.chipTextActive]}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      ) : null}

      {type === 'reports' ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Resolution note</Text>
          <Text style={styles.cardMeta}>Emailed to the student when you close a report. Fix the question first if the student is right — closing the last open report sends a flagged question back to published, unless you moved it to draft.</Text>
          <TextInput style={styles.input} value={resolution} onChangeText={setResolution} placeholder="e.g. The answer key said C. It is now B." placeholderTextColor={colors.muted} multiline />
          <View style={styles.btnRow}>
            {[['open', 'Open'], ['resolved', 'Resolved'], ['rejected', 'Rejected']].map(([v, label]) => (
              <TouchableOpacity key={v} style={[styles.chip, rStatus === v && styles.chipActive]} onPress={() => setRStatus(v)}>
                <Text style={[styles.chipText, rStatus === v && styles.chipTextActive]}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      ) : null}

      {type === 'payments' && !loading ? (
        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}><Text style={styles.summaryValue}>{proCount}</Text><Text style={styles.summaryLabel}>Pro users</Text></View>
          <View style={styles.summaryCard}><Text style={styles.summaryValue}>{items.length - proCount}</Text><Text style={styles.summaryLabel}>Free users</Text></View>
          <View style={styles.summaryCard}><Text style={styles.summaryValue}>{items.length}</Text><Text style={styles.summaryLabel}>Total accounts</Text></View>
        </View>
      ) : null}

      {type === 'questions' ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Filter questions</Text>
          <Text style={styles.cardMeta}>By source — who added them</Text>
          <View style={styles.btnRow}>
            {[['', 'All sources'], ['manual', 'Manual'], ['csv', 'CSV import'], ['ai', 'AI bank']].map(([v, label]) => (
              <TouchableOpacity key={label} style={[styles.chip, qSource === v && styles.chipActive]} onPress={() => setQSource(v)}>
                <Text style={[styles.chipText, qSource === v && styles.chipTextActive]}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.cardMeta}>By status</Text>
          <View style={styles.btnRow}>
            {[['', 'All'], ['draft', 'Draft'], ['reviewed', 'Reviewed'], ['published', 'Published'], ['flagged', 'Flagged']].map(([v, label]) => (
              <TouchableOpacity key={label} style={[styles.chip, qStatus === v && styles.chipActive]} onPress={() => setQStatus(v)}>
                <Text style={[styles.chipText, qStatus === v && styles.chipTextActive]}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput style={styles.input} value={qSearch} onChangeText={setQSearch} placeholder="Search question text" placeholderTextColor={colors.muted} autoCapitalize="none" />
          <Btn label="Search" onPress={load} />
        </View>
      ) : null}

      <View style={styles.topRow}>
        <TouchableOpacity style={styles.refresh} onPress={load}><Text style={styles.refreshText}>Refresh</Text></TouchableOpacity>
        {type === 'questions' ? (
          <TouchableOpacity style={styles.newBtn} onPress={() => navigation?.navigate('AdminQuestion', {})}><Text style={styles.newBtnText}>+ New question</Text></TouchableOpacity>
        ) : null}
      </View>

      {loading ? <ActivityIndicator color={colors.brand} style={{ marginTop: 30 }} /> : error ? (
        <View style={styles.empty}><Ionicons name="alert-circle-outline" size={28} color={colors.amber} /><Text style={styles.emptyText}>{error}</Text></View>
      ) : items.length === 0 ? (
        <View style={styles.empty}><Ionicons name="folder-open-outline" size={34} color={colors.primaryMid} /><Text style={styles.emptyTitle}>Nothing here yet</Text><Text style={styles.emptyText}>Records will appear here when available.</Text></View>
      ) : items.map((item, i) => {
        const busy = busyId === item._id;
        const name = item.full_name || item.name || item.question?.stem_text || item.title || item.email || 'Record';
        const Card = type === 'questions' ? TouchableOpacity : View;
        return (
          <Card key={item._id || i} style={styles.card} {...(type === 'questions' ? { activeOpacity: 0.85, onPress: () => navigation?.navigate('AdminQuestion', { question: item }) } : {})}>
            <Text style={styles.cardTitle} numberOfLines={2}>{name}</Text>
            <Text style={styles.cardMeta}>
              {[item.email, item.subject?.name || item.question?.subject?.name, statusOf(item) || item.status, type !== 'questions' && type !== 'reports' && type !== 'activity' ? `${planOf(item).toUpperCase()} · ${isActive(item) ? 'Active' : 'Off'}` : '']
                .filter(Boolean).join('  ·  ')}
            </Text>
            {type === 'questions' ? (
              <Text style={styles.cardMeta}>
                {[
                  item.source ? `Source: ${String(item.source).toUpperCase()}` : null,
                  item.exam?.name || item.exam_name,
                  item.topic?.name || item.topic_name,
                  item.year ? String(item.year) : null,
                  item.created_by?.full_name || item.created_by?.email || item.author_name,
                  item.version != null ? `v${item.version}` : (item.version_number != null ? `v${item.version_number}` : null),
                ].filter(Boolean).join('  ·  ')}
              </Text>
            ) : null}
            {type === 'reports' || type === 'activity' ? (
              <>
                <Text style={styles.cardMeta} numberOfLines={3}>{item.reason || item.question?.stem_text || ''}</Text>
                {(() => {
                  const rName = item.reporter?.full_name || item.reporter?.name || item.reported_by?.full_name || item.reported_by?.name || item.student?.full_name || item.user?.full_name || item.full_name;
                  const rEmail = item.reporter?.email || item.reporter_email || item.reported_by?.email || item.reported_by_email || item.student_email || item.student?.email || item.user?.email || item.email;
                  if (!rName && !rEmail) return null;
                  return <Text style={styles.cardMeta}>Reported by {rName || 'Student'}{rEmail ? ` · ${rEmail}` : ''}</Text>;
                })()}
                <Text style={styles.cardMeta}>
                  {[item.question?.correct_option ? `Correct: ${item.question.correct_option}` : null, item.resolution ? `Resolution: ${item.resolution}` : null].filter(Boolean).join('  ·  ')}
                </Text>
                {item.question?.explanation_text ? <Text style={styles.cardMeta} numberOfLines={2}>Explanation: {item.question.explanation_text}</Text> : null}
              </>
            ) : null}
            <View style={styles.btnRow}>
              {type === 'teachers' && statusOf(item) !== 'approved' ? <Btn label={busy ? '…' : 'Approve'} disabled={busy} onPress={() => decideTeacher(item, 'approved')} /> : null}
              {type === 'teachers' && statusOf(item) !== 'rejected' ? <Btn label={busy ? '…' : 'Reject'} disabled={busy} danger onPress={() => decideTeacher(item, 'rejected')} /> : null}
              {type === 'reports' && (item.status || rStatus) === 'open' ? <>
                {item.question?._id ? <Btn label="Fix question" disabled={busy} onPress={() => navigation?.navigate('AdminQuestion', { question: item.question })} /> : null}
                <Btn label={busy ? '…' : 'Resolve'} disabled={busy} onPress={() => closeReport(item, 'resolve')} />
                <Btn label={busy ? '…' : 'Reject'} disabled={busy} danger onPress={() => closeReport(item, 'reject')} />
                {siblingsOf(item).length > 1 ? <Btn label={busy ? '…' : `Resolve all (${siblingsOf(item).length})`} disabled={busy} onPress={() => closeAllReports(item)} /> : null}
              </> : null}
              {type === 'questions' && (item.status === 'draft' || item.status === 'flagged') ? <Btn label={busy ? '…' : 'Mark reviewed'} disabled={busy} onPress={() => setQuestionStatus(item, 'reviewed')} /> : null}
              {type === 'questions' && item.status === 'reviewed' ? <>
                <Btn label={busy ? '…' : 'Publish'} disabled={busy} onPress={() => setQuestionStatus(item, 'published')} />
                <Btn label={busy ? '…' : 'Back to draft'} disabled={busy} onPress={() => setQuestionStatus(item, 'draft')} />
              </> : null}
              {type === 'questions' && item.status === 'published' ? <Btn label={busy ? '…' : 'Unpublish'} disabled={busy} onPress={() => setQuestionStatus(item, 'draft')} /> : null}
              {type === 'questions' && item.status === 'flagged' ? <Btn label={busy ? '…' : 'Publish'} disabled={busy} onPress={() => setQuestionStatus(item, 'published')} /> : null}
              {['students', 'teachers', 'payments'].includes(type) ? <>
                <Btn label={busy ? '…' : planOf(item) === 'pro' ? 'Make free' : 'Make Pro'} disabled={busy} onPress={() => togglePlan(item)} />
                <Btn label={busy ? '…' : isActive(item) ? 'Deactivate' : 'Activate'} disabled={busy} danger={isActive(item)} onPress={() => toggleActive(item)} />
              </> : null}
            </View>
            {type === 'questions' ? <Text style={styles.editHint}>Tap card to edit</Text> : null}
          </Card>
        );
      })}
    </ScrollView>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface, padding: 16 },
  eyebrow: { color: colors.brand, fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: 6, marginTop: 8 },
  title: { fontSize: 30, fontWeight: '700', color: colors.primaryDark, marginBottom: 4 },
  subtext: { color: colors.muted, fontSize: 13, lineHeight: 20, marginBottom: 16 },
  refresh: { alignSelf: 'flex-start' },
  refreshText: { color: colors.brand, fontSize: 14, fontWeight: '700' },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  newBtn: { backgroundColor: colors.brand, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9 },
  newBtnText: { color: colors.white, fontSize: 13, fontWeight: '700' },
  editHint: { color: colors.brand, fontSize: 11, fontWeight: '600', marginTop: 8 },
  summaryRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  summaryCard: { flex: 1, backgroundColor: colors.surfaceAlt, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: colors.line },
  summaryValue: { fontSize: 22, fontWeight: '700', color: colors.primaryDark },
  summaryLabel: { color: colors.muted, fontSize: 11, marginTop: 3 },
  empty: { backgroundColor: colors.surfaceAlt, borderRadius: 16, padding: 24, alignItems: 'center', borderWidth: 1, borderColor: colors.line, gap: 8 },
  emptyTitle: { color: colors.primaryDark, fontSize: 17, fontWeight: '700' },
  emptyText: { color: colors.muted, textAlign: 'center', lineHeight: 20 },
  card: { backgroundColor: colors.surface, borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: colors.line },
  cardTitle: { color: colors.primaryDark, fontSize: 14, fontWeight: '700' },
  cardMeta: { color: colors.muted, fontSize: 12, marginTop: 4, lineHeight: 17 },
  input: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: colors.primaryDark, fontSize: 14, marginTop: 10, marginBottom: 10 },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  chipActive: { backgroundColor: colors.primarySoft, borderColor: colors.brand },
  chipText: { color: colors.textBody, fontSize: 12, fontWeight: '600' },
  chipTextActive: { color: colors.primaryDark, fontWeight: '700' },
  btn: { borderWidth: 1, borderColor: colors.brand, backgroundColor: colors.primarySoft, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  btnDanger: { borderColor: colors.danger, backgroundColor: colors.dangerSoft },
  btnText: { color: colors.primaryDark, fontSize: 12, fontWeight: '700' },
  btnDangerText: { color: colors.danger },
});
