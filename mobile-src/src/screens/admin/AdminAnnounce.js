import React, { useState } from 'react';
import { View, Text, Alert } from 'react-native';
import { api } from '../../api';
import { useLive } from '../../hooks';
import { Button, Card, Chips, Field, H, Muted, Screen, gate } from '../../components';
import { COLORS, fmt } from '../../theme';

export default function AdminAnnounce() {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [severity, setSeverity] = useState('info');
  const [busy, setBusy] = useState(false);
  const st = useLive(() => api('/announcements'), 8000);
  const g = gate(st);
  if (g) return g;

  async function send() {
    setBusy(true);
    try {
      await api('/announcements', { method: 'POST', body: { title, body, severity } });
      setTitle(''); setBody(''); setSeverity('info');
      Alert.alert('Sent', 'Announcement sent to all residents.');
      st.refresh();
    } catch (e) { Alert.alert('Error', e.message); }
    setBusy(false);
  }
  function remove(id) {
    Alert.alert('Delete announcement', 'Delete this announcement?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { try { await api('/announcements/' + id, { method: 'DELETE' }); st.refresh(); } catch (e) { Alert.alert('Error', e.message); } } }
    ]);
  }

  return (
    <Screen onRefresh={st.refresh}>
      <H>Emergency announcements</H>
      <Card>
        <Field label="Title" value={title} onChangeText={setTitle} maxLength={100} />
        <Field label="Message" value={body} onChangeText={setBody} maxLength={500} multiline />
        <Text style={{ fontWeight: '600', color: COLORS.ink, marginTop: 10, marginBottom: 6 }}>Severity</Text>
        <Chips value={severity} onChange={setSeverity} options={[{ label: 'Information', value: 'info' }, { label: 'Warning', value: 'warning' }, { label: 'Danger / evacuate', value: 'danger' }]} />
        <Button title={busy ? 'Sending...' : 'Send to all residents'} onPress={send} disabled={busy} />
      </Card>
      <H>Sent announcements</H>
      {st.data.length === 0 ? <Muted>None yet.</Muted> : st.data.map(a => (
        <Card key={a.id} accent={a.severity === 'danger' ? COLORS.red : a.severity === 'warning' ? COLORS.orange : COLORS.blue}>
          <Text style={{ fontWeight: '700', color: COLORS.ink }}>{a.title}</Text>
          <Text style={{ color: COLORS.ink, marginTop: 2 }}>{a.body}</Text>
          <Muted>{fmt(a.created_at)}</Muted>
          <View style={{ flexDirection: 'row', marginTop: 8 }}><Button title="Delete" small color={COLORS.red} onPress={() => remove(a.id)} /></View>
        </Card>
      ))}
    </Screen>
  );
}
