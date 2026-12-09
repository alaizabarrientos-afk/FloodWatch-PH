import React, { useState } from 'react';
import { Alert } from 'react-native';
import { api } from '../../api';
import { useAuth } from '../../AuthContext';
import { Button, Field, Screen, H } from '../../components';

export default function RegisterScreen() {
  const { login } = useAuth();
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '' });
  const [busy, setBusy] = useState(false);
  const set = k => v => setF(p => ({ ...p, [k]: v }));

  async function submit() {
    setBusy(true);
    try {
      login(await api('/auth/register', { method: 'POST', body: f }));
    } catch (e) {
      Alert.alert('Could not register', e.message);
      setBusy(false);
    }
  }

  return (
    <Screen>
      <H>Create an account</H>
      <Field label="Full name" value={f.name} onChangeText={set('name')} />
      <Field label="Email" value={f.email} onChangeText={set('email')} autoCapitalize="none" keyboardType="email-address" />
      <Field label="Mobile number (optional)" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
      <Field label="Password (at least 8 characters)" value={f.password} onChangeText={set('password')} secureTextEntry autoCapitalize="none" />
      <Button title={busy ? 'Creating...' : 'Register'} onPress={submit} disabled={busy} style={{ marginTop: 16 }} />
    </Screen>
  );
}
