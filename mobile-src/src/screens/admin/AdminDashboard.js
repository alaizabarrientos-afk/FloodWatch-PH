import React from 'react';
import { View, Text } from 'react-native';
import { api } from '../../api';
import { useLive } from '../../hooks';
import { Button, H, Muted, ReportCard, Screen, gate } from '../../components';
import { COLORS } from '../../theme';

function Stat({ n, label, color }) {
  return (
    <View style={{ width: '48%', margin: '1%', backgroundColor: '#fff', borderRadius: 10, borderTopWidth: 4, borderTopColor: color || COLORS.blue, padding: 12 }}>
      <Text style={{ fontSize: 26, fontWeight: '800', color: COLORS.navy }}>{n}</Text>
      <Text style={{ fontSize: 12, color: COLORS.muted }}>{label}</Text>
    </View>
  );
}

export default function AdminDashboard({ navigation }) {
  const st = useLive(async () => {
    const [stats, pending] = await Promise.all([api('/stats'), api('/reports?status=pending')]);
    return { stats, pending };
  });
  const g = gate(st);
  if (g) return g;
  const { stats, pending } = st.data;

  return (
    <Screen onRefresh={st.refresh}>
      <H>Admin dashboard</H>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
        <Stat n={stats.byStatus.pending} label="Awaiting verification" color={COLORS.orange} />
        <Stat n={stats.byStatus.verified} label="Verified" color={COLORS.green} />
        <Stat n={stats.byStatus.resolved} label="Resolved" />
        <Stat n={stats.byStatus.rejected} label="Rejected" color={COLORS.red} />
        <Stat n={stats.residents} label="Registered residents" />
        <Stat n={stats.total} label="Total reports" />
      </View>
      <H>Needs verification</H>
      {pending.length === 0 ? <Muted>Nothing waiting. All caught up.</Muted> : (
        <>
          {pending.slice(0, 5).map(r => <ReportCard key={r.id} r={r} onPress={() => navigation.getParent().navigate('Details', { id: r.id })} />)}
          <Button title="Open verification queue" onPress={() => navigation.navigate('Verify')} />
        </>
      )}
    </Screen>
  );
}
