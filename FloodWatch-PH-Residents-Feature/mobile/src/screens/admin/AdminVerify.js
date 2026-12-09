import React, { useState } from 'react';
import { View, Text, Image, Alert } from 'react-native';
import { api, photoUrl } from '../../api';
import { useLive } from '../../hooks';
import { Badge, Button, Card, Field, H, Muted, Screen, gate } from '../../components';
import { COLORS, LEVELS, fmt } from '../../theme';

export default function AdminVerify({ navigation }) {
  const [notes, setNotes] = useState({});
  const st = useLive(() => api('/reports?status=pending'));
  const g = gate(st);
  if (g) return g;
  const list = st.data.slice().reverse();

  async function decide(id, status) {
    try {
      await api('/reports/' + id + '/status', { method: 'PATCH', body: { status, note: notes[id] || '' } });
      st.refresh();
    } catch (e) { Alert.alert('Error', e.message); }
  }

  return (
    <Screen onRefresh={st.refresh}>
      <H>Report verification</H>
      {list.length === 0 ? <Muted>No reports waiting for verification.</Muted> : list.map(r => (
        <Card key={r.id} accent={LEVELS[r.level].color}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ fontWeight: '700', color: COLORS.ink, flex: 1 }}>{LEVELS[r.level].label}</Text>
            <Badge status={r.status} />
          </View>
          <Text style={{ marginTop: 4, color: COLORS.ink }}>{r.location_text}</Text>
          {r.description ? <Muted>{r.description}</Muted> : null}
          {r.photo ? <Image source={{ uri: photoUrl(r.photo) }} style={{ width: '100%', height: 180, borderRadius: 8, marginTop: 8 }} /> : null}
          <Muted>{fmt(r.created_at)} by {r.reporter} {'\u00B7'} +{r.confirms} / -{r.disputes}</Muted>
          <Field placeholder="Note (optional)" value={notes[r.id] || ''} onChangeText={v => setNotes(p => ({ ...p, [r.id]: v }))} maxLength={200} />
          <View style={{ flexDirection: 'row', marginTop: 10 }}>
            <Button title="Approve" small color={COLORS.green} onPress={() => decide(r.id, 'verified')} style={{ marginRight: 8 }} />
            <Button title="Reject" small color={COLORS.orange} onPress={() => decide(r.id, 'rejected')} style={{ marginRight: 8 }} />
            <Button title="Details" small outline onPress={() => navigation.getParent().navigate('Details', { id: r.id })} />
          </View>
        </Card>
      ))}
    </Screen>
  );
}
