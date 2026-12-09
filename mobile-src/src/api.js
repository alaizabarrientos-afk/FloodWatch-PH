import * as SecureStore from 'expo-secure-store';
import { API_URL } from './config';

let token = null;
let onUnauthorized = null;

export const setToken = t => { token = t; };
export const setOnUnauthorized = fn => { onUnauthorized = fn; };
export const photoUrl = p => (p ? API_URL + p : null);

export async function saveToken(t) {
  if (t) await SecureStore.setItemAsync('fw_token', t);
  else await SecureStore.deleteItemAsync('fw_token');
}
export async function loadToken() {
  try { return await SecureStore.getItemAsync('fw_token'); } catch (e) { return null; }
}

export async function api(path, opts) {
  const { method = 'GET', body } = opts || {};
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;

  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 15000);
  let res;
  try {
    res = await fetch(API_URL + '/api' + path, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: ctl.signal });
  } catch (e) {
    throw new Error('Cannot reach the server. Check your Wi-Fi and the API_URL in src/config.js.');
  } finally {
    clearTimeout(timer);
  }
  let data = null;
  try { data = await res.json(); } catch (e) { /* no body */ }
  if (!res.ok) {
    if (res.status === 401 && token && !path.startsWith('/auth/') && onUnauthorized) onUnauthorized();
    throw new Error((data && data.error) || 'Request failed (' + res.status + ')');
  }
  return data;
}
