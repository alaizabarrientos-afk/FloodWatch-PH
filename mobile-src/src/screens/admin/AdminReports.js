import React, { useState } from 'react';
import { Text } from 'react-native';
import { api } from '../../api';
import { useLive } from '../../hooks';
import { Chips, H, Muted, ReportCard, Screen, gate } from '../../components';
import { COLORS, LEVELS, STATUS } from '../../theme';

export default function AdminReports({ navigation }) {
  const [status, setStatus] = useState('all');
  const [level, setLevel] = useState('all');
  const st = useLive(() => api('/reports'));
  const g = gate(st);
  if (g) return g;

  const list = st.data.filter(r => (status === 'all' || r.status === status) && (level === 'all' || r.level === level));

  return (
    <Screen onRefresh={st.refresh}>
      <H>Flood report management</H>
      <Chips value={status} onChange={setStatus} options={[{ label: 'All statuses', value: 'all' }, ...Object.keys(STATUS).map(k => ({ label: STATUS[k], value: k }))]} />
      <Chips value={level} onChange={setLevel} options={[{ label: 'All levels', value: 'all' }, ...Object.keys(LEVELS).map(k => ({ label: LEVELS[k].short, value: k }))]} />
      <Muted style={{ marginBottom: 8 }}>{list.length} report(s)</Muted>
      {list.map(r => (
        <React.Fragment key={r.id}>
          <ReportCard r={r} onPress={() => navigation.getParent().navigate('Details', { id: r.id })} />
          <Text style={{ fontSize: 11, color: COLORS.muted, marginTop: -6, marginBottom: 10, marginLeft: 4 }}>Reported by {r.reporter}</Text>
        </React.Fragment>
      ))}
    </Screen>
  );
}
