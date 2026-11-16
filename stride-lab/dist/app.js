import {reviewShoeAngle} from './shoe-review.js?v=shoe1-20261116';
import {summarizeContacts} from './contact-summary.js?v=shoe1-20261116';
import {openNativeMedia} from './native-media.js?v=shoe1-20261116';
import {samplingPlan} from './timing.js?v=shoe1-20261116';
import {contactMeasurement} from './lab.js?v=shoe1-20261116';
import {RATING_LABELS,trackingRating,captureFindingFrame} from './visual-evidence.js?v=shoe1-20261116';
import {techniqueReport,compareTechnique} from './technique.js?v=shoe1-20261116';
import {screenedPoints,frameAtTime,adjacentFrameTime} from './tracking.js?v=shoe1-20261116';
import {analyzeFrames, recommendations, oxygenCost, SOURCES} from './metrics.js?v=shoe1-20261116';
import {validationBundle} from './validation.js?v=shoe1-20261116';
import {captureRunContext} from './context.js?v=shoe1-20261116';
const $=s=>document.querySelector(s), angles=['side','front','rear'];
const clips=new Map();let busy=false,loadingClip=false,cancelled=false,model=null,connections=[],reports=[],active=null,stamp=0,analysisContext=null,sessionId=null;
const video=$('#video'),canvas=$('#overlay'),ctx=canvas.getContext('2d');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function uploads(){
 $('#uploads').innerHTML=angles.map((a,i)=>`<div class="upload ${clips.has(a)?'active':''}"><label><span class="angle-icon">${['↔','↓','↑'][i]}</span><strong>${a[0].toUpperCase()+a.slice(1)} view</strong><small>${esc(clips.get(a)?.file.name || (i===0?'Recommended':'Optional'))}</small><input aria-label="Upload ${a} view video" data-angle="${a}" type="file" accept="video/*" ${busy||loadingClip?'disabled':''}></label>${clips.has(a)?`<button class="remove" data-preview="${a}" ${busy||loadingClip?'disabled':''}>Preview</button> <button class="remove" data-remove="${a}" ${busy||loadingClip?'disabled':''}>Remove</button>`:''}</div>`).join('');
 $('#analyze').disabled=busy||loadingClip||!clips.size;
}
function invalidate(){reports=[];analysisContext=null;sessionId=null;$('#paired-lab').checked=false;$('#validation-status').textContent='';$('#results').hidden=true;}
$('#uploads').addEventListener('change',async e=>{
 const file=e.target.files?.[0],angle=e.target.dataset.angle;if(!file||busy||loadingClip)return;
 if(!file.type.startsWith('video/') && !/\.(mp4|mov|webm|m4v)$/i.test(file.name)){status('Choose a video file such as MP4, MOV, or WebM.');return;}
 if(file.size>300*1024*1024){status('This prototype accepts clips up to 300 MB. Trim the clip to 5–20 seconds.');return;}
 if(clips.has(angle)){clips.get(angle).native?.close();URL.revokeObjectURL(clips.get(angle).url);}
 clips.set(angle,{file,url:URL.createObjectURL(file),frames:[]});invalidate();uploads();
 try{await preview(angle);status('Ready. Analysis tracks the full clip at your selected sampling rate. Longer clips and higher rates take more time.');}catch(err){status(err.message);}
});
$('#uploads').addEventListener('click',async e=>{
 if(busy||loadingClip)return;
 if(e.target.dataset.preview){try{await preview(e.target.dataset.preview);}catch(err){status(err.message);}}
 const a=e.target.dataset.remove;if(!a)return;
 clips.get(a).native?.close();URL.revokeObjectURL(clips.get(a).url);clips.delete(a);invalidate();uploads();
 if(active===a){active=null;video.pause();video.removeAttribute('src');video.load();video.hidden=true;canvas.hidden=true;$('#placeholder').hidden=false;$('#viewer-label').textContent='AWAITING VIDEO';}
 status(clips.size?'Ready to analyze.':'Add at least one video to get started.');
});
function status(text){$('#status').textContent=text;}
function mediaEvent(target,event,action){return new Promise((resolve,reject)=>{
 let timer;const clean=()=>{clearTimeout(timer);target.removeEventListener(event,ok);target.removeEventListener('error',bad);};
 const ok=()=>{clean();resolve();},bad=()=>{clean();reject(new Error('This video could not be decoded. Try an H.264 MP4 clip.'));};
 target.addEventListener(event,ok,{once:true});target.addEventListener('error',bad,{once:true});timer=setTimeout(()=>{clean();reject(new Error('Video loading timed out. Try a shorter H.264 MP4 clip.'));},15000);action();
});}
async function preview(angle){
 loadingClip=true;uploads();active=angle;video.pause();canvas.hidden=true;
 try{
  await mediaEvent(video,'loadeddata',()=>{video.src=clips.get(angle).url;video.load();});
  video.hidden=false;$('#placeholder').hidden=true;$('#viewer-label').textContent=angle.toUpperCase()+' VIEW';
  canvas.width=video.videoWidth;canvas.height=video.videoHeight;draw();
 }finally{loadingClip=false;uploads();}
}

async function loadModel(){
 if(model)return;
 status('Loading pose model… First use needs an internet connection.');
 const {FilesetResolver,PoseLandmarker}=await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32/vision_bundle.mjs');
 const files=await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32/wasm');
 const options={baseOptions:{modelAssetPath:'./models/pose_landmarker_heavy.task',delegate:'GPU'},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.6,minTrackingConfidence:.6,minPosePresenceConfidence:.6};
 try{model=await PoseLandmarker.createFromOptions(files,options);}catch{options.baseOptions.delegate='CPU';model=await PoseLandmarker.createFromOptions(files,options);}
 connections=PoseLandmarker.POSE_CONNECTIONS;
}
async function seek(t){if(Math.abs(video.currentTime-t)<.001 && video.readyState>=2)return;await mediaEvent(video,'seeked',()=>video.currentTime=t);}
$('#analyze').addEventListener('click',async()=>{
 if(busy||loadingClip||!clips.size)return;
 let context;try{context=captureRunContext({speed:$('#speed').value,heartRate:$('#heart-rate').value,surface:$('#surface').value,samplingHz:$('#sampling-rate').value,sourceFps:$('#source-fps').value,allowUnknownSource:true});}catch(err){status(err.message);return;}
 busy=true;cancelled=false;invalidate();uploads();$('#cancel').hidden=false;$('#progress').hidden=false;$('#progress').value=0;video.controls=false;
 try{
  analysisContext=Object.freeze({...context,timing:Object.freeze({requestedHz:context.timing.requestedHz,samplingHz:null,sourceFps:null,sourceFpsProvenance:'per_clip_encoded_timestamps'})});sessionId=crypto.randomUUID();
  if(model){model.close();model=null;}
  await loadModel();let index=0;
  for(const [angle,clip] of clips){
   if(cancelled)break;await preview(angle);video.controls=false;
   // Start each independent view with fresh temporal tracking state.
   if(index>0){model.close();model=null;await loadModel();}
   if(!Number.isFinite(video.duration)||video.duration<5)throw new Error('Each clip must be at least 5 seconds long and have a readable duration.');
   clip.width=video.videoWidth;clip.height=video.videoHeight;clip.duration=video.duration;
   clip.native?.close();clip.native=null;status('Reading encoded frame timing…');clip.native=await openNativeMedia(clip.file);clip.media=clip.native.metadata;
   clip.width=clip.media.width;clip.height=clip.media.height;
   clip.timing={...samplingPlan(analysisContext.timing.requestedHz,clip.media.frameRate),sourceFpsProvenance:'encoded_packet_timestamps',decoder:clip.media.decoder,captureSpeedVerified:false};
   const duration=video.duration,hz=clip.timing.samplingHz,frames=[],stampBase=stamp;clip.frames=[];ctx.clearRect(0,0,canvas.width,canvas.height);
   for await(const decoded of clip.native.frames(hz)){
    if(cancelled)break;
    const t=decoded.time;stamp=stampBase+1+Math.max(0,t)*1000;
    const result=model.detectForVideo(decoded.image,stamp),points=result.landmarks[0]||null;
    frames.push({t,requestedTime:decoded.requestedTime,decodedTime:t,frameDuration:decoded.duration,points});clip.frames=frames;
    $('#progress').value=((index+t/duration)/clips.size)*100;
    if(frames.length%10===0){status(`Tracking ${angle} view · ${Math.round(t/duration*100)}% · decoded frames`);await new Promise(r=>setTimeout(r,0));}
   }
   if(cancelled)break;
   const report=analyzeFrames(frames,angle,video.videoWidth,video.videoHeight);report.technique=techniqueReport(frames,angle,clip.width,clip.height,{...analysisContext,timing:clip.timing});clip.evidence={};
   for(const finding of report.technique.findings){
    if(cancelled)break;
    status('Preparing annotated evidence frames…');
    const decoded=await clip.native.frameAt(finding.time);
    const points=frameAtTime(frames,finding.time)?.points;
    clip.evidence[finding.id]=decoded?captureFindingFrame(decoded.image,finding,points):null;
   }
   if(cancelled)break;
   report.fileName=clip.file.name;report.advice=recommendations(report);reports.push(report);index++;
  }
  if(cancelled){reports=[];for(const clip of clips.values())clip.frames=[];ctx.clearRect(0,0,canvas.width,canvas.height);status('Analysis cancelled. You can try again.');}
  else{renderReports();$('#progress').value=100;status('Analysis complete. Review the overlay and quality notes before interpreting measurements.');await seek(0);draw();}
 }catch(err){reports=[];for(const clip of clips.values())clip.frames=[];ctx.clearRect(0,0,canvas.width,canvas.height);status(`Analysis stopped: ${err.message}. If model loading failed, check your connection and retry.`);}
 finally{busy=false;uploads();$('#cancel').hidden=true;$('#progress').hidden=true;video.controls=true;}
});
$('#cancel').addEventListener('click',()=>{cancelled=true;status('Cancelling after the current frame…');});
function draw(points,mediaTime=video.currentTime){
 ctx.clearRect(0,0,canvas.width,canvas.height);canvas.hidden=!$('#skeleton').checked;
 if(!points){const frames=clips.get(active)?.frames;if(!frames?.length)return;points=frameAtTime(frames,mediaTime)?.points;}
 if(!points)return;
 points=screenedPoints(points,canvas.width,canvas.height,0);
 const good=p=>p && Number.isFinite(p.x) && Number.isFinite(p.y) && p.x>=0 && p.x<=1 && p.y>=0 && p.y<=1;
 ctx.strokeStyle='#b6f379';ctx.fillStyle='#e9ffce';ctx.lineWidth=Math.max(2,canvas.width/350);
 for(const {start,end} of connections){const a=points[start],b=points[end];if(!good(a)||!good(b))continue;const uncertain=Math.min(a.visibility??0,b.visibility??0)<.65;ctx.strokeStyle=uncertain?'#ffc46b':'#b6f379';ctx.setLineDash(uncertain?[canvas.width/100,canvas.width/150]:[]);ctx.beginPath();ctx.moveTo(a.x*canvas.width,a.y*canvas.height);ctx.lineTo(b.x*canvas.width,b.y*canvas.height);ctx.stroke();}
 ctx.setLineDash([]);
 for(const p of points){if(!good(p))continue;ctx.fillStyle=(p.visibility??0)<.65?'#ffc46b':'#e9ffce';ctx.beginPath();ctx.arc(p.x*canvas.width,p.y*canvas.height,Math.max(3,canvas.width/230),0,Math.PI*2);ctx.fill();}
}
video.addEventListener('timeupdate',()=>{if(!busy)draw();});video.addEventListener('seeked',()=>{if(!busy)draw();});$('#skeleton').addEventListener('change',()=>draw());
// Use the timestamp of the displayed video frame, not sparse timeupdate events.
if(video.requestVideoFrameCallback){
 const onFrame=(_now,metadata)=>{if(!busy)draw(undefined,metadata.mediaTime);video.requestVideoFrameCallback(onFrame);};
 video.requestVideoFrameCallback(onFrame);
}
function renderReports(){
 $('#results').hidden=false;
 $('#recorded-context').textContent=`Context captured at analysis: ${analysisContext.speedKmh??'unknown'} km/h · ${analysisContext.surface} · ${analysisContext.averageHeartRateBpm??'unknown'} bpm. If incorrect, rerun analysis before pairing a lab label.`;
 $('#reports').innerHTML=reports.map(r=>renderTechnique(r)).join('');
}
function lab(){const cost=oxygenCost(Number($('#vo2').value),Number($('#speed').value));$('#lab-result').textContent=cost?`${cost.toFixed(1)} mL O₂/kg/km — calculated oxygen cost`:'Enter valid oxygen uptake (1–100) and speed (3–30 km/h).';}
$('#vo2').addEventListener('input',lab);$('#speed').addEventListener('input',lab);
$('#export').addEventListener('click',()=>{
 const output={app:'Stride Lab research prototype',generatedAt:new Date().toISOString(),evidenceReviewed:'2026-11-16',context:analysisContext,standaloneLabCalculator:{pairedWithVideo:false,steadyStateVo2MlKgMin:Number($('#vo2').value)||null,speedKmh:Number($('#speed').value)||null,oxygenCostMlKgKm:oxygenCost(Number($('#vo2').value),Number($('#speed').value))},limitations:['No validated video-to-metabolic-cost model','Independent views; no synchronized 3D reconstruction','Experimental, unvalidated 2D metrics; not diagnosis'],sources:SOURCES,reports};
 const url=URL.createObjectURL(new Blob([JSON.stringify(output,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='stride-lab-report.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
$('#export-pose').addEventListener('click',()=>{
 try{
  const output=validationBundle({sessionId,context:analysisContext,clips:[...clips].map(([angle,c])=>({...c,angle})),reports,lab:{confirmed:$('#paired-lab').checked,runnerCode:$('#runner-code').value.trim(),vo2:Number($('#vo2').value)}});
  const url=URL.createObjectURL(new Blob([JSON.stringify(output)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=`stride-lab-validation-${sessionId}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  $('#validation-status').textContent=output.label?'Downloaded with your explicitly paired lab label. No data was sent to a server.':'Downloaded without a lab label. No data was sent to a server.';
 }catch(err){$('#validation-status').textContent=err.message;}
});
$('#vo2').addEventListener('input',()=>{$('#paired-lab').checked=false;});
window.addEventListener('beforeunload',()=>{for(const c of clips.values()){c.native?.close();URL.revokeObjectURL(c.url);}model?.close();});uploads();

function renderTechnique(r){
 const t=r.technique;if(!t)return '';
 const pct=x=>`${Math.round(x*100)}%`;
 const evidence=clips.get(r.angle)?.evidence??{};
 let baseline=null;try{baseline=JSON.parse(localStorage.getItem(`stride-baseline-${r.angle}`)||'null');}catch{}
 const comparison=compareTechnique(t,baseline);t.contactSummary=summarizeContacts(t.contacts??[]);
 const pace=t.context.speedKmh?`${t.context.speedKmh} km/h`:'Speed not recorded';
 return `<article class="panel technique-report"><div class="section-top"><div><p class="eyebrow">${esc(r.angle.toUpperCase())} VIEW · PERSONAL BASELINE</p><h2>${esc(t.priority)}</h2></div><span class="pill">${t.findings.length} supported observations</span></div><p class="muted">${esc(pace)} · ${esc(t.context.surface)} · ${t.duration.toFixed(1)} seconds · ${t.context.averageHeartRateBpm?`${t.context.averageHeartRateBpm} bpm`:'Heart rate not recorded'}</p>
 <div class="report-summary"><strong>Your first priority</strong><p>${t.cadence?`Your visible leg supports an estimated ${t.cadence.spm} steps/min. Confirm it against the video before trying a cadence cue. There is no automatic reason to change your current rhythm.`:t.findings.length?'The visible regions support a technique baseline. Keep your natural stride for now; this clip does not establish a movement fault to fix.':'The tracking does not support a technique prescription. Record again with a clear full-body view so the report can give specific observations.'}</p></div>
 <details class="measurement-methods"><summary>Measurement methods and lab requirements</summary><p>Cadence, torso position, leg recovery and reviewed contact geometry are separate estimates. The report names the phase and body region used for each one.</p><p>For precise foot strike, record a clear side view at 120–240 fps with the shoe and ground visible. Select 60 or 120 samples/s for normal-speed files. Encoded frame rate is read from each clip; sampling and presentation timestamps are retained with the report. Keep the speed, shoes, surface and camera position consistent across comparisons.</p><a href="running-lab-spec.md" target="_blank">Read the full methods, research and validation specification ↗</a></details><details class="tracking-breakdown"><summary>What this video can support</summary><div class="coverage-grid"><span>Torso <b>${pct(t.coverage.torso)}</b></span><span>Left leg <b>${pct(t.coverage.leftLeg)}</b></span><span>Right leg <b>${pct(t.coverage.rightLeg)}</b></span></div><p class="fine">Share of frames passing regional tracking checks, not a probability of correctness. An obscured leg does not invalidate a clearly tracked torso or the other leg.</p></details>
 ${r.angle==='side'?renderPhaseEstimates(r)+renderContacts(r):''}
 <div class="finding-grid">${t.findings.map((f,i)=>`<section class="finding"><p class="eyebrow">OBSERVATION ${i+1}</p><h3>${esc(f.title)}</h3>
 ${evidence[f.id]?`<figure class="evidence-frame"><img src="${evidence[f.id].url}" alt="${esc(f.title)}: highlighted body landmarks at ${evidence[f.id].time.toFixed(2)} seconds"><figcaption>Zoomed to runner. ${esc(f.title)} · ${evidence[f.id].time.toFixed(2)}s. Blue highlights the review area; amber means uncertain tracking.</figcaption><button class="remove" data-toggle-frame="${f.id}" data-view="${r.angle}">Show full frame</button></figure>`:'<p class="fine">Evidence image unavailable. Use the video evidence button below.</p>'}
 <div class="rating-box"><span>Technique rating</span><strong>${esc(f.review?.rating??f.assessment??'Measured · no universal target')}</strong><small>${f.review?'Manually entered review — not an AI judgment':'No validated good/bad cutoff for this measurement.'}</small><div class="rating-scale">${RATING_LABELS.map((label,level)=>`<span class="rating-level level-${level} ${f.review?.rating===label?'selected':''}">${label}</span>`).join('')}</div></div>
 <p class="fine">Tracking quality: <b>${trackingRating(f.coverage).label}</b> (${pct(f.coverage)} frames). This rates evidence coverage, not running technique.</p>
 <details class="manual-review"><summary>Add a technique review</summary><label>Technique rating<select data-review-rating="${f.id}" data-view="${r.angle}" aria-label="Technique rating for ${esc(f.title)}"><option value="">Not rated</option>${RATING_LABELS.map(label=>`<option ${f.review?.rating===label?'selected':''}>${label}</option>`).join('')}</select></label><label>What to fix and why<textarea maxlength="1500" data-review-note="${f.id}" data-view="${r.angle}" aria-label="Review note for ${esc(f.title)}">${esc(f.review?.note??'')}</textarea></label><button class="secondary" data-apply-review="${f.id}" data-view="${r.angle}">Apply review</button><p class="fine">Use this for your own or a coach’s review. Ratings are manual and do not validate the measurement.</p></details>
 ${f.review?.note?`<div class="review-note"><h4>Reviewer’s description / next step</h4><p>${esc(f.review.note)}</p></div>`:''}
 <div class="finding-value">${f.value}<small>${esc(f.unit)}</small></div><p>${esc(f.explanation)}</p><h4>What it means for you</h4><p>${esc(f.meaning)}</p><h4>Your next check</h4><p>${esc(f.action)}</p><button class="secondary" data-moment="${f.time}" data-view="${r.angle}">See evidence at ${f.time.toFixed(1)}s ↗</button><p class="fine">${pct(f.coverage)} relevant frames · experimental 2D observation</p><a class="fine" href="${f.source}" target="_blank" rel="noreferrer">Research and limits ↗</a></section>`).join('')}</div>
 ${!t.cadence?'<div class="advice"><h3>Cadence needs another check</h3><p>No sufficiently consistent stride signal passed the checks. Use a watch reading or manually count visible contacts; the report will not invent a step rate.</p></div>':''}
 <section class="next-run"><p class="eyebrow">YOUR NEXT RUN · A SIMPLE COMPARISON</p><h3>Build evidence before changing your form</h3><ol><li><b>Start with your usual easy running.</b> Once settled, record 15–20 seconds at a steady speed. Note shoes, surface and how hard it feels on a 0–10 scale.</li><li><b>Verify the overlay.</b> Use the evidence buttons above. Disregard any observation whose points do not follow the body.</li><li><b>Repeat under the same conditions.</b> Save this baseline, then compare another recording at the same speed, camera position and surface. A repeatable difference is more useful than a single “perfect” frame.</li></ol>
 ${t.cadence?`<details><summary>Optional experiment: a small cadence change</summary><p>This is an experiment, not a correction diagnosed from your clip. Only try it if your counted cadence agrees with ${t.cadence.spm} steps/min and you are running comfortably without pain.</p><p>After settling into easy running, try 3 × 30 seconds at about <b>${Math.round(t.cadence.spm*1.05)} steps/min</b> (+5%), with 60 seconds at your normal rhythm between trials. Keep speed unchanged; let steps shorten naturally. Do not force a forefoot strike.</p><p>Compare comfort and effort immediately and the following day. Stop for pain or an awkward, forced stride. Keep the cue only if it feels comfortable repeatedly; neither a prettier video nor lower short-term heart rate proves better running economy.</p><p class="fine">This brief comparison is a product-designed trial, not a validated treatment protocol. <a href="https://pubmed.ncbi.nlm.nih.gov/31264286/" target="_blank" rel="noreferrer">Research on cadence retraining</a> supports that cadence can change; it does not prove this cue will improve your performance.</p></details>`:''}</section>
 <section class="runner-check"><h3>How did this pace feel?</h3><p class="muted">Your comfort and effort matter more than making the skeleton look different. Record how this run felt before saving your baseline.</p><div class="inputs"><label>Effort (0 = rest, 10 = maximum)<input type="number" min="0" max="10" step="1" data-effort="${r.angle}" value="${t.selfReport?.effort??''}" placeholder="0–10"></label><label>Comfort<select data-comfort="${r.angle}">${['Not recorded','Comfortable','Mixed','Uncomfortable'].map(x=>`<option ${t.selfReport?.comfort===x?'selected':''}>${x}</option>`).join('')}</select></label></div><p class="fine">If running hurts, skip the cadence experiment. This report does not provide injury rehabilitation.</p></section>
 <section class="comparison"><h3>Compare with your saved baseline</h3><p>${esc(comparison.reason)}</p>${comparison.compatible?`<ul>${comparison.changes.map(c=>`<li>${esc(c.title)}: <b>${c.delta>0?'+':''}${c.delta} ${esc(c.unit)}</b></li>`).join('')}</ul>`:''}<button class="secondary" data-refresh-comparison="${r.angle}">Update comparison</button> <button class="secondary" data-baseline="${r.angle}">Save this as my baseline</button> <button class="remove" data-clear-baseline="${r.angle}">Clear saved baseline</button><p class="fine">Only this report’s numbers and context are saved in this browser. No video or skeleton coordinates. Saving replaces the previous baseline for this view.</p><p class="baseline-status" role="status"></p></section>
 <details class="report-limits"><summary>What this report cannot tell you</summary>${t.limitations.map(x=>`<p class="fine">${esc(x)}</p>`).join('')}<p class="fine">A visual difference is not proof of faster or more economical running. Pain or injury rehabilitation needs an individual clinical assessment.</p></details></article>`;
}
$('#reports').addEventListener('click',async e=>{
 const toggle=e.target.closest('[data-toggle-frame]');if(toggle){const evidence=clips.get(toggle.dataset.view)?.evidence[toggle.dataset.toggleFrame];if(!evidence)return;const full=toggle.dataset.full!=='true';toggle.closest('figure').querySelector('img').src=full?evidence.fullUrl:evidence.url;toggle.dataset.full=String(full);toggle.textContent=full?'Show runner close-up':'Show full frame';return;}
 const step=e.target.closest('[data-step-contact]');if(step){if(active!==step.dataset.view){await preview(step.dataset.view);}video.pause();await seek(Math.max(0,Math.min(video.duration-.001,adjacentFrameTime(clips.get(step.dataset.view)?.frames,video.currentTime,Number(step.dataset.stepContact))??video.currentTime)));draw();return;}
 const contact=e.target.closest('[data-confirm-contact]');
 if(contact){video.pause();const angle=contact.dataset.confirmContact,clip=clips.get(angle),report=reports.find(r=>r.angle===angle);if(active!==angle){status('Preview this view before confirming a contact.');return;}const panel=contact.closest('.contact-lab'),side=panel.querySelector('[data-contact-side]').value,footStrike=panel.querySelector('[data-foot-strike]').value;
 const measurement=contactMeasurement(clip.frames,{time:video.currentTime,side,confirmed:true,footStrike},clip.width,clip.height);if(!measurement){panel.querySelector('[role=status]').textContent='This frame does not have reliable hip, knee and ankle landmarks. Choose a clearer contact.';return;}report.technique.contacts??=[];if(report.technique.contacts.some(c=>c.side===side&&Math.abs(c.time-measurement.time)<.05)){panel.querySelector('[role=status]').textContent='This contact is already recorded.';return;}let decoded;try{await seek(measurement.time);decoded=await clip.native.frameAt(measurement.time);}catch(err){status(err.message);return;}report.technique.contacts.push(measurement);
 const finding={id:`contact-${side}-${measurement.time}`,title:`${side} contact at ${measurement.time.toFixed(2)}s`,time:measurement.time};clip.evidence[finding.id]=decoded?captureFindingFrame(decoded.image,finding,frameAtTime(clip.frames,measurement.time)?.points):null;renderReports();return;}
 const shoe=e.target.closest('[data-measure-shoe]');
 if(shoe){const report=reports.find(r=>r.angle===shoe.dataset.view),clip=clips.get(shoe.dataset.view),contact=report?.technique.contacts?.[Number(shoe.dataset.measureShoe)];if(!contact)return;video.pause();shoe.disabled=true;
 try{const decoded=await clip.native.frameAt(contact.time);if(!decoded)throw new Error('Contact frame could not be decoded.');const ankle=frameAtTime(clip.frames,contact.time)?.points?.[contact.side==='left'?27:28];reviewShoeAngle({image:decoded.image,side:contact.side,time:contact.time,ankle:ankle?.visibility>=.65?ankle:null,previous:contact.shoeSurface,onSave:(measurement,url)=>{contact.shoeSurface=measurement;clip.shoeEvidence??={};clip.shoeEvidence[`${contact.side}-${contact.time}`]=url;renderReports();}});}catch(err){status(err.message);}finally{shoe.disabled=false;}return;}
 const removeContact=e.target.closest('[data-remove-contact]');if(removeContact){const report=reports.find(r=>r.angle===removeContact.dataset.view);const i=Number(removeContact.dataset.removeContact),c=report.technique.contacts[i];delete clips.get(report.angle).evidence[`contact-${c.side}-${c.time}`];if(clips.get(report.angle).shoeEvidence)delete clips.get(report.angle).shoeEvidence[`${c.side}-${c.time}`];report.technique.contacts.splice(i,1);renderReports();return;}
 const review=e.target.closest('[data-apply-review]');
 if(review){const card=review.closest('.finding'),finding=reports.find(r=>r.angle===review.dataset.view)?.technique?.findings.find(f=>f.id===review.dataset.applyReview);if(!finding)return;const rating=card.querySelector('[data-review-rating]').value,note=card.querySelector('[data-review-note]').value.trim();if(!RATING_LABELS.includes(rating)){delete finding.review;}else finding.review={rating,note,source:'manual_review'};renderReports();return;}
 if(e.target.closest('[data-refresh-comparison]')){renderReports();return;}
 const moment=e.target.closest('[data-moment]');
 if(moment&&!busy&&!loadingClip){try{if(active!==moment.dataset.view)await preview(moment.dataset.view);video.pause();await seek(Number(moment.dataset.moment));draw();video.scrollIntoView({behavior:'smooth',block:'center'});}catch(err){status(err.message);}return;}
 const save=e.target.closest('[data-baseline]'),clear=e.target.closest('[data-clear-baseline]');if(!save&&!clear)return;
 const angle=save?.dataset.baseline??clear.dataset.clearBaseline;
 try{if(save){const report=reports.find(r=>r.angle===angle)?.technique;if(!report)return;localStorage.setItem(`stride-baseline-${angle}`,JSON.stringify(report));}else localStorage.removeItem(`stride-baseline-${angle}`);renderReports();const panel=[...$('#reports').children].find(p=>p.querySelector('[data-baseline]')?.dataset.baseline===angle);if(panel)panel.querySelector('.baseline-status').textContent=save?'Baseline saved on this device.':'Saved baseline cleared.';}catch{e.target.closest('.comparison').querySelector('.baseline-status').textContent='Browser storage is unavailable. Export your report to keep a copy.';}
});
$('#reports').addEventListener('input',e=>{
 const angle=e.target.dataset.effort??e.target.dataset.comfort;if(!angle)return;
 const t=reports.find(r=>r.angle===angle)?.technique;if(!t)return;
 t.selfReport??={effort:null,comfort:'Not recorded'};
 if(e.target.dataset.effort!==undefined){const n=Number(e.target.value);t.selfReport.effort=e.target.value!==''&&Number.isInteger(n)&&n>=0&&n<=10?n:null;}else t.selfReport.comfort=e.target.value;
});
$('#print-report').addEventListener('click',()=>window.print());

function renderContacts(r){
 const t=r.technique,contacts=t.contacts??[],summary=summarizeContacts(contacts),evidence=clips.get(r.angle)?.evidence??{};
 return `<section class="contact-lab"><p class="eyebrow">CONTACT-BY-CONTACT REVIEW</p><h3>Where and how do you land?</h3><p>Open a suggested moment, then use the video scrubber to find the first frame where this shoe touches the surface. Suggestions mark late swing, so contact may be a few frames later. Choose the leg and what you see touching first, then confirm.</p><div class="contact-candidates">${(t.contactCandidates??[]).slice(0,8).map(c=>`<button class="secondary" data-moment="${c.time}" data-view="${r.angle}">${c.side} · ${c.time.toFixed(2)}s</button>`).join('')||'<p>No clear late-swing suggestions; locate contact manually in the video.</p>'}</div><p class="fine">Analysis: ${clips.get(r.angle)?.timing?.samplingHz??30} samples/s (${(clips.get(r.angle)?.timing?.sampleSpacingMs??33.33).toFixed(1)} ms spacing). Source rate: ${clips.get(r.angle)?.timing?.sourceFps??"unknown"} fps (from encoded frame timestamps). Each analyzed pose has a decoded presentation timestamp. Camera capture speed and slow-motion status remain unverified; timing precision is not contact accuracy. The hip is a reference point, not the centre of mass.</p><div class="inputs"><label>Contact leg<select data-contact-side><option value="left">Left</option><option value="right">Right</option></select></label><label>Visible first contact<select data-foot-strike><option>Not visually classified</option><option>Heel first</option><option>Midfoot / near simultaneous</option><option>Forefoot first</option></select></label></div><div class="contact-candidates"><button class="secondary" data-step-contact="-1" data-view="${r.angle}">← 1 analyzed sample</button><button class="secondary" data-step-contact="1" data-view="${r.angle}">1 analyzed sample →</button></div><button class="secondary" data-confirm-contact="${r.angle}">Confirm contact at current video time</button><p role="status"></p>
 ${summary.length?`<section class="contact-summary"><h3>Your repeated landing pattern</h3>${summary.map(s=>`<div class="summary-side"><h4>${s.side==='left'?'Left':'Right'} leg · ${s.distinct} distinct reviewed contacts</h4><p><b>${esc(s.pattern)}</b></p>${s.ready?`<dl>${Object.values(s.measures).map(m=>`<div><dt>${esc(m.title)}</dt><dd>${m.count<3?'Needs at least 3 measured contacts':`${m.median} ${m.unit} median · range ${m.min}–${m.max} · ${m.count} contacts`}</dd></div>`).join('')}</dl>`:'<p>Confirm at least three separate contacts on this leg before using a summary to compare runs.</p>'}${s.excludedNearby?`<p class="fine">${s.excludedNearby} nearby reviewed frame(s) excluded from this summary; events less than 0.35 seconds apart on the same leg are treated as one landing for counting. This is a product duplicate guard.</p>`:''}</div>`).join('')}<p class="fine">All event times and strike categories are reviewer-confirmed. Ranges describe the reviewed contacts, not measurement accuracy. Each side is summarized separately; no symmetry score or energy savings are inferred.</p></section>`:''}
 ${contacts.length?`<h4>${contacts.length} reviewed contact${contacts.length===1?'':'s'}</h4><p>Review at least three contacts per visible leg. Compare repeated patterns at the same speed before considering a cue.</p>${contacts.map((c,i)=>`<div class="contact-result">${evidence[`contact-${c.side}-${c.time}`]?`<img src="${evidence[`contact-${c.side}-${c.time}`].url}" alt="Reviewed ${c.side} contact at ${c.time.toFixed(2)} seconds">`:''}<h4>${esc(c.side)} · ${c.time.toFixed(2)}s · ${esc(c.footStrike)}</h4><p><b>${esc(c.interpretation)}</b>${c.ankleAheadPctLeg===null?'':`: ${c.ankleAheadPctLeg}% of projected leg length (positive = ahead).`} Knee bend: ${c.kneeFlexionDeg}°. Torso tilt: ${c.trunkTiltDeg}°.</p><p class="fine">${c.footLandmarkAngleDeg===null?'Foot landmarks are obscured.':`Heel-to-toe landmark angle: ${c.footLandmarkAngleDeg}° (positive = toe above heel). This is not the shoe-sole angle used in lab studies.`} Dashed white line projects the hip toward ankle height; it is a reference, not an ideal landing target. Contact time and strike class were supplied by the reviewer. Ahead/under/behind uses a ±5% display tolerance, not an overstriding cutoff. No braking force is estimated.</p><button class="secondary" data-measure-shoe="${i}" data-view="${r.angle}">${c.shoeSurface?'Review shoe angle':'Measure shoe angle'}</button>${c.shoeSurface?`<div class="shoe-result"><p><b>Shoe–surface angle: ${c.shoeSurface.angleDeg}°</b> · manually marked on this contact frame. Positive = toe above the marked surface.</p><p class="fine">±2-pixel point-placement sensitivity: ${c.shoeSurface.placementSensitivity.minDeg}° to ${c.shoeSurface.placementSensitivity.maxDeg}°. This is not a confidence interval or validated accuracy. Strike category remains the reviewer’s observation; the angle does not establish efficiency.</p>${clips.get(r.angle)?.shoeEvidence?.[`${c.side}-${c.time}`]?`<img src="${clips.get(r.angle).shoeEvidence[`${c.side}-${c.time}`]}" alt="Manually marked running surface and ${c.side} shoe sole at ${c.time.toFixed(2)} seconds">`:''}</div>`:''}<button class="remove" data-remove-contact="${i}" data-view="${r.angle}">Remove this contact</button></div>`).join('')}`:''}
 <p><b>How to use this:</b> a foot ahead of the hip or a heel-first landing is not automatically a fault. If repeated reaching is accompanied by discomfort, discuss a short, comfortable cadence comparison with a coach. Avoid forcing a different strike.</p><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC6044590/" target="_blank" rel="noreferrer">Video assessment methods</a> · <a href="https://pubmed.ncbi.nlm.nih.gov/31823338/" target="_blank" rel="noreferrer">Foot strike and economy evidence</a></section>`;
}

function renderPhaseEstimates(r){
 const events=r.technique.phaseEstimates??[];
 return `<details class="panel experimental-phases"><summary>Preview automatic phase estimates · experimental</summary><p>These estimates use knee-extension minima and foot position to suggest initial contact and toe-off. They have not been validated for this app. The event may be early or late; inspect the original video before using the value.</p>${events.length?`<div class="phase-table"><table><thead><tr><th>Side / phase</th><th>Time</th><th>Knee bend</th><th>Ankle–hip position</th><th>Review</th></tr></thead><tbody>${events.slice(0,12).map(e=>`<tr><td>${esc(e.side)} · ${e.kind==='initial_contact'?'contact estimate':'toe-off estimate'}</td><td>${e.time.toFixed(2)}s</td><td>${e.kneeFlexionDeg}°</td><td>${e.ankleAheadPctLeg===null?'Unknown':`${e.ankleAheadPctLeg}% leg length`}</td><td><button class="secondary" data-moment="${e.time}" data-view="${r.angle}">Inspect frame</button></td></tr>`).join('')}</tbody></table></div>`:'<p>No complete candidate contact/toe-off pair passed this method’s checks. Use the reviewed-contact tool below.</p>'}<p class="fine">Positive ankle–hip distance means ahead of the hip; negative means behind. These values refer to an estimated phase, not confirmed ground contact. They are excluded from reviewed-contact summaries and technique grades. No foot-strike class, ground-contact time or energy benefit is inferred.</p><a class="fine" href="https://dspace.vut.cz/server/api/core/bitstreams/a0b4c946-9a0c-443e-a8d5-21453ef67f37/content" target="_blank" rel="noreferrer">Method inspiration: 2026 running-analysis thesis, chapters 4–6</a><p class="fine">This is our own simplified implementation, not a reproduction of that study or its validation. Its reported accuracy does not apply here.</p></details>`;
}
