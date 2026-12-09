import React from 'react';
import { View, Text } from 'react-native';
import { api } from '../../api';
import { useLive } from '../../hooks';
import { Card, H, Muted, Screen, gate } from '../../components';
import { COLORS, fmt } from '../../theme';

export default function ResidentsListScreen({ navigation }) {
  const st = useLive(() => api('/admin/residents'), 10000);
  const g = gate(st);
  if (g) return g;

  return (
    <Screen onRefresh={st.refresh}>
      <H>Registered residents</H>
      <Muted style={{ marginBottom: 10 }}>{st.data.length} resident(s) registered</Muted>
      {st.data.length === 0 ? <Muted>No registered residents found.</Muted> :
       st.data.map(resident => (
        <Card key={resident.id} onPress={() => navigation.navigate('ResidentDetails', { id: resident.id })}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ color: COLORS.navy, fontWeight: '800', fontSize: 16, flex: 1 }}>{resident.name}</Text>
            <Text style={{ color: COLORS.blue, fontWeight: '700' }}>View ›</Text>
          </View>
          <Text style={{ color: COLORS.ink, marginTop: 6 }}>Email: {resident.email}</Text>
          <Text style={{ color: COLORS.ink, marginTop: 3 }}>Phone: {resident.phone || 'Not provided'}</Text>
          <Muted>Registered: {fmt(resident.created_at)}</Muted>
        </Card>
      ))}
    </Screen>
  );
}
