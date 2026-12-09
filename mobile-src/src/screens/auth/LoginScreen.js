import React, { useState } from 'react';
import { View, Text, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { api } from '../../api';
import { useAuth } from '../../AuthContext';
import { Button, Field, Screen, Muted } from '../../components';
import { COLORS } from '../../theme';

export default function LoginScreen({ navigation }) {
  const { login, config } = useAuth();
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    try {
      login(await api('/auth/login', { method: 'POST', body: { email, password: pw } }));
    } catch (e) {
      Alert.alert('Login failed', e.message);
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <View style={{ alignItems: 'center', marginVertical: 20 }}>
          <Text style={{ fontSize: 54 }}>{'\uD83C\uDF0A'}</Text>
          <Text style={{ fontSize: 26, fontWeight: '800', color: COLORS.navy }}>FloodWatch PH</Text>
          <Muted>{config.barangay.name}</Muted>
        </View>
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
        <Field label="Password" value={pw} onChangeText={setPw} secureTextEntry autoCapitalize="none" />
        <View style={{ marginTop: 16 }}><Button title={busy ? 'Logging in...' : 'Log in'} onPress={submit} disabled={busy} /></View>
        <View style={{ marginTop: 10 }}><Button title="Create a resident account" onPress={() => navigation.navigate('Register')} outline /></View>
        <Muted style={{ textAlign: 'center', marginTop: 16 }}>Barangay admins log in here too.</Muted>
      </Screen>
    </KeyboardAvoidingView>
  );
}
