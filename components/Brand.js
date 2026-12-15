import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Copy } from './ui';

export function Brand({ compact = false }) {
  return <View style={brand.row}>
    <Image source={require('../assets/splash.png')} style={compact ? brand.small : brand.image}
      accessibilityLabel="CuPortal mark" />
    <View><Copy color="#FFFFFF" variant={compact ? 'section' : 'title'}>CuPortal</Copy>
      {!compact && <Copy color="#AFC0E7" variant="small">Academic workspace</Copy>}</View>
  </View>;
}

const brand = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  image: { width: 56, height: 56, borderRadius: 14, backgroundColor: '#263A60' },
  small: { width: 36, height: 36, borderRadius: 9, backgroundColor: '#263A60' },
});
