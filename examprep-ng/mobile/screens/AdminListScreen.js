import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useScreenTheme } from '../theme';
import { adminAPI, unwrapList } from '../services/api';

export default function AdminListScreen({ route }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  const { title, subtitle, type } = route.params || {};
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        let res;
        if (type === 'students' || type === 'teachers') res = await adminAPI.users({ role: type === 'teachers' ? 'teacher' : 'student' });
        else if (type === 'reports') res = await adminAPI.reports();
        else if (type === 'questions') res = await adminAPI.questions();
        else res = await adminAPI.users();
        const list = unwrapList(res, type === 'reports' ? 'reports' : type === 'questions' ? 'questions' : 'users');
        if (active) setItems(list);
      } catch (e) {
        if (active) setError(e?.response?.data?.error?.message || 'Could not load data.');
      } finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [type]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }}>
      <Text style={styles.eyebrow}>ADMIN</Text>
      <Text style={styles.title}>{title || 'Management'}</Text>
      <Text style={styles.subtext}>{subtitle || 'Manage records.'}</Text>
      {loading ? <ActivityIndicator color={colors.brand} style={{ marginTop: 30 }} /> : error ? (
        <View style={styles.empty}><Ionicons name="alert-circle-outline" size={28} color={colors.amber} /><Text style={styles.emptyText}>{error}</Text></View>
      ) : items.length === 0 ? (
        <View style={styles.empty}><Ionicons name="folder-open-outline" size={34} color={colors.primaryMid} /><Text style={styles.emptyTitle}>Nothing here yet</Text><Text style={styles.emptyText}>Records will appear here when available.</Text></View>
      ) : items.map((item, i) => (
        <View key={item._id || i} style={styles.card}>
          <Text style={styles.cardTitle}>{item.full_name || item.name || item.title || item.email || 'Record'}</Text>
          <Text style={styles.cardMeta}>{item.email || item.subject?.name || item.status || item.role || item.code || ''}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white, padding: 16 },
  eyebrow: { color: colors.brand, fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: 6, marginTop: 8 },
  title: { fontSize: 30, fontWeight: '700', color: colors.primaryDark, marginBottom: 4 },
  subtext: { color: colors.muted, fontSize: 13, lineHeight: 20, marginBottom: 16 },
  empty: { backgroundColor: colors.surfaceAlt, borderRadius: 16, padding: 24, alignItems: 'center', borderWidth: 1, borderColor: colors.line, gap: 8 },
  emptyTitle: { color: colors.primaryDark, fontSize: 17, fontWeight: '700' },
  emptyText: { color: colors.muted, textAlign: 'center', lineHeight: 20 },
  card: { backgroundColor: colors.white, borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: colors.line },
  cardTitle: { color: colors.primaryDark, fontSize: 14, fontWeight: '700' },
  cardMeta: { color: colors.muted, fontSize: 12, marginTop: 4 },
});
