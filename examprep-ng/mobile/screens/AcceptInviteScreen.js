import React, { useContext, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { useScreenTheme } from '../theme';
import { AuthContext } from '../App';
import BrandMark from '../components/BrandMark';
import FigmaButton from '../components/FigmaButton';
import FigmaInput from '../components/FigmaInput';
import { authAPI } from '../services/api';

export default function AcceptInviteScreen({ route, navigation }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  const { login } = useContext(AuthContext);
  const [token, setToken] = useState(route.params?.token || '');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    setError('');
    if (!token.trim()) { setError('Paste the invite token from your email link.'); return; }
    if (!fullName.trim()) { setError('Enter your full name.'); return; }
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return; }
    setLoading(true);
    try {
      const res = await authAPI.acceptAdminInvite(token.trim(), fullName.trim(), password);
      const data = res?.data?.data || {};
      if (data.token && data.user) {
        await login(data.token, data.user);
      } else {
        navigation.navigate('Login', { notice: 'Admin account created. Please log in.' });
      }
    } catch (e) {
      setError(e?.response?.data?.error?.message || 'This invite link is wrong, expired or already used.');
    } finally { setLoading(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.surface }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.top}>
          <BrandMark width={180} height={45} style={{ marginBottom: 24 }} />
          <Text style={styles.title}>Accept admin invite</Text>
          <Text style={styles.subtitle}>You were invited to become an ExamPrep NG admin. Set your name and password to finish.</Text>
        </View>
        {error ? (
          <View style={styles.notice}><Text style={styles.noticeText}>{error}</Text></View>
        ) : null}
        <FigmaInput label="Invite token" value={token} onChangeText={setToken} placeholder="Paste the token from your email link" autoCapitalize="none" multiline />
        <FigmaInput label="Full name" value={fullName} onChangeText={setFullName} placeholder="Your full name" autoCapitalize="words" />
        <FigmaInput label="Password" value={password} onChangeText={setPassword} placeholder="At least 8 characters" secureTextEntry />
        <FigmaButton title="Create admin account" onPress={submit} loading={loading} style={{ marginTop: 8 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: colors.surface, paddingHorizontal: 24, paddingTop: 56, paddingBottom: 32 },
  top: { alignItems: 'center', marginBottom: 20 },
  title: { fontSize: 32, lineHeight: 40, fontWeight: '700', color: colors.primaryDark, textAlign: 'center', marginBottom: 10 },
  subtitle: { fontSize: 13, lineHeight: 20, color: colors.textBody, textAlign: 'center', paddingHorizontal: 8 },
  notice: { backgroundColor: colors.dangerSoft, borderLeftWidth: 3, borderLeftColor: colors.danger, padding: 12, borderRadius: 8, marginBottom: 16 },
  noticeText: { color: colors.danger, fontSize: 13, lineHeight: 18 },
});
