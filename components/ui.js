import React from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, RefreshControl,
  ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../context/ThemeContext';
import { errorText } from '../services/authentication';

export const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  split: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  gap: { gap: 12 },
  section: { gap: 10 },
  frame: { width: '100%', maxWidth: 940, alignSelf: 'center', gap: 18, paddingHorizontal: 20, paddingTop: 18 },
  card: { padding: 16, borderRadius: 18, borderWidth: 1, gap: 10 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, minHeight: 49, fontSize: 16 },
  button: { paddingVertical: 12, paddingHorizontal: 14, minHeight: 46, justifyContent: 'center', alignItems: 'center', borderRadius: 12, flexDirection: 'row', gap: 8 },
});

const textSizes = {
  hero: { fontSize: 34, fontWeight: '800', letterSpacing: -1.15, lineHeight: 40 },
  title: { fontSize: 27, fontWeight: '800', letterSpacing: -0.7, lineHeight: 32 },
  section: { fontSize: 19, fontWeight: '800', letterSpacing: -0.3, lineHeight: 24 },
  label: { fontSize: 15, fontWeight: '700', lineHeight: 20 },
  body: { fontSize: 15, lineHeight: 22 },
  small: { fontSize: 13, lineHeight: 18 },
  eyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 1.6, lineHeight: 16 },
};

export function Copy({ children, variant = 'body', muted, color, style, ...props }) {
  const { theme } = useTheme();
  return <Text {...props} style={[{ color: color || (muted ? theme.muted : theme.ink) }, textSizes[variant], style]}>{children}</Text>;
}

export function Icon({ name, color, size = 22 }) {
  const { theme } = useTheme();
  return <Ionicons name={name} color={color || theme.primary} size={size} />;
}

export function IconTile({ name, color, background }) {
  const { theme } = useTheme();
  return <View style={{ width: 43, height: 43, borderRadius: 13, backgroundColor: background || theme.soft,
    alignItems: 'center', justifyContent: 'center' }}><Icon name={name} color={color} /></View>;
}

export function Page({ children, refresh, refreshing = false, safe = false }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  return <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    style={[styles.flex, { backgroundColor: theme.bg }]}>
    <ScrollView keyboardShouldPersistTaps="handled"
      refreshControl={refresh ? <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.primary} colors={[theme.primary]} /> : undefined}
      contentContainerStyle={{ paddingTop: safe ? insets.top + 8 : 0, paddingBottom: Math.max(24, insets.bottom) }}>
      <View style={styles.frame}>{children}</View>
    </ScrollView>
  </KeyboardAvoidingView>;
}

export function Card({ children, style }) {
  const { theme } = useTheme();
  return <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }, style]}>{children}</View>;
}

export function Button({ title, onPress, icon, variant = 'primary', busy, disabled, style }) {
  const { theme } = useTheme();
  const colors = { primary: [theme.primary, theme.onPrimary], subtle: [theme.soft, theme.primary],
    ghost: ['transparent', theme.primary], danger: [theme.dangerBg, theme.danger] };
  const [backgroundColor, color] = colors[variant];
  return <TouchableOpacity accessibilityRole="button" accessibilityState={{ disabled: Boolean(disabled || busy), busy: Boolean(busy) }}
    activeOpacity={0.75} disabled={disabled || busy} onPress={onPress}
    style={[styles.button, { backgroundColor, opacity: disabled ? 0.5 : 1 }, style]}>
    {busy ? <ActivityIndicator color={color} /> : icon ? <Icon name={icon} color={color} size={18} /> : null}
    <Copy variant="label" color={color}>{title}</Copy>
  </TouchableOpacity>;
}

export function Field({ label, value, onChangeText, secret, ...props }) {
  const { theme } = useTheme();
  return <View style={{ gap: 6 }}>
    {label ? <Copy variant="label">{label}</Copy> : null}
    <TextInput accessibilityLabel={label || props.placeholder} value={value ?? ''} onChangeText={onChangeText}
      secureTextEntry={secret} placeholderTextColor={theme.muted}
      style={[styles.input, { color: theme.ink, backgroundColor: theme.card, borderColor: theme.border },
        props.multiline && { minHeight: 90, textAlignVertical: 'top' }]} {...props} />
  </View>;
}

export function Chips({ items, value, onChange, label }) {
  const { theme } = useTheme();
  return <View style={{ gap: 7 }}>
    {label ? <Copy variant="label">{label}</Copy> : null}
    <View style={styles.wrap}>{items.map((item) => {
      const key = typeof item === 'string' ? item : item.value;
      const selected = value === key;
      return <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => onChange(key)}
        style={({ pressed }) => ({ paddingHorizontal: 12, paddingVertical: 9, minHeight: 42, borderRadius: 12,
          justifyContent: 'center', borderWidth: 1, opacity: pressed ? 0.72 : 1,
          borderColor: selected ? theme.primary : theme.border, backgroundColor: selected ? theme.soft : theme.card })}>
        <Copy variant="small" color={selected ? theme.primary : theme.ink}>{item.label || key}</Copy>
      </Pressable>;
    })}</View>
  </View>;
}

export function Heading({ title, description, action }) {
  return <View style={styles.split}><View style={{ flex: 1, gap: 4 }}>
    <Copy accessibilityRole="header" variant="title">{title}</Copy>
    {description ? <Copy muted>{description}</Copy> : null}
  </View>{action}</View>;
}

export function Status({ value, tone }) {
  const { theme } = useTheme();
  const level = tone || (['present', 'approved', 'Published', 'Active'].includes(value) ? 'good'
    : ['absent', 'rejected', 'Inactive'].includes(value) ? 'danger' : 'warn');
  return <View style={{ alignSelf: 'flex-start', borderRadius: 20, paddingHorizontal: 9, paddingVertical: 4, backgroundColor: level === 'neutral' ? theme.soft : theme[level + 'Bg'] }}>
    <Copy variant="small" color={level === 'neutral' ? theme.muted : theme[level]} style={{ textTransform: 'capitalize' }}>{value}</Copy>
  </View>;
}

export function Item({ title, detail, icon = 'document-text-outline', onPress, status, children }) {
  const { theme } = useTheme();
  const content = <><IconTile name={icon} /><View style={{ flex: 1, gap: 3 }}>
    <Copy variant="label">{title}</Copy>{detail ? <Copy variant="small" muted>{detail}</Copy> : null}
  </View>{status ? <Status value={status} /> : null}{onPress ? <Icon name="chevron-forward" size={16} color={theme.muted} /> : null}</>;
  return <Card>{onPress ? <Pressable accessibilityRole="button" onPress={onPress} style={styles.row}>{content}</Pressable>
    : <View style={styles.row}>{content}</View>}{children}</Card>;
}

export function Message({ title, description, icon = 'file-tray-outline', action }) {
  return <Card style={{ alignItems: 'center', paddingVertical: 23 }}>
    <IconTile name={icon} /><Copy variant="section" style={{ textAlign: 'center' }}>{title}</Copy>
    {description ? <Copy muted style={{ textAlign: 'center' }}>{description}</Copy> : null}{action}
  </Card>;
}

export function Feedback({ resource, empty = 'No records yet.' }) {
  const { theme } = useTheme();
  if (resource.error) return <Message title="Could not load records" description={errorText(resource.error)} icon="cloud-offline-outline"
    action={<Button variant="subtle" title="Try again" onPress={resource.refresh} />} />;
  if (resource.loading) return <ActivityIndicator accessibilityLabel="Loading" color={theme.primary} size="large" />;
  if (Array.isArray(resource.data) && resource.data.length === 0) return <Message title={empty} />;
  return null;
}

export function ErrorText({ value }) {
  const { theme } = useTheme();
  return value ? <Copy accessibilityRole="alert" color={theme.danger}>{value}</Copy> : null;
}

export function Progress({ value, label, caution }) {
  const { theme } = useTheme();
  return <View style={{ gap: 8 }} accessibilityRole="progressbar" accessibilityLabel={label}
    accessibilityValue={value == null ? { text: 'No records' } : { min: 0, max: 100, now: value }}>
    <View style={styles.split}><Copy variant="small">{label}</Copy><Copy variant="label">{value == null ? '—' : value + '%'}</Copy></View>
    <View style={{ height: 8, backgroundColor: theme.soft, borderRadius: 20, overflow: 'hidden' }}>
      <View style={{ height: 8, width: (value ?? 0) + '%', backgroundColor: caution ? theme.warn : theme.primary }} />
    </View>
  </View>;
}

export function ScoreChart({ values, labels }) {
  const { theme } = useTheme();
  return <View accessibilityLabel={labels.map((label,index) => label + ' ' + values[index]).join(', ')}
    style={{ flexDirection:'row',gap:8,alignItems:'flex-end' }}>
    {values.map((value,index) => <View key={labels[index]} style={{ flex:1,gap:5,alignItems:'center' }}>
      <Copy variant="small" muted>{value}</Copy>
      <View style={{ height:64,width:'100%',borderRadius:7,backgroundColor:theme.soft,justifyContent:'flex-end',overflow:'hidden' }}>
        <View style={{ height:Math.max(0,64 * value / Math.max(...values,1)),backgroundColor:theme.primary,borderRadius:7 }} />
      </View>
      <Copy variant="small" muted>{labels[index]}</Copy>
    </View>)}
  </View>;
}

export function confirm(title, body, onConfirm) {
  Alert.alert(title, body, [{ text: 'Cancel', style: 'cancel' }, { text: 'Confirm', style: 'destructive', onPress: onConfirm }]);
}
