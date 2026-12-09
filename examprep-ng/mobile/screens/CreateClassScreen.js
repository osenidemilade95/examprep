import React, { useState } from 'react';
import { View, Text, ScrollView, Alert } from 'react-native';
import { useScreenTheme } from '../theme';
import FigmaInput from '../components/FigmaInput';
import FigmaButton from '../components/FigmaButton';
import { teacherAPI } from '../services/api';

export default function CreateClassScreen({ navigation }) {
  const { colors } = useScreenTheme((c) => ({ container: { flex: 1, backgroundColor: c.white, padding: 16 }, eyebrow: { color: c.brand, fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: 6, marginTop: 8 }, title: { fontSize: 30, fontWeight: '700', color: c.primaryDark, marginBottom: 4 }, subtext: { color: c.muted, fontSize: 13, lineHeight: 20, marginBottom: 16 } }));
  const [name, setName] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!name.trim()) return Alert.alert('Class name required', 'Enter a class name.');
    setLoading(true);
    try {
      const res = await teacherAPI.createClass({ name: name.trim(), ...(subjectId.trim() ? { subject_id: subjectId.trim() } : {}) });
      const cls = res?.data?.data?.class || res?.data?.data;
      Alert.alert('Class created', `Join code: ${cls?.join_code || 'created'}`, [{ text: 'OK', onPress: () => navigation.goBack() }]);
    } catch (e) {
      Alert.alert('Could not create class', e?.response?.data?.error?.message || 'Please try again.');
    } finally { setLoading(false); }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.white, padding: 16 }} contentContainerStyle={{ paddingBottom: 32 }}>
      <Text style={{ color: colors.brand, fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: 6, marginTop: 8 }}>TEACHER</Text>
      <Text style={{ fontSize: 30, fontWeight: '700', color: colors.primaryDark, marginBottom: 4 }}>Create Class</Text>
      <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 20, marginBottom: 16 }}>Create a class and share the join code with students.</Text>
      <FigmaInput label="Class name" value={name} onChangeText={setName} placeholder="e.g. SS3 Physics" autoCapitalize="words" />
      <FigmaInput label="Subject ID (optional)" value={subjectId} onChangeText={setSubjectId} placeholder="Paste subject id if needed" autoCapitalize="none" />
      <FigmaButton title="Create Class" onPress={submit} loading={loading} style={{ marginTop: 10 }} />
    </ScrollView>
  );
}
