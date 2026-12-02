import test from 'node:test';
import assert from 'node:assert/strict';
import {Encoder, Profile} from '@garmin/fitsdk';
import {parseFit} from '../dist/vendor/fit-activity.js';
import {matchActivity} from '../dist/activity.js';

const start = Date.parse('2026-11-30T10:00:00Z');
function treadmill(records, events = []) {
 const encoder = new Encoder();
 const time = seconds => new Date(start + seconds * 1000);
 encoder.onMesg(Profile.MesgNum.FILE_ID, {type:'activity', timeCreated:time(0)});
 for (const [seconds, fields] of records) {
  encoder.onMesg(Profile.MesgNum.RECORD, {timestamp:time(seconds), ...fields});
 }
 for (const [seconds, eventType] of events) {
  encoder.onMesg(Profile.MesgNum.EVENT, {timestamp:time(seconds), event:'timer', eventType});
 }
 encoder.onMesg(Profile.MesgNum.SESSION, {startTime:time(0),sport:'running',subSport:'treadmill'});
 return Uint8Array.from(encoder.close()).buffer;
}

test('indoor FIT matches the video against session time without coordinates', () => {
 const activity = parseFit(treadmill([[2,{enhancedSpeed:3,heartRate:130}],[12,{enhancedSpeed:3,heartRate:150}]]));
 assert.equal(activity.start, start);
 assert.equal(activity.treadmill, true);
 assert.equal(activity.format, 'fit');
 assert.deepEqual(matchActivity(activity, start+4000, 6), {
  offsetSeconds:4,durationSeconds:6,speedKmh:10.8,averageHeartRateBpm:140
 });
});
test('standard watch speed and cumulative distance both supply indoor pace', () => {
 for (const fields of [[{speed:2.5},{speed:2.5}], [{distance:100},{distance:125}]]) {
  const activity = parseFit(treadmill([[0,fields[0]],[10,fields[1]]]));
  const match = matchActivity(activity, start, 10);
  assert.equal(match.speedKmh, 9);
  assert.equal(match.averageHeartRateBpm, null);
 }
});
test('heart-rate-only and reset distance records produce no invented pace', () => {
 for (const distances of [[{},{}],[{distance:50},{distance:0}]]) {
  const records = distances.map((fields,i) => [i*6,{...fields,heartRate:146}]);
  const match = matchActivity(parseFit(treadmill(records)), start, 6);
  assert.equal(match.speedKmh,null);
  assert.equal(match.averageHeartRateBpm,146);
 }
});
test('a short watch pause splits tracking even inside the usual sample gap', () => {
 const records = [0,4,6,8,10,15].map(s => [s,{speed:3}]);
 const activity = parseFit(treadmill(records, [[5,'stopAll'],[9,'start']]));
 assert.equal(matchActivity(activity,start+4000,6),null);
 assert.equal(matchActivity(activity,start+10000,5).speedKmh,10.8);
});
test('refuses corrupted FITs and summary-only sessions', () => {
 assert.throws(() => parseFit(treadmill([])), /timed activity/);
 const broken = new Uint8Array(treadmill([[1,{speed:3}],[6,{speed:3}]]));
 broken[broken.length-4] ^= 8;
 assert.throws(() => parseFit(broken.buffer), /unreadable/);
});

test('interleaved watch streams align without extrapolating or bridging a sensor dropout', () => {
 const records = [[0,{distance:0}], [1,{heartRate:140}], [5,{distance:15}],
  [9,{heartRate:156}], [10,{distance:30}], [15,{distance:45}], [22,{distance:66}], [28,{heartRate:180}]];
 const activity = parseFit(treadmill(records));
 const match = matchActivity(activity,start+1000,8);
 assert.equal(match.speedKmh,10.8);
 assert.equal(match.averageHeartRateBpm,148);
 assert.equal(matchActivity(activity,start+10000,10).averageHeartRateBpm,null);
 assert.equal(matchActivity(activity,start+22000,5).speedKmh,null);
});
