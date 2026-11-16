import test from 'node:test';
import assert from 'node:assert/strict';
import {shoeSurfaceAngle,measureShoeAngle} from '../dist/shoe-angle.js';
const ground=[{x:0,y:100},{x:100,y:100}];
test('shoe angle has toe-up sign on both sides and ground endpoint orders',()=>{
 const p=[...ground,{x:20,y:100},{x:60,y:80}];
 const angle=shoeSurfaceAngle(p);assert.ok(Math.abs(angle-26.565)<.001);
 assert.equal(shoeSurfaceAngle([ground[1],ground[0],p[2],p[3]]),angle);
 assert.equal(shoeSurfaceAngle([...ground,{x:80,y:100},{x:40,y:80}]),angle);
 assert.equal(shoeSurfaceAngle([...ground,{x:20,y:80},{x:60,y:100}]),-angle);
});
test('surface-relative angle corrects camera roll and rejects unusable geometry',()=>{
 const p=[...ground,{x:20,y:100},{x:60,y:80}],rotate=p=>({x:p.x*Math.cos(.2)-p.y*Math.sin(.2),y:p.x*Math.sin(.2)+p.y*Math.cos(.2)});
 assert.ok(Math.abs(shoeSurfaceAngle(p)-shoeSurfaceAngle(p.map(rotate)))<1e-10);
 assert.equal(shoeSurfaceAngle([...ground,{x:20,y:100},{x:21,y:100}]),null);
 assert.equal(shoeSurfaceAngle([{x:0,y:0},{x:0,y:100},...p.slice(2)]),null);
 assert.equal(shoeSurfaceAngle(p.slice(1)),null);
 assert.equal(shoeSurfaceAngle([...ground,{x:NaN,y:0},p[3]]),null);
});
test('manual measurement preserves provenance and sensitivity without classifying strike',()=>{
 const p=[...ground,{x:20,y:100},{x:60,y:80}],r=measureShoeAngle(p);
 assert.equal(r.source,'manual_shoe_surface');assert.equal(r.classification,'Reviewer supplied separately');
 assert.ok(r.placementSensitivity.minDeg<r.angleDeg&&r.placementSensitivity.maxDeg>r.angleDeg);
 assert.equal(r.placementSensitivity.statisticalInterval,false);assert.deepEqual(r.points,p);
});
