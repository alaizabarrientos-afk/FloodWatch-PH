import React, { useState } from 'react';
import { View, Text, Image, Alert } from 'react-native';
import MapView, { Circle, Marker } from 'react-native-maps';
import { api, photoUrl } from '../../api';
import { useAuth } from '../../AuthContext';
import { useLive } from '../../hooks';
import { Badge, Button, Card, Field, H, Muted, PassLine, Screen, gate } from '../../components';
import { COLORS, LEVELS, fmt } from '../../theme';

export default function DetailsScreen({ route, navigation }) {
  const { id } = route.params;
  const { user } = useAuth();
  const [note, setNote] = useState(null);
  const st = useLive(() => api('/reports/' + id));
  const g = gate(st);
  if (g) return g;

  const r = st.data;
  const isAdmin = user.role === 'admin';
  const canVote = !r.mine && (r.status === 'pending' || r.status === 'verified');
  const noteValue = note === null ? (r.admin_note || '') : note;

  async function vote(v) {
    try { await api('/reports/' + id + '/vote', { method: 'POST', body: { vote: v } }); st.refresh(); } catch (e) { Alert.alert('Error', e.message); }
  }
  async function setStatus(status) {
    try { await api('/reports/' + id + '/status', { method: 'PATCH', body: { status, note: noteValue } }); st.refresh(); } catch (e) { Alert.alert('Error', e.message); }
  }
  function remove() {
    Alert.alert('Delete report', 'Delete this report permanently?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try { await api('/reports/' + id, { method: 'DELETE' }); navigation.goBack(); } catch (e) { Alert.alert('Error', e.message); }
      } }
    ]);
  }

  return (
    <Screen onRefresh={st.refresh}>
      <Card accent={LEVELS[r.level].color}>
        <H>{LEVELS[r.level].label}</H>
        <View style={{ flexDirection: 'row' }}><Badge status={r.status} /></View>
        <Text style={{ fontWeight: '700', marginTop: 10, color: COLORS.ink }}>{r.location_text}</Text>
        {r.description ? <Text style={{ marginTop: 4, color: COLORS.ink }}>{r.description}</Text> : null}
        {r.photo ? <Image source={{ uri: photoUrl(r.photo) }} style={{ width: '100%', height: 220, borderRadius: 8, marginTop: 10 }} resizeMode="cover" /> : null}
        <PassLine level={r.level} />
        <Muted style={{ marginTop: 8 }}>Reported {fmt(r.created_at)}{isAdmin && r.reporter ? ' by ' + r.reporter : r.mine ? ' by you' : ''}</Muted>
        {r.admin_note ? <Muted>Admin note: {r.admin_note}</Muted> : null}
        <Text style={{ marginTop: 8, color: COLORS.ink }}>{r.confirms} confirmed {'\u00B7'} {r.disputes} disputed</Text>

        {canVote ? (
          <View style={{ flexDirection: 'row', marginTop: 10 }}>
            <Button title={'\uD83D\uDC4D Still flooded'} small color={r.my_vote === 1 ? COLORS.green : COLORS.navy} outline={r.my_vote !== 1} onPress={() => vote(1)} style={{ marginRight: 8 }} />
            <Button title={'\uD83D\uDC4E Not flooded now'} small color={r.my_vote === -1 ? COLORS.red : COLORS.navy} outline={r.my_vote !== -1} onPress={() => vote(-1)} />
          </View>
        ) : null}
      </Card>

      {isAdmin ? (
        <Card>
          <H>Admin actions</H>
          <Field label="Note (optional)" value={noteValue} onChangeText={setNote} maxLength={200} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 }}>
            {r.status !== 'verified' ? <Button title="Verify" small color={COLORS.green} onPress={() => setStatus('verified')} style={{ marginRight: 8, marginBottom: 8 }} /> : null}
            {r.status !== 'rejected' ? <Button title="Reject" small color={COLORS.orange} onPress={() => setStatus('rejected')} style={{ marginRight: 8, marginBottom: 8 }} /> : null}
            {r.status !== 'resolved' ? <Button title="Mark resolved" small color={COLORS.blue} onPress={() => setStatus('resolved')} style={{ marginRight: 8, marginBottom: 8 }} /> : null}
            <Button title="Delete" small color={COLORS.red} onPress={remove} style={{ marginBottom: 8 }} />
          </View>
        </Card>
      ) : null}

      <View style={{ height: 220, borderRadius: 10, overflow: 'hidden' }}>
        <MapView style={{ flex: 1 }} scrollEnabled={false} zoomEnabled={false} pitchEnabled={false} rotateEnabled={false}
          initialRegion={{ latitude: r.lat, longitude: r.lng, latitudeDelta: 0.004, longitudeDelta: 0.004 }}>
          <Marker coordinate={{ latitude: r.lat, longitude: r.lng }} pinColor={LEVELS[r.level].color} />
        </MapView>
      </View>
    </Screen>
  );
}
