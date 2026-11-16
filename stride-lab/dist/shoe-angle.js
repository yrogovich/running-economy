// Manual 2D image measurement. No categorical strike thresholds or economy model.
export function shoeSurfaceAngle(points){
 if(!Array.isArray(points)||points.length!==4||points.some(p=>!Number.isFinite(p?.x)||!Number.isFinite(p?.y)))return null;
 const [a,b,h,t]=points;let gx=b.x-a.x,gy=b.y-a.y;
 if(gx<0){gx=-gx;gy=-gy;}
 const gl=Math.hypot(gx,gy),sx=t.x-h.x,sy=t.y-h.y,sl=Math.hypot(sx,sy);
 if(gl<20||sl<10||Math.abs(gx)/gl<.5)return null;
 const along=(gx*sx+gy*sy)/gl,above=(gy*sx-gx*sy)/gl;
 if(Math.abs(along)<5)return null;
 const angle=Math.atan2(above,Math.abs(along))*180/Math.PI;
 if(Math.abs(angle)>75)return null;
 return angle;
}
export function measureShoeAngle(points){
 const angle=shoeSurfaceAngle(points);if(angle===null)return null;
 // Deterministic sensitivity to +/-2 source-image pixels at each marked coordinate.
 const variants=[];
 for(let mask=0;mask<256;mask++){
  const moved=points.map((p,i)=>({x:p.x+((mask>>(2*i))&1?2:-2),y:p.y+((mask>>(2*i+1))&1?2:-2)}));
  const a=shoeSurfaceAngle(moved);if(a!==null)variants.push(a);
 }
 return {source:'manual_shoe_surface',sourceUrl:'https://www.mdpi.com/2075-4663/7/1/8',angleDeg:+angle.toFixed(1),points:points.map(p=>({x:+p.x.toFixed(2),y:+p.y.toFixed(2)})),pointUnits:'source_image_pixels',placementSensitivity:{pixelShift:2,minDeg:+Math.min(angle,...variants).toFixed(1),maxDeg:+Math.max(angle,...variants).toFixed(1),statisticalInterval:false},classification:'Reviewer supplied separately',method:'Projected shoe-sole line relative to marked running-surface line; positive = toe above surface'};
}
