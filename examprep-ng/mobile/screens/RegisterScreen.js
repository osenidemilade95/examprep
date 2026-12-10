import React, { useContext, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useScreenTheme } from '../theme';
import { AuthContext } from '../App';
import BrandMark from '../components/BrandMark';
import FigmaButton from '../components/FigmaButton';
import FigmaInput from '../components/FigmaInput';
import { authAPI } from '../services/api';

const err = (e, fallback) => {
  if (e?.response?.data?.error?.message) return e.response.data.error.message;
  if (e?.code === 'ECONNABORTED' || /timeout/i.test(e?.message || ''))
    return 'Server is taking a while to wake up. Wait a moment, then tap Register again.';
  if (!e?.response) return "Couldn't reach the server. Check your connection, then try again.";
  return fallback;
};

export default function RegisterScreen({ navigation, route }) {
  const { colors, styles } = useScreenTheme(makeStyles);

  const [step, setStep] = useState('details'); // details | otp
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    role: route?.params?.role === 'teacher' ? 'teacher' : 'student',
  });
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [slowHint, setSlowHint] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [notice, setNotice] = useState(null); // { text, ok }
  const inputs = useRef([]);
  const code = digits.join('');

  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const id = setTimeout(() => setResendIn((v) => Math.max(0, v - 1)), 1000);
    return () => clearTimeout(id);
  }, [resendIn]);

  useEffect(() => {
    if (!loading) { setSlowHint(false); return undefined; }
    const id = setTimeout(() => setSlowHint(true), 8000);
    return () => clearTimeout(id);
  }, [loading]);

  const submitDetails = async () => {
    setNotice(null);
    if (!form.full_name.trim() || !form.email.trim() || !form.password) {
      setNotice({ text: 'Please enter your name, email and password.', ok: false });
      return;
    }
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
      setNotice({ text: 'Password must be at least 8 characters, with a letter and a number.', ok: false });
      return;
    }
    setLoading(true);
    try {
      await authAPI.register({
        full_name: form.full_name.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        ...(form.phone.trim() ? { phone: form.phone.trim() } : {}),
        role: form.role || 'student',
      });
      setNotice({ text: `We sent a 6-digit code to ${form.email}.`, ok: true });
      setStep('otp');
      setResendIn(30);
    } catch (e) {
      setNotice({ text: err(e, 'Registration failed. Please try again.'), ok: false });
    } finally {
      setLoading(false);
    }
  };

  const setDigit = (index, value) => {
    const numbers = value.replace(/\D/g, '');
    const next = [...digits];
    if (numbers.length > 1) {
      numbers
        .slice(0, 6 - index)
        .split('')
        .forEach((digit, offset) => {
          next[index + offset] = digit;
        });
      setDigits(next);
      inputs.current[Math.min(index + numbers.length, 5)]?.focus();
      return;
    }
    next[index] = numbers;
    setDigits(next);
    if (numbers && index < 5) inputs.current[index + 1]?.focus();
  };

  const onDigitKey = (index, event) => {
    if (event.nativeEvent.key === 'Backspace' && !digits[index] && index > 0) {
      const next = [...digits];
      next[index - 1] = '';
      setDigits(next);
      inputs.current[index - 1]?.focus();
    }
  };

  const submitOtp = async () => {
    setNotice(null);
    if (code.length !== 6) {
      setNotice({ text: 'Enter all 6 digits of the code we sent.', ok: false });
      return;
    }
    setLoading(true);
    try {
      const res = await authAPI.verifyOtp(form.email.trim(), code);
      const data = res?.data?.data || {};
      navigation.replace('Verified', { token: data.token, user: data.user, notice: data.user?.role === 'teacher' ? (res?.data?.message || 'Teacher accounts unlock after admin approval.') : '' });
    } catch (e) {
      setNotice({ text: err(e, 'Incorrect or expired code. Please try again.'), ok: false });
    } finally {
      setLoading(false);
    }
  };

  const resendCode = async () => {
    setNotice(null);
    try {
      await authAPI.resendOtp(form.email.trim().toLowerCase());
      setResendIn(30);
      setNotice({ text: 'A fresh code is on its way. Check your email.', ok: true });
    } catch (e) {
      setNotice({ text: err(e, 'Could not resend the code.'), ok: false });
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.surface }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.top}>
          <BrandMark width={250} height={62} style={styles.logo} />
          <Text style={styles.title}>{step === 'otp' ? 'Enter Verification Code' : 'Create Account'}</Text>
          {step === 'otp' ? (
            <Text style={styles.subtitle}>We’ve sent a 6-digit code to your email</Text>
          ) : null}
        </View>

        {notice ? (
          <View style={[styles.notice, notice.ok && styles.noticeOk]}>
            <Text style={[styles.noticeText, notice.ok && styles.noticeTextOk]}>{notice.text}</Text>
          </View>
        ) : null}

        {step === 'otp' ? (
          <>
            <View style={styles.codeRow}>
              {digits.map((digit, index) => (
                <TextInput
                  key={index}
                  ref={(node) => {
                    inputs.current[index] = node;
                  }}
                  style={[styles.codeBox, digit ? styles.codeBoxFilled : null]}
                  value={digit}
                  onChangeText={(value) => setDigit(index, value)}
                  onKeyPress={(event) => onDigitKey(index, event)}
                  keyboardType="number-pad"
                  maxLength={6}
                  textAlign="center"
                  selectTextOnFocus
                  autoFocus={index === 0}
                />
              ))}
            </View>
            <FigmaButton title="Verify & Continue" onPress={submitOtp} loading={loading} style={styles.cta} />
            {slowHint ? <Text style={styles.hint}>Still waking the server — the first load can take up to a minute. Keep this screen open.</Text> : null}
            <TouchableOpacity style={styles.link} onPress={resendCode} disabled={loading || resendIn > 0}>
              <Text style={[styles.linkText, resendIn > 0 && styles.linkDisabled]}>{resendIn > 0 ? `Resend code in ${resendIn}s` : 'Resend code'}</Text>
            </TouchableOpacity>

          </>
        ) : (
          <>
            <Text style={styles.roleLabel}>I am a</Text>
            <View style={styles.roleRow}>
              {['student', 'teacher'].map((r) => {
                const active = form.role === r;
                return (
                  <TouchableOpacity key={r} onPress={() => setForm((s) => ({ ...s, role: r }))} style={[styles.roleChip, active && styles.roleChipActive]} accessibilityRole="radio" accessibilityState={{ selected: active }}>
                    <Text style={[styles.roleChipText, active && styles.roleChipTextActive]}>{r === 'student' ? 'Student' : 'Teacher'}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {form.role === 'teacher' ? (
              <Text style={styles.hint}>Teacher accounts start in review. An admin approves them before classes unlock — you'll be emailed the outcome.</Text>
            ) : null}
            <FigmaInput
              label="Username"
              value={form.full_name}
              onChangeText={(v) => setForm((s) => ({ ...s, full_name: v }))}
              placeholder="Enter your full name"
              autoCapitalize="words"
            />
            <FigmaInput
              label="Email Address"
              value={form.email}
              onChangeText={(v) => setForm((s) => ({ ...s, email: v }))}
              placeholder="Enter your email address"
              keyboardType="email-address"
            />
            <FigmaInput
              label="Phone Number (optional)"
              value={form.phone}
              onChangeText={(v) => setForm((s) => ({ ...s, phone: v }))}
              placeholder="Enter your phone number"
              keyboardType="phone-pad"
              autoCapitalize="none"
            />
            <FigmaInput
              label="Password"
              value={form.password}
              onChangeText={(v) => setForm((s) => ({ ...s, password: v }))}
              placeholder="Enter your password"
              secureTextEntry
            />
            <Text style={styles.hint}>At least 8 characters, with a letter and a number</Text>
            <FigmaButton title="Create Account" onPress={submitDetails} loading={loading} style={styles.cta} />
            {slowHint ? <Text style={styles.hint}>Still waking the server — the first load can take up to a minute. Keep this screen open.</Text> : null}
            <TouchableOpacity onPress={() => navigation.navigate('Login')} style={styles.link}>
              <Text style={styles.linkText}>
                I already have an account? <Text style={styles.linkAccent}>Log in</Text>
              </Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    content: {
      flexGrow: 1,
      backgroundColor: colors.surface,
      paddingHorizontal: 24,
      paddingTop: 56,
      paddingBottom: 32,
    },
    top: { alignItems: 'center', marginBottom: 24 },
    logo: { marginBottom: 24 },
    title: { fontSize: 36, lineHeight: 44, fontWeight: '700', color: colors.primaryDark, marginBottom: 10, textAlign: 'center' },
    subtitle: { fontSize: 13, lineHeight: 20, color: colors.textBody, textAlign: 'center', paddingHorizontal: 12 },
  hint: { color: colors.muted, fontSize: 12, marginTop: -6, marginBottom: 4, paddingHorizontal: 2 },
  roleLabel: { color: colors.primaryDark, fontSize: 14, fontWeight: '600', marginBottom: 8 },
  roleRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  roleChip: { flex: 1, minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  roleChipActive: { backgroundColor: colors.primarySoft, borderColor: colors.brand },
  roleChipText: { color: colors.textBody, fontSize: 14, fontWeight: '600' },
  roleChipTextActive: { color: colors.primaryDark, fontWeight: '700' },
    notice: { backgroundColor: colors.dangerSoft, borderLeftWidth: 3, borderLeftColor: colors.danger, padding: 12, borderRadius: 8, marginBottom: 16 },
    noticeOk: { backgroundColor: colors.primarySoft, borderLeftColor: colors.brand },
    noticeText: { color: colors.danger, fontSize: 13, lineHeight: 18 },
    noticeTextOk: { color: colors.primaryDark },
    cta: { marginTop: 10 },
    link: { marginTop: 18, alignItems: 'center' },
    linkText: { color: colors.textBody, fontSize: 14 },
  linkDisabled: { color: colors.faint },
    linkAccent: { color: colors.brand, fontWeight: '700' },
    codeRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginVertical: 16 },
    codeBox: {
      flex: 1,
      height: 52,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surface,
      color: colors.primaryDark,
      fontSize: 20,
      fontWeight: '700',
    },
    codeBoxFilled: { borderColor: colors.primary },
  });
