export const COLORS = {
  navy: '#0b2a4a', blue: '#4aa3df', lblue: '#e8f3fb', orange: '#f59e0b', red: '#d62828',
  green: '#2e9e5b', bg: '#f3f7fb', ink: '#14263a', muted: '#5a6e82', line: '#d6e2ee', white: '#ffffff'
};

export const LEVELS = {
  ankle: { label: 'Ankle-deep (below 15 cm)', short: 'Ankle-deep', color: COLORS.green, pass: { Motorcycle: true, Car: true, Truck: true } },
  knee: { label: 'Knee-deep (15 to 50 cm)', short: 'Knee-deep', color: COLORS.orange, pass: { Motorcycle: false, Car: false, Truck: true } },
  waist: { label: 'Waist-deep or higher (50 cm+)', short: 'Waist-deep+', color: COLORS.red, pass: { Motorcycle: false, Car: false, Truck: false } }
};
export const VEHICLES = ['Motorcycle', 'Car', 'Truck'];
export const STATUS = { pending: 'Unverified', verified: 'Verified', rejected: 'Rejected', resolved: 'Resolved' };
export const STATUS_COLOR = { pending: '#7d8a97', verified: COLORS.green, rejected: COLORS.red, resolved: COLORS.blue };

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function fmt(t) {
  const d = new Date(t);
  let h = d.getHours();
  const ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return MONTHS[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear() + ' ' + h + ':' + String(d.getMinutes()).padStart(2, '0') + ' ' + ap;
}
export function shortDay(t) {
  const d = new Date(t);
  return MONTHS[d.getMonth()] + ' ' + d.getDate();
}
export function ago(t) {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return m + ' min ago';
  const h = Math.round(m / 60);
  return h < 24 ? h + ' hr ago' : Math.round(h / 24) + ' d ago';
}
export function distanceM(lat1, lng1, lat2, lng2) {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad, dLng = (lng2 - lng1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
export const activeReports = list => list.filter(r => r.status === 'pending' || r.status === 'verified');

export function regionFor(config) {
  const b = config.barangay;
  const delta = (b.radiusMeters * 2.8) / 111000;
  return { latitude: b.center[0], longitude: b.center[1], latitudeDelta: delta, longitudeDelta: delta };
}
