import {Input,BlobSource,ALL_FORMATS,VideoSampleSink} from './vendor/media-bundle.js?v=coach2-20261116';
import {zonedTime} from './activity.js';

export async function recordingStart(file) {
 const input = new Input({source:new BlobSource(file),formats:ALL_FORMATS});
 try {
  const tags = await input.getMetadataTags();
  const recorded = zonedTime(tags.raw?.['com.apple.quicktime.creationdate']);
  if (recorded !== null) return recorded;
  return tags.creationTime?.getTime() ?? null;
 } catch {
  return null;
 } finally {
  input.dispose();
 }
}
export async function openNativeMedia(file){
 const input=new Input({source:new BlobSource(file),formats:ALL_FORMATS});
 try{
  const track=await input.getPrimaryVideoTrack();if(!track||!await track.canDecode())throw new Error('Native decoding is unavailable for this codec. Use a current Chrome/Edge browser and a normal-speed H.264 MP4.');
  const metrics=await track.computeFrameRateMetrics({targetPacketCount:Infinity});
  const width=await track.getDisplayWidth(),height=await track.getDisplayHeight(),duration=await track.computeDuration(),firstTimestamp=await track.getFirstTimestamp();
  const sink=new VideoSampleSink(track),canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d');
  const metadata={decoder:'Mediabunny 1.66.0 / WebCodecs',width,height,duration,firstTimestamp,frameRate:metrics.averageFrameRate,constantFrameRate:metrics.frameRateIsConstant,probedFrames:metrics.probedPacketCount,minFrameRate:metrics.minFrameRate,maxFrameRate:metrics.maxFrameRate,provenance:'encoded_packet_timestamps',captureSpeedVerified:false};
  const draw=sample=>{sample.draw(ctx,0,0,width,height);canvas.videoWidth=width;canvas.videoHeight=height;canvas.currentTime=sample.timestamp;return canvas;};
  return {metadata,close:()=>input.dispose(),async frameAt(time){const sample=await sink.getSample(time+1e-6);if(!sample)return null;try{return {image:draw(sample),time:sample.timestamp,duration:sample.duration};}finally{sample.close();}},async *frames(hz){let next=Math.max(0,firstTimestamp);for await(const sample of sink.samples(Math.max(0,firstTimestamp))){try{if(sample.timestamp+1e-6<next)continue;const requestedTime=next;while(next<=sample.timestamp+1e-6)next+=1/hz;yield {image:draw(sample),time:sample.timestamp,requestedTime,duration:sample.duration};}finally{sample.close();}}}};
 }catch(e){input.dispose();throw e;}
}
