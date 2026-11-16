export const RATING_LABELS=['Very bad','Bad','Good','Very good','Excellent'];
export function trackingRating(coverage){
 if(!Number.isFinite(coverage)||coverage<0||coverage>1)return {label:'Not enough evidence',level:null};
 // Product display thresholds for usable-frame coverage, not biomechanics norms.
 const level=coverage<.5?0:coverage<.8?1:coverage<.9?2:coverage<.97?3:4;
 return {label:RATING_LABELS[level],level};
}
export function findingJoints(id){
 if(id==='torso')return [[11,23],[12,24],[11,12],[23,24]];
 if(id==='pelvis')return [[23,24]];
 if(id==='knee-left')return [[23,25],[25,27]];
 if(id==='knee-right')return [[24,26],[26,28]];
 return [[23,25],[25,27],[24,26],[26,28]];
}
export function captureFindingFrame(video,finding,points){
 const canvas=document.createElement('canvas');canvas.width=Math.min(960,video.videoWidth);const imageHeight=Math.round(canvas.width*video.videoHeight/video.videoWidth);canvas.height=imageHeight+48;
 const ctx=canvas.getContext('2d');ctx.drawImage(video,0,0,canvas.width,imageHeight);
 const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1;
 ctx.lineWidth=Math.max(2,canvas.width/240);
 for(const [a,b] of findingJoints(finding.id)){
  const u=points?.[a],v=points?.[b];if(!valid(u)||!valid(v))continue;
  const uncertain=Math.min(u.visibility??0,v.visibility??0)<.65;
  ctx.strokeStyle=uncertain?'#ffc46b':'#89e8ff';ctx.fillStyle=ctx.strokeStyle;ctx.setLineDash(uncertain?[8,5]:[]);
  ctx.beginPath();ctx.moveTo(u.x*canvas.width,u.y*imageHeight);ctx.lineTo(v.x*canvas.width,v.y*imageHeight);ctx.stroke();
  for(const p of [u,v]){ctx.beginPath();ctx.arc(p.x*canvas.width,p.y*imageHeight,4,0,2*Math.PI);ctx.fill();}
 }
 ctx.setLineDash([]);ctx.fillStyle='#173b31';ctx.fillRect(0,imageHeight,canvas.width,48);ctx.fillStyle='white';ctx.font=`${Math.max(12,canvas.width/55)}px sans-serif`;
 ctx.fillText(`${finding.title} | ${video.currentTime.toFixed(2)}s | Review area, not a detected fault`,12,imageHeight+29,canvas.width-24);
 return {url:canvas.toDataURL('image/jpeg',.88),time:video.currentTime};
}
