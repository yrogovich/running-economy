import {samplingPlan} from './timing.js?v=coach2-20261116';
export function captureRunContext({speed,heartRate,surface,samplingHz,sourceFps,allowUnknownSource}) {
 const optionalNumber=(raw,min,max,label)=>{
  if(raw===null || raw===undefined || String(raw).trim()==='')return null;
  const value=Number(raw);
  if(!Number.isFinite(value)||value<min||value>max)throw new Error(`${label} must be between ${min} and ${max}, or left blank.`);
  return value;
 };
 return Object.freeze({timing:samplingPlan(samplingHz,sourceFps,allowUnknownSource),speedKmh:optionalNumber(speed,3,30,'Running speed (km/h)'),averageHeartRateBpm:optionalNumber(heartRate,30,240,'Average heart rate (bpm)'),surface});
}
