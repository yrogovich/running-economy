import {mountUploadZones} from './vendor/upload-ui.js?v=fit-20261130';
import {buildCoaching,captureTrial,restoreTrials} from './coaching.js?v=coach2-20261116';
import {renderCoachingResearch,renderFeatureAdvice,renderNextRun,renderTrialForm} from './coaching-view.js?v=report-20261117';
import {reviewShoeAngle} from './shoe-review.js?v=coach2-20261116';
import {summarizeContacts} from './contact-summary.js?v=coach2-20261116';
import {openNativeMedia,recordingStart} from './native-media.js?v=capture-20261130';
import {parseGpx,matchActivity,elapsedSeconds,elapsedLabel} from './activity.js?v=fit-20261202';
import {samplingPlan} from './timing.js?v=coach2-20261116';
import {contactMeasurement} from './lab.js?v=coach2-20261116';
import {RATING_LABELS,trackingRating,captureFindingFrame} from './visual-evidence.js?v=coach2-20261116';
import {techniqueReport,compareTechnique} from './technique.js?v=capture-20261130';
import {screenedPoints,frameAtTime,adjacentFrameTime} from './tracking.js?v=coach2-20261116';
import {analyzeFrames, recommendations, oxygenCost, SOURCES} from './metrics.js?v=coach2-20261116';
import {validationBundle} from './validation.js?v=coach2-20261116';
import {captureRunContext} from './context.js?v=coach2-20261116';
const $=s=>document.querySelector(s);
const trialKey=angle=>`stride-trials-v1-${angle}`;
function loadTrials(angle){try{return restoreTrials(JSON.parse(localStorage.getItem(trialKey(angle))||'[]'));}catch{return [];}}
function saveTrials(t){try{localStorage.setItem(trialKey(t.angle),JSON.stringify(t.trials??[]));return true;}catch{return false;}}

const clips=new Map();let busy=false,loadingClip=false,cancelled=false,model=null,connections=[],reports=[],active=null,stamp=0,analysisContext=null,sessionId=null;
const video=$('#video'),canvas=$('#overlay'),ctx=canvas.getContext('2d');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let activity = null, activityName = '', importing = false;
const renderUploads = mountUploadZones($('#uploads'), $('#extra-uploads'), importFiles);
function uploads(){
 const disabled = busy || importing || loadingClip;
 renderUploads({files:Object.fromEntries([...clips].map(([angle,clip]) => [angle,clip.file.name])), activityName, disabled});
 $('#analyze').disabled = disabled || !clips.size;
 for (const control of document.querySelectorAll('#clip-offset,.advanced .inputs input,.advanced .inputs select')) control.disabled = disabled;
}
function resolveAlignment() {
 const clip = clips.get('side');
 if (!activity || !clip?.duration) return {};
 const raw = $('#clip-offset').value.trim();
 const offset = raw ? elapsedSeconds(raw) : null;
 if (raw && offset === null) return {message:'Enter the clip start as minutes and seconds, for example 12:40.'};
 const start = raw ? activity.start + offset * 1000 : clip.recordedAt;
 if (!Number.isFinite(start)) return {message:'The video has no recording time.'};
 const match = matchActivity(activity, start, clip.duration);
 if (!match) return {message:'The full clip does not fit a continuous stretch of this activity.'};
 return {match:{...match,format:activity.format,method:raw?'manual_elapsed_time':'video_metadata'}};
}
function showAlignment() {
 const side = clips.get('side');
 const {match,message} = resolveAlignment();
 const status = $('#activity-status');
 $('#alignment').hidden = !(activity && side?.duration);
 let description = '';
 if (activity && !side?.duration) description = 'Add the side video to match this activity.';
 if (message) {
  const first = new Date(activity.start).toLocaleTimeString();
  description = `${message} Set the clip start below (activity starts at ${first} local time), or analyze with video only.`;
  $('#alignment-details').open = true;
 }
 if (match) {
  const values = [match.speedKmh === null ? null : `≈ ${elapsedLabel(Math.round(3600 / match.speedKmh))} min/km`, match.averageHeartRateBpm === null ? null : `${match.averageHeartRateBpm} bpm`].filter(Boolean);
  description = `${match.method==='video_metadata'?'Video timestamp suggests':'Selected activity interval'} ${elapsedLabel(match.offsetSeconds)}–${elapsedLabel(match.offsetSeconds + match.durationSeconds)} elapsed. ${values.length ? values.join(' · ') : 'No usable speed or heart rate in this interval.'}`;
 }
 status.textContent = description;
 status.hidden = !status.textContent;
}
function resetAlignment() {
 $('#clip-offset').value = '';
 $('#alignment-details').open = false;
}

async function readActivity(file) {
 if (file.size > 32 * 1024 * 1024) throw new Error('Choose a FIT or GPX activity smaller than 32 MB.');
 if (/\.fit$/i.test(file.name)) {
  const {parseFit} = await import('./vendor/fit-activity.js?v=fit-20261130');
  return parseFit(await file.arrayBuffer());
 }
 return parseGpx(await file.text());
}

async function importFiles(files, angle) {
 if (busy || loadingClip || importing || !files.length) return;
 const activityFiles = files.filter(file => /\.(fit|gpx)$/i.test(file.name));
 const videos = files.filter(file => !activityFiles.includes(file) &&
  (file.type.startsWith('video/') || /\.(mp4|mov|webm|m4v)$/i.test(file.name)));
 if (files.length !== activityFiles.length + videos.length ||
     activityFiles.length > 1 || videos.length > 1 || (angle !== 'side' && activityFiles.length)) {
  status(angle === 'side' ? 'Choose one side video, one FIT or GPX activity, or one of each.' : 'Choose one video for this view. Add watch files with the side video.');
  return;
 }
 importing = true; uploads();
 status('Reading your files…');
 const errors = [];
 try {
  if (videos.length) {
   try { await addVideo(videos[0], angle); } catch (error) { errors.push(error.message); }
  }
  if (activityFiles.length) {
   try {
    activity = await readActivity(activityFiles[0]);
    activityName = activityFiles[0].name;
    resetAlignment(); invalidate();
   } catch (error) { errors.push(error.message + (activity ? ' The previous activity is still selected.' : '')); }
  }
 } finally {
  importing = false; showAlignment(); uploads();
  status(errors.length ? errors.join(' ') : clips.size ? 'Ready to analyze.' : 'Activity loaded. Add a side video.');
 }
}
// Stop a missed file drop from navigating away and losing the current session.
for (const name of ['dragover','drop']) {
 window.addEventListener(name, event => {
  if (event.dataTransfer?.types.includes('Files')) event.preventDefault();
 });
}
$('#clip-offset').addEventListener('input',() => { invalidate(); showAlignment(); });
function invalidate(){reports=[];analysisContext=null;sessionId=null;$('#paired-lab').checked=false;$('#validation-status').textContent='';$('#results').hidden=true;$('#view-report').hidden=true;$('#reports').replaceChildren();}
async function addVideo(file, angle) {
 if (file.size > 300 * 1024 * 1024) throw new Error('Choose a video smaller than 300 MB.');
 const previous = clips.get(angle), previousView = active;
 const clip = {file,url:URL.createObjectURL(file),frames:[]};
 clips.set(angle, clip);
 try {
  await preview(angle);
  if (!Number.isFinite(video.duration) || video.duration < 5) throw new Error('Choose a clip at least 5 seconds long.');
  clip.duration = video.duration;
 } catch (error) {
  URL.revokeObjectURL(clip.url);
  if (previous) clips.set(angle, previous);
  else clips.delete(angle);
  if (clips.has(previousView)) await preview(previousView);
  else clearPreview();
  throw error;
 }
 if (previous) { previous.native?.close(); URL.revokeObjectURL(previous.url); }
 if (angle === 'side') { resetAlignment(); clip.recordedAt = await recordingStart(file); }
 invalidate();
}
function clearPreview() {
 active=null; video.pause(); video.removeAttribute('src'); video.load();
 video.hidden=true; canvas.hidden=true; $('#placeholder').hidden=false;
 $('#viewer-label').textContent='AWAITING VIDEO';
}
$('.capture').addEventListener('click',async e=>{
 if(busy||loadingClip||importing)return;
 if(e.target.dataset.preview){try{await preview(e.target.dataset.preview);}catch(err){status(err.message);}}
 const a=e.target.dataset.remove;if(!a)return;
 if(a==='activity'){
  activity=null; activityName=''; resetAlignment(); invalidate(); showAlignment(); uploads();
  status(clips.size ? 'Ready to analyze.' : 'Add a side video to get started.'); return;
 }
 clips.get(a).native?.close();URL.revokeObjectURL(clips.get(a).url);clips.delete(a);invalidate();showAlignment();uploads();
 if(active===a)clearPreview();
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
 if(busy||loadingClip||importing||!clips.size)return;
 let context;try{context=captureRunContext({speed:$('#speed').value,heartRate:$('#heart-rate').value,surface:$('#surface').value,samplingHz:$('#sampling-rate').value,sourceFps:$('#source-fps').value,allowUnknownSource:true});}catch(err){status(err.message);return;}
 const {match:sideMatch} = resolveAlignment();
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
   const report=analyzeFrames(frames,angle,video.videoWidth,video.videoHeight);
   const match = angle==='side' ? sideMatch : null;
   const clipContext = {...analysisContext, timing:clip.timing,
    surface:match && activity.treadmill && analysisContext.surface==='Other / unknown' ? 'Treadmill' : analysisContext.surface,
    speedKmh:analysisContext.speedKmh ?? match?.speedKmh,
    averageHeartRateBpm:analysisContext.averageHeartRateBpm ?? match?.averageHeartRateBpm};
   report.technique=techniqueReport(frames,angle,clip.width,clip.height,clipContext);
   if (match) report.activityMatch = {...match,
    speedSource:analysisContext.speedKmh !== null ? 'manual' : match.speedKmh !== null ? match.format : null,
    heartRateSource:analysisContext.averageHeartRateBpm !== null ? 'manual' : match.averageHeartRateBpm !== null ? match.format : null};
   report.technique.trials=loadTrials(angle);clip.evidence={};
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
  else{
   await seek(0);draw();renderReports();$('#progress').value=100;
   status('Analysis complete.');$('#view-report').hidden=false;
   if(document.activeElement===document.body||document.activeElement===$('#analyze'))$('#report-title').focus();
  }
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
 $('#recorded-context').textContent=`Manual context shared by the clips: ${analysisContext.speedKmh??'unknown'} km/h · ${analysisContext.surface} · ${analysisContext.averageHeartRateBpm??'unknown'} bpm. Pairing a lab label requires a manually entered trial speed.`;
 const container=$('#reports');
 const open=new Set([...container.querySelectorAll('details[open][data-disclosure]')].map(detail=>detail.dataset.disclosure));
 const primary=primaryReport();
 for(const {technique:t} of reports){
  t.coaching=buildCoaching(t);
  t.priority=t.coaching.priority;
  t.contactSummary=summarizeContacts(t.contacts??[]);
 }
 const evidence=clips.get(primary.angle)?.evidence??{};
 const featured=primary.technique.findings.find(f=>f.id!=='cadence'&&evidence[f.id])
  ?? primary.technique.findings.find(f=>evidence[f.id]);
 const ordered=[primary,...reports.filter(r=>r!==primary)];
 container.innerHTML=`<div class="report-overview"><div id="next-run" aria-live="polite">${renderNextRun(primary.technique)}</div>
  ${primary.activityMatch?`<p class="muted">Side video · ${primary.activityMatch.format.toUpperCase()} interval ${elapsedLabel(primary.activityMatch.offsetSeconds)}–${elapsedLabel(primary.activityMatch.offsetSeconds+primary.activityMatch.durationSeconds)} elapsed${primary.technique.context.speedKmh?` · ${elapsedLabel(Math.round(3600 / primary.technique.context.speedKmh))} min/km (${primary.activityMatch.speedSource})`:''}${primary.technique.context.averageHeartRateBpm?` · ${primary.technique.context.averageHeartRateBpm} bpm (${primary.activityMatch.heartRateSource})`:''}</p>`:''}
  ${featured?renderFinding(primary,featured,true):''}</div>
  ${ordered.map(r=>renderTechnique(r,r===primary?featured?.id:null)).join('')}
  <details class="report-disclosure" data-disclosure="methods"><summary>How to read these results</summary><div class="report-detail">
  <p>These estimates come from a single camera view. Check that the highlighted points follow your body before using a measurement.</p>
  <p>For foot strike, film from the side with the shoe and ground visible. Use clear, normal-speed video and keep your speed, shoes, surface and camera position consistent across comparisons.</p>
  <a href="running-lab-spec.md" target="_blank">Methods and validation ↗</a>
  ${renderCoachingResearch()}</div></details>`;
 for(const detail of container.querySelectorAll('details[data-disclosure]'))detail.open=open.has(detail.dataset.disclosure);
}
function lab(){const cost=oxygenCost(Number($('#vo2').value),Number($('#speed').value));$('#lab-result').textContent=cost?`${cost.toFixed(1)} mL O₂/kg/km — calculated oxygen cost`:'Enter valid oxygen uptake (1–100) and speed (3–30 km/h).';}
$('#vo2').addEventListener('input',lab);$('#speed').addEventListener('input',lab);
$('#export').addEventListener('click',()=>{
 for(const r of reports)if(r.technique){r.technique.coaching=buildCoaching(r.technique);r.technique.priority=r.technique.coaching.priority;}
 const output={app:'Stride Lab research prototype',generatedAt:new Date().toISOString(),evidenceReviewed:'2026-11-16',context:analysisContext,standaloneLabCalculator:{pairedWithVideo:false,steadyStateVo2MlKgMin:Number($('#vo2').value)||null,speedKmh:Number($('#speed').value)||null,oxygenCostMlKgKm:oxygenCost(Number($('#vo2').value),Number($('#speed').value))},limitations:['No validated video-to-metabolic-cost model','Independent views; no synchronized 3D reconstruction','Experimental, unvalidated 2D metrics; not diagnosis'],sources:SOURCES,reports};
 const url=URL.createObjectURL(new Blob([JSON.stringify(output,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='stride-lab-report.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
$('#export-pose').addEventListener('click',()=>{
 for(const r of reports)if(r.technique){r.technique.coaching=buildCoaching(r.technique);r.technique.priority=r.technique.coaching.priority;}
 try{
  const output=validationBundle({sessionId,context:analysisContext,clips:[...clips].map(([angle,c])=>({...c,angle})),reports,lab:{confirmed:$('#paired-lab').checked,runnerCode:$('#runner-code').value.trim(),vo2:Number($('#vo2').value)}});
  const url=URL.createObjectURL(new Blob([JSON.stringify(output)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=`stride-lab-validation-${sessionId}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  $('#validation-status').textContent=output.label?'Downloaded with your explicitly paired lab label. No data was sent to a server.':'Downloaded without a lab label. No data was sent to a server.';
 }catch(err){$('#validation-status').textContent=err.message;}
});
$('#vo2').addEventListener('input',()=>{$('#paired-lab').checked=false;});
window.addEventListener('beforeunload',()=>{for(const c of clips.values()){c.native?.close();URL.revokeObjectURL(c.url);}model?.close();});uploads();

function primaryReport(){
 return reports.find(r=>r.angle==='side')??reports[0];
}
const pct=x=>`${Math.round(x*100)}%`;
function viewLabel(angle){return `${angle[0].toUpperCase()}${angle.slice(1)} view`;}

function frameCaption(f){
 if(f.id==='torso')return `The lines connect your shoulders and hips. Across this clip, your upper body tilted about ${f.value}° from upright.`;
 if(f.id==='pelvis')return 'The line joins your hips. A tilted camera can make one hip look higher than the other.';
 if(f.id.startsWith('knee-'))return 'Follow the line from hip to ankle. This frame shows the knee bent as your leg moves through the stride.';
 if(f.id.startsWith('recovery-'))return 'Look at the highlighted leg as the foot lifts behind you between steps.';
 return 'The lines follow your legs. Play from this point to watch the steps used to estimate your cadence.';
}

function renderFinding(r,f,featured=false){
 const frame=clips.get(r.angle)?.evidence?.[f.id];
 const time=frame?.time??f.time;
 const card=r.technique.coaching.cards.find(c=>c.findingId===f.id);
 const title={torso:'How upright you run',pelvis:'How level your hips look',cadence:'Your step rhythm'}[f.id]??f.title;
 const heading=featured?'h3':'h4';
 return `<section class="finding ${featured?'featured-finding':''}">
  <${heading}>${esc(title)}</${heading}>
  ${frame?`<figure class="evidence-frame"><img src="${frame.url}" alt="${esc(title)} from the ${esc(viewLabel(r.angle).toLowerCase())} at ${time.toFixed(2)} seconds">
   <figcaption>${esc(frameCaption(f))}</figcaption></figure>`:'<p>No annotated frame available. You can review the video at this moment.</p>'}
  <div class="evidence-actions">
   <button class="secondary" data-moment="${time}" data-view="${r.angle}">Go to ${time.toFixed(2)}s</button>
   ${frame?`<button class="secondary" data-toggle-frame="${f.id}" data-view="${r.angle}">Show full frame</button>`:''}
  </div>
  <details class="observation-notes" data-disclosure="${r.angle}-${f.id}-notes"><summary>Measurement and review</summary>
   <p><strong>${f.value} ${esc(f.unit)}</strong> · ${pct(f.coverage)} usable frames (${esc(trackingRating(f.coverage).label.toLowerCase())} tracking)</p>
   <p>${esc(f.explanation)}</p><p>${esc(f.meaning)}</p><p>${esc(f.action)}</p>
   <p>Blue lines show the area to look at. Amber lines mark points the app tracked less reliably.</p>
   ${renderFeatureAdvice(card)}
   <a href="${f.source}" target="_blank" rel="noreferrer">Research and limits ↗</a>
   ${f.review?`<div class="review-note"><h4>Reviewer’s notes</h4><p><strong>${esc(f.review.rating)}</strong></p>${f.review.note?`<p>${esc(f.review.note)}</p>`:''}</div>`:''}
   <details class="manual-review" data-disclosure="${r.angle}-${f.id}-review"><summary>Add a technique review</summary>
    <label>Technique rating<select data-review-rating="${f.id}" aria-label="Technique rating for ${esc(f.title)}"><option value="">Not rated</option>${RATING_LABELS.map(label=>`<option ${f.review?.rating===label?'selected':''}>${label}</option>`).join('')}</select></label>
    <label>What to fix and why<textarea maxlength="1500" data-review-note="${f.id}" aria-label="Review note for ${esc(f.title)}">${esc(f.review?.note??'')}</textarea></label>
    <button class="secondary" data-apply-review="${f.id}" data-view="${r.angle}">Apply review</button>
   </details>
  </details>
 </section>`;
}

function renderTechnique(r,featuredId){
 const t=r.technique;
 const label=viewLabel(r.angle);
 const pace=t.context.speedKmh?`${t.context.speedKmh} km/h`:'Speed not recorded';
 const findings=t.findings.filter(f=>f.id!==featuredId);
 let baseline=null;try{baseline=JSON.parse(localStorage.getItem(`stride-baseline-${r.angle}`)||'null');}catch{}
 const comparison=compareTechnique(t,baseline);
 return `<article class="technique-report" data-report-view="${r.angle}" aria-label="${label} details">
  ${r.angle==='side'?`<details class="report-disclosure" data-disclosure="side-trial">
   <summary>${t.cadence&&Number.isFinite(t.context.speedKmh)?'Log a cadence comparison':'Record how the run felt'}</summary>
   <div class="report-detail">${renderTrialForm(t)}</div>
  </details>`:''}
  <details class="report-disclosure" data-disclosure="${r.angle}-video"><summary>${featuredId?'More video observations':'Video observations'} · ${label}</summary>
   <div class="report-detail">
    <p class="muted">${esc(pace)} · ${esc(t.context.surface)} · ${t.duration.toFixed(1)} seconds${t.context.averageHeartRateBpm?` · ${t.context.averageHeartRateBpm} bpm`:''}</p>
    ${findings.length?`<div class="finding-grid">${findings.map(f=>renderFinding(r,f)).join('')}</div>`:featuredId?'':'<p>No movement estimate passed the tracking checks for this clip.</p>'}
    ${r.angle!=='side'?renderTrialForm(t):''}
    ${r.angle==='side'?`<details class="observation-notes" data-disclosure="side-contacts"><summary>Review where your foot lands</summary>${renderContacts(r)}
     ${t.coaching.cards.filter(c=>c.id==='landing'||c.id==='strike').map(c=>`<details class="observation-notes" data-disclosure="side-${c.id}"><summary>${esc(c.title)}</summary><p>${esc(c.current)}</p>${renderFeatureAdvice(c)}</details>`).join('')}
    </details>${renderPhaseEstimates(r)}`:''}
    <details class="observation-notes" data-disclosure="${r.angle}-quality"><summary>Tracking quality and limits</summary>
     <div class="coverage-grid"><span>Torso <b>${pct(t.coverage.torso)}</b></span><span>Left leg <b>${pct(t.coverage.leftLeg)}</b></span><span>Right leg <b>${pct(t.coverage.rightLeg)}</b></span></div>
     <p>These percentages show how much of the clip the app could track for each area.</p>
     ${t.limitations.map(x=>`<p class="fine">${esc(x)}</p>`).join('')}
    </details>
   </div>
  </details>
  <details class="report-disclosure comparison" data-disclosure="${r.angle}-baseline"><summary>Compare with a saved baseline${reports.length>1?` · ${label}`:''}</summary>
   <div class="report-detail"><p>${esc(comparison.reason)}</p>
    ${comparison.compatible?`<ul>${comparison.changes.map(c=>`<li>${esc(c.title)}: <b>${c.delta>0?'+':''}${c.delta} ${esc(c.unit)}</b></li>`).join('')}</ul>`:''}
    <div class="evidence-actions"><button class="secondary" data-baseline="${r.angle}">Save this as my baseline</button>${baseline?`<button class="secondary" data-refresh-comparison="${r.angle}">Update comparison</button><button class="remove" data-clear-baseline="${r.angle}">Clear saved baseline</button>`:''}</div>
    <p class="fine">Saving replaces the previous baseline for this view on this device.</p><p class="baseline-status" role="status"></p>
   </div>
  </details>
 </article>`;
}
$('#reports').addEventListener('click',async e=>{
 const toggle=e.target.closest('[data-toggle-frame]');if(toggle){const evidence=clips.get(toggle.dataset.view)?.evidence[toggle.dataset.toggleFrame];if(!evidence)return;const full=toggle.dataset.full!=='true';toggle.closest('.finding').querySelector('img').src=full?evidence.fullUrl:evidence.url;toggle.dataset.full=String(full);toggle.textContent=full?'Show runner close-up':'Show full frame';return;}
 const step=e.target.closest('[data-step-contact]');if(step){if(active!==step.dataset.view){await preview(step.dataset.view);}video.pause();await seek(Math.max(0,Math.min(video.duration-.001,adjacentFrameTime(clips.get(step.dataset.view)?.frames,video.currentTime,Number(step.dataset.stepContact))??video.currentTime)));draw();return;}
 const contact=e.target.closest('[data-confirm-contact]');
 if(contact){video.pause();const angle=contact.dataset.confirmContact,clip=clips.get(angle),report=reports.find(r=>r.angle===angle);if(active!==angle){status('Preview this view before confirming a contact.');return;}const panel=contact.closest('.contact-lab'),side=panel.querySelector('[data-contact-side]').value,footStrike=panel.querySelector('[data-foot-strike]').value;
 const measurement=contactMeasurement(clip.frames,{time:video.currentTime,side,confirmed:true,footStrike},clip.width,clip.height);if(!measurement){panel.querySelector('[role=status]').textContent='This frame does not have reliable hip, knee and ankle landmarks. Choose a clearer contact.';return;}report.technique.contacts??=[];if(report.technique.contacts.some(c=>c.side===side&&Math.abs(c.time-measurement.time)<.05)){panel.querySelector('[role=status]').textContent='This contact is already recorded.';return;}let decoded;try{await seek(measurement.time);decoded=await clip.native.frameAt(measurement.time);}catch(err){status(err.message);return;}report.technique.contacts.push(measurement);
 const finding={id:`contact-${side}-${measurement.time}`,title:`${side} contact at ${measurement.time.toFixed(2)}s`,time:measurement.time};clip.evidence[finding.id]=decoded?captureFindingFrame(decoded.image,finding,frameAtTime(clip.frames,measurement.time)?.points):null;renderReports();return;}
 const shoe=e.target.closest('[data-measure-shoe]');
 if(shoe){const report=reports.find(r=>r.angle===shoe.dataset.view),clip=clips.get(shoe.dataset.view),contact=report?.technique.contacts?.[Number(shoe.dataset.measureShoe)];if(!contact)return;video.pause();shoe.disabled=true;
 try{const decoded=await clip.native.frameAt(contact.time);if(!decoded)throw new Error('Contact frame could not be decoded.');const ankle=frameAtTime(clip.frames,contact.time)?.points?.[contact.side==='left'?27:28];reviewShoeAngle({image:decoded.image,side:contact.side,time:contact.time,ankle:ankle?.visibility>=.65?ankle:null,previous:contact.shoeSurface,onSave:(measurement,url)=>{contact.shoeSurface=measurement;clip.shoeEvidence??={};clip.shoeEvidence[`${contact.side}-${contact.time}`]=url;renderReports();}});}catch(err){status(err.message);}finally{shoe.disabled=false;}return;}
 const clearTrials=e.target.closest('[data-clear-trials]');if(clearTrials){const t=reports.find(r=>r.angle===clearTrials.dataset.clearTrials)?.technique;if(t){t.trials=[];const saved=saveTrials(t);renderReports();if(!saved)document.querySelector('.trial-storage-status').textContent='Storage could not be updated. History is cleared for this session only.';}return;}
 const removeTrial=e.target.closest('[data-remove-trial]');if(removeTrial){const t=reports.find(r=>r.angle===removeTrial.dataset.view)?.technique;if(t?.trials){t.trials.splice(Number(removeTrial.dataset.removeTrial),1);const saved=saveTrials(t);renderReports();if(!saved)document.querySelector('.trial-storage-status').textContent='Storage could not be updated. Removal applies to this session only.';}return;}
 const removeContact=e.target.closest('[data-remove-contact]');if(removeContact){const report=reports.find(r=>r.angle===removeContact.dataset.view);const i=Number(removeContact.dataset.removeContact),c=report.technique.contacts[i];delete clips.get(report.angle).evidence[`contact-${c.side}-${c.time}`];if(clips.get(report.angle).shoeEvidence)delete clips.get(report.angle).shoeEvidence[`${c.side}-${c.time}`];report.technique.contacts.splice(i,1);renderReports();return;}
 const review=e.target.closest('[data-apply-review]');
 if(review){const card=review.closest('.finding'),finding=reports.find(r=>r.angle===review.dataset.view)?.technique?.findings.find(f=>f.id===review.dataset.applyReview);if(!finding)return;const rating=card.querySelector('[data-review-rating]').value,note=card.querySelector('[data-review-note]').value.trim();if(!RATING_LABELS.includes(rating)){delete finding.review;}else finding.review={rating,note,source:'manual_review'};renderReports();return;}
 if(e.target.closest('[data-refresh-comparison]')){renderReports();return;}
 const moment=e.target.closest('[data-moment]');
 if(moment&&!busy&&!loadingClip){try{if(active!==moment.dataset.view)await preview(moment.dataset.view);video.pause();await seek(Number(moment.dataset.moment));draw();video.scrollIntoView({behavior:'smooth',block:'center'});}catch(err){status(err.message);}return;}
 const save=e.target.closest('[data-baseline]'),clear=e.target.closest('[data-clear-baseline]');if(!save&&!clear)return;
 const angle=save?.dataset.baseline??clear.dataset.clearBaseline;
 try{if(save){const report=reports.find(r=>r.angle===angle)?.technique;if(!report)return;localStorage.setItem(`stride-baseline-${angle}`,JSON.stringify(report));}else localStorage.removeItem(`stride-baseline-${angle}`);renderReports();const panel=$(`[data-report-view=${angle}]`);if(panel)panel.querySelector('.baseline-status').textContent=save?'Baseline saved on this device.':'Saved baseline cleared.';}catch{e.target.closest('.comparison').querySelector('.baseline-status').textContent='Browser storage is unavailable. Export your report to keep a copy.';}
});
$('#reports').addEventListener('submit',e=>{
 const form=e.target.closest('[data-trial-form]');if(!form)return;e.preventDefault();const t=reports.find(r=>r.angle===form.dataset.trialForm)?.technique;if(!t)return;
 try{const data=new FormData(form),trial=captureTrial({trialDate:data.get('trialDate'),speed:data.get('speed'),cadence:data.get('cadence'),heartRate:data.get('heartRate'),effort:data.get('effort'),comfort:data.get('comfort'),matched:data.get('matched')==='on'},t);t.trials??=[];if(t.trials.some(x=>x.trialDate===trial.trialDate))throw new Error('A comparison is already logged for this date. Remove it to correct its values; use separate days for repeat checks.');t.trials.push(trial);t.trials.sort((a,b)=>a.trialDate.localeCompare(b.trialDate));t.trials=t.trials.slice(-100);const saved=saveTrials(t);renderReports();if(!saved)document.querySelector('.trial-storage-status').textContent='Browser storage is unavailable. This comparison is in the current session only; export it to keep a copy.';document.querySelector('.trial-response')?.scrollIntoView({behavior:'smooth',block:'center'});}catch(err){form.querySelector('.trial-status').textContent=err.message;}
});
$('#reports').addEventListener('input',e=>{
 const angle=e.target.dataset.effort??e.target.dataset.comfort;if(!angle)return;
 const t=reports.find(r=>r.angle===angle)?.technique;if(!t)return;
 t.selfReport??={effort:null,comfort:'Not recorded'};
 if(e.target.dataset.effort!==undefined){const n=Number(e.target.value);t.selfReport.effort=e.target.value!==''&&Number.isInteger(n)&&n>=0&&n<=10?n:null;}else{
  t.selfReport.comfort=e.target.value;
  if(t===primaryReport().technique){
   t.coaching=buildCoaching(t);t.priority=t.coaching.priority;
   $('#next-run').innerHTML=renderNextRun(t);
  }
 }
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
 return `<details class="panel experimental-phases" data-disclosure="side-phases"><summary>Preview automatic phase estimates · experimental</summary><p>These estimates use knee-extension minima and foot position to suggest initial contact and toe-off. They have not been validated for this app. The event may be early or late; inspect the original video before using the value.</p>${events.length?`<div class="phase-table"><table><thead><tr><th>Side / phase</th><th>Time</th><th>Knee bend</th><th>Ankle–hip position</th><th>Review</th></tr></thead><tbody>${events.slice(0,12).map(e=>`<tr><td>${esc(e.side)} · ${e.kind==='initial_contact'?'contact estimate':'toe-off estimate'}</td><td>${e.time.toFixed(2)}s</td><td>${e.kneeFlexionDeg}°</td><td>${e.ankleAheadPctLeg===null?'Unknown':`${e.ankleAheadPctLeg}% leg length`}</td><td><button class="secondary" data-moment="${e.time}" data-view="${r.angle}">Inspect frame</button></td></tr>`).join('')}</tbody></table></div>`:'<p>No complete candidate contact/toe-off pair passed this method’s checks. Use the reviewed-contact tool below.</p>'}<p class="fine">Positive ankle–hip distance means ahead of the hip; negative means behind. These values refer to an estimated phase, not confirmed ground contact. They are excluded from reviewed-contact summaries and technique grades. No foot-strike class, ground-contact time or energy benefit is inferred.</p><a class="fine" href="https://dspace.vut.cz/server/api/core/bitstreams/a0b4c946-9a0c-443e-a8d5-21453ef67f37/content" target="_blank" rel="noreferrer">Method inspiration: 2026 running-analysis thesis, chapters 4–6</a><p class="fine">This is our own simplified implementation, not a reproduction of that study or its validation. Its reported accuracy does not apply here.</p></details>`;
}
