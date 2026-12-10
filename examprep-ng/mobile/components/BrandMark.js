import React from 'react';
import { Image, StyleSheet, View } from 'react-native';

// Figma logo asset (exact logo used in Hi-Fi screens), on a white plate so it
// stays readable if the app is in dark theme (logo artwork is dark-on-light).
export default function BrandMark({ width = 220, height = 54, size, style }) {
  const w = size ? Math.round(size * 3.2) : width;
  const h = size ? size : height;
  return (
    <View style={[styles.plate, style]}>
      <Image
        source={require('../assets/figma-logo.png')}
        style={{ width: w, height: h }}
        resizeMode="contain"
        accessible
        accessibilityLabel="ExamPrep NG logo"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  plate: {
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
});
