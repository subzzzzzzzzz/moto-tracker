import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert as RNAlert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Camera, GeoJSONSource, Layer, Map, type CameraRef } from '@maplibre/maplibre-react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { MAP_STYLE } from './config';
import { rideClient } from './rideClient';
import { ageSec, boundsOf, formatAge, kmh, toFeatureCollection } from './riders';
import { isTracking, startTracking, stopTracking } from './tracking/tracking';
import { batteryPercent, lastBattery } from './tracking/battery';
import type { AlertMsg, ConnStatus, RiderState } from './types';

const ALERT_TEXT: Record<AlertMsg['type'], (a: AlertMsg, name: string) => string> = {
  gap: (a, n) => `${n} is ${a.detail.gapM} m behind the rider ahead`,
  offroute: (a, n) => `${n} is ${a.detail.offRouteM} m off route`,
  quiet: (a, n) => `${n} has gone quiet (${a.detail.ageSec}s)`,
  battery: (a, n) => `${n} battery at ${a.detail.level}%`,
};

export function RideScreen({ userId, rideId, onLeave }: { userId: string; rideId: string; onLeave: () => void }) {
  const [riders, setRiders] = useState<RiderState[]>([]);
  const [status, setStatus] = useState<ConnStatus>(rideClient.status);
  const [alerts, setAlerts] = useState<{ id: number; text: string; at: number }[]>([]);
  const [tracking, setTracking] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [follow, setFollow] = useState<'me' | 'all'>('all');
  const cam = useRef<CameraRef>(null);
  const names = useRef(new globalThis.Map<string, string>());

  useEffect(() => {
    void activateKeepAwakeAsync('ride');
    rideClient.setBatterySource(lastBattery);
    void batteryPercent();
    void isTracking().then(setTracking);
    const offR = rideClient.onRiders((list) => {
      for (const r of list) names.current.set(r.userId, r.name);
      setRiders(list);
    });
    const offS = rideClient.onStatus(setStatus);
    const offA = rideClient.onAlert((a) => {
      const name = names.current.get(a.userId) ?? a.userId;
      setAlerts((prev) => [{ id: Date.now() + Math.random(), text: ALERT_TEXT[a.type](a, name), at: Date.now() }, ...prev].slice(0, 8));
    });
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      offR();
      offS();
      offA();
      clearInterval(tick);
      void deactivateKeepAwake('ride');
    };
  }, []);

  const me = riders.find((r) => r.userId === userId);

  // Camera: show all riders, or follow my own position.
  useEffect(() => {
    if (follow === 'me' && me?.pos) {
      cam.current?.easeTo({ center: [me.pos.lng, me.pos.lat], zoom: 15, duration: 800 });
    } else if (follow === 'all') {
      const b = boundsOf(riders);
      if (b) cam.current?.fitBounds(b, { padding: { top: 40, right: 40, bottom: 40, left: 40 }, duration: 800 });
    }
    // re-run only when positions change meaningfully
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [follow, me?.pos?.seq, riders.length]);

  const fc = useMemo(() => toFeatureCollection(riders, now), [riders, now]);
  const routeFc = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: rideClient.route.length >= 2 ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: rideClient.route } }] : [],
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [riders.length, status],
  );

  const stop = async () => {
    await stopTracking();
    rideClient.disconnect();
    setTracking(false);
    onLeave();
  };

  const ordered = [...riders].sort((a, b) => (b.pos?.ts ?? 0) - (a.pos?.ts ?? 0));
  const statusColor = status === 'online' ? '#2b8a3e' : status === 'offline' ? '#e03131' : '#f08c00';

  return (
    <View style={s.root}>
      <View style={s.strip}>
        <Text style={[s.pill, { backgroundColor: statusColor }]}>{status}</Text>
        <Text style={s.stripText}>{tracking ? 'tracking on' : 'tracking OFF'}</Text>
        <Text style={s.stripText}>sent {rideClient.sent}</Text>
        <Text style={s.stripText}>queued {rideClient.queued}</Text>
        <Text style={s.stripText}>{ride(me, now)}</Text>
      </View>

      <View style={s.mapWrap}>
        <Map style={s.map} mapStyle={MAP_STYLE}>
          <Camera ref={cam} initialViewState={{ center: [77.59, 12.97], zoom: 11 }} />
          <GeoJSONSource id="route" data={routeFc}>
            <Layer type="line" id="route-line" style={{ lineColor: '#4263eb', lineWidth: 4, lineOpacity: 0.7 }} />
          </GeoJSONSource>
          <GeoJSONSource id="riders" data={fc}>
            <Layer type="circle" id="riders-dot" style={{ circleRadius: 9, circleColor: ['get', 'color'], circleStrokeColor: '#ffffff', circleStrokeWidth: 2 }} />
            <Layer
              type="symbol"
              id="riders-label"
              style={{ textField: ['get', 'name'], textSize: 12, textOffset: [0, 1.6], textHaloColor: '#ffffff', textHaloWidth: 1.5, textAllowOverlap: true }}
            />
          </GeoJSONSource>
        </Map>
        <View style={s.mapButtons}>
          <Pressable style={[s.chip, follow === 'all' && s.chipOn]} onPress={() => setFollow('all')}>
            <Text style={s.chipText}>All</Text>
          </Pressable>
          <Pressable style={[s.chip, follow === 'me' && s.chipOn]} onPress={() => setFollow('me')}>
            <Text style={s.chipText}>Me</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView style={s.panel} contentContainerStyle={{ padding: 12, gap: 6 }}>
        <Text style={s.h}>Ride {rideId}: {riders.length} riders</Text>
        {alerts.map((a) => (
          <Text key={a.id} style={s.alert}>
            {new Date(a.at).toLocaleTimeString()}  {a.text}
          </Text>
        ))}
        {ordered.map((r) => {
          const a = ageSec(r, now);
          return (
            <View key={r.userId} style={s.row}>
              <Text style={s.rowName}>
                {r.name}
                {r.userId === userId ? ' (you)' : ''}
                {r.role !== 'rider' ? `  ${r.role}` : ''}
              </Text>
              <Text style={[s.rowAge, a !== undefined && a > 30 && { color: '#e03131' }]}>{formatAge(a)}</Text>
              <Text style={s.rowMeta}>{kmh(r.pos?.speed)}  {r.pos?.battery !== undefined ? `${r.pos.battery}%` : ''}</Text>
            </View>
          );
        })}
      </ScrollView>

      <Pressable
        style={s.stopBtn}
        onPress={() =>
          RNAlert.alert('Leave ride?', 'Tracking stops on this phone.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Leave ride', style: 'destructive', onPress: () => void stop() },
          ])
        }
      >
        <Text style={s.stopText}>Leave ride</Text>
      </Pressable>
    </View>
  );
}

function ride(me: RiderState | undefined, now: number): string {
  const a = me ? ageSec(me, now) : undefined;
  return a === undefined ? 'no fix yet' : `my fix ${formatAge(a)}`;
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fff' },
  strip: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center', paddingHorizontal: 12, paddingTop: 48, paddingBottom: 8, backgroundColor: '#f1f3f5' },
  pill: { color: '#fff', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, overflow: 'hidden', fontWeight: '700' },
  stripText: { fontSize: 12, color: '#343a40' },
  mapWrap: { flex: 1.2 },
  map: { flex: 1 },
  mapButtons: { position: 'absolute', right: 8, top: 8, gap: 8 },
  chip: { backgroundColor: '#fff', borderRadius: 18, minWidth: 56, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#adb5bd' },
  chipOn: { backgroundColor: '#d0ebff', borderColor: '#1c7ed6' },
  chipText: { fontWeight: '700', color: '#212529' },
  panel: { flex: 1 },
  h: { fontWeight: '700', fontSize: 15 },
  alert: { backgroundColor: '#fff3bf', padding: 6, borderRadius: 6, fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#ced4da' },
  rowName: { flex: 1, fontSize: 14 },
  rowAge: { width: 70, fontSize: 13, color: '#2b8a3e' },
  rowMeta: { width: 100, fontSize: 12, color: '#495057', textAlign: 'right' },
  stopBtn: { margin: 12, minHeight: 56, borderRadius: 12, backgroundColor: '#e03131', alignItems: 'center', justifyContent: 'center' },
  stopText: { color: '#fff', fontSize: 18, fontWeight: '700' },
});
