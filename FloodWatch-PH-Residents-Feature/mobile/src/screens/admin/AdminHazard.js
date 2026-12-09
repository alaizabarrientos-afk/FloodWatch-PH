import React, { useState } from 'react';
import { View, Text, Switch } from 'react-native';
import MapView, { Circle, Marker } from 'react-native-maps';
import { api } from '../../api';
import { useAuth } from '../../AuthContext';
import { useLive } from '../../hooks';
import { gate } from '../../components';
import { COLORS, LEVELS, activeReports, regionFor } from '../../theme';

export default function AdminHazard({ navigation }) {
  const { config } = useAuth();
  const [showPending, setShowPending] = useState(true);
  const st = useLive(() => api('/reports'));
  const g = gate(st);
  if (g) return g;

  const b = config.barangay;
  const list = activeReports(st.data).filter(r => showPending || r.status === 'verified');
  const zone = l => (l === 'waist' ? 70 : l === 'knee' ? 50 : 30);

  return (
    <View style={{ flex: 1 }}>
      <MapView style={{ flex: 1 }} initialRegion={regionFor(config)}>
        <Circle center={{ latitude: b.center[0], longitude: b.center[1] }} radius={b.radiusMeters} strokeColor={COLORS.navy} strokeWidth={2} fillColor="rgba(74,163,223,0.06)" />
        {list.map(r => (
          <React.Fragment key={r.id + '-' + r.status}>
            <Circle center={{ latitude: r.lat, longitude: r.lng }} radius={zone(r.level)} strokeColor={LEVELS[r.level].color} fillColor={LEVELS[r.level].color + '55'} />
            <Marker coordinate={{ latitude: r.lat, longitude: r.lng }} pinColor={LEVELS[r.level].color} title={LEVELS[r.level].short + (r.status === 'pending' ? ' (unverified)' : '')} description={r.location_text}
              onCalloutPress={() => navigation.getParent().navigate('Details', { id: r.id })} />
          </React.Fragment>
        ))}
        {config.evacuationCenters.map(e => (
          <Marker key={e.name} coordinate={{ latitude: e.lat, longitude: e.lng }} pinColor="#4aa3df" title={'Evacuation: ' + e.name} description={'Capacity ' + e.capacity} />
        ))}
      </MapView>
      <View style={{ backgroundColor: '#fff', padding: 10, borderTopWidth: 1, borderTopColor: COLORS.line }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ color: COLORS.ink }}>{list.length} hazard zone(s)</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={{ marginRight: 6, color: COLORS.ink }}>Include unverified</Text>
            <Switch value={showPending} onValueChange={setShowPending} />
          </View>
        </View>
        <Text style={{ fontSize: 12, color: COLORS.muted, marginTop: 4 }}>Shaded areas are estimated hazard zones. Blue pins are evacuation centers.</Text>
      </View>
    </View>
  );
}
