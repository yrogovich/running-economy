export function samplingPlan(requested=30,source=null,allowUnknownSource=false){
 const hz=Number(requested);if(![30,60,120].includes(hz))throw new Error('Choose 30, 60 or 120 samples/second.');
 const fps=source===null||source===undefined||String(source).trim()===''?null:Number(source);
 if(fps!==null&&(!Number.isFinite(fps)||fps<15||fps>240))throw new Error('Encoded video frame rate must be 15–240 fps, or left blank.');
 if(hz>30&&fps===null&&!allowUnknownSource)throw new Error('Enter the original normal-speed video frame rate before using high-rate analysis.');
 const effectiveHz=Math.min(hz,fps??30);
 return Object.freeze({requestedHz:hz,samplingHz:effectiveHz,sourceFps:fps,sourceFpsProvenance:fps===null?'unknown':'user_reported_not_verified',sampleSpacingMs:1000/effectiveHz});
}
export function sampleSpacing(frames){
 if(frames.length<2)return null;
 const dt=(frames.at(-1).t-frames[0].t)/(frames.length-1);return Number.isFinite(dt)&&dt>0?dt:null;
}
export function hasDuration(frames,seconds=5){const dt=sampleSpacing(frames);return !!dt&&frames.at(-1).t-frames[0].t+dt>=seconds-1e-6;}
