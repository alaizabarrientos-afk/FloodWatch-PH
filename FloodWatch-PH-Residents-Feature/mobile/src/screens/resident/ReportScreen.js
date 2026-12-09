import React, { useState } from 'react';
import { View, Text, Alert, Image, TouchableOpacity } from 'react-native';
import MapView, { Circle, Marker } from 'react-native-maps';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import { api } from '../../api';
import { useAuth } from '../../AuthContext';
import { Button, Field, H, Muted, PassLine, Screen } from '../../components';
import { COLORS, LEVELS, distanceM, regionFor } from '../../theme';

export default function ReportScreen({ navigation }) {
  const { config } = useAuth();
  const b = config.barangay;
  const [level, setLevel] = useState('ankle');
  const [loc, setLoc] = useState('');
  const [desc, setDesc] = useState('');
  const [photo, setPhoto] = useState(null);
  const [coord, setCoord] = useState(null);
  const [busy, setBusy] = useState(false);
  const [mapTouch, setMapTouch] = useState(false);

  function pick(c) {
    if (distanceM(c.latitude, c.longitude, b.center[0], b.center[1]) > b.radiusMeters) {
      Alert.alert('Outside coverage', 'That spot is outside ' + b.name + '. Please choose a place inside the circle.');
      return;
    }
    setCoord({ latitude: c.latitude, longitude: c.longitude });
  }

  async function useGps() {
    const p = await Location.requestForegroundPermissionsAsync();
    if (p.status !== 'granted') { Alert.alert('Location needed', 'Allow location access, or tap the map instead.'); return; }
    try {
      const pos = await Location.getCurrentPositionAsync({});
      pick({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
    } catch (e) {
      Alert.alert('GPS error', 'Could not get your location. Tap the map instead.');
    }
  }

  async function choosePhoto(useCamera) {
    try {
      let res;
      if (useCamera) {
        const p = await ImagePicker.requestCameraPermissionsAsync();
        if (p.status !== 'granted') { Alert.alert('Camera needed', 'Allow camera access to take a photo.'); return; }
        res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.4, base64: true });
      } else {
        res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.4, base64: true });
      }
      if (!res.canceled && res.assets && res.assets[0]) setPhoto(res.assets[0]);
    } catch (e) {
      Alert.alert('Photo error', e.message);
    }
  }

  async function submit() {
    if (!coord) { Alert.alert('Location needed', 'Tap the map to mark the flooded spot, or use GPS.'); return; }
    if (!loc.trim()) { Alert.alert('Missing details', 'Please enter the street or landmark.'); return; }
    setBusy(true);
    try {
      const r = await api('/reports', {
        method: 'POST',
        body: {
          level, location_text: loc, description: desc, lat: coord.latitude, lng: coord.longitude,
          photo: photo && photo.base64 ? 'data:image/jpeg;base64,' + photo.base64 : null
        }
      });
      setLoc(''); setDesc(''); setPhoto(null); setCoord(null);
      Alert.alert('Report submitted', 'Thank you! An admin will verify it.');
      navigation.navigate('Details', { id: r.id });
    } catch (e) {
      Alert.alert('Could not submit', e.message);
    }
    setBusy(false);
  }

  return (
    <Screen scrollEnabled={!mapTouch}>
      <H>Report a flood</H>
      <Text style={{ fontWeight: '600', color: COLORS.ink, marginTop: 4 }}>Flood level</Text>
      <View style={{ marginTop: 6 }}>
        {Object.keys(LEVELS).map(k => (
          <TouchableOpacity key={k} onPress={() => setLevel(k)} style={{ flexDirection: 'row', alignItems: 'center', padding: 10, marginBottom: 6, borderRadius: 8, borderWidth: 2, borderColor: level === k ? LEVELS[k].color : COLORS.line, backgroundColor: '#fff' }}>
            <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: LEVELS[k].color, marginRight: 10 }} />
            <Text style={{ color: COLORS.ink, flex: 1 }}>{LEVELS[k].label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <PassLine level={level} />

      <Field label="Street or landmark" value={loc} onChangeText={setLoc} maxLength={120} placeholder="e.g. Rizal St. near the barangay hall" />
      <Field label="Details (optional)" value={desc} onChangeText={setDesc} maxLength={300} multiline />

      <Text style={{ fontWeight: '600', color: COLORS.ink, marginTop: 12, marginBottom: 6 }}>Photo (optional)</Text>
      {photo ? <Image source={{ uri: photo.uri }} style={{ width: '100%', height: 180, borderRadius: 8, marginBottom: 6 }} /> : null}
      <View style={{ flexDirection: 'row' }}>
        <Button title="Take photo" small onPress={() => choosePhoto(true)} color={COLORS.blue} style={{ marginRight: 8 }} />
        <Button title="Choose photo" small onPress={() => choosePhoto(false)} color={COLORS.blue} style={{ marginRight: 8 }} />
        {photo ? <Button title="Remove" small outline color={COLORS.red} onPress={() => setPhoto(null)} /> : null}
      </View>

      <Text style={{ fontWeight: '600', color: COLORS.ink, marginTop: 14 }}>Location</Text>
      <Muted>{coord ? 'Marked: ' + coord.latitude.toFixed(5) + ', ' + coord.longitude.toFixed(5) : 'Tap the map to mark the flooded spot, or use GPS.'}</Muted>
      <View onTouchStart={() => setMapTouch(true)} onTouchEnd={() => setMapTouch(false)} onTouchCancel={() => setMapTouch(false)} style={{ height: 260, marginVertical: 8, borderRadius: 10, overflow: 'hidden' }}>
        <MapView style={{ flex: 1 }} initialRegion={regionFor(config)} onPress={e => pick(e.nativeEvent.coordinate)}>
          <Circle center={{ latitude: b.center[0], longitude: b.center[1] }} radius={b.radiusMeters} strokeColor={COLORS.navy} strokeWidth={2} fillColor="rgba(74,163,223,0.08)" />
          {coord ? <Marker coordinate={coord} /> : null}
        </MapView>
      </View>
      <Button title="Use my location (GPS)" onPress={useGps} color={COLORS.blue} />
      <Button title={busy ? 'Submitting...' : 'Submit report'} onPress={submit} disabled={busy} style={{ marginTop: 12 }} />
      <Muted style={{ marginTop: 8 }}>Your report stays "Unverified" until a barangay admin confirms it.</Muted>
    </Screen>
  );
}
