import React, { useState } from 'react';
import { View, Text, Switch } from 'react-native';
import MapView, { Circle, Marker } from 'react-native-maps';
import { api } from '../../api';
import { useAuth } from '../../AuthContext';
import { useLive } from '../../hooks';
import { gate } from '../../components';
import { COLORS, LEVELS, activeReports, regionFor } from '../../theme';

export default function MapScreen({ navigation }) {
  const { config } = useAuth();
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const st = useLive(() => api('/reports'));
  const g = gate(st);
  if (g) return g;

  const list = activeReports(st.data).filter(r => !verifiedOnly || r.status === 'verified');
  const b = config.barangay;

  return (
    <View style={{ flex: 1 }}>
      <MapView style={{ flex: 1 }} initialRegion={regionFor(config)}>
        <Circle center={{ latitude: b.center[0], longitude: b.center[1] }} radius={b.radiusMeters} strokeColor={COLORS.navy} strokeWidth={2} fillColor="rgba(74,163,223,0.08)" />
        {list.map(r => (
          <Marker key={r.id + '-' + r.status} coordinate={{ latitude: r.lat, longitude: r.lng }} pinColor={LEVELS[r.level].color}
            opacity={r.status === 'pending' ? 0.6 : 1} title={LEVELS[r.level].short + (r.status === 'pending' ? ' (unverified)' : '')}
            description={r.location_text} onCalloutPress={() => navigation.navigate('Details', { id: r.id })} />
        ))}
      </MapView>
      <View style={{ backgroundColor: '#fff', padding: 10, borderTopWidth: 1, borderTopColor: COLORS.line }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ color: COLORS.ink }}>{list.length} active report(s) {'\u00B7'} live</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={{ marginRight: 6, color: COLORS.ink }}>Verified only</Text>
            <Switch value={verifiedOnly} onValueChange={setVerifiedOnly} />
          </View>
        </View>
        <Text style={{ fontSize: 12, color: COLORS.muted, marginTop: 4 }}>Green = passable {'\u00B7'} Orange = limited {'\u00B7'} Red = not passable {'\u00B7'} Faded = unverified. Tap a pin, then its label, for details.</Text>
      </View>
    </View>
  );
}
