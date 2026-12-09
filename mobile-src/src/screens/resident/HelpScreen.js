import React, { useState } from 'react';
import { View, Text, Linking } from 'react-native';
import { useAuth } from '../../AuthContext';
import { Button, Card, Chips, H, Muted, Screen } from '../../components';
import { COLORS } from '../../theme';

export default function HelpScreen() {
  const { config } = useAuth();
  const [tab, setTab] = useState('evac');

  return (
    <Screen>
      <H>{tab === 'evac' ? 'Evacuation centers' : 'Emergency contacts'}</H>
      <Chips options={[{ label: 'Evacuation centers', value: 'evac' }, { label: 'Emergency contacts', value: 'contacts' }]} value={tab} onChange={setTab} />

      {tab === 'evac' ? (
        config.evacuationCenters.length === 0 ? <Muted>No evacuation centers listed yet.</Muted> : config.evacuationCenters.map(e => (
          <Card key={e.name}>
            <Text style={{ fontWeight: '700', fontSize: 16, color: COLORS.navy }}>{e.name}</Text>
            <Text style={{ color: COLORS.ink, marginTop: 2 }}>{e.address}</Text>
            <Muted>Capacity: {e.capacity} people {'\u00B7'} Contact: {e.contact}</Muted>
            <View style={{ flexDirection: 'row', marginTop: 8 }}>
              <Button title="Open in Maps" small color={COLORS.blue} onPress={() => Linking.openURL('https://www.google.com/maps?q=' + e.lat + ',' + e.lng)} />
            </View>
          </Card>
        ))
      ) : (
        config.emergencyContacts.map(c => {
          const digits = String(c.number).replace(/[^\d+]/g, '');
          const callable = /^\+?\d{3,}$/.test(digits);
          return (
            <Card key={c.name}>
              <Text style={{ fontWeight: '700', fontSize: 16, color: COLORS.navy }}>{c.name}</Text>
              <Muted>{c.category}</Muted>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
                <Text style={{ fontWeight: '700', color: COLORS.ink, flex: 1 }}>{c.number}</Text>
                {callable ? <Button title="Call" small color={COLORS.green} onPress={() => Linking.openURL('tel:' + digits)} /> : null}
              </View>
            </Card>
          );
        })
      )}
    </Screen>
  );
}
