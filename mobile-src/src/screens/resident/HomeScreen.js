import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { api } from '../../api';
import { useAuth } from '../../AuthContext';
import { useLive } from '../../hooks';
import { Banner, Card, H, Muted, ReportCard, Screen, gate } from '../../components';
import { COLORS, LEVELS, activeReports, fmt } from '../../theme';

export default function HomeScreen({ navigation }) {
  const { user, config } = useAuth();
  const st = useLive(async () => {
    const [reps, anns] = await Promise.all([api('/reports'), api('/announcements')]);
    return { reps, anns };
  });
  const g = gate(st);
  if (g) return g;

  const act = activeReports(st.data.reps);
  const n = l => act.filter(r => r.level === l).length;
  const quick = [['\uD83D\uDDFA\uFE0F', 'Flood map', 'Map'], ['\u2795', 'Report flood', 'Report'], ['\uD83D\uDEE3\uFE0F', 'Road passability', 'Roads'], ['\uD83C\uDFEB', 'Evacuation & contacts', 'Help']];

  return (
    <Screen onRefresh={st.refresh}>
      <H>Hello, {user.name.split(' ')[0]}</H>
      {act.length === 0 ? <Banner type="good" text={'No active flood reports in ' + config.barangay.name + ' right now.'} />
        : n('waist') ? <Banner type="danger" text={n('waist') + ' location(s) with waist-deep or higher flooding. Avoid these roads.'} />
        : <Banner type="warning" text={act.length + ' active flood report(s) in your barangay.'} />}

      <View style={{ flexDirection: 'row', marginBottom: 12 }}>
        {['ankle', 'knee', 'waist'].map(l => (
          <View key={l} style={{ flex: 1, backgroundColor: '#fff', borderRadius: 10, borderTopWidth: 4, borderTopColor: LEVELS[l].color, padding: 10, marginHorizontal: 3 }}>
            <Text style={{ fontSize: 24, fontWeight: '800', color: COLORS.navy }}>{n(l)}</Text>
            <Text style={{ fontSize: 12, color: COLORS.muted }}>{LEVELS[l].short}</Text>
          </View>
        ))}
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 6 }}>
        {quick.map(q => (
          <TouchableOpacity key={q[2]} onPress={() => navigation.navigate(q[2])} style={{ width: '48%', margin: '1%', backgroundColor: '#fff', borderWidth: 1, borderColor: COLORS.line, borderRadius: 10, padding: 14, alignItems: 'center' }}>
            <Text style={{ fontSize: 26 }}>{q[0]}</Text>
            <Text style={{ color: COLORS.navy, fontWeight: '600', textAlign: 'center' }}>{q[1]}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <H>Announcements</H>
      {st.data.anns.length === 0 ? <Muted>No announcements yet.</Muted> : st.data.anns.slice(0, 4).map(a => (
        <Card key={a.id} accent={a.severity === 'danger' ? COLORS.red : a.severity === 'warning' ? COLORS.orange : COLORS.blue}>
          <Text style={{ fontWeight: '700', color: COLORS.ink }}>{a.title}</Text>
          <Text style={{ color: COLORS.ink, marginTop: 2 }}>{a.body}</Text>
          <Muted>{fmt(a.created_at)}</Muted>
        </Card>
      ))}

      <H>Latest reports</H>
      {act.length === 0 ? <Muted>Nothing to show.</Muted> : act.slice(0, 5).map(r => <ReportCard key={r.id} r={r} onPress={() => navigation.navigate('Details', { id: r.id })} />)}
    </Screen>
  );
}
