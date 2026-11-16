export function summarizeContacts(contacts=[]){
 const median=xs=>{const a=[...xs].sort((x,y)=>x-y),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;};
 return ['left','right'].map(side=>{
  // One event per same-leg stride window; repeated clicks on adjacent frames
  // must not masquerade as several independent landings.
  const ordered=contacts.filter(c=>c.side===side&&c.source==='user_confirmed_contact'&&Number.isFinite(c.time)).sort((a,b)=>a.time-b.time);
  const unique=[];for(const c of ordered)if(!unique.length||c.time-unique.at(-1).time>=.35)unique.push(c);
  const measures={};for(const [key,title,unit] of [['ankleAheadPctLeg','Ankle ahead of hip','% leg length'],['kneeFlexionDeg','Knee bend at contact','°'],['trunkTiltDeg','Torso tilt at contact','°']]){
   const values=unique.map(c=>c[key]).filter(Number.isFinite);measures[key]={title,unit,count:values.length,median:values.length?+median(values).toFixed(1):null,min:values.length?Math.min(...values):null,max:values.length?Math.max(...values):null};
  }
  const classes=['Heel first','Midfoot / near simultaneous','Forefoot first'];const strikeCounts=Object.fromEntries(classes.map(k=>[k,unique.filter(c=>c.footStrike===k).length]));const classified=Object.values(strikeCounts).reduce((a,b)=>a+b,0);
  const common=classes.reduce((a,b)=>strikeCounts[b]>strikeCounts[a]?b:a,classes[0]);
  const pattern=classified<3?'Classify at least 3 distinct contacts':strikeCounts[common]===classified?`${common} in all ${classified} classified contacts`:`Mixed pattern across ${classified} classified contacts`;
  return {side,reviewed:ordered.length,distinct:unique.length,ready:unique.length>=3,excludedNearby:ordered.length-unique.length,measures,strikeCounts,classified,pattern};
 }).filter(s=>s.reviewed);
}
