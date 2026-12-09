import React from 'react';
import { Animated, Image, View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useScreenTheme } from '../theme';
import BrandMark from '../components/BrandMark';
import FigmaButton from '../components/FigmaButton';
import { useEnterAnimation, useReducedMotion } from '../motion';

const JAMB_LOGO = require('../assets/jamb-logo.png');
const WAEC_LOGO = require('../assets/waec-logo.png');

export default function WelcomeScreen({ navigation }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  const reduced = useReducedMotion();
  const enter = useEnterAnimation(reduced);
  const enterStyle = {
    opacity: enter,
    transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.surface }} contentContainerStyle={styles.container}>
      <Animated.View style={[styles.top, enterStyle]}>
        <BrandMark width={250} height={62} style={{ marginBottom: 42 }} />
        <Text style={styles.title}>Learn smarter.{'\n'}Prepare better.</Text>
        <Text style={styles.subtitle}>
          Get ready for WAEC and JAMB with{'\n'}practice questions, mock examinations{'\n'}and personalized learning progress.
        </Text>
        <View style={styles.examRow}>
          <View style={styles.examBadge}><Image source={JAMB_LOGO} style={styles.examLogo} resizeMode="contain" accessibilityLabel="JAMB logo" /></View>
          <View style={styles.examBadge}><Image source={WAEC_LOGO} style={styles.examLogo} resizeMode="contain" accessibilityLabel="WAEC logo" /></View>
        </View>
        <Text style={styles.examCaption}>Past questions · Timed mocks · Progress tracking</Text>
      </Animated.View>

      <Animated.View style={[styles.actions, enterStyle]}>
        <Text style={styles.pace}>{'Learn at your pace, even with\nlimited internet access.'}</Text>
        <FigmaButton title="Get Started" onPress={() => navigation.navigate('Register')} />
        <TouchableOpacity onPress={() => navigation.navigate('Login')} style={styles.loginLink}>
          <Text style={styles.loginText}>I already have an account? <Text style={styles.loginAccent}>Log in</Text></Text>
        </TouchableOpacity>
        <Text style={styles.footer}>Learn . Practice . Excel</Text>
      </Animated.View>
    </ScrollView>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: colors.surface, paddingHorizontal: 24, paddingTop: 76, paddingBottom: 40, justifyContent: 'space-between' },
  top: { alignItems: 'center', paddingTop: 8 },
  title: { fontSize: 38, lineHeight: 48, fontWeight: '700', color: colors.primaryDark, textAlign: 'center', marginBottom: 20 },
  subtitle: { fontSize: 15, lineHeight: 25, color: colors.textBody, textAlign: 'center', paddingHorizontal: 8 },
  examRow: { flexDirection: 'row', justifyContent: 'center', gap: 16, marginTop: 30 },
  examBadge: { width: 92, height: 68, borderRadius: 16, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', padding: 8 },
  examLogo: { width: 64, height: 48 },
  examCaption: { color: colors.muted, fontSize: 12, textAlign: 'center', marginTop: 14 },
  actions: { width: '100%', marginTop: 36 },
  loginLink: { marginTop: 22, alignItems: 'center', paddingVertical: 8 },
  loginText: { color: colors.textBody, fontSize: 14, fontWeight: '500' },
  loginAccent: { color: colors.brand, fontWeight: '700' },
  pace: { marginBottom: 20, textAlign: 'center', color: colors.textBody, fontSize: 14, lineHeight: 22, fontWeight: '500' },
  footer: { marginTop: 36, textAlign: 'center', color: colors.muted, fontSize: 13, fontWeight: '500' },
});
