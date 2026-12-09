import React from 'react';
import { View, Text } from 'react-native';
import { api } from '../../api';
import { useLive } from '../../hooks';
import { Bars, Card, H, Screen, gate } from '../../components';
import { COLORS, LEVELS, STATUS, shortDay } from '../../theme';

export default function AdminAnalytics() {
  const st = useLive(() => api('/stats'), 10000);
  const g = gate(st);
  if (g) return g;
  const s = st.data;

  return (
    <Screen onRefresh={st.refresh}>
      <H>Incident analytics</H>
      <View style={{ flexDirection: 'row', marginBottom: 10 }}>
        {[['Total reports', s.total], ['Verified', s.byStatus.verified], ['Residents', s.residents]].map(x => (
          <View key={x[0]} style={{ flex: 1, backgroundColor: '#fff', borderRadius: 10, padding: 10, marginHorizontal: 3, borderTopWidth: 4, borderTopColor: COLORS.blue }}>
            <Text style={{ fontSize: 24, fontWeight: '800', color: COLORS.navy }}>{x[1]}</Text>
            <Text style={{ fontSize: 12, color: COLORS.muted }}>{x[0]}</Text>
          </View>
        ))}
      </View>
      <Card><Text style={{ fontWeight: '700', color: COLORS.navy, marginBottom: 6 }}>By flood level</Text>
        <Bars rows={Object.keys(LEVELS).map(k => ({ label: LEVELS[k].short, n: s.byLevel[k], color: LEVELS[k].color }))} /></Card>
      <Card><Text style={{ fontWeight: '700', color: COLORS.navy, marginBottom: 6 }}>By status</Text>
        <Bars rows={Object.keys(STATUS).map(k => ({ label: STATUS[k], n: s.byStatus[k] }))} /></Card>
      <Card><Text style={{ fontWeight: '700', color: COLORS.navy, marginBottom: 6 }}>Reports in the last 7 days</Text>
        <Bars rows={s.days.map(d => ({ label: shortDay(d.start), n: d.count, color: COLORS.navy }))} /></Card>
    </Screen>
  );
}
