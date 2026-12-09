import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Alert, ActivityIndicator, StatusBar } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { api } from './src/api';
import { AuthProvider, useAuth } from './src/AuthContext';
import { Button } from './src/components';
import { COLORS } from './src/theme';

import LoginScreen from './src/screens/auth/LoginScreen';
import RegisterScreen from './src/screens/auth/RegisterScreen';
import HomeScreen from './src/screens/resident/HomeScreen';
import MapScreen from './src/screens/resident/MapScreen';
import ReportScreen from './src/screens/resident/ReportScreen';
import PassabilityScreen from './src/screens/resident/PassabilityScreen';
import HelpScreen from './src/screens/resident/HelpScreen';
import DetailsScreen from './src/screens/resident/DetailsScreen';
import AdminDashboard from './src/screens/admin/AdminDashboard';
import AdminReports from './src/screens/admin/AdminReports';
import AdminVerify from './src/screens/admin/AdminVerify';
import AdminHazard from './src/screens/admin/AdminHazard';
import AdminAnnounce from './src/screens/admin/AdminAnnounce';
import AdminAnalytics from './src/screens/admin/AdminAnalytics';
import ResidentsListScreen from './src/screens/admin/ResidentsListScreen';
import ResidentDetailsScreen from './src/screens/admin/ResidentDetailsScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function LogoutButton() {
  const { logout } = useAuth();
  return <Button title="Log out" small color={COLORS.blue} onPress={logout} style={{ marginRight: 12 }} />;
}

const icon = e => ({ color }) => <Text style={{ fontSize: 18, color }}>{e}</Text>;

const tabOptions = {
  headerStyle: { backgroundColor: COLORS.navy },
  headerTintColor: '#fff',
  headerRight: () => <LogoutButton />,
  tabBarActiveTintColor: COLORS.navy,
  tabBarLabelStyle: { fontSize: 10 }
};

// Shows an alert on this phone when an admin posts a new announcement (checks every 8 seconds).
function LiveAlerts() {
  const lastId = useRef(null);
  useEffect(() => {
    let stop = false;
    async function check() {
      try {
        const list = await api('/announcements');
        const top = list.length ? list[0] : null;
        if (lastId.current === null) lastId.current = top ? top.id : 0;
        else if (top && top.id > lastId.current) {
          lastId.current = top.id;
          if (!stop) Alert.alert('\u26A0\uFE0F ' + top.title, top.body);
        }
      } catch (e) { /* ignore network errors */ }
    }
    check();
    const t = setInterval(check, 8000);
    return () => { stop = true; clearInterval(t); };
  }, []);
  return null;
}

function ResidentTabs() {
  return (
    <>
      <LiveAlerts />
      <Tab.Navigator screenOptions={tabOptions}>
        <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'FloodWatch PH', tabBarLabel: 'Home', tabBarIcon: icon('\uD83C\uDFE0') }} />
        <Tab.Screen name="Map" component={MapScreen} options={{ title: 'Live flood map', tabBarIcon: icon('\uD83D\uDDFA\uFE0F') }} />
        <Tab.Screen name="Report" component={ReportScreen} options={{ title: 'Report flood', tabBarIcon: icon('\u2795') }} />
        <Tab.Screen name="Roads" component={PassabilityScreen} options={{ title: 'Road passability', tabBarIcon: icon('\uD83D\uDEE3\uFE0F') }} />
        <Tab.Screen name="Help" component={HelpScreen} options={{ title: 'Evacuation & contacts', tabBarIcon: icon('\uD83C\uDFEB') }} />
      </Tab.Navigator>
    </>
  );
}

function AdminTabs() {
  return (
    <Tab.Navigator screenOptions={tabOptions}>
      <Tab.Screen name="Dashboard" component={AdminDashboard} options={{ title: 'Admin dashboard', tabBarIcon: icon('\uD83D\uDCCA') }} />
      <Tab.Screen name="Reports" component={AdminReports} options={{ title: 'Report management', tabBarIcon: icon('\uD83D\uDCDD') }} />
      <Tab.Screen name="Verify" component={AdminVerify} options={{ title: 'Verification queue', tabBarIcon: icon('\u2705') }} />
      <Tab.Screen name="Hazard" component={AdminHazard} options={{ title: 'Hazard map', tabBarIcon: icon('\uD83C\uDF0A') }} />
      <Tab.Screen name="Announce" component={AdminAnnounce} options={{ title: 'Announcements', tabBarIcon: icon('\uD83D\uDCE2') }} />
      <Tab.Screen name="Analytics" component={AdminAnalytics} options={{ title: 'Analytics', tabBarIcon: icon('\uD83D\uDCC8') }} />
    </Tab.Navigator>
  );
}

function Splash({ children }) {
  return (
    <View style={{ flex: 1, backgroundColor: COLORS.navy, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <Text style={{ fontSize: 64 }}>{'\uD83C\uDF0A'}</Text>
      <Text style={{ color: '#fff', fontSize: 28, fontWeight: '800', marginTop: 8 }}>FloodWatch PH</Text>
      <Text style={{ color: '#cfe3f3', marginTop: 4, textAlign: 'center' }}>Crowdsourced flood and road passability monitoring</Text>
      {children}
    </View>
  );
}

function Root() {
  const { user, booting, bootError, boot } = useAuth();
  const [minTime, setMinTime] = useState(false);
  useEffect(() => { const t = setTimeout(() => setMinTime(true), 1200); return () => clearTimeout(t); }, []);

  if (booting || !minTime) return <Splash><ActivityIndicator color="#fff" style={{ marginTop: 24 }} /></Splash>;
  if (bootError) {
    return (
      <Splash>
        <Text style={{ color: '#ffd1d1', textAlign: 'center', marginVertical: 20 }}>{bootError}</Text>
        <Button title="Try again" onPress={boot} color={COLORS.blue} />
      </Splash>
    );
  }

  return (
    <Stack.Navigator>
      {user ? (
        <>
          <Stack.Screen name="Main" component={user.role === 'admin' ? AdminTabs : ResidentTabs} options={{ headerShown: false }} />
          <Stack.Screen name="Details" component={DetailsScreen} options={{ title: 'Report details', headerStyle: { backgroundColor: COLORS.navy }, headerTintColor: '#fff' }} />
          <Stack.Screen name="ResidentsList" component={ResidentsListScreen} options={{ title: 'Registered residents', headerStyle: { backgroundColor: COLORS.navy }, headerTintColor: '#fff' }} />
          <Stack.Screen name="ResidentDetails" component={ResidentDetailsScreen} options={{ title: 'Resident details', headerStyle: { backgroundColor: COLORS.navy }, headerTintColor: '#fff' }} />
        </>
      ) : (
        <>
          <Stack.Screen name="Login" component={LoginScreen} options={{ title: 'Log in', headerStyle: { backgroundColor: COLORS.navy }, headerTintColor: '#fff' }} />
          <Stack.Screen name="Register" component={RegisterScreen} options={{ title: 'Register', headerStyle: { backgroundColor: COLORS.navy }, headerTintColor: '#fff' }} />
        </>
      )}
    </Stack.Navigator>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <AuthProvider>
        <NavigationContainer>
          <Root />
        </NavigationContainer>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
