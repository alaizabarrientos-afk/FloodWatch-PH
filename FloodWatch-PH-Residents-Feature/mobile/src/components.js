import React from 'react';
import { View, Text, TouchableOpacity, TextInput, StyleSheet, ScrollView, RefreshControl, ActivityIndicator } from 'react-native';
import { COLORS, LEVELS, VEHICLES, STATUS, STATUS_COLOR, ago } from './theme';

export function Button({ title, onPress, color = COLORS.navy, disabled, outline, small, style }) {
  return (
    <TouchableOpacity onPress={onPress} disabled={disabled} activeOpacity={0.8}
      style={[s.btn, small && s.btnSmall, outline ? { backgroundColor: '#fff', borderWidth: 1, borderColor: color } : { backgroundColor: color }, disabled && { opacity: 0.55 }, style]}>
      <Text style={[s.btnText, outline && { color }, small && { fontSize: 12 }]}>{title}</Text>
    </TouchableOpacity>
  );
}

export function Card({ children, style, onPress, accent }) {
  const body = <View style={[s.card, accent && { borderLeftWidth: 6, borderLeftColor: accent }, style]}>{children}</View>;
  return onPress ? <TouchableOpacity activeOpacity={0.85} onPress={onPress}>{body}</TouchableOpacity> : body;
}

export function Badge({ status }) {
  return <Text style={[s.badge, { backgroundColor: STATUS_COLOR[status] }]}>{STATUS[status]}</Text>;
}

export function Banner({ type, text }) {
  const bg = { good: COLORS.green, info: COLORS.blue, warning: COLORS.orange, danger: COLORS.red }[type] || COLORS.blue;
  return <View style={[s.banner, { backgroundColor: bg }]}><Text style={{ color: '#fff', fontWeight: '700' }}>{text}</Text></View>;
}

export function PassLine({ level }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 }}>
      {VEHICLES.map(v => {
        const ok = LEVELS[level].pass[v];
        return <Text key={v} style={{ marginRight: 12, fontSize: 13, color: ok ? COLORS.green : COLORS.red }}>{ok ? '\u2714 ' : '\u2718 '}{v}</Text>;
      })}
    </View>
  );
}

export function ReportCard({ r, onPress }) {
  return (
    <Card accent={LEVELS[r.level].color} onPress={onPress}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={s.bold}>{LEVELS[r.level].label}</Text>
        <Badge status={r.status} />
      </View>
      <Text style={{ marginTop: 4, color: COLORS.ink }}>{r.location_text}</Text>
      <Text style={s.muted}>{ago(r.created_at)}{r.confirms || r.disputes ? '  \u00B7  ' + r.confirms + ' confirm, ' + r.disputes + ' dispute' : ''}</Text>
      <PassLine level={r.level} />
    </Card>
  );
}

export function Field({ label, ...props }) {
  return (
    <View style={{ marginTop: 10 }}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <TextInput placeholderTextColor="#8aa0b4" {...props} style={[s.input, props.multiline && { minHeight: 70, textAlignVertical: 'top' }, props.style]} />
    </View>
  );
}

export function Screen({ children, onRefresh, refreshing, scrollEnabled }) {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }} contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled" scrollEnabled={scrollEnabled !== false}
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} /> : undefined}>
      {children}
    </ScrollView>
  );
}

export function H({ children }) { return <Text style={s.h}>{children}</Text>; }
export function Muted({ children, style }) { return <Text style={[s.muted, style]}>{children}</Text>; }

// Returns a loading / error element when there is no data yet, otherwise null.
export function gate(state) {
  if (state.data) return null;
  if (state.loading) return <View style={s.center}><ActivityIndicator size="large" color={COLORS.navy} /></View>;
  return (
    <View style={s.center}>
      <Text style={{ color: COLORS.red, textAlign: 'center', marginBottom: 12 }}>{state.error || 'Something went wrong.'}</Text>
      <Button title="Try again" onPress={state.refresh} />
    </View>
  );
}

export function Chips({ options, value, onChange }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
      {options.map(o => (
        <TouchableOpacity key={o.value} onPress={() => onChange(o.value)} style={[s.chip, value === o.value && { backgroundColor: COLORS.navy }]}>
          <Text style={{ color: value === o.value ? '#fff' : COLORS.navy, fontSize: 13 }}>{o.label}</Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

export function Bars({ rows }) {
  const max = Math.max(1, ...rows.map(r => r.n));
  return rows.map(r => (
    <View key={r.label} style={{ flexDirection: 'row', alignItems: 'center', marginVertical: 5 }}>
      <Text style={{ width: 92, fontSize: 12, color: COLORS.ink }}>{r.label}</Text>
      <View style={{ flex: 1, height: 16, backgroundColor: COLORS.lblue, borderRadius: 4, overflow: 'hidden' }}>
        <View style={{ width: Math.round((r.n / max) * 100) + '%', height: 16, backgroundColor: r.color || COLORS.blue }} />
      </View>
      <Text style={{ width: 34, textAlign: 'right', fontSize: 12 }}>{r.n}</Text>
    </View>
  ));
}

export const s = StyleSheet.create({
  btn: { paddingVertical: 11, paddingHorizontal: 16, borderRadius: 8, alignItems: 'center' },
  btnSmall: { paddingVertical: 6, paddingHorizontal: 10 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  card: { backgroundColor: '#fff', borderWidth: 1, borderColor: COLORS.line, borderRadius: 10, padding: 12, marginBottom: 10 },
  badge: { color: '#fff', fontSize: 11, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, overflow: 'hidden' },
  banner: { padding: 12, borderRadius: 10, marginBottom: 12 },
  bold: { fontWeight: '700', color: COLORS.ink, flexShrink: 1, paddingRight: 6 },
  muted: { color: COLORS.muted, fontSize: 12, marginTop: 2 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.ink, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: '#b9c9d9', borderRadius: 8, padding: 10, backgroundColor: '#fff', fontSize: 15, color: COLORS.ink },
  h: { fontSize: 20, fontWeight: '700', color: COLORS.navy, marginBottom: 10 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: COLORS.bg },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: COLORS.line, marginRight: 8 }
});
