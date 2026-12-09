# FloodWatch PH Mobile (Expo / React Native)

Mobile app for residents and barangay admins. It talks to the FloodWatch PH server in the parent folder.

## Setup
1. Make sure the **server is running** (`npm start` in the main FloodWatch-PH folder).
2. In the main FloodWatch-PH folder, create the Expo app:
   ```bash
   npx create-expo-app@latest mobile --template blank
   cd mobile
   npx expo install react-native-maps expo-location expo-image-picker expo-secure-store react-native-screens react-native-safe-area-context @react-navigation/native @react-navigation/native-stack @react-navigation/bottom-tabs
   ```
3. Copy `App.js` and the whole `src` folder from `mobile-src` into `mobile` (replace the default `App.js`).
4. Open `mobile/src/config.js` and set `API_URL` to your computer's local IP, for example `http://192.168.1.5:3000`
   (Windows: run `ipconfig` and use the IPv4 Address). Phone and computer must be on the same Wi-Fi.
5. Start the app:
   ```bash
   npx expo start
   ```
   Scan the QR code with **Expo Go** on your phone.

## Troubleshooting
- "Cannot reach the server": wrong `API_URL`, different Wi-Fi, or Windows Firewall blocking Node.js (allow it on Private networks).
- `localhost` does not work on a phone; always use the computer's IP.
- The map shows a blank grid in Expo Go on some Android phones: update Google Play Services, or test on iOS / an emulator.
