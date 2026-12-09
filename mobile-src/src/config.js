import Constants from 'expo-constants';

// In Expo Go the app finds your PC's Wi-Fi IP by itself (same IP that serves the QR code).
// If that guess is wrong, change FALLBACK_API, or change it inside the app:
// Login screen -> "Server" link, or Settings -> Server Address.
const FALLBACK_API = 'http://192.168.1.5:3000';
const host = String((Constants.expoConfig && Constants.expoConfig.hostUri) || '').split(':')[0];
export const DEFAULT_API = host && !/exp\.direct|localhost|127\.0\.0\.1/.test(host) ? 'http://' + host + ':3000' : FALLBACK_API;
