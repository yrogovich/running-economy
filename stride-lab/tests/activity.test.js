import test from 'node:test';
import assert from 'node:assert/strict';
import {elapsedSeconds, elapsedLabel, matchActivity, zonedTime} from '../dist/activity.js';

const point = (seconds, hr = null) => ({time:seconds * 1000, lat:0, lon:seconds * 0.000025, hr});
const track = (...segments) => ({segments, start:segments[0][0].time});

test('matches the clip interval with partially overlapping GPS samples and time-weighted heart rate', () => {
 const activity = track([point(0,100), point(5,110), point(15,130), point(25,220)]);
 assert.deepEqual(matchActivity(activity, 2500, 10),
  {offsetSeconds:2.5, durationSeconds:10, speedKmh:10, averageHeartRateBpm:115});
});

test('requires one continuous segment covering the entire clip', () => {
 const activity = track([point(0), point(10)], [point(11), point(20)]);
 for (const [start, seconds] of [[-1000,5],[8000,5],[18000,5],[2000,0],[NaN,5]]) {
  assert.equal(matchActivity(activity, start, seconds), null);
 }
 assert.equal(matchActivity(track([point(0),point(20)]), 2000, 5), null);
 assert.equal(matchActivity(track([point(0),point(10)], [point(4),point(11)]), 1000, 5), null);
});

test('missing sensors and implausible speed remain absent', () => {
 const activity = track([point(0,120),point(5,130),point(10)]);
 assert.equal(matchActivity(activity, 0, 10).averageHeartRateBpm, null);
 const stationary = track([point(0,140), {...point(6,140), lon:0}]);
 assert.equal(matchActivity(stationary,0,6).speedKmh,null);
 assert.equal(matchActivity(stationary,0,6).averageHeartRateBpm,140);
});

test('aligns timezone-qualified video dates and distinguishes zero elapsed from no input', () => {
 assert.equal(zonedTime('2026-11-30T12:34:56+0100'), zonedTime('2026-11-30T11:34:56Z'));
 assert.equal(zonedTime('2026-11-30T12:34:56'), null);
 assert.equal(elapsedSeconds('0:00'), 0);
 assert.equal(elapsedSeconds('75:09'), 4509);
 assert.equal(elapsedLabel(4509), '75:09');
 for (const input of ['', '0:60', '-1:10', '12m', '1:2']) assert.equal(elapsedSeconds(input), null);
});
