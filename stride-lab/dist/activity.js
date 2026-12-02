// Use elapsed wall-clock time throughout, including pauses between track segments.
const maxGapMs = 15000;
export function zonedTime(value) {
 if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:?\d\d)$/i.test(value)) return null;
 const ms = Date.parse(value);
 return Number.isFinite(ms) ? ms : null;
}

export function parseGpx(xml) {
 const doc = new DOMParser().parseFromString(xml, 'application/xml');
 if (doc.documentElement.localName !== 'gpx' || doc.getElementsByTagName('parsererror').length) {
  throw new Error('Choose a GPX activity exported from Strava.');
 }
 const segments = [];
 for (const track of doc.documentElement.children) {
  if (track.localName !== 'trk') continue;
  for (const segment of track.children) {
   if (segment.localName !== 'trkseg') continue;
   let points = [];
   for (const node of segment.children) {
    if (node.localName !== 'trkpt') continue;
    const time = zonedTime([...node.children].find(child => child.localName === 'time')?.textContent.trim());
    const coordinate = name => {
     const raw = node.getAttribute(name)?.trim();
     return raw ? Number(raw) : NaN;
    };
    const lat = coordinate('lat'), lon = coordinate('lon');
    const valid = time !== null && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
    if (!valid || (points.length && time <= points.at(-1).time)) {
     if (points.length) segments.push(points);
     points = [];
    }
    if (!valid) continue;
    const hr = Number(node.getElementsByTagNameNS('*', 'hr')[0]?.textContent);
    points.push({time, lat, lon, hr: hr >= 30 && hr <= 240 ? hr : null});
   }
   if (points.length) segments.push(points);
  }
 }
 if (!segments.some(points => points.length >= 2)) {
  throw new Error('No timed GPS track found. Export your recorded activity, or continue with video only.');
 }
 return {format:'gpx', segments, start: segments.reduce((start, points) => Math.min(start, points[0].time), Infinity)};
}

export function elapsedSeconds(value) {
 const parts = value.trim().split(':');
 if (!/^\d+:([0-5]\d)$/.test(value.trim())) return null;
 return Number(parts[0]) * 60 + Number(parts[1]);
}

export function elapsedLabel(seconds) {
 const whole = Math.floor(seconds);
 return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0');
}

function distanceMetres(a, b) {
 const radians = Math.PI / 180;
 const h = Math.sin((b.lat - a.lat) * radians / 2) ** 2
  + Math.cos(a.lat * radians) * Math.cos(b.lat * radians) * Math.sin((b.lon - a.lon) * radians / 2) ** 2;
 return 12742000 * Math.asin(Math.sqrt(Math.min(1, h)));
}

// Some watches emit independent sensor streams as interleaved FIT records.
function alignFitSamples(records) {
 const aligned = records.map(record => ({...record}));
 for (const field of ['hr', 'speed', 'distance']) {
  let previous = -1;
  for (let next = 0; next < records.length; next++) {
   if (!Number.isFinite(records[next][field])) continue;
   if (previous >= 0 && next > previous + 1) {
    const a = records[previous], b = records[next];
    const gap = b.time - a.time;
    if (gap > 0 && gap <= maxGapMs && (field !== 'distance' || b.distance >= a.distance)) {
     for (let i = previous + 1; i < next; i++) {
      const fraction = (records[i].time - a.time) / gap;
      aligned[i][field] = a[field] + fraction * (b[field] - a[field]);
     }
    }
   }
   previous = next;
  }
 }
 return aligned;
}

export function matchActivity(activity, start, seconds) {
 if (!Number.isFinite(start) || !Number.isFinite(seconds) || seconds <= 0) return null;
 const end = start + seconds * 1000;
 const overlapping = activity.segments.filter(points => points[0].time < end && points.at(-1).time > start);
 if (overlapping.length !== 1) return null;
 const points = activity.format === 'fit' ? alignFitSamples(overlapping[0]) : overlapping[0];
 if (start < points[0].time || end > points.at(-1).time) return null;
 let distance = 0, distanceTime = 0, heartTotal = 0, heartTime = 0;
 for (let i = 1; i < points.length; i++) {
  const a = points[i-1], b = points[i];
  if (b.time <= start) continue;
  if (a.time >= end) break;
  const gap = b.time - a.time;
  if (gap > maxGapMs) return null;
  const from = Math.max(a.time, start), to = Math.min(b.time, end);
  const duration = to - from;
  const midpoint = ((from - a.time) + duration / 2) / gap;
  let metres = null;
  if (activity.format !== 'fit') {
   metres = distanceMetres(a, b) * duration / gap;
  } else if (Number.isFinite(a.speed) && Number.isFinite(b.speed)) {
   metres = (a.speed + midpoint * (b.speed - a.speed)) * duration / 1000;
  } else if (Number.isFinite(a.distance) && Number.isFinite(b.distance) && b.distance >= a.distance) {
   metres = (b.distance - a.distance) * duration / gap;
  }
  if (metres !== null) {
   distance += metres;
   distanceTime += duration;
  }
  if (a.hr !== null && b.hr !== null) {
   heartTotal += duration * (a.hr + midpoint * (b.hr - a.hr));
   heartTime += duration;
  }
 }
 const speed = distanceTime >= seconds * 1000 * .999999 ? distance / seconds * 3.6 : null;
 return {
  offsetSeconds: (start - activity.start) / 1000, durationSeconds: seconds,
  speedKmh: speed >= 3 && speed <= 30 ? Number(speed.toFixed(1)) : null,
  averageHeartRateBpm: heartTime >= seconds * 1000 * .8 ? Math.round(heartTotal / heartTime) : null
 };
}
