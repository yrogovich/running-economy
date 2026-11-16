export const RATING_LABELS=['Very bad','Bad','Good','Very good','Excellent'];
export function trackingRating(coverage){
 if(!Number.isFinite(coverage)||coverage<0||coverage>1)return {label:'Not enough evidence',level:null};
 // Product display thresholds for usable-frame coverage, not biomechanics norms.
 const level=coverage<.5?0:coverage<.8?1:coverage<.9?2:coverage<.97?3:4;
 return {label:RATING_LABELS[level],level};
}
export function findingJoints(id){
 if(id.startsWith('recovery-left')||id.startsWith('contact-left'))return [[23,25],[25,27],[27,31]];
 if(id.startsWith('recovery-right')||id.startsWith('contact-right'))return [[24,26],[26,28],[28,32]];
 if(id==='torso')return [[11,23],[12,24],[11,12],[23,24]];
 if(id==='pelvis')return [[23,24]];
 if(id==='knee-left')return [[23,25],[25,27]];
 if(id==='knee-right')return [[24,26],[26,28]];
 return [[23,25],[25,27],[24,26],[26,28]];
}
export function evidenceCrop(points,width,height){
 const reliable=(points??[]).filter(p=>p&&p.visibility>=.65&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1);
 if(reliable.length<4)return {x:0,y:0,width,height};
 const xs=reliable.map(p=>p.x*width),ys=reliable.map(p=>p.y*height);
 const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
 const h=Math.max(height*.4,bottom-top),w=Math.max(width*.22,right-left,h*.65),cx=(left+right)/2,cy=(top+bottom)/2;
 const cropW=Math.min(width,w*1.35),cropH=Math.min(height,h*1.2);
 return {x:Math.max(0,Math.min(width-cropW,cx-cropW/2)),y:Math.max(0,Math.min(height-cropH,cy-cropH/2)),width:cropW,height:cropH};
}
export function captureFindingFrame(video,finding,points){
 const crop=evidenceCrop(points,video.videoWidth,video.videoHeight);
 function render(rect){
  const canvas=document.createElement('canvas');canvas.width=Math.round(Math.min(960,rect.width));const imageHeight=Math.round(canvas.width*rect.height/rect.width);canvas.height=imageHeight+48;
  const ctx=canvas.getContext('2d');ctx.drawImage(video,rect.x,rect.y,rect.width,rect.height,0,0,canvas.width,imageHeight);
  const map=p=>[(p.x*video.videoWidth-rect.x)*canvas.width/rect.width,(p.y*video.videoHeight-rect.y)*imageHeight/rect.height];
  const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1;
  ctx.save();ctx.beginPath();ctx.rect(0,0,canvas.width,imageHeight);ctx.clip();ctx.lineWidth=Math.max(2,canvas.width/240);
  for(const [a,b] of findingJoints(finding.id)){
   const u=points?.[a],v=points?.[b];if(!valid(u)||!valid(v))continue;
   const uncertain=Math.min(u.visibility??0,v.visibility??0)<.65;
   ctx.strokeStyle=uncertain?'#ffc46b':'#89e8ff';ctx.fillStyle=ctx.strokeStyle;ctx.setLineDash(uncertain?[8,5]:[]);
   ctx.beginPath();ctx.moveTo(...map(u));ctx.lineTo(...map(v));ctx.stroke();
   for(const p of [u,v]){ctx.beginPath();ctx.arc(...map(p),3,0,2*Math.PI);ctx.fill();}
  }
  if(finding.id.startsWith('contact-')){
   const left=finding.id.startsWith('contact-left'),hip=points?.[left?23:24],ankle=points?.[left?27:28];
   if(valid(hip)&&valid(ankle)){const h=map(hip),a=map(ankle);ctx.strokeStyle='#ffffff';ctx.lineWidth=2;ctx.setLineDash([6,5]);ctx.beginPath();ctx.moveTo(...h);ctx.lineTo(h[0],a[1]);ctx.lineTo(...a);ctx.stroke();}
  }
  ctx.restore();ctx.setLineDash([]);ctx.fillStyle='#173b31';ctx.fillRect(0,imageHeight,canvas.width,48);ctx.fillStyle='white';ctx.font=`${Math.max(11,canvas.width/55)}px sans-serif`;
  ctx.fillText(`${finding.title} | ${video.currentTime.toFixed(2)}s`,10,imageHeight+21,canvas.width-20);ctx.font='10px sans-serif';ctx.fillText('Highlighted review area · not a fault diagnosis',10,imageHeight+37,canvas.width-20);
  return canvas.toDataURL('image/jpeg',.9);
 }
 return {url:render(crop),fullUrl:render({x:0,y:0,width:video.videoWidth,height:video.videoHeight}),crop,time:video.currentTime};
}
