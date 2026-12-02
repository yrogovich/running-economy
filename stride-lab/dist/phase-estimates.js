import {kneeAngle,poseGeometryAt} from './lab.js?v=coach2-20261116';
import {screenedPoints} from './tracking.js?v=coach2-20261116';
import {hasDuration,sampleSpacing} from './timing.js?v=coach2-20261116';
export const PHASE_SOURCE='https://dspace.vut.cz/server/api/core/bitstreams/a0b4c946-9a0c-443e-a8d5-21453ef67f37/content';
export function estimatePhases(raw,width,height){
 if(!hasDuration(raw))return [];
 const frames=raw.map(f=>({...f,points:screenedPoints(f.points,width,height)})),dt=sampleSpacing(frames),aspect=width/height,out=[];
 const good=p=>p&&p.visibility>=.65&&Number.isFinite(p.x)&&Number.isFinite(p.y);
 for(const [side,h,a,toe] of [['left',23,27,31],['right',24,28,32]]){
  const valid=frames.filter(f=>[h,a,toe].every(k=>good(f.points?.[k])));if(valid.length/frames.length<.8)continue;
  const directions=valid.map(f=>f.points[toe].x-f.points[a].x).sort((a,b)=>a-b),orientation=directions[Math.floor(directions.length/2)];if(Math.abs(orientation)<.005)continue;
  const direction=Math.sign(orientation),radius=Math.max(1,Math.round(.04/dt)),look=Math.max(radius+1,Math.round(.12/dt));
  const angles=frames.map(f=>{const angle=kneeAngle(f.points,side,aspect);return angle===null?null:180-angle;});
  const smoothed=angles.map((_,i)=>{if(i<radius||i+radius>=angles.length)return null;const segment=angles.slice(i-radius,i+radius+1);if(segment.some(x=>!Number.isFinite(x))||frames[i+radius].t-frames[i-radius].t>2*radius*dt*1.3)return null;return segment.reduce((a,b)=>a+b)/segment.length;});
  const events=[];
  for(let i=look;i<frames.length-look;i++){
   const v=smoothed[i];if(!Number.isFinite(v)||!Number.isFinite(smoothed[i-1])||!Number.isFinite(smoothed[i+1])||v>=smoothed[i-1]||v>smoothed[i+1])continue;
   const neighbors=smoothed.slice(i-look,i+look+1);if(neighbors.some(x=>!Number.isFinite(x)))continue;
   if(Math.max(...neighbors.slice(0,look))-v<3||Math.max(...neighbors.slice(look+1))-v<3)continue;
   const p=frames[i].points;if(![h,a,toe].every(k=>good(p?.[k])))continue;
   const offset=(p[toe].x-p[h].x)*direction;if(Math.abs(offset)<.01)continue;
   const kind=offset>0?'initial_contact':'toe_off';
   if(events.length&&(frames[i].t-events.at(-1).time<.15||kind===events.at(-1).kind))continue;
   const geometry=poseGeometryAt(frames,{time:frames[i].t,side},width,height);if(!geometry)continue;
   events.push({...geometry,kind,source:'experimental_knee_extension',confirmed:false,footStrike:'Not inferred',methodVersion:1});
  }
  // Keep complete contact -> toe-off pairs, not isolated extrema.
  for(let i=0;i<events.length-1;i++){const ic=events[i],to=events[i+1];if(ic.kind!=='initial_contact'||to.kind!=='toe_off')continue;const span=to.time-ic.time;if(span<.08||span>.5)continue;out.push(ic,to);}
 }
 return out.sort((a,b)=>a.time-b.time);
}
