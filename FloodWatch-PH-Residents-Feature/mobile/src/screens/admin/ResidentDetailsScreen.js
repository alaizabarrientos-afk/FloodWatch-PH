import React from 'react';
import { View, Text } from 'react-native';
import { api } from '../../api';
import { useLive } from '../../hooks';
import { Card, H, Muted, ReportCard, Screen, gate } from '../../components';
import { COLORS, fmt } from '../../theme';

export default function ResidentDetailsScreen({ route, navigation }) {
  const { id } = route.params;
  const st = useLive(() => api('/admin/residents/' + id), 10000);
  const g = gate(st);
  if (g) return g;
  const { resident, reports } = st.data;

  return (
    <Screen onRefresh={st.refresh}>
      <H>Resident details</H>
      <Card>
        <Text style={{ color: COLORS.navy, fontSize: 19, fontWeight: '800' }}>{resident.name}</Text>
        <Text style={{ color: COLORS.ink, marginTop: 10 }}>Email: {resident.email}</Text>
        <Text style={{ color: COLORS.ink, marginTop: 5 }}>Phone: {resident.phone || 'Not provided'}</Text>
        <Muted>Registered: {fmt(resident.created_at)}</Muted>
      </Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
        <H>Submitted reports</H>
        <Text style={{ color: COLORS.muted, fontSize: 12 }}>{reports.length} total</Text>
      </View>
      {reports.length === 0 ? <Muted>This resident has not submitted any reports.</Muted> : reports.map(report => (
        <View key={report.id}>
          <ReportCard r={report} onPress={() => navigation.navigate('Details', { id: report.id })} />
          <Muted style={{ marginTop: -7, marginBottom: 10 }}>Submitted: {fmt(report.created_at)}</Muted>
        </View>
      ))}
    </Screen>
  );
}
