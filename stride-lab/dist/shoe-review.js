import {measureShoeAngle} from './shoe-angle.js?v=coach2-20261116';
export function reviewShoeAngle({image,side,time,ankle,previous,onSave}){
 const width=image.videoWidth,height=image.videoHeight,points=previous?.points?.map(p=>({...p}))??[];
 let full=!ankle, cursor=null;
 const dialog=document.createElement('dialog');dialog.className='shoe-dialog';
 dialog.innerHTML=`<h3>Measure shoe angle · ${side} · ${time.toFixed(2)}s</h3><p>Use the first visible contact frame, a clear side view and a fixed camera. Mark two points along the running surface at the shoe, then the heel and toe ends of the shoe sole. Do not trace the treadmill rail. Skip this measurement if the sole or surface is hidden.</p><p class="shoe-step" role="status"></p><canvas tabindex="0" aria-label="Shoe measurement image. Click four points, or use arrow keys to move the cursor and Enter to mark a point."></canvas><p class="fine">Keyboard: arrows move cursor, Shift + arrows move faster, Enter marks a point.</p><div class="shoe-controls"><button class="secondary" data-shoe-undo>Undo point</button><button class="secondary" data-shoe-reset>Reset points</button><button class="secondary" data-shoe-full>Show full frame</button><button class="secondary" data-shoe-save disabled>Save measurement</button><button class="remove" data-shoe-cancel>Cancel</button></div><p class="fine">Angle is positive when the toe is above the marked surface. Camera perspective, contact-frame selection and shoe shape affect the result. This does not assign a strike category, efficiency grade or a validated error bound. <a href="https://www.mdpi.com/2075-4663/7/1/8" target="_blank" rel="noreferrer">Video measurement method</a></p>`;
 document.body.append(dialog);
 const canvas=dialog.querySelector('canvas'),ctx=canvas.getContext('2d'),status=dialog.querySelector('.shoe-step'),save=dialog.querySelector('[data-shoe-save]');
 const labels=['Surface point 1','Surface point 2','Sole heel','Sole toe'];
 function rect(){
  if(full)return {x:0,y:0,width,height};
  const w=Math.min(width,Math.max(200,width*.42)),h=Math.min(height,Math.max(140,height*.38));
  return {x:Math.max(0,Math.min(width-w,ankle.x*width-w/2)),y:Math.max(0,Math.min(height-h,ankle.y*height-h/2)),width:w,height:h};
 }
 function draw(showCursor=true){
  const crop=rect();canvas.width=Math.round(Math.min(1100,crop.width*2));canvas.height=Math.round(canvas.width*crop.height/crop.width);
  ctx.drawImage(image,crop.x,crop.y,crop.width,crop.height,0,0,canvas.width,canvas.height);
  const mapped=p=>[(p.x-crop.x)*canvas.width/crop.width,(p.y-crop.y)*canvas.height/crop.height];
  ctx.lineWidth=3;ctx.font='bold 17px sans-serif';
  for(let i=0;i<points.length;i++){
   const p=mapped(points[i]);ctx.strokeStyle=i<2?'#fff17d':'#89e8ff';ctx.fillStyle=ctx.strokeStyle;
   if(i%2===1){ctx.beginPath();ctx.moveTo(...mapped(points[i-1]));ctx.lineTo(...p);ctx.stroke();}
   ctx.beginPath();ctx.arc(...p,5,0,2*Math.PI);ctx.fill();ctx.strokeStyle='#173b31';ctx.lineWidth=4;ctx.strokeText(String(i+1),p[0]+8,p[1]-8);ctx.fillText(String(i+1),p[0]+8,p[1]-8);ctx.lineWidth=3;
  }
  if(showCursor&&cursor&&points.length<4){const p=mapped(cursor);ctx.strokeStyle='white';ctx.beginPath();ctx.moveTo(p[0]-9,p[1]);ctx.lineTo(p[0]+9,p[1]);ctx.moveTo(p[0],p[1]-9);ctx.lineTo(p[0],p[1]+9);ctx.stroke();}
  const result=measureShoeAngle(points);save.disabled=!result;
  status.textContent=points.length<4?`Point ${points.length+1}/4: ${labels[points.length]}`:result?`Shoe–surface angle ${result.angleDeg}°. ±2-pixel placement sensitivity: ${result.placementSensitivity.minDeg}° to ${result.placementSensitivity.maxDeg}° (not a confidence interval).`:'Cannot measure these lines reliably. Separate surface points by at least 20 source pixels and sole points by 10; use a side view. Undo or reset.';
  dialog.querySelector('[data-shoe-full]').textContent=full&&ankle?'Zoom to foot':'Show full frame';
  dialog.querySelector('[data-shoe-full]').disabled=!ankle;
 }
 function add(p){if(points.length>=4)return;points.push(p);draw();}
 canvas.addEventListener('click',e=>{const bounds=canvas.getBoundingClientRect(),crop=rect();cursor={x:crop.x+(e.clientX-bounds.left)*crop.width/bounds.width,y:crop.y+(e.clientY-bounds.top)*crop.height/bounds.height};add({...cursor});});
 canvas.addEventListener('keydown',e=>{
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter'].includes(e.key))return;e.preventDefault();const crop=rect();cursor??={x:crop.x+crop.width/2,y:crop.y+crop.height/2};const d=e.shiftKey?10:1;
  if(e.key==='Enter'){add({...cursor});return;}
  cursor.x=Math.max(crop.x,Math.min(crop.x+crop.width,cursor.x+(e.key==='ArrowLeft'?-d:e.key==='ArrowRight'?d:0)));
  cursor.y=Math.max(crop.y,Math.min(crop.y+crop.height,cursor.y+(e.key==='ArrowUp'?-d:e.key==='ArrowDown'?d:0)));draw();
 });
 dialog.querySelector('[data-shoe-undo]').onclick=()=>{points.pop();draw();};
 dialog.querySelector('[data-shoe-reset]').onclick=()=>{points.length=0;draw();};
 dialog.querySelector('[data-shoe-full]').onclick=()=>{full=!full;cursor=null;draw();};
 dialog.querySelector('[data-shoe-cancel]').onclick=()=>dialog.close();
 save.onclick=()=>{const measurement=measureShoeAngle(points);if(!measurement)return;draw(false);onSave({...measurement,time,side,imageWidth:width,imageHeight:height},canvas.toDataURL('image/jpeg',.9));dialog.close();};
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();draw();
}
