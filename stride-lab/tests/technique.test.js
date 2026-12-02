import test from 'node:test';
import assert from 'node:assert/strict';
import {techniqueReport,compareTechnique} from '../dist/technique.js';
function frames({missingRight=false,stationary=false}={}){return Array.from({length:300},(_,i)=>{const points=Array.from({length:33},()=>({x:.5,y:.5,visibility:1}));points[11]={x:.48,y:.2,visibility:1};points[12]={x:.52,y:.2,visibility:1};points[23]={x:.48,y:.5,visibility:1};points[24]={x:.52,y:.5,visibility:1};for(const [h,k,a] of [[23,25,27],[24,26,28]]){points[k]={x:points[h].x,y:.65,visibility:1};points[a]={x:points[h].x+(stationary?0:.08*Math.sin(2*Math.PI*1.25*i/30)),y:.85,visibility:missingRight&&a===28?.1:1};}return {t:i/30,points};});}
const report=(f=frames(),angle='side',context={speedKmh:10,surface:'Treadmill'})=>techniqueReport(f,angle,1920,1080,context);
test('obscured far leg does not discard reliable torso and visible-leg cadence',()=>{const t=report(frames({missingRight:true}));assert.equal(t.coverage.rightLeg,0);assert.equal(t.coverage.torso,1);assert.ok(Math.abs(t.cadence.spm-150)<3);assert.equal(t.cadence.leg,'left');assert.ok(t.findings.find(f=>f.id==='torso'));});
test('no pose does not produce observations or a cadence experiment',()=>{const t=report(frames().map(f=>({...f,points:null})));assert.equal(t.findings.length,0);assert.equal(t.cadence,null);});
test('stationary legs and front views cannot receive a running cadence',()=>{assert.equal(report(frames({stationary:true})).cadence,null);assert.equal(report(frames(),'front').cadence,null);});
test('evidence times refer to analyzed video; sources are explicit',()=>{for(const f of report().findings){assert.ok(f.time>=0&&f.time<=299/30);assert.match(f.source,/^https:\/\//);assert.ok(Number.isFinite(f.value));}});
test('comparisons require matched view, recorded speed and surface',()=>{const now=report();assert.equal(compareTechnique(now,report(frames(),'front')).compatible,false);assert.equal(compareTechnique(now,report(frames(),'side',{surface:'Treadmill'})).compatible,false);assert.equal(compareTechnique(now,report(frames(),'side',{speedKmh:11,surface:'Treadmill'})).compatible,false);assert.equal(compareTechnique(now,report(frames(),'side',{speedKmh:10,surface:'Outdoor'})).compatible,false);assert.ok(compareTechnique(now,report()).changes.every(c=>c.delta===0));});
test('reported effort is compared only when both sessions contain it',()=>{const a=report(),b=report();a.selfReport={effort:4};b.selfReport={effort:6};assert.equal(compareTechnique(a,b).changes.find(c=>c.title==='Your reported effort').delta,-2);b.selfReport.effort=null;assert.equal(compareTechnique(a,b).changes.some(c=>c.title==='Your reported effort'),false);});

test('contact comparison requires three distinct measured events per leg in both sessions',()=>{const a=report(),b=report();const contact=(time,value)=>({time,side:'left',source:'user_confirmed_contact',ankleAheadPctLeg:value,kneeFlexionDeg:15,trunkTiltDeg:12});a.contacts=[contact(0,20),contact(.8,22),contact(1.6,24)];b.contacts=[contact(0,18),contact(.8,20),contact(1.6,22)];assert.equal(compareTechnique(a,b).changes.find(c=>c.title==='Left contact median: Ankle ahead of hip').delta,2);b.contacts[2].time=.9;assert.equal(compareTechnique(a,b).changes.some(c=>c.title.startsWith('Left contact median')),false);});

test('two GPX runs with unspecified surfaces do not count as matched baselines',()=>{
 const run=report(frames(),'side',{speedKmh:10,surface:'Other / unknown'});
 assert.equal(compareTechnique(run,run).compatible,false);
});
