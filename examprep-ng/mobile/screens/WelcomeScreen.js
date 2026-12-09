import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useScreenTheme } from '../theme';
import BrandMark from '../components/BrandMark';
import FigmaButton from '../components/FigmaButton';

export default function WelcomeScreen({ navigation }) {
  const { colors, styles } = useScreenTheme(makeStyles);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.white }} contentContainerStyle={styles.container}>
      <View style={styles.top}>
        <BrandMark width={250} height={62} style={{ marginBottom: 34 }} />
        <Text style={styles.title}>Learn smarter.{'\n'}Prepare better.</Text>
        <Text style={styles.subtitle}>
          Get ready for WAEC and JAMB with{'\n'}practice questions, mock examinations{'\n'}and personalized learning progress.
        </Text>
      </View>

      <View style={styles.actions}>
        <Text style={styles.pace}>{'Learn at your pace, even with\nlimited internet access.'}</Text>
        <FigmaButton title="Get Started" onPress={() => navigation.navigate('Register')} />
        <TouchableOpacity onPress={() => navigation.navigate('Login')} style={styles.loginLink}>
          <Text style={styles.loginText}>I already have an account? <Text style={styles.loginAccent}>Log in</Text></Text>
        </TouchableOpacity>
        <Text style={styles.footer}>Learn . Practice . Excel</Text>
      </View>
    </ScrollView>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: colors.white, paddingHorizontal: 24, paddingTop: 64, paddingBottom: 36, justifyContent: 'space-between' },
  top: { alignItems: 'center', paddingTop: 8 },
  title: { fontSize: 36, lineHeight: 46, fontWeight: '700', color: colors.primaryDark, textAlign: 'center', marginBottom: 18 },
  subtitle: { fontSize: 14, lineHeight: 24, color: colors.textBody, textAlign: 'center', paddingHorizontal: 8 },
  actions: { width: '100%', marginTop: 28 },
  loginLink: { marginTop: 18, alignItems: 'center', paddingVertical: 6 },
  loginText: { color: colors.textBody, fontSize: 14, fontWeight: '500' },
  loginAccent: { color: colors.brand, fontWeight: '700' },
  pace: { marginBottom: 20, textAlign: 'center', color: colors.textBody, fontSize: 14, lineHeight: 22, fontWeight: '500' },
  footer: { marginTop: 28, textAlign: 'center', color: colors.muted, fontSize: 13, fontWeight: '500' },
});
