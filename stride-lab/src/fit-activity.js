import {Decoder, Stream} from '@garmin/fitsdk';

export function parseFit(buffer) {
  const stream = Stream.fromArrayBuffer(buffer);
  const decoder = new Decoder(stream);
  if (!decoder.isFIT() || !decoder.checkIntegrity()) {
    throw new Error('This FIT file is incomplete or unreadable. Try exporting the original activity again.');
  }
  const {messages, errors} = decoder.read();
  if (errors.length) throw new Error('The watch records in this FIT file could not be decoded.');
  const records = messages.recordMesgs ?? [];
  const sessions = messages.sessionMesgs ?? [];
  const timers = (messages.eventMesgs ?? [])
    .filter(event => event.event === 'timer' && event.timestamp instanceof Date &&
      (event.eventType === 'start' || event.eventType?.startsWith?.('stop')))
    .sort((a,b) => a.timestamp - b.timestamp);

  const segments = [];
  let points = [], paused = false, nextTimer = 0;
  function finishSegment() {
    if (points.length) segments.push(points);
    points = [];
  }
  for (const record of records) {
    const time = record.timestamp?.getTime();
    if (!Number.isFinite(time)) continue;
    while (nextTimer < timers.length && timers[nextTimer].timestamp <= time) {
      const stop = timers[nextTimer++].eventType !== 'start';
      if (paused !== stop) finishSegment();
      paused = stop;
    }
    if (paused) continue;
    if (points.length && time < points.at(-1).time) finishSegment();
    const hr = record.heartRate;
    const speed = record.enhancedSpeed ?? record.speed;
    const point = {time, hr:hr >= 30 && hr <= 240 ? hr : null,
      speed:Number.isFinite(speed) && speed >= 0 ? speed : null,
      distance:Number.isFinite(record.distance) && record.distance >= 0 ? record.distance : null};
    const last = points.at(-1);
    if (last?.time === time) {
      for (const key of ['hr','speed','distance']) last[key] = point[key] ?? last[key];
    } else points.push(point);
  }
  finishSegment();
  if (!segments.some(segment => segment.length >= 2)) {
    throw new Error('This FIT has no series of timed activity samples. You can still analyze the video alone.');
  }
  const firstSample = segments.reduce((first, segment) => Math.min(first, segment[0].time), Infinity);
  const start = sessions.reduce((first, session) =>
    Math.min(first, session.startTime?.getTime() ?? first), firstSample);
  return {format:'fit', segments, start, treadmill:sessions.length > 0 && sessions.every(s => s.subSport === 'treadmill')};
}
