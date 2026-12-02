import {hasDuration,sampleSpacing} from './timing.js?v=coach2-20261116';
import {screenedPoints} from './tracking.js?v=coach2-20261116';
// Phase suggestions are an unvalidated review aid; never treated as force-detected contact.
export const LAB_SOURCES={video:'https://pmc.ncbi.nlm.nih.gov/articles/PMC6044590/',strike:'https://www.mdpi.com/2075-4663/7/1/8',posture:'https://pubmed.ncbi.nlm.nih.gov/38809851/',economy:'https://pubmed.ncbi.nlm.nih.gov/38446400/',foot:'https://pubmed.ncbi.nlm.nih.gov/31823338/'};
const ok=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.visibility>=.65&&p.x>0&&p.x<1&&p.y>0&&p.y<1;
const ids=side=>side==='left'?[23,25,27,29,31]:[24,26,28,30,32];
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const distance=(a,b,aspect)=>Math.hypot((a.x-b.x)*aspect,a.y-b.y);
export function kneeAngle(p,side,aspect){const [h,k,a]=ids(side).map(i=>p?.[i]);if(![h,k,a].every(ok))return null;const den=distance(h,k,aspect)*distance(a,k,aspect);if(den<1e-6)return null;return Math.acos(Math.max(-1,Math.min(1,((h.x-k.x)*(a.x-k.x)*aspect**2+(h.y-k.y)*(a.y-k.y))/den)))*180/Math.PI;}
export function suggestContacts(frames,side,aspect){
 const [hip,,ankle,,toe]=ids(side),valid=frames.filter(f=>[hip,ankle,toe].every(i=>ok(f.points?.[i])));
 if(!hasDuration(frames)||valid.length<.8*frames.length)return [];
 const direction=median(valid.map(f=>f.points[toe].x-f.points[ankle].x));if(Math.abs(direction)<.005)return [];
 const sign=Math.sign(direction),out=[];
 // Forward-most ankle relative to hip approximates late swing, NOT contact.
 for(let i=2;i<frames.length-2;i++){
  const window=frames.slice(i-2,i+3);if(window.some(f=>![hip,ankle].every(k=>ok(f.points?.[k]))))continue;
  if(window.some((f,j)=>j&&f.t-window[j-1].t>.055))continue;
  const x=window.map(f=>(f.points[ankle].x-f.points[hip].x)*sign*aspect);
  if(x[2]<=x[1]||x[2]<x[3]||x[2]<=0)continue;
  if(out.length&&frames[i].t-out.at(-1).time<.4)continue;
  out.push({time:frames[i].t,side,status:'late_swing_candidate',confirmed:false});
 }
 return out;
}
export function poseGeometryAt(frames,contact,width,height){
 if(!['left','right'].includes(contact.side)||!Number.isFinite(contact.time))return null;
 const f=frames.reduce((a,b)=>Math.abs(b.t-contact.time)<Math.abs(a.t-contact.time)?b:a,frames[0]);if(!f||Math.abs(f.t-contact.time)>(sampleSpacing(frames)??0)/2+1e-5)return null;
 const p=screenedPoints(f.points,width,height),aspect=width/height,[hip,knee,ankle,heel,toe]=ids(contact.side);
 if(![11,12,23,24,hip,knee,ankle].every(i=>ok(p?.[i])))return null;
 const h=p[hip],a=p[ankle],k=p[knee],scale=distance(h,k,aspect)+distance(k,a,aspect);if(scale<.05)return null;
 const direction=ok(p[toe])&&Math.abs(p[toe].x-a.x)>.005?Math.sign(p[toe].x-a.x):0;
 const offset=direction?100*(a.x-h.x)*aspect*direction/scale:null;
 const included=kneeAngle(p,contact.side,aspect);if(included===null)return null;
 const flexion=180-included;
 const shoeAngle=[heel,toe].every(i=>ok(p[i]))?Math.atan2(p[heel].y-p[toe].y,Math.abs(p[heel].x-p[toe].x)*aspect)*180/Math.PI:null;
 const sx=(p[11].x+p[12].x)/2,sy=(p[11].y+p[12].y)/2,hx=(p[23].x+p[24].x)/2,hy=(p[23].y+p[24].y)/2;
 return {time:f.t,side:contact.side,source:'pose_geometry',footStrike:['Heel first','Midfoot / near simultaneous','Forefoot first'].includes(contact.footStrike)?contact.footStrike:'Not visually classified',ankleAheadPctLeg:offset===null?null:+offset.toFixed(1),kneeFlexionDeg:+flexion.toFixed(1),trunkTiltDeg:+(Math.atan2(Math.abs(sx-hx)*aspect,Math.abs(sy-hy))*180/Math.PI).toFixed(1),footLandmarkAngleDeg:shoeAngle===null?null:+shoeAngle.toFixed(1),timingResolutionMs:+(1000*(sampleSpacing(frames)??0)).toFixed(2),interpretation:offset===null?'Landing direction needs review.':offset>5?'Ankle appears ahead of hip':offset< -5?'Ankle appears behind hip':'Ankle approximately aligned with hip'};
}
export function recoveryFinding(frames,side,width,height){
 const aspect=width/height,[hip,knee,ankle]=ids(side),rows=[];
 for(const f of frames){const p=f.points;if(![hip,knee,ankle].every(i=>ok(p?.[i])))continue;const scale=distance(p[hip],p[knee],aspect)+distance(p[knee],p[ankle],aspect);if(scale<.05)continue;const included=kneeAngle(p,side,aspect);if(included===null)continue;const flexion=180-included;rows.push({t:f.t,height:100*(p[hip].y-p[ankle].y)/scale,flexion});}
 if(!hasDuration(frames)||rows.length/frames.length<.8)return null;
 // High ankle position is a recovery proxy; phase not force-confirmed.
 const peak=rows.reduce((a,b)=>b.height>a.height?b:a);
 return {id:`recovery-${side}`,title:`${side==='left'?'Left':'Right'} leg recovery`,value:+peak.flexion.toFixed(0),unit:'° knee bend',coverage:rows.length/frames.length,time:peak.t,assessment:'Recovery measured',explanation:`At the highest tracked ankle position, knee flexion is ${peak.flexion.toFixed(0)}° (0° is straight); ankle height relative to the hip is ${peak.height.toFixed(0)}% of projected leg length. Negative height means below the hip.`,meaning:'This identifies a repeatable recovery position for comparison at the same speed. Higher heel recovery is not automatically more economical. This is an ankle-height proxy, not a direct heel or energy measurement.',action:'Review the highlighted frame. Keep your natural recovery unless a specific problem and response to a cue are established. Do not force a heel-to-butt kick.',source:LAB_SOURCES.economy};
}

export function contactMeasurement(frames,contact,width,height){if(!contact.confirmed)return null;const result=poseGeometryAt(frames,contact,width,height);return result?{...result,source:'user_confirmed_contact'}:null;}
