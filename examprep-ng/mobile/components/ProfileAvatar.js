import React, { useCallback, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useScreenTheme } from '../theme';
import { loadProfilePhoto } from '../services/profilePhoto';

export default function ProfileAvatar({ user, size = 44, label }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  const [uri, setUri] = useState(null);

  useFocusEffect(useCallback(() => {
    let active = true;
    loadProfilePhoto().then((u) => { if (active) setUri(u); });
    return () => { active = false; };
  }, []));

  const name = user?.full_name || user?.name || label || 'Student';
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';
  const box = { width: size, height: size, borderRadius: size / 2 };

  if (uri) {
    return <Image source={{ uri }} style={[box, styles.img]} accessibilityLabel={`${name} profile photo`} />;
  }
  return (
    <View style={[box, styles.fallback]} accessibilityLabel={`${name} profile photo`}>
      <Text style={styles.initials}>{initials}</Text>
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  img: { backgroundColor: colors.primarySoft },
  fallback: { backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  initials: { color: colors.brand, fontWeight: '700', fontSize: 15 },
});
