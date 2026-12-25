const L=require('./lib.js'),S=require('./sim.js'),V=Vision;
const N=+process.argv[2]||12,show=process.argv[3];
Object.assign(V.OPT,JSON.parse(process.env.O||'{}'));const tot={};let dump=0;
const DEEL=process.env.DEEL?process.env.DEEL.split('/').map(Number):[0,1];let bi=0; // DEEL=0/4: een kwart, om naast elkaar te draaien
for(const [n,W] of (process.env.SET==='B'?[['cam1_0',0],['cam2_0',0],['cam3_0',0],['IMG_7288',0]]:[['cam1_0',0],['cam2_0',0],['cam3_0',0],['IMG_7288',0],['IMG_7290',0],['withoutDarts',0],['cam1_0',800],['cam3_0',800],['IMG_7293',800]])){
 if(bi++%DEEL[1]!==DEEL[0])continue;let I=L.load(n);if(W)I=V.shrink(I,W).img;const cal=V.calibrate(I);cal.pose=V.pose(cal.H,I.width,I.height);
 S.seed(n.length*77+W+5);const st={n:0,ok:0,sure:0,sureok:0,altok:0,none:0,err:[]};
 for(let t=0;t<N;t++){const sty=S.style(),lig=[S.gauss()*.5,-.3+S.gauss()*.35,.2+S.rnd()*.35];let scene=L.copy(I),A=S.sensor(scene,3,1);
  for(let k=0;k<3;k++){const [x,y]=S.throwAt(),[a,b]=S.pose3();S.dart(scene,cal.pose,x,y,a,b,sty,lig);const B=S.sensor(scene,3,.97+S.rnd()*.06),r=V.detect(A,B,cal,1),d=r.darts[0],tr=V.score(x,y);
   st.n++;if(!d)st.none++;else{const e=Math.hypot(d.x-x,d.y-y);st.err.push(e);const ok=V.same(d,tr);if(ok)st.ok++;const sure=d.conf>=.5;if(sure){st.sure++;if(ok)st.sureok++}if(!ok&&d.alts.some(q=>V.same(q,tr)))st.altok++;
    if(show&&!ok&&sure&&dump<12){dump++;const O=L.copy(B);L.dot(O,d.px,d.py,[255,0,255],2);L.dot(O,...cal.pose.proj(x,y,0),[0,255,0],2);L.save(O,'bad'+dump);console.log(dump,n,W,'dart',k,'echt',tr.m,tr.n,'gezien',d.m,d.n,'err',e.toFixed(1),'len',d.len.toFixed(0))}}
   A=B}}
 st.err.sort((a,b)=>a-b);const q=p=>st.err[Math.floor(st.err.length*p)].toFixed(1);
 if(!process.env.Q)console.log(n,W||I.width,'goed',(100*st.ok/st.n).toFixed(0)+'%','zeker',(100*st.sure/st.n).toFixed(0)+'%','waarvan goed',(100*st.sureok/st.sure).toFixed(0)+'%','alt',st.altok,'gemist',st.none,'err p50',q(.5),'p80',q(.8),'p95',q(.95));
 for(const k of['n','ok','sure','sureok','altok','none'])tot[k]=(tot[k]||0)+st[k]}
const TR={1:['3x20','1x16','2x25'],2:['1x20','3x19','2x25'],3:['3x20','1x16','2x25']};let real='';for(const c of [1,2,3]){const E=L.load(`cam${c}_0`),cal=V.calibrate(E);let A=E;['1_dart','2_darts','3_darts'].forEach((f,i)=>{const B=L.load(`cam${c}_${f}`),d=V.detect(A,B,cal,1).darts[0],g=d&&d.m+'x'+d.n;real+=g===TR[c][i]?'+':(d&&d.conf<.5?'?':'-');A=B})}
console.log(real,process.env.O||'','TOTAAL',JSON.stringify(tot),(100*tot.ok/tot.n).toFixed(1)+'% goed;',(100*tot.sureok/tot.sure).toFixed(1)+'% van zekere')
