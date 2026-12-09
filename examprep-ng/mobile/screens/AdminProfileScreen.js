import React, { useContext, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Alert, TextInput, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useScreenTheme } from '../theme';
import { AuthContext } from '../App';
import { adminAPI } from '../services/api';
import FigmaButton from '../components/FigmaButton';

export default function AdminProfileScreen() {
  const { colors, styles } = useScreenTheme(makeStyles);
  const { user } = useContext(AuthContext);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);

  const invite = async () => {
    const value = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) return Alert.alert('Admin invite', 'Enter a valid email address.');
    setBusy(true);
    try {
      await adminAPI.inviteAdmin(value);
      Alert.alert('Invite sent', `An email with a sign-up link (valid 48 hours) is on its way to ${value}. They can open it on the web, or paste the token in the app under Log in > Accept invite.`);
      setEmail('');
    } catch (e) {
      Alert.alert('Could not invite', e?.response?.data?.error?.message || 'Please try again.');
    } finally { setBusy(false); }
  };

  const Row = ({ label, value }) => (
    <View style={styles.row}><Text style={styles.rowLabel}>{label}</Text><Text style={styles.rowValue}>{value || '—'}</Text></View>
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }}>
      <Text style={styles.eyebrow}>ADMIN</Text>
      <Text style={styles.title}>Admin Profile</Text>
      <Text style={styles.subtext}>Your admin account details.</Text>

      <View style={styles.card}>
        <View style={styles.avatar}><Ionicons name="person" size={22} color={colors.brand} /></View>
        <Row label="Name" value={user?.full_name || user?.name} />
        <Row label="Email" value={user?.email} />
        <Row label="Role" value={user?.role} />
        <Row label="Plan" value={user?.plan_tier || 'free'} />
        <Row label="Status" value={user?.is_active === false ? 'Off' : 'Active'} />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Invite an admin</Text>
        <Text style={styles.cardMeta}>Sends a sign-up link that lasts 48 hours. Inviting the same email again replaces the old link.</Text>
        <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder="Email address" placeholderTextColor={colors.muted} keyboardType="email-address" autoCapitalize="none" />
        <FigmaButton title={busy ? 'Sending…' : 'Send invite'} onPress={invite} loading={busy} />
      </View>

      <Text style={styles.hint}>Admins manage users, questions, reports and teacher approvals. Plan changes (Free/Pro) are made from Manage Students and Teachers.</Text>
    </ScrollView>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface, padding: 16 },
  eyebrow: { color: colors.brand, fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: 6, marginTop: 8 },
  title: { fontSize: 30, fontWeight: '700', color: colors.primaryDark, marginBottom: 4 },
  subtext: { color: colors.muted, fontSize: 13, lineHeight: 20, marginBottom: 16 },
  card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: colors.line },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 9, borderTopWidth: 1, borderTopColor: colors.line },
  rowLabel: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  rowValue: { color: colors.primaryDark, fontSize: 13, fontWeight: '700', flex: 1, textAlign: 'right' },
  cardTitle: { color: colors.primaryDark, fontSize: 16, fontWeight: '700', marginBottom: 4 },
  cardMeta: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  input: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, color: colors.primaryDark, fontSize: 14, marginVertical: 12 },
  hint: { color: colors.muted, fontSize: 12, lineHeight: 18 },
});
