import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useScreenTheme } from '../theme';
import { bookmarksAPI, unwrap, unwrapList } from '../services/api';

const KEY = 'bookmarked_questions';

export async function getBookmarks() {
  try { const raw = await AsyncStorage.getItem(KEY); return raw ? JSON.parse(raw) : []; } catch { return []; }
}
export async function toggleBookmark(item) {
  const list = await getBookmarks();
  const exists = list.find((q) => q.id === item.id);
  const next = exists ? list.filter((q) => q.id !== item.id) : [item, ...list];
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
  return next;
}

const normalize = (item) => {
  const q = item?.question || item;
  return {
    id: q?._id || item?._id || item?.id,
    stem: q?.stem_text || q?.question || item?.stem || 'Saved question',
    subject: q?.subject?.name || item?.subject || '',
    topic: q?.topic?.name || item?.topic || '',
  };
};

export default function BookmarksScreen() {
  const { colors, styles } = useScreenTheme(makeStyles);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await bookmarksAPI.list({ limit: 50 });
      const list = unwrapList(res, 'bookmarks').map(normalize).filter((x) => x.id);
      setItems(list);
      await AsyncStorage.setItem(KEY, JSON.stringify(list));
    } catch (_) {
      const local = (await getBookmarks()).map(normalize);
      setItems(local);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const remove = async (id) => {
    const prev = items;
    setItems((list) => list.filter((q) => q.id !== id));
    try {
      await bookmarksAPI.toggle(id); // API toggles bookmark off
    } catch (_) {
      setItems(prev);
      Alert.alert('Could not remove bookmark', 'Please try again.');
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }}>
      <Text style={styles.eyebrow}>SAVED</Text>
      <Text style={styles.title}>Bookmarks</Text>
      <Text style={styles.subtext}>Questions you saved for later review.</Text>

      {loading ? <ActivityIndicator color={colors.brand} style={{ marginTop: 30 }} /> : items.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="bookmark-outline" size={40} color={colors.primaryMid} />
          <Text style={styles.emptyTitle}>No bookmarks yet</Text>
          <Text style={styles.emptyText}>Saved questions from your account will appear here.</Text>
        </View>
      ) : items.map((item) => (
        <View key={item.id} style={styles.card}>
          <View style={{ flex: 1 }}>
            <Text style={styles.meta}>{item.subject || 'Subject'}{item.topic ? ` · ${item.topic}` : ''}</Text>
            <Text style={styles.question} numberOfLines={3}>{item.stem}</Text>
          </View>
          <TouchableOpacity onPress={() => remove(item.id)} style={styles.removeBtn}>
            <Ionicons name="bookmark" size={22} color={colors.brand} />
          </TouchableOpacity>
        </View>
      ))}
    </ScrollView>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface, padding: 16 },
  eyebrow: { color: colors.brand, fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: 6, marginTop: 8 },
  title: { fontSize: 30, fontWeight: '700', color: colors.primaryDark, marginBottom: 4 },
  subtext: { color: colors.muted, fontSize: 13, lineHeight: 20, marginBottom: 16 },
  empty: { backgroundColor: colors.surfaceAlt, borderRadius: 16, padding: 28, alignItems: 'center', borderWidth: 1, borderColor: colors.line, marginTop: 10 },
  emptyTitle: { color: colors.primaryDark, fontSize: 17, fontWeight: '700', marginTop: 10, marginBottom: 6 },
  emptyText: { color: colors.muted, textAlign: 'center', lineHeight: 20 },
  card: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 16, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: colors.line },
  meta: { color: colors.brand, fontSize: 12, fontWeight: '600', marginBottom: 6 },
  question: { color: colors.primaryDark, fontSize: 14, lineHeight: 21 },
  removeBtn: { paddingLeft: 12, paddingTop: 2 },
});
