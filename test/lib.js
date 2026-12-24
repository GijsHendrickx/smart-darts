const fs=require('fs');require('../vision.js');
exports.names=()=>fs.readdirSync('/tmp/w/raw').sort();
exports.load=p=>{const f=exports.names().find(n=>n.startsWith(p));const [,w,h]=f.match(/_(\d+)x(\d+)\.rgba$/);return{data:new Uint8ClampedArray(fs.readFileSync('/tmp/w/raw/'+f)),width:+w,height:+h,name:f}};
exports.copy=i=>({...i,data:new Uint8ClampedArray(i.data)});
exports.dot=(I,x,y,c,r=1)=>{for(let v=-r;v<=r;v++)for(let u=-r;u<=r;u++){const X=Math.floor(x)+u,Y=Math.floor(y)+v;if(X>=0&&Y>=0&&X<I.width&&Y<I.height)I.data.set([...c,255],(Y*I.width+X)*4)}};
exports.overlay=(I,H)=>{const V=Vision;for(const r of[6.35,15.9,99,107,162,170])for(let a=0;a<360;a+=.4)exports.dot(I,...V.ap(H,r*Math.cos(a*Math.PI/180),r*Math.sin(a*Math.PI/180)),[0,255,255],0);for(let k=0;k<20;k++)for(let r=16;r<170;r+=.6){const t=(k*18+9)*Math.PI/180;exports.dot(I,...V.ap(H,r*Math.sin(t),r*Math.cos(t)),[255,0,255],0)}for(let r=170;r<200;r++)exports.dot(I,...V.ap(H,0,r),[255,255,0],1)};
exports.save=(I,n)=>{fs.mkdirSync('/tmp/w/out',{recursive:true});fs.writeFileSync(`/tmp/w/out/${n}_${I.width}x${I.height}.rgba`,I.data)};
