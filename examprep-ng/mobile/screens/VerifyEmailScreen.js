import React, { useContext, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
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

const err = (e, fallback) => e?.response?.data?.error?.message || fallback;

export default function VerifyEmailScreen({ navigation, route }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  const { login } = useContext(AuthContext);
  const [email, setEmail] = useState(route.params?.email || '');
  const [step, setStep] = useState('email'); // email | code
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [notice, setNotice] = useState(null); // { text, ok }
  const inputs = useRef([]);
  const code = digits.join('');

  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const id = setTimeout(() => setResendIn((v) => Math.max(0, v - 1)), 1000);
    return () => clearTimeout(id);
  }, [resendIn]);

  const setDigit = (index, value) => {
    const numbers = value.replace(/\D/g, '');
    const next = [...digits];
    if (numbers.length > 1) {
      numbers.slice(0, 6 - index).split('').forEach((digit, offset) => { next[index + offset] = digit; });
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

  const sendCode = async () => {
    setNotice(null);
    const value = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setNotice({ text: 'Enter a valid email address.', ok: false });
      return;
    }
    setLoading(true);
    try {
      await authAPI.resendOtp(value);
      setEmail(value);
      setStep('code');
      setResendIn(30);
      setNotice({ text: 'We sent a 6-digit code to your email.', ok: true });
    } catch (e) {
      setNotice({ text: err(e, 'Could not send the code. Please try again.'), ok: false });
    } finally { setLoading(false); }
  };

  const verify = async () => {
    setNotice(null);
    if (code.length !== 6) {
      setNotice({ text: 'Enter all 6 digits of the code we sent.', ok: false });
      return;
    }
    setLoading(true);
    try {
      const res = await authAPI.verifyOtp(email.trim().toLowerCase(), code);
      const data = res?.data?.data || {};
      if (data.token && data.user) {
        navigation.replace('Verified', { token: data.token, user: data.user });
      } else {
        navigation.navigate('Login', { notice: 'Email verified. Please log in.' });
      }
    } catch (e) {
      setNotice({ text: err(e, 'Incorrect or expired code. Please try again.'), ok: false });
    } finally { setLoading(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.surface }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.top}>
          <BrandMark width={250} height={62} style={styles.logo} />
          <Text style={styles.title}>{step === 'code' ? 'Enter Verification Code' : 'Verify your email'}</Text>
          <Text style={styles.subtitle}>
            {step === 'code'
              ? 'We’ve sent a 6-digit code to your email'
              : 'Enter the email you registered with and we will send you a fresh verification code.'}
          </Text>
        </View>

        {notice ? (
          <View style={[styles.notice, notice.ok && styles.noticeOk]}>
            <Text style={[styles.noticeText, notice.ok && styles.noticeTextOk]}>{notice.text}</Text>
          </View>
        ) : null}

        <FigmaInput
          label="Email Address"
          value={email}
          onChangeText={setEmail}
          placeholder="Enter your email address"
          keyboardType="email-address"
          autoCapitalize="none"
          editable={step !== 'code'}
        />

        {step === 'email' ? (
          <FigmaButton title="Send Code" onPress={sendCode} loading={loading} style={{ marginTop: 8 }} />
        ) : (
          <>
            <View style={styles.codeRow}>
              {digits.map((digit, index) => (
                <TextInput
                  key={index}
                  ref={(node) => { inputs.current[index] = node; }}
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
            <FigmaButton title="Verify & Continue" onPress={verify} loading={loading} style={styles.cta} />
            <TouchableOpacity style={styles.link} onPress={sendCode} disabled={loading || resendIn > 0}>
              <Text style={[styles.linkText, resendIn > 0 && styles.linkDisabled]}>
                {resendIn > 0 ? `Resend code in ${resendIn}s` : 'Resend code'}
              </Text>
            </TouchableOpacity>
          </>
        )}

        <TouchableOpacity style={styles.link} onPress={() => navigation.navigate('Login')}>
          <Text style={styles.linkText}>Back to <Text style={styles.linkAccent}>Log in</Text></Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: colors.surface, paddingHorizontal: 24, paddingTop: 72, paddingBottom: 32 },
  top: { alignItems: 'center', marginBottom: 28 },
  logo: { marginBottom: 36 },
  title: { fontSize: 36, lineHeight: 44, fontWeight: '700', color: colors.primaryDark, textAlign: 'center', marginBottom: 10 },
  subtitle: { fontSize: 13, lineHeight: 20, color: colors.textBody, textAlign: 'center', paddingHorizontal: 12 },
  notice: { backgroundColor: colors.dangerSoft, borderLeftWidth: 3, borderLeftColor: colors.danger, padding: 12, borderRadius: 8, marginBottom: 16 },
  noticeOk: { backgroundColor: colors.primarySoft, borderLeftColor: colors.brand },
  noticeText: { color: colors.danger, fontSize: 13, lineHeight: 18 },
  noticeTextOk: { color: colors.primaryDark },
  codeRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginBottom: 18 },
  codeBox: { flex: 1, height: 56, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, color: colors.primaryDark, fontSize: 22, fontWeight: '700' },
  codeBoxFilled: { borderColor: colors.primary },
  cta: { marginTop: 4 },
  link: { marginTop: 20, alignItems: 'center', paddingVertical: 6 },
  linkText: { color: colors.textBody, fontSize: 14 },
  linkDisabled: { color: colors.faint },
  linkAccent: { color: colors.brand, fontWeight: '700' },
});
