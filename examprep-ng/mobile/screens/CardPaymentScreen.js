import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useScreenTheme } from '../theme';
import FigmaInput from '../components/FigmaInput';
import FigmaButton from '../components/FigmaButton';

export default function CardPaymentScreen({ navigation }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  const [name, setName] = useState('');
  const [number, setNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [loading, setLoading] = useState(false);

  const pay = async () => {
    if (!name || number.length < 12 || !expiry || cvv.length < 3) {
      Alert.alert('Check card details', 'Please fill in all card fields.');
      return;
    }
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      Alert.alert('Payment not connected', 'Payment submission is not connected to the backend in this build. Ask an admin to upgrade your account to Pro.', [{ text: 'OK', onPress: () => navigation.goBack() }]);
    }, 800);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }}>
      <Text style={styles.eyebrow}>PAYMENT</Text>
      <Text style={styles.title}>Card Payment</Text>
      <Text style={styles.subtext}>Enter your card details to complete payment.</Text>

      <View style={styles.cardPreview}>
        <View style={styles.cardTop}><Text style={styles.cardBrand}>ExamPrep NG</Text><Ionicons name="card-outline" size={24} color={colors.white} /></View>
        <Text style={styles.cardNumber}>{number ? number.replace(/(.{4})/g, '$1 ').trim() : '•••• •••• •••• ••••'}</Text>
        <View style={styles.cardBottom}><Text style={styles.cardSmall}>{name || 'CARD HOLDER'}</Text><Text style={styles.cardSmall}>{expiry || 'MM/YY'}</Text></View>
      </View>

      <FigmaInput label="Card holder name" value={name} onChangeText={setName} placeholder="Full name on card" autoCapitalize="words" />
      <FigmaInput label="Card number" value={number} onChangeText={(v) => setNumber(v.replace(/[^\d]/g, '').slice(0, 19))} placeholder="0000 0000 0000 0000" keyboardType="number-pad" />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}><FigmaInput label="Expiry date" value={expiry} onChangeText={setExpiry} placeholder="MM/YY" /></View>
        <View style={{ flex: 1 }}><FigmaInput label="CVV" value={cvv} onChangeText={(v) => setCvv(v.replace(/[^\d]/g, '').slice(0, 4))} placeholder="123" keyboardType="number-pad" secureTextEntry /></View>
      </View>
      <FigmaButton title="Pay now" onPress={pay} loading={loading} style={{ marginTop: 8 }} />
    </ScrollView>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white, padding: 16 },
  eyebrow: { color: colors.brand, fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: 6, marginTop: 8 },
  title: { fontSize: 30, fontWeight: '700', color: colors.primaryDark, marginBottom: 4 },
  subtext: { color: colors.muted, fontSize: 13, lineHeight: 20, marginBottom: 16 },
  cardPreview: { backgroundColor: colors.primaryDark, borderRadius: 20, padding: 20, marginBottom: 20, minHeight: 170, justifyContent: 'space-between' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardBrand: { color: '#D7E3FF', fontSize: 14, fontWeight: '700' },
  cardNumber: { color: colors.white, fontSize: 22, fontWeight: '700', letterSpacing: 2, marginVertical: 20 },
  cardBottom: { flexDirection: 'row', justifyContent: 'space-between' },
  cardSmall: { color: '#D7E3FF', fontSize: 12, fontWeight: '600' },
});
