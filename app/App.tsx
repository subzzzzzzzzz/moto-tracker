import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { RideScreen } from './src/RideScreen';
import { rideClient } from './src/rideClient';
import { loadSettings, saveSettings, type Settings } from './src/settings';
import { ensurePermissions, startTracking } from './src/tracking/tracking';
import type { Role } from './src/types';

const ROLES: Role[] = ['rider', 'lead', 'sweep'];

export default function App() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [busy, setBusy] = useState(false);
  const [inRide, setInRide] = useState(false);

  useEffect(() => {
    void loadSettings().then(setSettings);
  }, []);

  if (!settings) return <View style={s.center}><ActivityIndicator /></View>;

  const set = (patch: Partial<Settings>) => setSettings({ ...settings, ...patch });
  const base = settings.url.replace(/\/+$/, '');

  const createRide = async () => {
    setBusy(true);
    try {
      // Phase 0 dev endpoint. A short straight test route is not created here; positions still flow.
      const res = await fetch(`${base}/dev/rides`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: settings.rideId }),
      });
      if (!res.ok) throw new Error(`Server answered ${res.status}`);
      Alert.alert('Ride created', `Others can now join "${settings.rideId}".`);
    } catch (e) {
      Alert.alert('Could not create ride', String((e as Error).message));
    } finally {
      setBusy(false);
    }
  };

  const join = async () => {
    if (!settings.name.trim()) return Alert.alert('Enter your name first');
    setBusy(true);
    try {
      await saveSettings(settings);
      const perm = await ensurePermissions();
      if (!perm.ok) {
        Alert.alert('Permission needed', perm.reason);
        return;
      }
      await rideClient.connect({ url: base, rideId: settings.rideId, userId: settings.userId, name: settings.name.trim(), role: settings.role });
      await startTracking();
      setInRide(true);
    } catch (e) {
      Alert.alert('Could not join', String((e as Error).message));
    } finally {
      setBusy(false);
    }
  };

  if (inRide) {
    return (
      <>
        <StatusBar style="dark" />
        <RideScreen userId={settings.userId} rideId={settings.rideId} onLeave={() => setInRide(false)} />
      </>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={s.form} keyboardShouldPersistTaps="handled">
        <Text style={s.title}>Moto Tracker</Text>
        <Text style={s.sub}>Phase 0 test build</Text>

        <Text style={s.label}>Server URL</Text>
        <TextInput style={s.input} value={settings.url} onChangeText={(url) => set({ url })} autoCapitalize="none" autoCorrect={false} keyboardType="url" />

        <Text style={s.label}>Ride ID</Text>
        <TextInput style={s.input} value={settings.rideId} onChangeText={(rideId) => set({ rideId })} autoCapitalize="none" autoCorrect={false} />

        <Text style={s.label}>Your name</Text>
        <TextInput style={s.input} value={settings.name} onChangeText={(name) => set({ name })} />

        <Text style={s.label}>Role</Text>
        <View style={s.roles}>
          {ROLES.map((r) => (
            <Pressable key={r} style={[s.role, settings.role === r && s.roleOn]} onPress={() => set({ role: r })}>
              <Text style={s.roleText}>{r}</Text>
            </Pressable>
          ))}
        </View>

        <Pressable style={[s.btn, s.btnAlt]} onPress={() => void createRide()} disabled={busy}>
          <Text style={s.btnAltText}>Create test ride</Text>
        </Pressable>
        <Pressable style={s.btn} onPress={() => void join()} disabled={busy}>
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>Join ride and start tracking</Text>}
        </Pressable>
        <Text style={s.note}>
          Choose "Allow all the time" for location. Tracking stays on only while you are in the ride and stops when you leave it.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  form: { padding: 20, paddingTop: 72, gap: 8 },
  title: { fontSize: 28, fontWeight: '800' },
  sub: { color: '#868e96', marginBottom: 12 },
  label: { fontWeight: '600', marginTop: 8 },
  input: { borderWidth: 1, borderColor: '#adb5bd', borderRadius: 8, padding: 12, fontSize: 16 },
  roles: { flexDirection: 'row', gap: 8 },
  role: { flex: 1, minHeight: 48, borderRadius: 8, borderWidth: 1, borderColor: '#adb5bd', alignItems: 'center', justifyContent: 'center' },
  roleOn: { backgroundColor: '#d0ebff', borderColor: '#1c7ed6' },
  roleText: { fontWeight: '700' },
  btn: { marginTop: 16, minHeight: 56, borderRadius: 12, backgroundColor: '#1c7ed6', alignItems: 'center', justifyContent: 'center' },
  btnText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  btnAlt: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#1c7ed6' },
  btnAltText: { color: '#1c7ed6', fontSize: 17, fontWeight: '700' },
  note: { color: '#868e96', fontSize: 12, marginTop: 8 },
});
