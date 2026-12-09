import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { api } from '../../api';
import { useLive } from '../../hooks';
import { Badge, Banner, Card, Chips, H, Muted, Screen, gate } from '../../components';
import { COLORS, LEVELS, VEHICLES, activeReports, ago } from '../../theme';

export default function PassabilityScreen({ navigation }) {
  const [vehicle, setVehicle] = useState('Car');
  const st = useLive(() => api('/reports'));
  const g = gate(st);
  if (g) return g;

  const items = activeReports(st.data)
    .map(r => ({ r, ok: LEVELS[r.level].pass[vehicle] }))
    .sort((a, b) => (a.ok - b.ok) || (b.r.created_at - a.r.created_at));
  const blocked = items.filter(i => !i.ok).length;

  return (
    <Screen onRefresh={st.refresh}>
      <H>Road passability</H>
      <Text style={{ color: COLORS.ink, marginBottom: 6 }}>I am travelling by:</Text>
      <Chips options={VEHICLES.map(v => ({ label: v, value: v }))} value={vehicle} onChange={setVehicle} />
      {blocked ? <Banner type="danger" text={blocked + ' flooded location(s) NOT passable by ' + vehicle.toLowerCase() + '.'} />
        : <Banner type="good" text={'All reported roads are passable by ' + vehicle.toLowerCase() + '.'} />}
      {items.length === 0 ? <Muted>No flood reports right now.</Muted> : items.map(({ r, ok }) => (
        <Card key={r.id} accent={ok ? COLORS.green : COLORS.red} onPress={() => navigation.navigate('Details', { id: r.id })}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ fontWeight: '700', color: COLORS.ink, flex: 1 }}>{r.location_text}</Text>
            <Badge status={r.status} />
          </View>
          <Text style={{ color: ok ? COLORS.green : COLORS.red, marginTop: 4, fontWeight: '600' }}>
            {ok ? '\u2714 Passable by ' : '\u2718 Not passable by '}{vehicle.toLowerCase()}
          </Text>
          <Muted>{LEVELS[r.level].label} {'\u00B7'} {ago(r.created_at)}</Muted>
        </Card>
      ))}
      <Muted style={{ marginTop: 8 }}>Guide only. Depth levels are community estimates. Always follow official advisories.</Muted>
    </Screen>
  );
}
