const $=id=>document.getElementById(id),V=THREE.Vector3,cv=$('c');
// loaders, exporters and tools are fetched the first time they are used
const LIB=CONFIG.threeExamples,ZIP=CONFIG.jszip,libs={};
const need=url=>libs[url]||(libs[url]=new Promise((ok,no)=>{const e=document.createElement('script');e.src=url;e.onload=ok;e.onerror=()=>{delete libs[url];no(new Error('Could not load a needed library. Check your connection.'))};document.head.append(e)}));
const pause=()=>new Promise(r=>setTimeout(r));
const R=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true});R.setPixelRatio(Math.min(devicePixelRatio,2));
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(30,1,.05,100);
scene.add(new THREE.HemisphereLight(0xffffff,0x444450,.75),cam);
const sun=new THREE.DirectionalLight(0xffffff,.55);sun.position.set(2,3,2);cam.add(sun);
const skin=new THREE.MeshStandardMaterial({color:0xaaa6a2,roughness:.85,side:THREE.DoubleSide});
let head,braidGroup=new THREE.Group();scene.add(braidGroup);
let th=-1.35,ph=1.5,dist=5.6,tool='pen',style=0,color='#1c1a1b',strokes=[],past=[],future=[],sel=null;

const THUMBS=ASSETS.thumbs;
const M=96,H=120,field=new Float32Array(M*H);
function polar(q){
 const cy=Math.min(q.y,.3),dy=q.y-cy,r=Math.hypot(q.x,dy,q.z),h=q.y<.3?q.y:.3+Math.atan2(dy,Math.hypot(q.x,q.z))*.8;
 return{r,cy,i:Math.max(0,Math.min(H-1,Math.floor((h+1.2)/2.8*H)))*M+Math.min(M-1,Math.floor((Math.atan2(q.x,q.z)/(2*Math.PI)+.5)*M))};
}
function collide(q,off){const a=polar(q),min=field[a.i]+off;if(field[a.i]&&a.r<min&&a.r>1e-4){const k=min/a.r;q.x*=k;q.z*=k;q.y=a.cy+(q.y-a.cy)*k}return q}
const outward=q=>q.clone().sub(new V(0,Math.min(q.y,.3),0)).normalize();
// put a point exactly on the scalp (pulls floating points down as well as pushing sunk ones out)
function stick(q,lift){
 const a=polar(q),row=Math.floor(a.i/M),col=a.i%M;let sum=0,n=0;
 for(let r=-1;r<=1;r++)for(let c=-1;c<=1;c++){const v=field[Math.max(0,Math.min(H-1,row+r))*M+(col+c+M)%M];if(v){sum+=v;n++}}
 if(n&&a.r>1e-4){const k=(sum/n+lift)/a.r;q.x*=k;q.z*=k;q.y=a.cy+(q.y-a.cy)*k}return q;
}
function buildField(){
 field.fill(0);const A=new V,B=new V,C=new V,q=new V;
 head.traverse(m=>{if(!m.isMesh)return;const pos=m.geometry.attributes.position,ix=m.geometry.index,n=ix?ix.count:pos.count;
  for(let t=0;t<n;t+=3){[A,B,C].forEach((v,k)=>v.fromBufferAttribute(pos,ix?ix.getX(t+k):t+k).applyMatrix4(m.matrixWorld));
   const d=Math.min(60,Math.max(1,Math.ceil(Math.max(A.distanceTo(B),B.distanceTo(C),C.distanceTo(A))/.015)));
   for(let a=0;a<=d;a++)for(let b=0;a+b<=d;b++){q.set(0,0,0).addScaledVector(A,a/d).addScaledVector(B,b/d).addScaledVector(C,1-(a+b)/d);const c=polar(q);if(c.r>field[c.i])field[c.i]=c.r}}});
}
// average normals across shared positions so imported heads are not faceted
function smooth(g){
 g.computeVertexNormals();g.computeBoundingBox();
 const p=g.attributes.position,n=g.attributes.normal,b=g.boundingBox,S=131071,k=S/(b.getSize(new V).length()||1),ids=new Map(),at=new Uint32Array(p.count),sum=new Float64Array(p.count*3);
 for(let i=0;i<p.count;i++){
  const key=(Math.round((p.getX(i)-b.min.x)*k)*(S+1)+Math.round((p.getY(i)-b.min.y)*k))*(S+1)+Math.round((p.getZ(i)-b.min.z)*k);
  let j=ids.get(key);if(j===undefined)ids.set(key,j=ids.size);at[i]=j;sum[j*3]+=n.getX(i);sum[j*3+1]+=n.getY(i);sum[j*3+2]+=n.getZ(i)}
 for(let i=0;i<p.count;i++){const j=at[i]*3,l=Math.hypot(sum[j],sum[j+1],sum[j+2])||1;n.setXYZ(i,sum[j]/l,sum[j+1]/l,sum[j+2]/l)}n.needsUpdate=true;
}
// a tree of boxes over the triangles, so finding the scalp does not test every triangle
function fastHits(m){
 const g=m.geometry,pos=g.attributes.position,ix=g.index,n=Math.floor((ix?ix.count:pos.count)/3),T=new Float32Array(n*9),C=new Float32Array(n*3),ids=new Uint32Array(n);
 for(let t=0;t<n;t++){ids[t]=t;for(let k=0;k<3;k++){const i=ix?ix.getX(t*3+k):t*3+k;[pos.getX(i),pos.getY(i),pos.getZ(i)].forEach((v,a)=>{T[t*9+k*3+a]=v;C[t*3+a]+=v/3})}}
 const box=new Float32Array(n*12+6),A=new Int32Array(n*2+1),B=new Int32Array(n*2+1);let used=0;
 const split=(lo,hi)=>{
  const id=used++,o=id*6,c0=[Infinity,Infinity,Infinity],c1=[-Infinity,-Infinity,-Infinity];
  for(let a=0;a<3;a++){let mn=Infinity,mx=-Infinity;for(let i=lo;i<hi;i++){const t=ids[i];for(let k=a;k<9;k+=3){const v=T[t*9+k];if(v<mn)mn=v;if(v>mx)mx=v}const c=C[t*3+a];if(c<c0[a])c0[a]=c;if(c>c1[a])c1[a]=c}box[o+a]=mn;box[o+3+a]=mx}
  if(hi-lo<=6){A[id]=lo;B[id]=lo-hi;return id}
  const d=[0,1,2].map(a=>c1[a]-c0[a]),a=d.indexOf(Math.max(...d)),half=(c0[a]+c1[a])/2;let i=lo,j=hi-1;
  while(i<=j){if(C[ids[i]*3+a]<half)i++;else{const t=ids[i];ids[i]=ids[j];ids[j--]=t}}
  if(i===lo||i===hi)i=(lo+hi)>>1;
  split(lo,i);B[id]=split(i,hi);return id;
 };
 if(n)split(0,n);
 const inv=new THREE.Matrix4(),lr=new THREE.Ray(),a=new V,b=new V,c=new V,q=new V,e1=new V,e2=new V,P=new V,Q=new V;
 // a hair of slack at the edges, or rays that run exactly along the centre seam slip between triangles
 const meet=(o,d)=>{e1.subVectors(b,a);e2.subVectors(c,a);P.crossVectors(d,e2);const det=e1.dot(P);if(Math.abs(det)<1e-14)return false;
  Q.subVectors(o,a);const u=Q.dot(P)/det;if(u<-1e-4||u>1.0001)return false;Q.cross(e1);const v=d.dot(Q)/det;if(v<-1e-4||u+v>1.0001)return false;
  const t=e2.dot(Q)/det;if(t<0)return false;q.copy(d).multiplyScalar(t).add(o);return true};
 m.raycast=function(rc,hits){
  if(!n)return;lr.copy(rc.ray).applyMatrix4(inv.copy(this.matrixWorld).invert());
  const o=lr.origin,d=lr.direction,unit=q.copy(o).add(d).applyMatrix4(this.matrixWorld).distanceTo(rc.ray.origin),far=rc.far/unit,O=[o.x,o.y,o.z],D=[d.x,d.y,d.z].map(v=>1/(v||1e-12)),stack=[0];
  while(stack.length){const id=stack.pop(),x=id*6;let t0=0,t1=far;
   for(let k=0;k<3;k++){const u=(box[x+k]-1e-6-O[k])*D[k],v=(box[x+3+k]+1e-6-O[k])*D[k];if(u<v){if(u>t0)t0=u;if(v<t1)t1=v}else{if(v>t0)t0=v;if(u<t1)t1=u}}
   if(t0>t1)continue;if(B[id]>=0){stack.push(id+1,B[id]);continue}
   for(let i=A[id];i<A[id]-B[id];i++){const t=ids[i];a.fromArray(T,t*9);b.fromArray(T,t*9+3);c.fromArray(T,t*9+6);
    if(!meet(o,d))continue;const point=q.clone().applyMatrix4(this.matrixWorld),distance=point.distanceTo(rc.ray.origin);
    if(distance>=rc.near&&distance<=rc.far)hits.push({distance,point,object:this,faceIndex:t,face:{normal:b.clone().sub(a).cross(c.clone().sub(a)).normalize()}})}}
 };
}
function setHead(obj){
 if(head)scene.remove(head);
 obj.traverse(m=>{if(m.isMesh){m.material=skin;smooth(m.geometry);fastHits(m)}});
 const box=new THREE.Box3().setFromObject(obj),s=2.2/box.getSize(new V).y,c=box.getCenter(new V);
 head=new THREE.Group();obj.scale.multiplyScalar(s);obj.position.sub(c).multiplyScalar(s);head.add(obj);scene.add(head);head.updateMatrixWorld(true);buildField();
}
function placeholder(){
 const g=new THREE.Group(),add=(geo,x,y,z,sx=1,sy=1,sz=1)=>{const m=new THREE.Mesh(geo,skin);m.position.set(x,y,z);m.scale.set(sx,sy,sz);g.add(m)};
 const sp=new THREE.SphereGeometry(1,64,48);
 add(sp,0,.3,0,.74,.92,.86);add(sp,0,-.12,.22,.52,.62,.58);
 add(new THREE.CylinderGeometry(.34,.42,1,40),0,-.8,-.08);
 add(sp,0,.02,.82,.11,.22,.14);add(sp,.73,.05,-.05,.08,.22,.14);add(sp,-.73,.05,-.05,.08,.22,.14);
 add(sp,0,-1.35,-.08,.8,.22,.5);setHead(g);
}

const tex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.fillStyle='#ccc';x.fillRect(0,0,128,128);
 for(let i=0;i<150;i++){const v=110+Math.random()*145|0,y=Math.random()*128;x.strokeStyle=`rgb(${v},${v},${v})`;x.beginPath();x.moveTo(0,y);x.lineTo(128,y);x.stroke()}
 const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(10,2);return t})();

// loose ends fall under gravity and are pushed out of the head, neck and shoulders
const tails=new WeakMap(),STEP=.07;
function tail(s){
 const len=s.baby?0:(s.hang||0)*2.4,c=tails.get(s.p);if(c&&c.len===len&&c.size===s.size)return c;
 const out={len,size:s.size,p:[],n:[]},end=s.p[s.p.length-1],q=end.clone(),dir=end.clone().sub(s.p[Math.max(0,s.p.length-4)]).normalize(),down=new V(0,-1,0),off=.045*s.size;
 for(let l=STEP;l<=len;l+=STEP){
  dir.lerp(down,.35).normalize();q.addScaledVector(dir,STEP);
  collide(q,off);const rad=q.clone().sub(new V(0,Math.min(q.y,.3),0)).normalize();
  out.p.push(q.clone());out.n.push(rad);
 }
 tails.set(s.p,out);return out;
}
const customs=[];
function bend(s,curve,n,len,w,mat){
 const b=customs[s.style-2],sc=w*2.8/b.wide,count=Math.max(1,Math.round(len/(b.long*sc))),src=b.pos,out=new Float32Array(src.length*count),v=new V();
 for(let i=0,o=0;i<count;i++)for(let x=0;x<src.length;x+=3,o+=3){
  const u=Math.min(1,(i+src[x])/count),t=curve.getTangentAt(u),j=curve.getUtoTmapping(u)*(n.length-1),a=Math.floor(j),
  up=n[a].clone().lerp(n[Math.min(a+1,n.length-1)],j-a).normalize(),side=new V().crossVectors(t,up).normalize(),k=Math.min(1,.4+u*len/(w*7),.3+(1-u)*len/(w*9))*tapered(s,u);
  v.copy(curve.getPointAt(u)).addScaledVector(side,src[x+1]*sc*k).addScaledVector(up,(src[x+2]*sc+w*.1)*k).toArray(out,o);
 }
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(out,3));geo.computeVertexNormals();
 const g=new THREE.Group(),m=new THREE.Mesh(geo,mat);mat.map=mat.bumpMap=null;mat.side=THREE.DoubleSide;m.userData.s=s;g.add(m);return g;
}
async function loadModel(f){
 const glb=/\.glb$/i.test(f.name);await need(LIB+(glb?'loaders/GLTFLoader.js':'loaders/OBJLoader.js'));await pause();
 const o=glb?await new Promise(async(ok,no)=>new THREE.GLTFLoader().parse(await f.arrayBuffer(),'',g=>ok(g.scene),no)):new THREE.OBJLoader().parse(await f.text());
 await pause();let n=0;o.traverse(m=>{if(m.isMesh)n++});if(!n)throw 0;o.updateMatrixWorld(true);return o;
}
// editable path. Points are stored per path, so a deleted point stays deleted
const handles=new THREE.Group();scene.add(handles);
const dot=new THREE.SphereGeometry(.033,12,8),paint=c=>new THREE.MeshBasicMaterial({color:c,depthTest:false});
const yellow=paint(0xffc400),white=paint(0xffffff),blue=paint(0x1e90ff),anchors=new WeakMap();
let drag=null,popAt=null;
function spaced(p,from){const out=[];let run=0;for(let i=from;i<p.length;i++){if(i>from)run+=p[i].distanceTo(p[i-1]);if(run>=.25||i===p.length-1){out.push(i);run=0}}return out}
function path(s){
 if(!anchors.has(s.p))anchors.set(s.p,[0,...spaced(s.p,0).filter(i=>i)]);
 const t=tail(s),p=[...s.p,...t.p],n=[...s.n,...t.n];
 return{p,n,ids:[...anchors.get(s.p),...(t.p.length?spaced(p,s.p.length-1).filter(i=>i>=s.p.length):[])]};
}
function showHandles(){
 handles.clear();if(!sel||!strokes.includes(sel))popAt=null;if(popAt===null)picks.clear();else picks.add(popAt);
 if(!sel||tool!=='select'||!strokes.includes(sel)){placeGizmo();return}
 more.forEach(s=>{if(!strokes.includes(s))return;const i=s.p.length>>1,m=new THREE.Mesh(dot,blue);m.position.copy(s.p[i]).addScaledVector(s.n[i],.08);m.userData.i=-1;m.renderOrder=2;handles.add(m)});
 const{p,n,ids}=path(sel);
 ids.forEach(i=>{const start=sel.hang&&!sel.baby&&i===sel.p.length-1,m=new THREE.Mesh(dot,picks.has(i)?orange:start?blue:i<sel.p.length?yellow:white);
  if(start)m.scale.setScalar(1.8);if(picks.has(i))m.scale.multiplyScalar(1.4);
  m.renderOrder=start?2:1;m.position.copy(p[i]).addScaledVector(n[i],.07*sel.size);m.userData.i=i;handles.add(m)});
 placeGizmo();
}
function pickHandle(e){
 let best=null,bd=32;const v=new V();
 handles.children.forEach(m=>{if(m.userData.i<0)return;v.copy(m.position).project(cam);const d=Math.hypot((v.x+1)/2*cv.clientWidth-e.clientX,(1-v.y)/2*cv.clientHeight-e.clientY)+m.position.distanceTo(cam.position);if(d<bd){bd=d;best=m.userData.i}});
 return best;
}
// ---- choosing points and reshaping the braid through them
const picks=new Set(),orange=paint(0xff5a1f),pivot=new THREE.Object3D();scene.add(pivot);
let tfMode='translate',tc=null,giz=null,ringAt=null;
const arc=p=>{const at=[0];for(let i=1;i<p.length;i++)at.push(at[i-1]+p[i].distanceTo(p[i-1]));return at};
const ease=k=>k<=0?0:k>=1?1:k*k*(3-2*k),inCoil=(s,i)=>!!s.coil&&i<(s.coil.len||s.p.length);
const isEnd=(s,i)=>!s.box&&(i===0||i===s.p.length-1&&!s.hang);
const nearest=(v,p)=>{let b=-1,d=Infinity;p.forEach((q,i)=>{const x=q.distanceTo(v);if(x<d){d=x;b=i}});return[b,d]};
function tapPoint(i,add){
 if(!add){picks.clear();popAt=i;return}
 if(picks.has(i)){picks.delete(i);if(popAt===i)popAt=picks.size?[...picks].pop():null}else{picks.add(i);popAt=i}
}
// how far each spot on the braid follows: a lone point pulls its surroundings along softly,
// a set of points moves whole while the points that were not chosen stay where they are
function follow(p,ids,set){
 const at=arc(p);if(set.length===1)return at.map(a=>ease(1-Math.abs(a-at[set[0]])/.5));
 const on=new Set(set),w=p.map(()=>0);
 for(let k=0;k<ids.length-1;k++){const a=ids[k],b=ids[k+1],x=+on.has(a),y=+on.has(b);for(let i=a;i<=b;i++)w[i]=x+(y-x)*ease((at[i]-at[a])/(at[b]-at[a]||1))}
 return w;
}
function startDrag(i){
 const f=path(sel),set=picks.has(i)&&picks.size>1?[...picks]:[i],bake=set.some(k=>k>=sel.p.length),p=bake?f.p:sel.p,n=bake?f.n:sel.n,ids=bake?f.ids:anchors.get(sel.p),s=sel;before=strokes;
 const w=follow(p,ids,set);
 // remember each spot's height above the scalp, to keep it while the braid slides
 const lift=p.map((v,k)=>{if(!w[k]||k>=s.p.length||s.box||inCoil(s,k))return null;const h=snap(v,n[k]);return h.hit?v.clone().sub(h.p).dot(h.n):null});
 drag={i,bake,p,n,ids,set,w,lift,solo:set.length===1,snap:null,plane:new THREE.Plane()};
 drag.plane.setFromNormalAndCoplanarPoint(cam.getWorldDirection(new V),p[i]);
}
function swap(q){const old=sel;sel=q;strokes=strokes.map(x=>x===old?q:x);drop(groupOf(old));braidGroup.add(build(q));showHandles()}
function reshape(move,raise,pin){
 const p=[],n=[],hug=$('tfs').checked;
 drag.p.forEach((v,i)=>{
  const w=drag.w[i],q=v.clone(),m=drag.n[i].clone();if(w){move(q,m,w);m.normalize();
   if(hug&&drag.lift[i]!==null){const h=snap(q,m);if(h.hit){q.copy(h.p).addScaledVector(h.n,drag.lift[i]+w*raise);m.lerp(h.n,w).normalize()}}}
  p.push(q);n.push(m)});
 if(pin)p[drag.i].copy(pin);
 const q={...sel,hang:drag.bake?0:sel.hang,p,n};anchors.set(p,drag.ids);if(drag.bake)$('hg').value=0;swap(q);
}
// lay the dragged point exactly on the braid it snapped to
function land(t){
 const d=t.p.clone().sub(drag.p[drag.i]),up=inCoil(t.s,t.j)?new V().copy(t.s.coil.n):t.n,h=snap(t.p,up),high=h.hit?t.p.clone().sub(h.p).dot(h.n):0;
 drag.kind=defineJoint(sel,drag.i,t,drag.bake);ringAt={p:t.p,text:KINDS[drag.kind]};
 reshape((q,m,w)=>{q.addScaledVector(d,w);m.lerp(t.n,w)},high-(drag.lift[drag.i]||0),t.p);
}
const snapping=e=>drag.solo&&!sel.baby&&$('psn').checked&&!(e&&e.altKey);
function dragHandle(e){
 const h=cast(e,head),on=snapping(e);
 if(on&&(drag.snap=snapTarget(e.clientX,e.clientY,sel,drag.snap)))return land(drag.snap);
 drag.snap=ringAt=null;
 // points of a coil move in the air, everything else follows the scalp
 const air=!h||inCoil(sel,drag.i),to=air?ray.ray.intersectPlane(drag.plane,new V):h.point.clone();if(!to)return;
 let hn=null;if(!air){hn=h.face.normal.clone().transformDirection(h.object.matrixWorld);if(hn.dot(ray.ray.direction)>0)hn.negate()}
 if(on&&symmetry&&!air){const mid=to.clone().setX(0);if(Math.abs(onScreen(mid)[0]-onScreen(to)[0])<12){to.x=0;ringAt={p:to,text:'Centre line'}}}
 const d=to.sub(drag.p[drag.i]);
 reshape((q,m,w)=>{q.addScaledVector(d,w);if(hn&&drag.solo)m.lerp(hn,w)},drag.solo&&!air?-(drag.lift[drag.i]||0):0);
}
// a long pull leaves the braid's points far apart; fill the gaps along the scalp
function fillGaps(q,ids){
 const p=[],n=[],map=[],high=(v,m)=>{const h=snap(v,m);return h.hit?v.clone().sub(h.p).dot(h.n):0};
 q.p.forEach((v,i)=>{const a=q.p[i-1],gap=i?a.distanceTo(v):0;
  if(gap>.1&&!q.box&&!inCoil(q,i)){const m=Math.ceil(gap/.05),y0=high(a,q.n[i-1]),y1=high(v,q.n[i]);
   for(let k=1;k<m;k++){const c=a.clone().lerp(v,k/m),u=q.n[i-1].clone().lerp(q.n[i],k/m).normalize(),h=snap(c,u),on=h.hit&&$('tfs').checked;p.push(on?h.p.addScaledVector(h.n,y0+(y1-y0)*k/m):c);n.push(on?h.n:u)}}
  map.push(p.length);p.push(v);n.push(q.n[i])});
 if(p.length===q.p.length)return map;
 q.p=p;q.n=n;anchors.set(p,ids.map(i=>map[i]));q.joins=q.joins.map(c=>({...c,i:map[c.i],n:p.length}));return map;
}
function endDrag(){
 const d=drag,s=sel,t=d.snap;ringAt=null;d.snap=null;popAt=d.i;if(strokes===before)return;
 const q={...s,joins:(s.joins||[]).filter(c=>!d.set.includes(c.i))};
 anchors.set(q.p,d.ids);const map=fillGaps(q,d.ids),i=map[d.i],chosen=[...picks];popAt=i;picks.clear();chosen.forEach(k=>picks.add(map[k]));
 if(t&&d.kind==='join'){fuseInto(q,i,t,s);return}
 if(t){q.joins.push(jointTo(q,i,d.kind,t));$('msg').textContent=KINDS[d.kind]+': '+t.s.name+'. Change the joint in the Points panel.'}
 if(!q.joins.length)delete q.joins;sel=q;
 // braids joined to this one keep their place on it, even when it gained points
 const own=c=>c.to===s.name;strokes=strokes.map(x=>x===s?q:map.length!==q.p.length&&x.joins&&x.joins.some(own)?{...x,joins:x.joins.map(c=>own(c)?{...c,j:map[c.j],m:q.p.length}:c)}:x);
}
// ---- the move, rotate and scale gizmo
async function loadGizmo(){
 if(tc)return;try{await need(LIB+'controls/TransformControls.js')}catch{$('msg').textContent='The move, rotate and scale gizmo could not load. Dragging points still works.';return}
 if(tc)return;tc=new THREE.TransformControls(cam,cv);tc.setSize(.62);tc.setSpace('local');scene.add(tc);
 tc.addEventListener('mouseDown',()=>{
  giz={};stopSim();startDrag(popAt);
  const c=new V;drag.set.forEach(i=>c.add(drag.p[i]));c.divideScalar(drag.set.length);
  giz={c,at:pivot.position.clone(),q:pivot.quaternion.clone(),qi:pivot.quaternion.clone().invert(),up:new V(0,0,1).applyQuaternion(pivot.quaternion)}});
 tc.addEventListener('objectChange',()=>{
  if(!giz||!giz.c)return;const d=pivot.position.clone().sub(giz.at),turned=pivot.quaternion.clone().multiply(giz.qi),k=pivot.scale;
  if(tfMode==='translate'&&snapping()){const[x,y]=onScreen(drag.p[drag.i].clone().add(d));if(drag.snap=snapTarget(x,y,sel,drag.snap))return land(drag.snap);ringAt=null}
  reshape((q,m,w)=>{const r=new THREE.Quaternion().slerp(turned,w);
   q.sub(giz.c).applyQuaternion(giz.qi);['x','y','z'].forEach(a=>q[a]*=1+(Math.max(.05,k[a])-1)*w);
   q.applyQuaternion(giz.q).applyQuaternion(r).add(giz.c).addScaledVector(d,w);m.applyQuaternion(r)},d.dot(giz.up))});
 tc.addEventListener('mouseUp',()=>{if(!giz)return;giz=null;endDrag();endErase();showHandles()});
 placeGizmo();
}
function placeGizmo(){
 if(!tc||giz)return;
 if(!sel||tool!=='select'||!picks.size||!strokes.includes(sel)||sel.locked){if(tc.object)tc.detach();return}
 const{p,n}=path(sel),set=[...picks].filter(i=>p[i]),c=new V,up=new V;set.forEach(i=>{c.add(p[i]);up.add(n[i])});c.divideScalar(set.length);up.normalize();
 const i=set[0],y=p[Math.min(p.length-1,i+2)].clone().sub(p[Math.max(0,i-2)]);y.addScaledVector(up,-y.dot(up));if(y.lengthSq()<1e-6)y.copy(basis(up)[0]);y.normalize();
 pivot.position.copy(c).addScaledVector(up,.07*sel.size);pivot.scale.set(1,1,1);
 pivot.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V().crossVectors(y,up),y,up));tc.setMode(tfMode);tc.attach(pivot);
}
const dropGizmo=()=>{if(tc)tc.pointerUp({button:0})};
// true when the press lands on the gizmo; the middle of the move gizmo is left to the point itself
function grabGizmo(e){
 if(!tc||!tc.object||e.button)return false;
 tc.pointerHover({x:e.clientX/cv.clientWidth*2-1,y:1-e.clientY/cv.clientHeight*2,button:0});
 if(tc.axis&&!(tfMode==='translate'&&tc.axis==='XYZ'))return true;
 tc.enabled=false;tc.axis=null;return false;
}
// ---- snapping: ends pull hardest, then points, then anywhere along a braid
const onScreen=v=>{const q=v.clone().project(cam);return[(q.x+1)/2*cv.clientWidth,(1-q.y)/2*cv.clientHeight,q.z]};
function snapTarget(x,y,self,held){
 let best=null,score=1;const eye=new V;
 strokes.forEach(s=>{
  if(s===self||s.hidden||s.baby||symmetry&&self&&s.link&&s.link===self.link)return;
  const marks=new Set(anchors.get(s.p)||[]),last=s.p.length-1;let atEnd=false;
  const order=[last,0];for(let j=1;j<last;j++)order.push(j);
  order.forEach(j=>{if(s.box&&j||atEnd&&j&&j!==last)return;const v=s.p[j];
   const end=!s.box&&(j===0||j===last),reach=(end?s.coil&&j===last?40:30:marks.has(j)?20:14)*(held&&held.s===s&&held.j===j?1.5:1),q=onScreen(v),d=Math.hypot(q[0]-x,q[1]-y);
   if(d>=reach||q[2]>1||s.n[j].dot(eye.copy(cam.position).sub(v).normalize())<-.15)return;
   if(end)atEnd=true;const k=d/reach*(end?.55:marks.has(j)?.85:1);if(k<score){score=k;best={s,j,p:v.clone(),n:s.n[j].clone(),end:end?(j?1:0):null}}})});
 return best;
}
// ---- joints. A joint is stored on the braid that joins: which of its points, onto which point of which path
const KINDS={join:'Continues as one braid',tuck:'Feeds in underneath',tie:'Tied with a band',over:'Crosses over',under:'Crosses under'};
const alike=(a,b)=>a.style===b.style&&a.color===b.color&&Math.abs(a.size-b.size)<.01;
const fusable=(a,b)=>!a.box&&!b.box&&!a.baby&&!b.baby&&!b.locked&&alike(a,b);
// end to end continues the braid, an end on a braid feeds in, and crossings alternate over and under
function defineJoint(s,i,t,baked){
 const end=!s.box&&(i===0||i===(baked?drag.p:s.p).length-1&&(baked||!s.hang)),tip=isEnd(t.s,t.j);
 if(end)return tip?(fusable(s,t.s)?'join':'tie'):'tuck';if(tip)return'over';
 const others=(s.joins||[]).filter(c=>c.i!==i&&(c.k==='over'||c.k==='under')).sort((a,b)=>Math.abs(a.i-i)-Math.abs(b.i-i)),c=others.find(c=>c.i<i)||others[0];
 return c&&c.k==='over'?'under':'over';
}
const jointTo=(s,i,k,t)=>({i,n:s.p.length,k,to:t.s.name,j:t.j,m:t.s.p.length,h:.04*t.s.size});
const twinName=(name,link)=>{const b=strokes.find(x=>x.name===name),t=b&&b.link&&b.link!==link&&strokes.find(x=>x.link===b.link&&x.side!==b.side);return t?t.name:name};
// joined points stay joined: when the braid underneath moves, the joint moves with it
function holdJoints(list){
 if(!list.some(s=>s.joins))return list;const by=new Map(list.map(s=>[s.name,s]));
 return list.map(s=>{
  if(!s.joins)return s;let p=s.p,moved=false;const keep=[];
  s.joins.forEach(c=>{
   const b=by.get(c.to);if(!b||b===s)return;let{i,j}=c,d;
   if(c.m!==b.p.length){if(c.n!==p.length)return;[j,d]=nearest(p[i],b.p);if(d>.12)return}
   if(c.n!==p.length){[i,d]=nearest(b.p[j],p);if(d>.12)return}
   const gap=b.p[j].clone().sub(p[i]);
   if(gap.length()>1e-4&&!s.locked){const at=arc(p);p=p.map((v,x)=>v.clone().addScaledVector(gap,ease(1-Math.abs(at[x]-at[i])/.5)));moved=true}
   keep.push({...c,i,n:p.length,j,m:b.p.length,h:.04*b.size})});
  if(!moved&&JSON.stringify(keep)===JSON.stringify(s.joins))return s;
  const q={...s,p,joins:keep.length?keep:undefined};if(moved)anchors.set(p,anchors.get(s.p)||[0,p.length-1]);
  if(sel===s)sel=q;more=more.map(x=>x===s?q:x);by.set(s.name,q);return q});
}
// raise, sink or tuck the braid around each joint
function shapeJoints(s,p,n){
 const at=arc(p),w=.04*s.size,bump=x=>x>=1?0:(1+Math.cos(Math.PI*x))/2;
 const by=s.joins.map(c=>c.k==='over'?[c.i,1.5*c.h+.35*w,2.6*(w+c.h)]:c.k==='under'?[c.i,-.95*c.h-.3*w,1.7*(w+c.h)]:c.k==='tuck'?[c.i,-.35*c.h,4*w]:null).filter(Boolean);
 p.forEach((v,i)=>{let y=0;by.forEach(([k,h,r])=>y+=h*bump(Math.abs(at[i]-at[k])/r));if(y)v.addScaledVector(n[i],y)});
}
const bandMat=()=>new THREE.MeshStandardMaterial({color:0x222226,roughness:.5});
function bands(g,s,p,n,w){
 (s.joins||[]).forEach(c=>{if(c.k!=='tie')return;const t=p[Math.min(p.length-1,c.i+1)].clone().sub(p[Math.max(0,c.i-1)]).normalize(),m=new THREE.Mesh(new THREE.TorusGeometry(Math.max(w,c.h)*.8,Math.max(w,c.h)*.26,10,20),bandMat());
  m.position.copy(p[c.i]).addScaledVector(n[c.i],w*.4);m.quaternion.setFromUnitVectors(new V(0,0,1),t);m.userData.s=s;g.add(m)});
}
// ---- continuing one braid with another path
const turned=r=>({p:[...r.p].reverse(),n:[...r.n].reverse(),ids:r.ids.map(i=>r.p.length-1-i).reverse(),hang:0});
const asPath=s=>({p:s.p,n:s.n,ids:anchors.get(s.p)||[0,s.p.length-1],hang:s.hang||0});
// add runs away from the shared point; at the end of the braid it follows on, at the start it leads in
function extend(b,atEnd,add){
 const own=asPath(b);let p,n,ids,at,coil;
 if(atEnd){at=own.p.length-1;p=[...own.p,...add.p.slice(1)];n=[...own.n,...add.n.slice(1)];ids=[...own.ids,...add.ids.filter(i=>i).map(i=>i+at)];coil=b.coil&&{...b.coil,len:b.coil.len||b.p.length}}
 else{const r=turned(add);at=r.p.length-1;p=[...r.p.slice(0,-1),...own.p];n=[...r.n.slice(0,-1),...own.n];ids=[...r.ids.filter(i=>i<at),...own.ids.map(i=>i+at)]}
 anchors.set(p,ids);return{at,s:{...b,p,n,coil,hang:atEnd?add.hang:b.hang||0}};
}
function fuse(a,i,b,j){
 const way=i===0?asPath(a):turned(asPath(a)),r=extend(b,j!==0,way);
 if(j===0&&i!==0&&a.coil)r.s.coil={...a.coil,len:a.coil.len||a.p.length};
 const joins=[...(b.joins||[]),...(a.joins||[])].filter(c=>c.to!==a.name&&c.to!==b.name).map(c=>({...c,n:-1}));r.s.joins=joins.length?joins:undefined;
 if(a.link&&a.link===b.link){r.s.link=r.s.side=undefined;r.s.solo=true}
 return r;
}
function fuseInto(q,i,t,old){
 const r=fuse(q,i,t.s,t.j);strokes=strokes.flatMap(x=>x===old?[]:x===t.s?[r.s]:[x]);sel=r.s;popAt=r.at;picks.clear();
 $('msg').textContent='Joined into '+t.s.name+' as one braid. Undo separates them.';
}
// ---- the Points panel
const jointAt=()=>sel&&popAt!==null&&picks.size===1&&(sel.joins||[]).find(c=>c.i===popAt);
let shown='';
function showPoints(){
 const on=!!sel&&tool==='select'&&strokes.includes(sel);$('tf').hidden=!on;if(!on){shown='';return}
 const c=jointAt(),b=c&&strokes.find(x=>x.name===c.to),now=[sel.name,picks.size,popAt,c&&c.k,c&&c.to,multiOn].join();if(now===shown)return;shown=now;
 $('tft').textContent=!picks.size?'Tap a point to select it, or drag one to reshape. Tap the braid between points to add one.':picks.size===1?'1 point selected. Drag it along the scalp, or use the arrows and rings.':picks.size+' points selected. They move, turn and scale together.';
 $('pt').hidden=picks.size!==1;$('tfn').disabled=!picks.size;$('jtw').hidden=!c;if(!c)return;
 const kinds=isEnd(sel,c.i)?['tuck','tie',...(b&&isEnd(b,c.j)&&fusable(sel,b)?['join']:[])]:['over','under'];if(!kinds.includes(c.k))kinds.push(c.k);
 $('jtl').textContent='Joint with '+c.to;$('jt').replaceChildren(...kinds.map(k=>{const o=document.createElement('option');o.value=k;o.textContent=KINDS[k];return o}));$('jt').value=c.k;
}
function amend(q){const s=sel;sel=q;commit(strokes.map(x=>x===s?q:x))}
$('jt').onchange=()=>{
 const c=jointAt(),k=$('jt').value;if(!c)return;stopSim();
 if(k==='join'){const s=sel,b=strokes.find(x=>x.name===c.to);before=strokes;fuseInto({...s},c.i,{s:b,j:c.j},s);endErase();return}
 amend({...sel,joins:sel.joins.map(x=>x===c?{...c,k}:x)})};
$('jtx').onclick=()=>{const c=jointAt();if(!c)return;stopSim();const joins=sel.joins.filter(x=>x!==c);amend({...sel,joins:joins.length?joins:undefined})};
document.querySelectorAll('#tfm button').forEach(b=>b.onclick=()=>{tfMode=b.dataset.m;document.querySelectorAll('#tfm button').forEach(x=>x.classList.toggle('on',x===b));
 if(sel&&popAt===null)$('msg').textContent='Select one or more points first.';placeGizmo()});
$('tfa').onclick=()=>{if(!sel)return;const ids=path(sel).ids;ids.forEach(i=>picks.add(i));popAt=ids[ids.length-1];showHandles()};
$('tfn').onclick=()=>{popAt=null;showHandles()};
function placePop(){
 $('ec').hidden=!(sel&&sel.coil&&tool==='select');$('multi').hidden=tool!=='select';
 const picked=group(),one=picked.length&&picked[0].group&&picked.every(x=>x.group===picked[0].group);$('grp').hidden=tool!=='select'||picked.length<2;$('grp').textContent=one?'Ungroup':'Group';
 const on=!!(sel&&tool==='select'&&strokes.includes(sel)&&mode!=='handle'&&mode!=='gizmo');$('pop').hidden=$('cp').hidden=!on;
 showPoints();
 const el=$('ring');el.hidden=!ringAt;if(!ringAt)return;const v=ringAt.p.clone().project(cam);
 el.style.left=(v.x+1)/2*cv.clientWidth+'px';el.style.top=(1-v.y)/2*cv.clientHeight+'px';$('ringt').textContent=ringAt.text;
}
$('cp').onclick=()=>{copyTag='+'+Date.now().toString(36);group().forEach(copyBraid)};
$('pop').onclick=()=>{const g=group();if(!g.length)return;stopSim();sel=null;more=[];popAt=null;commit(strokes.filter(x=>!g.includes(x)))};
function change(q){const s=sel;popAt=null;sel=q;commit(strokes.flatMap(x=>x===s?(q?[q]:[]):[x]))}
$('pd').onclick=()=>{
 const s=sel;if(!s||popAt===null)return;stopSim();
 const f=path(s),bake=popAt>=s.p.length,p=bake?f.p:s.p,n=bake?f.n:s.n,ids=bake?f.ids:anchors.get(s.p),k=ids.indexOf(popAt);if(k<0)return;
 const a=ids[k-1],b=ids[k+1];let np,nn,ni;
 if(a===undefined){if(b===undefined)return change(null);np=p.slice(b);nn=n.slice(b);ni=ids.slice(k+1).map(i=>i-b)}
 else if(b===undefined){np=p.slice(0,a+1);nn=n.slice(0,a+1);ni=ids.slice(0,k)}
 else{const cu=new THREE.CatmullRomCurve3([p[ids[k-2]??a],p[a],p[b],p[ids[k+2]??b]].map((v,i)=>i===0&&k<2?p[a].clone().multiplyScalar(2).sub(p[b]):i===3&&ids[k+2]===undefined?p[b].clone().multiplyScalar(2).sub(p[a]):v)),
   m=Math.max(1,Math.ceil(p[a].distanceTo(p[b])/.05)),mid=[],mn=[];
  for(let i=1;i<m;i++){mid.push(cu.getPoint((1+i/m)/3));mn.push(n[a].clone().lerp(n[b],i/m).normalize())}
  np=[...p.slice(0,a+1),...mid,...p.slice(b)];nn=[...n.slice(0,a+1),...mn,...n.slice(b)];
  const shift=a+mid.length+1-b;ni=[...ids.slice(0,k),...ids.slice(k+1).map(i=>i+shift)]}
 if(np.length<3)return change(null);
 anchors.set(np,ni);change({...s,hang:bake?0:s.hang,p:np,n:nn,joins:s.joins&&s.joins.filter(c=>c.i!==popAt),coil:s.coil&&s.coil.len&&popAt<s.coil.len?undefined:s.coil});
};
$('ph').onclick=()=>{
 const s=sel,i=popAt;if(!s||i===null)return;stopSim();
 if(s.baby||i<2){$('msg').textContent='Pick a point further along the braid.';return}
 const{p,n,ids}=path(s);let len=0;for(let j=i+1;j<p.length;j++)len+=p[j].distanceTo(p[j-1]);
 const np=p.slice(0,i+1),hang=len<.2?.35:Math.min(1,len/2.4);
 anchors.set(np,ids.filter(j=>j<=i));$('hg').value=hang*100;change({...s,hang,p:np,n:n.slice(0,i+1)});
 $('msg').textContent='Blue point marks where hanging starts.';
};
// baby hairs: fine curved wisps laid on the skin, to one side of the stroke
const rnd=i=>{const x=Math.sin(i*12.9898)*43758.5453;return x-Math.floor(x)};
function hairs(s,curve,n,len){
 const count=Math.min(1200,Math.max(3,Math.round(len*s.dens*1.5))),pos=[],tg=[],braids=s.snap?strokes.filter(x=>!x.baby&&!x.hidden):[];
 for(let h=0;h<count;h++){
  const u=(h+rnd(h))/count,t=curve.getTangentAt(Math.min(1,u)),j=curve.getUtoTmapping(Math.min(1,u))*(n.length-1),up=n[Math.round(j)].clone(),
  side=new V().crossVectors(up,t).normalize(),L=.14*s.size*(.55+rnd(h+7)*.9),a0=s.dir+(rnd(h+3)-.5)*.6,bendBy=s.curl*(2.2+rnd(h+5)*1.6);
  let q=curve.getPointAt(Math.min(1,u)).clone(),pts=[],flow=t,out=s.mir?side.clone().negate():side,lean=0;
  // snap: root each hair on the edge of the nearest braid, streaming toward the stroke
  let near=null,ni=0,nd=.45;braids.forEach(b=>b.p.forEach((v,i)=>{const d=v.distanceTo(q);if(d<nd){nd=d;near=b;ni=i}}));
  if(near){const bp=near.p[ni];flow=near.p[Math.min(ni+1,near.p.length-1)].clone().sub(near.p[Math.max(ni-1,0)]).normalize();
   const up0=outward(bp),across0=new V().crossVectors(up0,flow).normalize(),sign=s.both?(h%2?1:-1):(q.clone().sub(bp).dot(across0)<0?-1:1);
   out=across0.multiplyScalar(sign);q=bp.clone().addScaledVector(out,.014*near.size);lean=.6}
  const rise=f=>near?near.size*.045*Math.pow(1-f,2.2):rnd(h+9)*.004;
  stick(q,.004+rise(0));
  for(let k=0;k<=16;k++){const f=k/16,a=a0+lean+bendBy*f**1.4,d=out.clone().multiplyScalar(Math.cos(a)).addScaledVector(flow,Math.sin(a)),nm=outward(q);
   d.addScaledVector(nm,-d.dot(nm)).normalize();if(k)q.addScaledVector(d,L/16);stick(q,.004+rise(f));
   const across=new V().crossVectors(d,nm).normalize(),ph=f*Math.PI*4+((h>>1)%2)*Math.PI;
   // weave: neighbouring hairs cross side to side, passing over and under
   const c=q.clone().addScaledVector(across,Math.sin(ph)*s.weave*.022*Math.min(1,f*4));stick(c,.004+rise(f)+Math.max(0,Math.cos(ph))*s.weave*.008);
   const w=across.multiplyScalar(.0019*(1-f*.92));pts.push([c.clone().add(w),c.clone().sub(w)])}
  for(let k=0;k<16;k++){const[a,b]=pts[k],[c,d]=pts[k+1];const dv=c.clone().sub(a).normalize();[a,b,c,b,d,c].forEach(v=>{pos.push(v.x,v.y,v.z);tg.push(dv.x,dv.y,dv.z)})}
 }
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.computeVertexNormals();
 const g=new THREE.Group(),hm=hairMat(s.color);hm.side=THREE.DoubleSide;geo.setAttribute('tg',new THREE.Float32BufferAttribute(tg,3));const m=new THREE.Mesh(geo,hm);m.userData.s=s;g.add(m);return g;
}
// path list: names, hide and lock
const EYE='<svg viewBox="0 0 24 24"><path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.5"/></svg>',SHUT='<svg viewBox="0 0 24 24"><path d="M3 10s3 5 9 5 9-5 9-5M6 14l-2 3M12 15v3M18 14l2 3"/></svg>';
const LOCK='<svg viewBox="0 0 24 24"><path d="M6 11h12v10H6zM9 11V7a3 3 0 016 0v4"/></svg>',OPEN='<svg viewBox="0 0 24 24"><path d="M6 11h12v10H6zM9 11V7a3 3 0 016-1"/></svg>';
let serial=0;
const COPY='<svg viewBox="0 0 24 24"><path d="M9 9h11v11H9zM15 9V4H4v11h5"/></svg>';
const closed=new Set();
function renderTree(){
 const used=new Set();$('tl').replaceChildren();
 strokes.forEach(s=>{
  if(s.patch&&/^Braid /.test(s.name||''))s.name=s.name.replace('Braid','Hair_patch');
  if(s.box&&/^Braid /.test(s.name||''))s.name=s.name.replace('Braid','Root_Braid');
  if(!s.name||used.has(s.name)){const kind=s.patch?'Hair_patch ':s.box?'Root_Braid ':s.baby?'Baby hair ':s.coil?'Coil ':'Braid ';do s.name=kind+String(++serial).padStart(3,'0');while(strokes.some(x=>x!==s&&x.name===s.name))}used.add(s.name);
 });
 const row_=s=>{
  const row=document.createElement('div');row.dataset.i=strokes.indexOf(s);row.className='node'+(s===sel||more.includes(s)?' sel':'')+(s.baby?' baby':'')+(s.group?' grp':'');
  const btn=(html,label,f)=>{const b=document.createElement('button');b.innerHTML=html;b.title=label;b.setAttribute('aria-label',label+' '+s.name);b.onclick=f;row.append(b);return b};
  const name=btn('<span></span><i></i>','Select',()=>{if(s.locked||s.hidden){$('msg').textContent='Unlock and show this path to edit it.';return}choose(s)});name.onclick=e=>{if(s.locked||s.hidden){$('msg').textContent='Unlock and show this path to edit it.';return}
   if(e.shiftKey&&sel){const i=strokes.indexOf(treeAnchor&&strokes.includes(treeAnchor)?treeAnchor:sel),j=strokes.indexOf(s);more=strokes.slice(Math.min(i,j),Math.max(i,j)+1).filter(x=>x!==sel&&!x.locked&&!x.hidden);redraw();return}
   treeAnchor=s;if(sel&&(multiOn||e.ctrlKey||e.metaKey)){toggle(s);redraw()}else{more=[];choose(s)}};
  name.className='name';name.firstChild.textContent=s.name;
  const flip=k=>()=>{stopSim();s[k]=!s[k];if(sel===s)sel=null;redraw()};
  btn(s.hidden?SHUT:EYE,s.hidden?'Show':'Hide',flip('hidden'));btn(s.locked?LOCK:OPEN,s.locked?'Unlock':'Lock',flip('locked'));
  btn(COPY,'Copy',()=>copyBraid(s));
  btn(BIN,'Delete',()=>{if(s.locked){$('msg').textContent='Unlock this path to delete it.';return}stopSim();if(sel===s)sel=null;commit(strokes.filter(x=>x!==s))});
  return row;
 };
 const seen=new Set();
 strokes.forEach(s=>{
  if(!s.group){$('tl').append(row_(s));return}
  if(seen.has(s.group))return;seen.add(s.group);
  const id=s.group,all=strokes.filter(x=>x.group===id),shut=closed.has(id),hidden=all.every(x=>x.hidden),locked=all.every(x=>x.locked),title=all[0].groupName||'Group '+seen.size;
  const head_=document.createElement('div');head_.dataset.i=strokes.indexOf(all[0]);head_.className='node folder'+(all.every(x=>x===sel||more.includes(x))?' sel':'');
  const btn=(html,label,f)=>{const b=document.createElement('button');b.innerHTML=html;b.title=label;b.setAttribute('aria-label',label+' '+title);b.onclick=f;head_.append(b);return b};
  btn(shut?'\u25b8':'\u25be',shut?'Expand':'Collapse',()=>{shut?closed.delete(id):closed.add(id);renderTree()}).className='fold';
  const name=btn('<span></span><i></i>','Select',()=>{const free=all.filter(x=>!x.locked&&!x.hidden);if(!free.length){$('msg').textContent='Unlock and show the group to edit it.';return}more=[];choose(free[0])});
  name.className='name';name.firstChild.textContent=title+' ('+all.length+')';
  const set=(k,v)=>()=>{stopSim();all.forEach(x=>x[k]=v);sel=null;more=[];redraw()};
  btn(hidden?SHUT:EYE,hidden?'Show':'Hide',set('hidden',!hidden));btn(locked?LOCK:OPEN,locked?'Unlock':'Lock',set('locked',!locked));
  btn(COPY,'Copy',()=>{copyTag='+'+Date.now().toString(36);all.forEach(copyBraid)});
  btn(BIN,'Delete',()=>{if(all.some(x=>x.locked)){$('msg').textContent='Unlock the group to delete it.';return}stopSim();sel=null;more=[];commit(strokes.filter(x=>x.group!==id))});
  $('tl').append(head_);
  if(!shut)all.forEach(x=>{const r=row_(x);r.classList.add('child');$('tl').append(r)});
 });
}
function choose(s){document.querySelector('[data-t=select]').click();sel=s;withGroup();$('tp').value=(s.tp||0)*100;popAt=null;$('sz').value=s.size*100;$('hg').value=(s.hang||0)*100;redraw()}
// a copy sits beside the original, keeping its height above the scalp
function copyBraid(s){
 stopSim();
 const mid=s.n[Math.floor(s.n.length/2)],run=s.p[s.p.length-1].clone().sub(s.p[0]);if(s.box||run.lengthSq()<1e-4)run.set(0,-1,0);
 let side=new V().crossVectors(mid,run).normalize();if(side.lengthSq()<.5)side.set(1,0,0);
 const box3=new THREE.Box3().setFromPoints(s.p),diag=box3.getSize(new V).length();let len=0;s.p.forEach((v,i)=>{if(i)len+=v.distanceTo(s.p[i-1])});
 const gap=!s.box&&len>3*diag?diag*.9:(s.box?.2:.12)*s.size;
 const lift=v=>{const q=v.clone(),r=polar(q).r;return r-polar(stick(q,0)).r};
 const p=s.p.map(v=>stick(v.clone().addScaledVector(side,gap),lift(v))),q={...s,p,n:s.n.map(v=>v.clone()),name:undefined,group:s.group&&s.group+copyTag,hidden:false,locked:false,link:undefined,joins:undefined};
 if(anchors.has(s.p))anchors.set(p,[...anchors.get(s.p)]);
 commit([...strokes,q]);choose(q);$('msg').textContent='Copied. Drag its points to move it.';
}
const BIN='<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/></svg>';
$('th').onclick=()=>{const l=$('tl');l.hidden=!l.hidden;$('th').textContent='Paths '+(l.hidden?'\u25be':'\u25b4')};
function castB(e){ray.setFromCamera({x:e.clientX/cv.clientWidth*2-1,y:1-e.clientY/cv.clientHeight*2},cam);return ray.intersectObjects(braidGroup.children.filter(g=>{const s=g.children[0].userData.s;return!s.hidden&&!s.locked}),true)[0]}
const sheenU={value:new V(0,1,0)};
function hairMat(color){
 const m=new THREE.MeshStandardMaterial({color,roughness:.78,envMapIntensity:.22});
 m.onBeforeCompile=sh=>{sh.uniforms.uL=sheenU;
  sh.vertexShader='attribute vec3 tg;varying vec3 vT;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvT=normalMatrix*tg;');
  sh.fragmentShader='varying vec3 vT;uniform vec3 uL;\n'+sh.fragmentShader.replace('#include <tonemapping_fragment>',`
   vec3 E=normalize(vViewPosition);float fr=pow(1.-abs(dot(normal,E)),4.),n=.5;
   #ifdef USE_UV
    float id=floor(vUv.y*110.);n=fract(sin(id*91.7)*43758.5);n=mix(n,fract(sin((id+floor(vUv.x*3.+n*5.))*37.3)*9631.7),.3);
   #endif
   gl_FragColor.rgb*=.6+.75*n;
   gl_FragColor.rgb+=fr*(diffuseColor.rgb*.22+.008);
   if(length(vT)>.5){vec3 T=normalize(vT),H=normalize(uL+E);
    float t=dot(T,H)+(n-.5)*.45,t2=t-.2,lit=smoothstep(-.2,.8,dot(normal,uL));
    gl_FragColor.rgb+=lit*(.25+1.5*n*n)*((diffuseColor.rgb*.25+.022)*pow(sqrt(max(0.,1.-t*t)),40.)+diffuseColor.rgb*.2*pow(sqrt(max(0.,1.-t2*t2)),14.));}
   #include <tonemapping_fragment>`);
 };
 m.customProgramCacheKey=()=>'hair';return m;
}
// a small studio of soft boxes for reflections; each renderer needs its own copy
const envTex=(()=>{const c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,256);
 g.addColorStop(0,'#8a8f99');g.addColorStop(.55,'#3a3836');g.addColorStop(1,'#171412');x.fillStyle=g;x.fillRect(0,0,512,256);
 [['#fff',60,40,70,50],['#ffe6c8',250,70,40,90],['#cfe0ff',400,30,80,30]].forEach(([col,...r])=>{x.shadowColor=x.fillStyle=col;x.shadowBlur=30;x.fillRect(...r)});
 const t=new THREE.CanvasTexture(c);t.mapping=THREE.EquirectangularReflectionMapping;return t})();
function shine(camera,renderer){
 if(!renderer.studioEnv)renderer.studioEnv=new THREE.PMREMGenerator(renderer).fromEquirectangular(envTex).texture;
 scene.environment=renderer.studioEnv;skin.envMapIntensity=.2;camera.updateMatrixWorld();
 const L=typeof lamp!=='undefined'&&lamp.visible?lamp.position.clone().normalize():new V(-.4,.8,.5).applyQuaternion(camera.quaternion).normalize();
 sheenU.value.copy(L).transformDirection(camera.matrixWorldInverse);
}
// what each built braid depended on, so a redraw only rebuilds braids that changed
const made=new WeakMap(),rooted=()=>strokes.filter(x=>!x.baby&&!x.hidden),groupOf=s=>braidGroup.children.find(g=>g.children[0].userData.s===s);
function build(s){if(s.patch){const g=patchGroup(s);g.visible=!s.hidden;return g}const g=make(s);g.visible=!s.hidden;made.set(g,{tail:tails.get(s.p),moving:!!sim,near:s.baby&&s.snap?rooted():null});return g}
function current(g,s){const m=made.get(g);if(!m||m.tail!==tails.get(s.p)||m.moving!==!!sim)return false;if(!m.near)return true;const now=rooted();return now.length===m.near.length&&now.every((x,i)=>x===m.near[i])}
function make(s){
 const g=new THREE.Group(),mat=hairMat(s.color);mat.map=mat.bumpMap=tex;mat.bumpScale=.004;
 // smooth the drawn path and its surface normals
 const tl=tail(s);let p=[...s.p,...tl.p].map(v=>v.clone()),n=[...s.n,...tl.n].map(v=>v.clone());
 for(let k=0;k<4;k++)for(let i=1;i<p.length-1;i++){p[i].add(p[i-1]).add(p[i+1]).divideScalar(3);n[i].add(n[i-1]).add(n[i+1]).normalize()}
 p.forEach(v=>collide(v,0));if(s.joins)shapeJoints(s,p,n);
 const curve=new THREE.CatmullRomCurve3(p),len=curve.getLength(),w=.04*s.size,N=Math.min(sim?260:700,Math.ceil(len/w*(sim?3:5))),pitch=w*4.6;
 if(s.baby)return hairs(s,curve,n,len);
 if(s.style>1){const g=bend(s,curve,n,len,w,mat);bands(g,s,p,n,w);return g}
 let scalp=0;for(let i=1;i<s.p.length;i++)scalp+=s.p[i].distanceTo(s.p[i-1]);
 const strands=[[],[],[]];
 for(let i=0;i<=N;i++){
  const u=i/N,c=curve.getPointAt(u),t=curve.getTangentAt(u),j=curve.getUtoTmapping(u)*(p.length-1),a=Math.floor(j),
  up=n[a].clone().lerp(n[Math.min(a+1,n.length-1)],j-a).normalize(),side=new V().crossVectors(t,up).normalize();
  // feed-in taper: thin at root and tip
  const k=Math.min(1,.35+u*len/(w*7),.3+(1-u)*len/(w*9))*tapered(s,u);
  strands.forEach((st,q)=>{const f=(u*len+(s.off||0))/pitch*Math.PI*2+q*Math.PI*2/3,r=s.box?1:s.hang?Math.max(0,Math.min(1,(u*len-scalp)/.15)):0;
   st.push(c.clone().addScaledVector(side,Math.sin(f)*w*(.8-.2*r)*k).addScaledVector(up,(w*.55+Math.sin(f*2)*w*(.3+.3*r))*k))});
 }
 strands.forEach(st=>{
  const cu=new THREE.CatmullRomCurve3(st),geo=new THREE.TubeGeometry(cu,N,w*.62,6),pos=geo.attributes.position,v=new V();
  for(let i=0;i<=N;i++){const u=i/N,c=cu.getPointAt(u),k=Math.min(1,.3+u*len/(w*7),.15+(1-u)*len/(w*8))*tapered(s,u);
   for(let j=0;j<=6;j++){const x=i*7+j;v.fromBufferAttribute(pos,x).sub(c).multiplyScalar(k).add(c);pos.setXYZ(x,v.x,v.y,v.z)}}
  geo.computeVertexNormals();const tg=new Float32Array(pos.count*3);for(let i=0;i<pos.count;i++)geo.tangents[Math.floor(i/7)].toArray(tg,i*3);geo.setAttribute('tg',new THREE.BufferAttribute(tg,3));
  const m=new THREE.Mesh(geo,mat);m.userData.s=s;g.add(m)});
 if(s.box)boxExtras(g,s,curve,w);bands(g,s,p,n,w);
 return g;
}
function drop(g){if(!g)return;braidGroup.remove(g);g.children.forEach(m=>m.geometry.dispose());if(g.children[0])g.children[0].material.dispose()}
let waiting=[],onBuilt=null;
function redraw(){
 renderTree();showHandles();const have=new Set(),all=new Set(strokes);
 [...braidGroup.children].forEach(g=>{const s=g.children[0].userData.s;if(all.has(s)&&!have.has(s)&&current(g,s)){have.add(s);g.visible=!s.hidden}else drop(g)});
 waiting=strokes.filter(s=>!have.has(s));if(waiting.length<9)buildWaiting(Infinity);
 $('undo').disabled=!past.length;$('redo').disabled=!future.length;
}
// a big project is built a few braids per frame, so the page keeps responding
function buildWaiting(ms){
 if(waiting.length){const end=performance.now()+ms;do{const s=waiting.shift();if(strokes.includes(s)&&!groupOf(s))braidGroup.add(build(s))}while(waiting.length&&performance.now()<end)}
 if(!waiting.length&&onBuilt){const f=onBuilt;onBuilt=null;f()}
}
let symmetry=false,loading=false,midline=null;
const mx=v=>new V(-v.x,v.y,v.z);
function mirrored(a,old){
 const p=a.p.map(mx),q={...a,p,joins:a.joins&&a.joins.map(c=>{const to=twinName(c.to,a.link);return{...c,to,m:to===c.to?-1:c.m}}),n:a.n.map(mx),side:1-a.side,mir:!a.mir,name:old&&old.name,hidden:old?old.hidden:a.hidden,locked:old?old.locked:a.locked};
 if(anchors.has(a.p))anchors.set(p,[...anchors.get(a.p)]);const t=tails.get(a.p);if(t)tails.set(p,{...t,p:t.p.map(mx),n:t.n.map(mx)});return q;
}
// while symmetry is on, whatever happens to one side of a pair happens to the other
function sync(prev,next){
 if(!symmetry||loading)return next;
 next.forEach(s=>{if(!s.link&&!s.solo&&!prev.includes(s)&&s.p.some(v=>Math.abs(v.x)>.04)){s.link=Date.now().toString(36)+Math.random().toString(36).slice(2,7);s.side=0}});
 let out=next;
 new Set([...prev,...next].map(s=>s.link).filter(Boolean)).forEach(link=>{
  const of=(list,side)=>list.filter(s=>s.link===link&&s.side===side),changed=(a,b)=>a.length!==b.length||a.some((s,i)=>s!==b[i]);
  const a0=of(prev,0),b0=of(prev,1),a=of(out,0),b=of(out,1);
  const from=changed(a,a0)?0:changed(b,b0)?1:null;if(from===null)return;
  const src=from?b:a,dst=from?a:b,twins=src.map((s,i)=>mirrored(s,dst[i]));
  out=[...out.filter(s=>!dst.includes(s)),...twins];
 });
 return out;
}
function commit(next){past.push(strokes);future=[];strokes=holdJoints(sync(strokes,next));redraw()}
$('undo').onclick=()=>{if(past.length){future.push(strokes);strokes=past.pop();sel=null;redraw()}};
$('redo').onclick=()=>{if(future.length){past.push(strokes);strokes=future.pop();sel=null;redraw()}};
let more=[],multiOn=false;
const group=()=>[sel,...more].filter(s=>s&&!s.locked&&strokes.includes(s));
function edit(change){const g=group();if(!g.length)return;const to=new Map(g.map(s=>[s,{...s,...change,...(s.box&&'rd'in change?boxShape(s.p[0],s.n[0],change.rd):{})}]));
 sel=to.get(sel)||sel;more=more.map(s=>to.get(s)||s);commit(strokes.map(s=>to.get(s)||s))}

const ray=new THREE.Raycaster();
function cast(e,obj){ray.setFromCamera({x:e.clientX/cv.clientWidth*2-1,y:1-e.clientY/cv.clientHeight*2},cam);return ray.intersectObject(obj,true)[0]}
const ptr=new Map();let mode=null,cur=null,live=null,moved=0,pinch=0;
function addPoint(h){
 const nm=h.face.normal.clone().transformDirection(h.object.matrixWorld);if(nm.dot(ray.ray.direction)>0)nm.negate();
 const last=cur.p[cur.p.length-1];if(last){const d=last.distanceTo(h.point);if(d<.025||d>.4)return}
 cur.p.push(h.point.clone());cur.n.push(nm);
 if(cur.p.length>1){if(live)drop(live);live=build(cur);braidGroup.add(live)}
}
let base=null,before=null;
function erase(e){
 const h=castB(e);if(!h||cast(e,head)?.distance<h.distance-.1)return;
 const s=h.object.userData.s;
 if(eraseBy==='stroke'||s.patch){strokes=strokes.filter(x=>x!==s);drop(groupOf(s));return}
 const dd=s.p.map(v=>v.distanceTo(h.point)),min=Math.min(...dd),r=Math.max(.09,min+.001);
 const td=tail(s).p.map(v=>v.distanceTo(h.point)),tm=Math.min(...td);
 if(tm<min){const q={...s,hang:td.indexOf(tm)*STEP/2.4};strokes=strokes.map(x=>x===s?q:x);drop(groupOf(s));braidGroup.add(build(q));return}
 const parts=[];let part=null,run=s.off||0;
 s.p.forEach((v,i)=>{if(i)run+=v.distanceTo(s.p[i-1]);if(dd[i]<=r){part=null;return}if(!part)parts.push(part={...s,p:[],n:[],off:run});part.p.push(v);part.n.push(s.n[i])});
 const keep=parts.filter(q=>q.p.length>2);keep.forEach(q=>{if(q.coil&&q.coil.len&&(q.p[0]!==s.p[0]||q.p.length<q.coil.len))q.coil=undefined});keep.forEach(q=>{if(q.p[q.p.length-1]!==s.p[s.p.length-1])q.hang=0});
 strokes=strokes.flatMap(x=>x===s?keep:[x]);
 drop(groupOf(s));keep.forEach(q=>braidGroup.add(build(q)));
}
function endErase(){if(before&&before!==strokes){strokes=holdJoints(sync(before,strokes));past.push(before);future=[];redraw()}before=null}
// a braid whose tip is close to where the pen lands gets continued
function nearTip(pt){let best=null,bd=Infinity;strokes.forEach(s=>{if(!s.baby!==!baby||s.hidden||s.locked||s.box||s.patch)return;const d=s.p[s.p.length-1].distanceTo(pt);if(d<.1+.05*s.size&&d<bd){best=s;bd=d}});return best}
function cancel(){if(live)drop(live);live=cur=null;if(base){base=null;redraw()}}
cv.onpointerdown=e=>{
 cv.setPointerCapture(e.pointerId);ptr.set(e.pointerId,e);moved=0;
 if(ptr.size>1){cancel();if(mode==='gizmo')dropGizmo();endErase();ringAt=null;mode='pinch';pinch=0;mid=null;return}
 if(e.button===2){mode='pan';return}
 if(grabGizmo(e)){mode='gizmo';return}
 if(nearCentre(e)){mode='centre';$('msg').textContent='Drag to move the coil.';return}
 const h=cast(e,head);
 const hi=tool==='select'?pickHandle(e):null;
 if(hi!==null){startDrag(hi);mode='handle'}
 else if(tool==='points'||tool==='patch'||(tool==='pen'&&box&&h))mode='orbit';
 else if(tool==='pen'&&h){mode='draw';base=nearTip(h.point);
  if(base){cur={...base,p:[...base.p],n:[...base.n]};drop(groupOf(base));cur.hang=0;live=build(cur);braidGroup.add(live)}
  else cur={p:[],n:[],tp:$('tp').value/100,size:$('sz').value/100,color,style,hang:0,baby,dens:+$('dn').value,curl:$('cl').value/100,dir:$('di').value*Math.PI/180,weave:$('wv').value/100,snap:$('sn').checked,both:$('bo').checked};
  addPoint(h)}
 else if(tool==='erase'&&(h||cast(e,braidGroup))){mode='erase';before=strokes;erase(e)}
 else mode='orbit';
};
cv.onpointermove=e=>{
 const o=ptr.get(e.pointerId);if(!o){if(tool==='points')hoverSnap(e);return}ptr.set(e.pointerId,e);const dx=e.clientX-o.clientX,dy=e.clientY-o.clientY;moved+=Math.abs(dx)+Math.abs(dy);
 if(mode==='pinch'){const[a,b]=[...ptr.values()];if(b){const d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);if(pinch)zoom(pinch/d);pinch=d;const m=[(a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2];if(mid)slide(m[0]-mid[0],m[1]-mid[1]);mid=m}}
 else if(mode==='pan')slide(dx,dy);
 else if(mode==='orbit'){th-=dx*.008;ph=Math.max(.15,Math.min(2.9,ph-dy*.008))}
 else if(mode==='draw'){const h=cast(e,head);if(h&&cur)addPoint(h)}
 else if(mode==='erase')erase(e);
 else if(mode==='centre')moveCentre(e);
 else if(mode==='handle'){if(moved>=8)dragHandle(e)}
};
cv.onpointerup=cv.onpointercancel=e=>{
 ptr.delete(e.pointerId);if(tc)tc.enabled=true;
 if(mode==='gizmo'&&e.type==='pointercancel')dropGizmo();
 if(mode==='orbit'&&moved<8&&e.type==='pointerup'&&(tool==='points'||tool==='patch'||(tool==='pen'&&box)))tap(e);
 if(mode==='draw'&&cur){const s=cur,old=base;if(s.p.length>(old?old.p.length:2)){s.hang=s.baby?0:old?old.hang:$('hg').value/100;base=null;cancel();commit(old?strokes.map(x=>x===old?s:x):[...strokes,s])}else cancel()}
 else if(mode==='erase'||mode==='handle'){if(mode==='handle'){if(moved<8)tapPoint(drag.i,$('tfp').checked);else endDrag()}endErase();showHandles()}
 else if(tool==='select'&&mode==='orbit'&&moved<8){const h=castB(e);if(h&&sel&&(multiOn||e.shiftKey||e.ctrlKey||e.metaKey)){toggle(h.object.userData.s)}else{more=[];const same=h&&h.object.userData.s===sel;ringAt=null;if(same)insertPoint(h.point);else popAt=null;sel=h?h.object.userData.s:null;withGroup();}if(sel){$('tp').value=(sel.tp||0)*100;$('sz').value=sel.size*100;$('hg').value=(sel.hang||0)*100;if(sel.baby){$('dn').value=sel.dens;$('cl').value=sel.curl*100;$('di').value=Math.round(sel.dir*180/Math.PI);$('wv').value=sel.weave*100;$('sn').checked=sel.snap;$('bo').checked=sel.both}}redraw()}
 if(!ptr.size)mode=null;
};
const shift=new V();let mid=null,roll=0,pose=null;
function slide(dx,dy){const k=dist*.0006;shift.addScaledVector(new V().setFromMatrixColumn(cam.matrixWorld,0),-dx*k).addScaledVector(new V().setFromMatrixColumn(cam.matrixWorld,1),dy*k)}
cv.oncontextmenu=e=>e.preventDefault();
const zoom=f=>dist=Math.max(2,Math.min(10,dist*f));
cv.addEventListener('wheel',e=>{e.preventDefault();zoom(1+Math.sign(e.deltaY)*.08)},{passive:false});
$('zin').onclick=()=>zoom(.85);$('zout').onclick=()=>zoom(1.18);
$('giz').onclick=()=>{shift.set(0,0,0);th=-1.35;ph=1.5;dist=5.6};

document.querySelectorAll('#tools button').forEach(b=>b.onclick=()=>{
 if(b.dataset.t!=='points'){if(editing){pend=null;endEdit();showPending()}else finishPoints()}tool=b.dataset.t;$('em').hidden=tool!=='erase';$('pm').hidden=tool!=='points';ringAt=null;if(tool==='select')loadGizmo();document.querySelectorAll('#tools button').forEach(x=>x.classList.toggle('on',x===b));
 if(sel&&tool!=='select'){sel=null;redraw()}
 $('msg').textContent={pen:'Draw on the head. Drag the background to rotate.',select:'Tap a braid, then tap or drag its points.',erase:'Rub over a braid to erase that section.',patch:'Tap the scalp to outline the patch.',points:'Drag the background or head to rotate.'}[tool]});
const cols=['#1c1a1b','#4a2a1a','#8a5a30','#c9a05a','#7a2e1e','#2a35a8','#5b2585'],names=['Natural black','Chestnut brown','Light brown','Blonde','Auburn','Blue','Purple'];
function pickColor(c){color=c;document.querySelectorAll('#cols button,#recent button').forEach(b=>b.classList.toggle('on',b.dataset.c===c))}
cols.forEach((c,i)=>{const b=document.createElement('button');b.style.backgroundColor=c;b.dataset.c=c;b.title=names[i];b.setAttribute('aria-label',names[i]);b.onclick=()=>{pickColor(c);if(sel)edit({color:c});else $('msg').textContent='Colour set for new braids. Select a braid to recolour it.'};$('cols').append(b)});
[['Black cornrow','#1c1a1b'],['Brown cornrow','#4a2a1a']].forEach(([name,c],i)=>{
 const b=document.createElement('button'),k=new Image();k.src=THUMBS[i];k.alt='';b.title=name;b.setAttribute('aria-label',name);b.append(k);
 b.onclick=()=>{style=i;[...$('braids').children].forEach(y=>y.classList.toggle('on',y===b));pickColor(c)};$('braids').append(b)});
$('braids').firstChild.click();
$('sz').onchange=()=>edit({size:$('sz').value/100});
$('hg').onchange=()=>edit({hang:$('hg').value/100});
$('dn').onchange=()=>{if(sel?.baby)edit({dens:+$('dn').value})};
$('cl').onchange=()=>{if(sel?.baby)edit({curl:$('cl').value/100})};
$('di').onchange=()=>{if(sel?.baby)edit({dir:$('di').value*Math.PI/180})};
$('wv').onchange=()=>{if(sel?.baby)edit({weave:$('wv').value/100})};
$('sn').onchange=()=>{if(sel?.baby)edit({snap:$('sn').checked})};
let baby=false;
const bb=document.createElement('button');bb.textContent='Baby hairs';bb.onclick=()=>[...$('braids').children].forEach(y=>y.classList.toggle('on',y===bb));$('braids').append(bb);
$('braids').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.title==='Import a braid segment')return;baby=b===bb;$('bx').hidden=!baby});
const add=document.createElement('button');add.textContent='＋ Braid';add.title='Import a braid segment';add.onclick=()=>$('bfile').click();$('braids').append(add);
$('bfile').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 try{
  const o=await loadModel(f),pts=[],v=new V();
  o.traverse(m=>{if(!m.isMesh)return;const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry,a=g.attributes.position;for(let i=0;i<a.count;i++){v.fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld);pts.push(v.x,v.y,v.z)}});
  if(pts.length>60000){$('msg').textContent='That braid piece is too detailed. Use one repeat under 20,000 triangles.';return}
  const box=new THREE.Box3().setFromArray(pts),sz=box.getSize(new V).toArray(),mid=box.getCenter(new V).toArray(),[L,W,H]=[0,1,2].sort((a,b)=>sz[b]-sz[a]),pos=[];
  for(let i=0;i<pts.length;i+=3)pos.push((pts[i+L]-box.min.getComponent(L))/sz[L],pts[i+W]-mid[W],pts[i+H]-box.min.getComponent(H));
  customs.push({pos,long:sz[L],wide:sz[W]});
  const id=customs.length+1,b=document.createElement('button');b.textContent=f.name.replace(/\.\w+$/,'').slice(0,12);b.title=f.name;
  b.onclick=()=>{style=id;[...$('braids').children].forEach(y=>y.classList.toggle('on',y===b))};$('braids').insertBefore(b,add);b.click();$('msg').textContent='Braid added. Draw on the head.';
 }catch{$('msg').textContent='Could not read that braid. Use an .obj or uncompressed .glb file.'}
 e.target.value='';
};
function reset(){strokes=[];past=[];future=[];sel=null;redraw()}
$('new').onclick=()=>{sel=null;if(strokes.length){commit([]);$('msg').textContent='New project started. Undo brings the braids back.'}};
$('imp').onclick=()=>{$('im').hidden=!$('im').hidden;$('ex').hidden=true};
$('imf').onclick=()=>{$('im').hidden=true;$('file').click()};
$('file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;$('msg').textContent='Loading '+f.name+'…';
 try{if(/\.(braid|json)$/i.test(f.name)){openProject(await f.text());e.target.value='';return}setHead(await loadModel(f));if(midline){scene.remove(midline);midline=null;symmetry=false;$('sym').classList.remove('on')}reset();$('msg').textContent='Head loaded. Draw on it.'}
 catch{$('msg').textContent='That file has no readable mesh. Choose an .obj or uncompressed .glb file.'}
 e.target.value='';
};
function frame(){
 const w=innerWidth,h=innerHeight;if(cv.width!==Math.floor(w*R.getPixelRatio())||cv.height!==Math.floor(h*R.getPixelRatio())){R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
 const d=dist*(w<640?1.35:1);
 cam.position.set(d*Math.sin(ph)*Math.sin(th),d*Math.cos(ph),d*Math.sin(ph)*Math.cos(th));cam.position.add(shift);cam.lookAt(shift.x,(w<640?-.35:0)+shift.y,shift.z);if(roll)cam.rotateZ(-roll);
 if(pose){cam.position.copy(pose.p);cam.quaternion.copy(pose.q)}
 const q=cam.quaternion.clone().invert();
 [['gx',new V(1,0,0)],['gy',new V(0,1,0)],['gz',new V(0,0,1)]].forEach(([id,a])=>{a.applyQuaternion(q);$(id).setAttribute('d',`M0 0L${a.x*34} ${-a.y*34}m-3 0a3 3 0 106 0a3 3 0 10-6 0`)});
 buildWaiting(24);simStep();fill();shine(cam,R);R.render(scene,cam);placePop();pvFrame();requestAnimationFrame(frame);
}
// simulation: hanging parts are chains with inertia, bending resistance and contact friction
let sim=null,tick=0,shakeT=-1,shakeP=0,yaw=0;
function turn(a){yaw=a;[head,braidGroup,handles].forEach(o=>o.rotation.y=a)}
function stopSim(){if(!sim)return;sim=null;shakeT=-1;turn(0);playIcon(false);redraw()}
$('simb').onclick=()=>{const open=$('sim').hidden;$('sim').hidden=!open;['braids','size','cols'].forEach(i=>$(i).style.display=open?'none':'');$('simb').classList.toggle('on',open);if(!open)stopSim()};
function startSim(){
 buildWaiting(Infinity);
 const list=strokes.filter(s=>s.hang&&!s.baby).map(s=>{const t=tail(s),p=t.p.map(v=>v.clone());return{s,t,p,old:p.map(v=>v.clone())}});
 if(!list.length){$('msg').textContent='Nothing hangs yet. Select a braid and raise Hang length.';return false}
 sim=list;playIcon(true);return true;
}
$('play').onclick=()=>sim?stopSim():startSim();
$('shake').onclick=()=>{if(sim||startSim())shakeT=shakeP=0};
$('rest').onclick=()=>{stopSim();strokes.forEach(s=>tails.delete(s.p));redraw()};
const UP=new V(0,1,0);
// move a and b toward the rest distance; wa and wb say how free each end is
function link(a,b,rest,wa,wb,strength){const d=b.clone().sub(a),l=d.length();if(l<1e-6)return;d.multiplyScalar((l-rest)/l/(wa+wb)*strength);a.addScaledVector(d,wa);b.addScaledVector(d,-wb)}
function simStep(){
 if(!sim)return;
 sim=sim.filter(o=>{const now=strokes.find(x=>x.p===o.s.p);if(now)o.s=now;return now});
 const dt=1/120,g=12+$('sw').value*.35,stiff=+$('ss').value/100,drag=.002+$('sd').value*.0004,a=$('sa').value*Math.PI/180;
 for(let sub=0;sub<2;sub++){
  // head shake: the head turns, loose hair keeps its place in the world and lags behind
  let next=0;if(shakeT>=0){shakeT+=dt;shakeP+=dt*Math.PI*3.2*$('sq').value/100;next=.65*Math.sin(shakeP)*Math.min(1,shakeT*5)*Math.max(0,Math.min(1,(2.4-shakeT)*2));if(shakeT>2.4){shakeT=-1;next=0}}
  const dy=next-yaw;if(dy)turn(next);
  const wind=new V(Math.sin(a),0,Math.cos(a)).applyAxisAngle(UP,-yaw).multiplyScalar($('sv').value*.12*(1+Math.sin(tick*.05)*.6));
  tick++;
  sim.forEach(({p,old})=>p.forEach((q,i)=>{if(dy){q.applyAxisAngle(UP,-dy);old[i].applyAxisAngle(UP,-dy)}
   const v=q.clone().sub(old[i]).multiplyScalar(1-drag);old[i].copy(q);q.add(v).addScaledVector(wind,dt*dt);q.y-=g*dt*dt}));
  for(let it=0;it<8;it++)sim.forEach(({s,p})=>{
   const end=s.p[s.p.length-1],out=end.clone().sub(s.p[Math.max(0,s.p.length-4)]).normalize();
   if(p[0])p[0].lerp(end.clone().addScaledVector(out,STEP),stiff*.05);
   for(let i=0;i<p.length;i++){
    link(i?p[i-1]:end,p[i],STEP,i?1:0,1,1);
    if(i)link(i>1?p[i-2]:end,p[i],STEP*2,i>1?1:0,1,stiff*stiff*.5+.02);
   }
  });
  sim.forEach(({s,p,old})=>p.forEach((q,i)=>{const bx=q.x,by=q.y,bz=q.z;collide(q,.05*s.size);if(q.x!==bx||q.y!==by||q.z!==bz)old[i].lerp(q,.6)}));
  if($('sc').checked)for(let i=0;i<sim.length;i++)for(let j=i+1;j<sim.length;j++){const min=.05*(sim[i].s.size+sim[j].s.size);
   for(const m of sim[i].p)for(const n of sim[j].p){const d=m.distanceTo(n);if(d<min&&d>1e-5){const push=m.clone().sub(n).multiplyScalar((min-d)/d*.25);m.add(push);n.sub(push)}}}
 }
 if(tick%4)return;
 sim.forEach(({s,t,p})=>{tails.set(s.p,{len:t.len,size:t.size,p:p.map(q=>q.clone()),n:p.map(q=>outward(q))});
  drop(groupOf(s));braidGroup.add(build(s))});
}
const ranges=[...document.querySelectorAll('#side input[type=range],#lp input[type=range],#pm input[type=range],#hp input[type=range]')];
ranges.forEach(r=>{const box=document.createElement('div');box.className='pill';r.before(box);
 const btn=(t,f)=>{const b=document.createElement('button');b.textContent=t;b.setAttribute('aria-label',(t==='+'?'More ':'Less ')+r.getAttribute('aria-label'));b.onclick=()=>{f();r.dispatchEvent(new Event('change'))};return b};
 box.append(btn('−',()=>r.stepDown(5)),r,btn('+',()=>r.stepUp(5)))});
const UNIT={cr:'\u00b0',ctl:'\u00b0',clf:'',rd:'\u00b0',di:'\u00b0',sa:'\u00b0',ct:' trn',px:'',py:'',pz:''};
const outs=ranges.map(r=>{const o=document.createElement('output');r.parentNode.append(o);return o});
function fill(){ranges.forEach((r,i)=>{const lo=+r.min||0,hi=r.max===''?100:+r.max,t=r.id==='sq'?(r.value/100).toFixed(2)+'\u00d7':r.value+(UNIT[r.id]??'%');
 if(outs[i].textContent!==t)outs[i].textContent=t;r.parentNode.style.setProperty('--f',(r.value-lo)/(hi-lo)*100+'%')})}
let eraseBy='point';
document.querySelectorAll('#em button').forEach(b=>b.onclick=()=>{eraseBy=b.dataset.e;document.querySelectorAll('#em button').forEach(x=>x.classList.toggle('on',x===b));$('msg').textContent=eraseBy==='point'?'Rub over a braid to erase that part.':'Tap a braid to remove all of it.'});
const toast=()=>{const m=$('msg');m.classList.remove('show');void m.offsetWidth;m.classList.add('show')};
new MutationObserver(toast).observe($('msg'),{childList:true});toast();
function insertPoint(pt){
 const nearest=list=>list.reduce((b,v,i)=>v.distanceTo(pt)<b[1]?[i,v.distanceTo(pt)]:b,[-1,Infinity]);
 const[i,d]=nearest(sel.p),[,td]=nearest(tail(sel).p),ids=anchors.get(sel.p);
 if(td<d){$('msg').textContent='Add points on the scalp part, above the blue point.';return}
 let at=ids.find(j=>sel.p[j].distanceTo(sel.p[i])<.05);
 if(at===undefined){ids.push(i);ids.sort((a,b)=>a-b);at=i;$('msg').textContent='Point added. Drag it to reshape.'}
 popAt=at;picks.clear();
}
// save, open and export
const downloads=window.claude&&claude.use?claude.use('downloads'):null;
// now: start the download at once, instead of waiting for a second tap
function give(filename,data,now){
 const box=$('dl'),say=t=>$('dls').textContent=t,blob=new Blob([data],{type:'application/octet-stream'});
 box.hidden=false;$('dln').textContent=filename+' ('+Math.max(1,Math.round(blob.size/1024))+' KB)';say('Ready.');
 const go=$('dlgo').onclick=async()=>{
  if(!downloads){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);say('Download started.');return}
  say('Saving\u2026');
  try{const d=await downloads;if(!d)throw{code:'unavailable'};await d.save({filename,data:blob});say('Saved.')}
  catch(e){say('Not saved ('+((e&&e.code)||'error')+'). Try Share, or open the app in a browser.')}
 };
 let file=null;try{file=new File([blob],filename,{type:filename.endsWith('png')?'image/png':'text/plain'})}catch{}
 $('dlsh').hidden=!(file&&navigator.canShare&&navigator.canShare({files:[file]}));
 $('dlsh').onclick=()=>navigator.share({files:[file]}).then(()=>say('Shared.'),e=>say('Share failed ('+e.name+').'));
 const img=$('dlimg');img.hidden=!filename.endsWith('png');if(!img.hidden){const r=new FileReader();r.onload=()=>img.src=r.result;r.readAsDataURL(new Blob([data],{type:'image/png'}));say('Or touch and hold the picture to save it.')}
 if(downloads||now)go();
}
function attempt(fn){return()=>{try{fn()}catch(e){$('dl').hidden=false;$('dln').textContent='Could not prepare the file';$('dls').textContent=String(e.message||e).slice(0,160);$('dlgo').onclick=null}}}
$('dlx').onclick=()=>$('dl').hidden=true;
const flat=a=>a.flatMap(v=>[+v.x.toFixed(4),+v.y.toFixed(4),+v.z.toFixed(4)]),vecs=a=>{const o=[];for(let i=0;i<a.length;i+=3)o.push(new V(a[i],a[i+1],a[i+2]));return o};
let modelId='classic';
const projectText=()=>JSON.stringify({app:'braid-studio',head:modelId,customs:customs.map(c=>({...c,pos:c.pos.map(v=>+v.toFixed(5))})),
 strokes:strokes.map(s=>{const t=tails.get(s.p);return{...s,p:flat(s.p),n:flat(s.n),ids:anchors.get(s.p),tail:t&&{len:t.len,size:t.size,p:flat(t.p),n:flat(t.n)}}})});
$('save').onclick=attempt(()=>{const text=projectText();give(downloads?'braid-project.json':'braid-project.braid',text,true);if(!downloads){$('dl').hidden=true;$('msg').textContent='Project saved to your downloads.'}});
function openProject(text){
 const d=JSON.parse(text);if(d.app!=='braid-studio')throw 0;stopSim();
 const base=0;(customs.length?[]:d.customs||[]).forEach((c,i)=>{customs.push(c);const id=base+i+2,b=document.createElement('button');b.textContent='Braid '+(base+i+1);b.onclick=()=>{style=id;[...$('braids').children].forEach(y=>y.classList.toggle('on',y===b))};$('braids').insertBefore(b,add)});
 const list=d.strokes.map(({ids,tail:t,...s})=>{const o={...s,style:s.style>1?s.style+base:s.style,p:vecs(s.p),n:vecs(s.n)};if(ids)anchors.set(o.p,ids);if(t)tails.set(o.p,{...t,p:vecs(t.p),n:vecs(t.n)});return o});
 serial=list.length;sel=null;loading=true;onBuilt=()=>$('msg').textContent='Project opened.';commit(list);loading=false;
}
// ---- 3D export: written straight from the meshes in short bursts, so the page never locks up
function visibleMeshes(){
 buildWaiting(Infinity);const out=[];
 [...($('exh').checked?[head]:[]),...braidGroup.children.filter(g=>g.visible)].forEach(g=>{g.updateMatrixWorld(true);g.traverse(m=>{if(!m.isMesh)return;const s=g===head?null:g.children[0].userData.s;out.push([m,s?s.name||'Braid':'Head',s])})});return out;
}
async function objFile(step){
 const list=visibleMeshes(),parts=[],v=new V;let base=1,t=performance.now();
 for(let k=0;k<list.length;k++){
  const[m,name]=list[k],p=m.geometry.attributes.position,ix=m.geometry.index,n=ix?ix.count:p.count,out=['o '+name.replace(/\s+/g,'_')+'_'+k];
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);out.push('v '+Math.round(v.x*1e4)/1e4+' '+Math.round(v.y*1e4)/1e4+' '+Math.round(v.z*1e4)/1e4)}
  for(let i=0;i<n;i+=3)out.push('f '+((ix?ix.getX(i):i)+base)+' '+((ix?ix.getX(i+1):i+1)+base)+' '+((ix?ix.getX(i+2):i+2)+base));
  parts.push(out.join('\n')+'\n');base+=p.count;if(performance.now()-t>30){step((k+1)/list.length);await pause();t=performance.now()}
 }
 return new Blob(parts);
}
// what Blender needs to make the braid move again: evenly spaced points, how many are held by the scalp, and the sim sliders
function physicsData(s){
 const all=[...s.p,...tail(s).p],path=[],STEPLEN=.08;let pinned=0,run=STEPLEN;
 all.forEach((q,i)=>{if(i)run+=q.distanceTo(all[i-1]);if(run>=STEPLEN||i===all.length-1||i===s.p.length-1){path.push(+q.x.toFixed(4),+q.y.toFixed(4),+q.z.toFixed(4));if(i<s.p.length)pinned++;run=0}});
 return{path,pinned,size:s.size,weight:$('sw').value/100,stiffness:$('ss').value/100,damping:$('sd').value/100};
}
async function glbFile(step){
 const list=visibleMeshes(),bin=[],g={asset:{version:'2.0',generator:'Braid Studio'},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],materials:[],accessors:[],bufferViews:[],buffers:[]},mats=new Map(),owners=new Map(),v=new V,nm=new THREE.Matrix3();let size=0,t=performance.now();
 const store=(a,target,extra)=>{const pad=(4-a.byteLength%4)%4;bin.push(a);if(pad)bin.push(new Uint8Array(pad));g.bufferViews.push({buffer:0,byteOffset:size,byteLength:a.byteLength,target});size+=a.byteLength+pad;return g.accessors.push({bufferView:g.bufferViews.length-1,...extra})-1};
 for(let k=0;k<list.length;k++){
  const[m,name,stroke]=list[k],{position:p,normal:n}=m.geometry.attributes,ix=m.geometry.index,P=new Float32Array(p.count*3),N=new Float32Array(p.count*3),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];nm.getNormalMatrix(m.matrixWorld);
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld).toArray(P,i*3);for(let a=0;a<3;a++){const x=P[i*3+a];if(x<lo[a])lo[a]=x;if(x>hi[a])hi[a]=x}v.fromBufferAttribute(n,i).applyNormalMatrix(nm);if(!v.lengthSq())v.set(0,1,0);v.toArray(N,i*3)}
  const c=m.material.color,key=c.getHexString();if(!mats.has(key))mats.set(key,g.materials.push({name:'#'+key,doubleSided:true,pbrMetallicRoughness:{baseColorFactor:[c.r**2.2,c.g**2.2,c.b**2.2,1],metallicFactor:0,roughnessFactor:.7}})-1);
  const prim={attributes:{POSITION:store(P,34962,{componentType:5126,count:p.count,type:'VEC3',min:lo,max:hi}),NORMAL:store(N,34962,{componentType:5126,count:p.count,type:'VEC3'})},material:mats.get(key)};
  if(ix){const small=p.count<65535;prim.indices=store((small?Uint16Array:Uint32Array).from(ix.array),34963,{componentType:small?5123:5125,count:ix.count,type:'SCALAR'})}
  if(!owners.has(name)){
   const node={name,mesh:g.meshes.push({name,primitives:[]})-1};
   if(stroke&&!stroke.baby)node.extras={braid:physicsData(stroke)};
   owners.set(name,node);g.scenes[0].nodes.push(g.nodes.push(node)-1);
  }
  g.meshes[owners.get(name).mesh].primitives.push(prim);
  if(performance.now()-t>30){step((k+1)/list.length);await pause();t=performance.now()}
 }
 g.buffers.push({byteLength:size});let json=new TextEncoder().encode(JSON.stringify(g));const fill4=new Uint8Array((4-json.length%4)%4).fill(32),len=json.length+fill4.length;
 return new Blob([new Uint32Array([0x46546C67,2,28+len+size,len,0x4E4F534A]),json,fill4,new Uint32Array([size,0x004E4942]),...bin]);
}
async function exportAs(name,make){
 $('ex').hidden=true;const box=$('dl');box.hidden=false;$('dlimg').hidden=true;$('dln').textContent=name;$('dls').textContent='Preparing\u2026';$('dlgo').disabled=true;await pause();
 try{const b=await make(f=>$('dls').textContent='Preparing '+Math.round(f*100)+'%');give(name,b,true)}
 catch(e){$('dls').textContent='Could not prepare the file. '+String(e.message||e).slice(0,160)}
 finally{$('dlgo').disabled=false}
}
let treeAnchor=null,copyTag='';
const tapered=(s,u)=>1-(s.tp||0)*.92*Math.pow(u,1.4);
function withGroup(){if(sel&&sel.group)strokes.forEach(x=>{if(x!==sel&&x.group===sel.group&&!more.includes(x)&&!x.locked&&!x.hidden)more.push(x)})}
$('tp').addEventListener('change',()=>edit({tp:$('tp').value/100}));
$('grp').onclick=()=>{const g=group(),undoing=$('grp').textContent==='Ungroup',id=undoing?undefined:'g'+Date.now().toString(36),to=new Map(g.map(x=>[x,{...x,group:id}]));sel=to.get(sel)||sel;more=more.map(x=>to.get(x)||x);commit(strokes.map(x=>to.get(x)||x));$('msg').textContent=undoing?'Ungrouped.':'Grouped. Tap any one to select them all.'};
$('exg').onclick=()=>exportAs('braid-model.glb',glbFile);
$('exo').onclick=()=>exportAs('braid-model.obj',objFile);
$('exp').onclick=()=>{
 if(!downloads){$('ex').hidden=!$('ex').hidden;$('im').hidden=true;return}
 exportAs('braid-model.stl',async()=>{await need(LIB+'exporters/STLExporter.js');const g=new THREE.Group();g.children=visibleMeshes().map(([m])=>m);return new THREE.STLExporter().parse(g,{binary:true}).buffer});
};
$('sh').onclick=()=>{const off=document.body.classList.toggle('closed');$('sh').textContent=off?'Show panel':'Hide panel'};
$('bo').onchange=()=>{if(sel?.baby)edit({both:$('bo').checked})};
// every panel moves by the dots in its top right corner, and by nothing else
function dragger(p){
 const h=document.createElement('div'),side=p.id==='side';let g=null;
 h.className='drag';h.title='Drag panel';h.innerHTML='<svg viewBox="0 0 12 12"><circle cx="2" cy="2" r="1.4"/><circle cx="6" cy="2" r="1.4"/><circle cx="10" cy="2" r="1.4"/><circle cx="6" cy="6" r="1.4"/><circle cx="10" cy="6" r="1.4"/><circle cx="10" cy="10" r="1.4"/></svg>';
 p.prepend(h);
 const move=(x,y)=>{
  const left=Math.max(0,Math.min(innerWidth-p.offsetWidth,x)),top=Math.max(0,Math.min(innerHeight-(side?120:60),y));
  Object.assign(p.style,{left:left+'px',top:top+'px',right:'auto',bottom:'auto'});if(side)p.style.maxHeight=innerHeight-top-12+'px'};
 h.onpointerdown=e=>{if(e.button)return;const r=p.getBoundingClientRect();g={x:e.clientX-r.left,y:e.clientY-r.top};h.setPointerCapture(e.pointerId);h.classList.add('held')};
 h.onpointermove=e=>{if(g)move(e.clientX-g.x,e.clientY-g.y)};
 h.onpointerup=h.onpointercancel=()=>{g=null;h.classList.remove('held')};
 p.addEventListener('scroll',()=>h.classList.toggle('over',p.scrollTop>0));
 // keep a moved panel on screen; on phones the side panel goes back to being a bottom sheet
 const fit=()=>{if(!p.style.top)return;if(side&&innerWidth<=640)p.removeAttribute('style');else if(p.offsetWidth)move(p.offsetLeft,p.offsetTop)};
 addEventListener('resize',fit);new ResizeObserver(fit).observe(p);
}
['side','tree','pv','lp','pm','tf','cam'].forEach(i=>dragger($(i)));
// studio preview: same scene, own renderer, studio lights and soft shadows
let pr=null,pt=0;
const studio=new THREE.Group(),key=new THREE.DirectionalLight(),fillL=new THREE.DirectionalLight(),rim=new THREE.DirectionalLight(),amb=new THREE.HemisphereLight(0xffffff,0x554a44),pcam=new THREE.PerspectiveCamera(28,.8,.1,50);
studio.add(key,fillL,rim,amb);studio.visible=false;scene.add(studio);
key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.bias=-.0005;key.shadow.normalBias=.015;key.shadow.radius=4;
Object.assign(key.shadow.camera,{left:-2,right:2,top:2,bottom:-2});
const LOOKS={'Soft studio':[0xfff4ea,.75,0xdde6ff,.35,.35,.55],'Sunlight':[0xffe0b0,1.35,0xbfd4ff,.2,.3,.45],'Dramatic':[0xffffff,1.2,0x6677aa,.08,1,.12]};
function hideTools(){const on=[handles,dots,midline,tc].filter(o=>o&&o.visible);on.forEach(o=>o.visible=false);return()=>on.forEach(o=>o.visible=true)}
function shoot(w,h){
 if(!pr){pr=new THREE.WebGLRenderer({canvas:$('pvc'),antialias:true,preserveDrawingBuffer:true});pr.shadowMap.enabled=true;pr.shadowMap.type=THREE.PCFSoftShadowMap;pr.toneMapping=THREE.ACESFilmicToneMapping;pr.toneMappingExposure=1.15}
 const[kc,ki,fc,fi,ri,ai]=LOOKS[$('pvl').value];
 key.color.set(kc);key.intensity=ki*(lamp.visible?.25:1);fillL.color.set(fc);fillL.intensity=fi;rim.intensity=ri;amb.intensity=ai;
 const at=(o,a,y)=>o.position.set(Math.sin(th+a)*4,y,Math.cos(th+a)*4);at(key,.8,3);at(fillL,-1.1,.8);at(rim,2.6,2.5);
 pcam.aspect=w/h;pcam.updateProjectionMatrix();pcam.position.set(5.2*Math.sin(ph)*Math.sin(th),5.2*Math.cos(ph),5.2*Math.sin(ph)*Math.cos(th));pcam.lookAt(0,0,0);
 const off=[],undo=[],unhide=hideTools();scene.traverse(o=>{if(o.isLight&&o.parent!==studio&&o!==lamp&&o.visible){o.visible=false;off.push(o)}if(o.isMesh){o.castShadow=o.receiveShadow=true}});
 const meshes=[],added=[],was=[skin.color.getHex(),skin.roughness];braidGroup.traverse(o=>{if(o.isMesh)meshes.push(o)});
 skin.roughness=.62;const look=$('pvm').value,swaps=[],extra=[];
 const L=(lamp.visible?lamp:key).position.clone().normalize();
 lineMat.color.set(0xffffff);if(lamp.visible)lineMat.color.lerp(lamp.color,.6);const lit=bulb.visible;bulb.visible=false;
 if(look!=='real')[head,braidGroup].forEach(root=>root.traverse(o=>{if(!o.isMesh||!o.visible)return;const old=o.material,c=old.color.clone();
  const m=look==='toon'?new THREE.MeshToonMaterial({color:c}):look==='low'?new THREE.MeshStandardMaterial({color:c,flatShading:true,roughness:.8}):new THREE.MeshBasicMaterial({color:look==='hand'?c.lerp(new THREE.Color(0xf4efe4),.82):c});
  m.side=old.side;swaps.push([o,old]);o.material=m;if(look==='hand'||look==='toon'){const l=new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry,look==='hand'?18:40),new THREE.LineBasicMaterial({color:0x241c18}));o.add(l);extra.push([o,l])}}));
 if(look==='real')meshes.forEach(o=>{const lines=fibres(o,L,pcam.position.clone().normalize(),ki);if(lines){o.add(lines);added.push([o,lines])}});
 studio.visible=true;
 pr.setSize(w,h,false);pr.setClearColor($('pvg').value);shine(pcam,pr);pr.render(scene,pcam);bulb.visible=lit;
 studio.visible=false;unhide();off.forEach(o=>o.visible=true);undo.forEach(([m,r,e,c])=>{m.roughness=r;m.emissive.set(e);m.color.setHex(c)});added.forEach(([o,l])=>o.remove(l));extra.forEach(([o,l])=>{o.remove(l);l.geometry.dispose()});swaps.forEach(([o,old])=>{o.material.dispose();o.material=old});skin.color.setHex(was[0]);skin.roughness=was[1];
}
// fine fibres over each braid strand, shaded along the hair direction, plus a few flyaways
const lineMat=new THREE.LineBasicMaterial({vertexColors:true});
function strands(geo){
 if(geo.userData.f)return geo.userData.f;
 const p=geo.attributes.position,rings=p.count/7,pos=[],tan=[],nor=[],tone=[],at=(i,j)=>new V().fromBufferAttribute(p,i*7+j),mid=[];
 for(let i=0;i<rings;i++){const c=new V();for(let j=0;j<6;j++)c.add(at(i,j));mid.push(c.divideScalar(6))}
 const push=(a,b,i,t)=>{const d=b.clone().sub(a).normalize(),n=a.clone().sub(mid[i]).normalize();[a,b].forEach(v=>{pos.push(v.x,v.y,v.z);tan.push(d.x,d.y,d.z);nor.push(n.x,n.y,n.z);tone.push(t)})};
 for(let j=0;j<6;j++)for(let k=0;k<4;k++){const seed=j*4+k,t=.55+rnd(seed+1)*.9;let last=null;
  for(let i=0;i<rings;i+=2){const v=at(i,j).lerp(at(i,j+1),(k+rnd(seed*7+i*.13))/4),r=1.03+.07*Math.sin(i*.35+seed)*rnd(seed+9);v.sub(mid[i]).multiplyScalar(r).add(mid[i]);
   if(last)push(last,v,i,t);last=v}}
 for(let i=2;i<rings-2;i+=2){const a=at(i,Math.floor(rnd(i)*6)),out=a.clone().sub(mid[i]),along=mid[i+1].clone().sub(mid[i-1]);
  push(a,a.clone().addScaledVector(out,.3+rnd(i+2)*.7).addScaledVector(along,(rnd(i+5)-.3)*2),i,.8)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(pos.length),3));
 geo.addEventListener('dispose',()=>g.dispose());return geo.userData.f={g,tan,nor,tone};
}
function fibres(mesh,L,E,power){
 if(mesh.geometry.type!=='TubeGeometry')return null;
 const{g,tan,nor,tone}=strands(mesh.geometry),col=g.attributes.color,base=mesh.material.color,H=L.clone().add(E).normalize();
 for(let i=0,x=0;i<col.count;i++,x+=3){
  const tl=tan[x]*L.x+tan[x+1]*L.y+tan[x+2]*L.z,th2=tan[x]*H.x+tan[x+1]*H.y+tan[x+2]*H.z,face=.5+.5*(nor[x]*L.x+nor[x+1]*L.y+nor[x+2]*L.z),
  diff=(.25+.8*Math.sqrt(1-tl*tl)*face*power)*tone[i],spec=Math.pow(Math.sqrt(Math.max(0,1-th2*th2)),50)*face*power*.16*tone[i];
  col.setXYZ(i,base.r*diff+(base.r*.6+.35)*spec,base.g*diff+(base.g*.6+.28)*spec,base.b*diff+(base.b*.6+.22)*spec);
 }
 col.needsUpdate=true;return new THREE.LineSegments(g,lineMat);
}
let sig='';
function pvFrame(){
 if($('pv').hidden||pt++%10)return;
 const now=[th.toFixed(2),ph.toFixed(2),head.uuid,yaw.toFixed(2),lamp.visible,lamp.intensity,lamp.color.getHex(),lamp.position.toArray(),$('pvl').value,$('pvg').value,$('pvm').value,skin.color.getHex(),skin.emissiveIntensity,bumpU.value,...braidGroup.children.map(g=>g.visible+g.children[0].geometry.uuid+g.children[0].material.color.getHex())].join();
 if(now!==sig){sig=now;shoot(702,878)}
}
$('pvb').onclick=()=>{$('pv').hidden=!$('pv').hidden;$('pvb').classList.toggle('on',!$('pv').hidden);pt=0;sig=''};
$('pvx').onclick=()=>$('pvb').click();
$('pvs').onclick=()=>{shoot(1600,2000);$('pvc').toBlob(b=>{give('braid-preview.png',b);pt=0;sig=''})};
// user light: a movable lamp that works in the editor and the preview
const baseLights=[];scene.traverse(o=>{if(o.isLight&&o.parent!==studio)baseLights.push([o,o.intensity])});
const lamp=new THREE.PointLight(0xffffff,1,14,1),bulb=new THREE.Sprite(new THREE.SpriteMaterial({depthTest:false,transparent:true,map:(()=>{
 const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.scale(128/24,128/24);x.lineCap=x.lineJoin='round';
 const art=new Path2D('M9 18h6M10 21h4M8.5 14.5a6 6 0 1 1 7 0c-.8.7-1 1.5-1 3.5h-5c0-2-.2-2.8-1-3.5zM12 1v1.5M3.5 9H2M22 9h-1.5M5.5 3.5l1 1M18.5 3.5l-1 1');
 x.strokeStyle='#222';x.lineWidth=3.6;x.stroke(art);x.strokeStyle='#fff';x.lineWidth=1.7;x.stroke(art);return new THREE.CanvasTexture(c)})()}));
bulb.scale.set(.22,.22,1);bulb.renderOrder=3;
lamp.shadow.mapSize.set(1024,1024);lamp.shadow.bias=-.003;lamp.castShadow=true;scene.add(lamp,bulb);
function setLamp(){
 lamp.visible=$('lo').checked;lamp.color.set($('lc').value);lamp.intensity=$('li').value/45;
 lamp.position.set($('px').value*.035,$('py').value*.03,$('pz').value*.035);
 bulb.position.copy(lamp.position);bulb.material.color.copy(lamp.color);bulb.visible=lamp.visible&&!$('lp').hidden;
 baseLights.forEach(([o,i])=>o.intensity=i*(lamp.visible?.45:1));sig='';
}
['li','lc','px','py','pz','lo'].forEach(i=>['input','change'].forEach(e=>$(i).addEventListener(e,()=>{if(i!=='lo')$('lo').checked=true;setLamp()})));
$('lb').onclick=()=>{const open=$('lp').hidden;$('lp').hidden=!open;$('lb').classList.toggle('on',open);if(open)$('lo').checked=true;setLamp()};
$('lx').onclick=()=>$('lb').click();
setLamp();
const store=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem(k))||[];localStorage.setItem(k,JSON.stringify(v))}catch{return[]}};
const isHex=c=>/^#[0-9a-f]{6}$/i.test(c);
function swatch(c){const b=document.createElement('button');b.style.backgroundColor=c;b.dataset.c=c;b.title=c;b.setAttribute('aria-label','Colour '+c);b.onclick=()=>useColor(c);return b}
// six colours at a time; added colours go to the front
let added=store('braid-palette').filter(isHex),page=0,draft=null;
const addc=document.createElement('input');addc.type='color';addc.id='addc';addc.title='Add a colour';addc.setAttribute('aria-label','Add a colour');
function showColors(){
 const all=[...new Set([...added,...cols])],pages=Math.ceil(all.length/6);page=(page+pages)%pages;
 const arrow=(t,label,d)=>{const b=document.createElement('button');b.className='arrow';b.textContent=t;b.setAttribute('aria-label',label);b.onclick=()=>{page+=d;showColors()};return b};
 const box=$('cols');if(addc.parentNode!==box)box.append(addc);[...box.children].forEach(x=>{if(x!==addc)x.remove()});
 [arrow('\u2039','Previous colours',-1),...all.slice(page*6,page*6+6).map(swatch),arrow('\u203a','More colours',1)].forEach(x=>box.insertBefore(x,addc));
 pickColor(color);
}
function useColor(c){color=c;pickColor(c);if(sel)edit({color:c})}
// one new swatch for each visit to the colour picker, however many times it reports a change
addc.onclick=()=>draft=null;
addc.oninput=addc.onchange=()=>{
 const c=addc.value;if(c===draft)return;const again=draft!==null,depth=past.length;
 added=[c,...added.filter(x=>x!==draft&&x!==c)].slice(0,12);draft=c;page=0;store('braid-palette',added);color=c;
 if(sel){edit({color:c});if(again&&past.length>depth)past.pop()}
 showColors();
};
showColors();
const background=v=>{document.body.style.background=v;sig=''};
$('pvg').oninput=$('pvg').onchange=()=>background($('pvg').value);
$('bgr').onclick=()=>{$('pvg').value='#8d8a87';background('')};
// box braids: one tap plants a hanging braid on a square root section
let box=false,pend=null;
const boxB=document.createElement('button'),boxImg=new Image();boxImg.src=ASSETS.box;boxImg.alt='';boxB.title='Box braid';boxB.setAttribute('aria-label','Box braid');boxB.append(boxImg);
boxB.onclick=()=>{style=0;[...$('braids').children].forEach(y=>y.classList.toggle('on',y===boxB));$('msg').textContent='Tap the scalp to plant a box braid.'};
$('braids').insertBefore(boxB,bb);
$('braids').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b===add)return;const was=box;box=b===boxB;if(box){$('hg').value=65;baby=false;$('bx').hidden=true}else if(was)$('hg').value=0});
// find the scalp under a point by looking back along its normal
function snap(p,n){
 ray.set(p.clone().addScaledVector(n,.3),n.clone().negate());
 ray.far=.8;const h=ray.intersectObject(head,true).sort((a,b)=>a.point.distanceTo(p)-b.point.distanceTo(p))[0];ray.far=Infinity;
 if(!h||h.point.distanceTo(p)>.5)return{p:p.clone(),n:n.clone(),hit:false};
 const m=h.face.normal.clone().transformDirection(h.object.matrixWorld);if(m.dot(n)<0)m.negate();return{p:h.point.clone(),n:m,hit:true};
}
function basis(n){const u=new V(0,1,0).addScaledVector(n,-n.y);if(u.lengthSq()<.01)u.set(0,0,-1).addScaledVector(n,n.z);u.normalize();return[u,new V().crossVectors(n,u).normalize()]}
const roots=new WeakMap();
function boxExtras(g,s,curve,w){
 const mat=hairMat(s.color);mat.side=THREE.DoubleSide;
 const mesh=(pos,tg,index)=>{const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));if(tg)geo.setAttribute('tg',new THREE.Float32BufferAttribute(tg,3));if(index)geo.setIndex(index);geo.computeVertexNormals();const m=new THREE.Mesh(geo,mat);m.userData.s=s;g.add(m)};
 // the parted section: hundreds of strands drawn off the scalp into the foot of the braid
 const key=s.size+','+s.rs+','+s.rd;let patch=roots.get(s.p);if(patch&&patch.key!==key)patch=null;
 if(!patch){const[u,v]=basis(s.n[0]),half=.078*s.size*(s.rs||1),G=6,grid=[];u.applyAxisAngle(s.n[0],s.rd||0);v.applyAxisAngle(s.n[0],s.rd||0);
  for(let i=0;i<=G;i++)for(let j=0;j<=G;j++)grid.push(snap(s.p[0].clone().addScaledVector(u,(i/G*2-1)*half).addScaledVector(v,(j/G*2-1)*half),s.n[0]).p);
  roots.set(s.p,patch={grid,G,u,v,key})}
 {const{grid,G,u,v}=patch,n=s.n[0],pos=[],tg=[],S=19;
  const on=(a,b)=>{const x=(a+1)/2*G,y=(b+1)/2*G,i=Math.min(G-1,Math.floor(x)),j=Math.min(G-1,Math.floor(y)),k=i*(G+1)+j;
   return grid[k].clone().lerp(grid[k+G+1],x-i).lerp(grid[k+1].clone().lerp(grid[k+G+2],x-i),y-j)};
  for(let h=0;h<S*S;h++){const a=((h%S)+rnd(h))/S*2-1,b=(Math.floor(h/S)+rnd(h+.5))/S*2-1,end=rnd(h+2)*Math.PI*2,er=w*.55*Math.sqrt(rnd(h+3)),pts=[];
   for(let k=0;k<=7;k++){const f=k/7,pull=Math.pow(f,1.25),p=on(a*(1-pull),b*(1-pull));
    p.addScaledVector(n,.004+rnd(h+6)*.004+Math.pow(f,2.6)*.056).addScaledVector(u,Math.cos(end)*er*f*f).addScaledVector(v,Math.sin(end)*er*f*f);pts.push(p)}
   for(let k=0;k<7;k++){const d=pts[k+1].clone().sub(pts[k]).normalize(),side=d.clone().cross(n).normalize(),w0=.0026,w1=.0026;
    const A=pts[k].clone().addScaledVector(side,w0),B=pts[k].clone().addScaledVector(side,-w0),C=pts[k+1].clone().addScaledVector(side,w1),D=pts[k+1].clone().addScaledVector(side,-w1);
    [A,B,C,B,D,C].forEach(q=>{pos.push(q.x,q.y,q.z);tg.push(d.x,d.y,d.z)})}}
  mesh(pos,tg)}
 // elastic band and loose tip
 const end=curve.getPointAt(1),t=curve.getTangentAt(1),band=new THREE.Mesh(new THREE.TorusGeometry(w*.55,w*.16,8,16),new THREE.MeshStandardMaterial({color:0x222226,roughness:.5}));
 band.position.copy(end);band.quaternion.setFromUnitVectors(new V(0,0,1),t);band.userData.s=s;g.add(band);
 const[a,b]=basis(t),pos=[],tg=[];
 for(let h=0;h<70;h++){const ang=rnd(h)*Math.PI*2,out=a.clone().multiplyScalar(Math.cos(ang)).addScaledVector(b,Math.sin(ang)),L=w*(2.5+rnd(h+4)*3.5);
  const p0=end.clone().addScaledVector(out,w*.35*rnd(h+1)),p1=p0.clone().addScaledVector(t,L).addScaledVector(out,L*.22*rnd(h+2)),side=out.clone().cross(t).normalize().multiplyScalar(.0026);
  [p0.clone().add(side),p0.clone().sub(side),p1].forEach(v=>{pos.push(v.x,v.y,v.z);tg.push(t.x,t.y,t.z)})}
 mesh(pos,tg);
}
const settings=()=>({tp:$('tp').value/100,size:$('sz').value/100,color,style,hang:$('hg').value/100,baby:false});
// starting on the end of a braid, or on the tip of a cone, carries that braid on
function continuing(){const t=pmode==='path'&&pend&&pend[0].snap;return t&&t.end!==null&&!t.s.locked&&strokes.includes(t.s)?t:null}
const penLook=()=>{const c=continuing();return c?{tp:c.s.tp,size:c.s.size,color:c.s.color,style:c.s.style,baby:false}:settings()};
// where a raised point, such as the tip of a cone, stands on the scalp, and how high it is
function footing(c){
 const t=c.snap,n=t&&inCoil(t.s,t.j)?new V().copy(t.s.coil.n):c.n.clone();ray.set(c.p.clone().addScaledVector(n,.3),n.clone().negate());
 const h=ray.intersectObject(head,true).sort((a,b)=>a.distance-b.distance)[0];return h?{p:h.point.clone(),n,up:Math.max(0,c.p.clone().sub(h.point).dot(n))}:{p:c.p.clone(),n,up:0};
}
// point brush: smooth curve through tapped points, lifted where it crosses braid already there
function weavePath(ctrl){
 if(ctrl.length<2)return null;
 const feet=ctrl.map(footing),cu=new THREE.CatmullRomCurve3(feet.map(c=>c.p),false,'centripetal'),p=[],n=[],ids=[],w=.04*penLook().size,under=[];
 strokes.forEach(s=>{if(!s.hidden&&!s.baby)s.p.forEach(v=>under.push(v))});
 for(let k=0;k<feet.length-1;k++){const m=Math.max(2,Math.ceil(feet[k].p.distanceTo(feet[k+1].p)/.035));ids.push(p.length);
  for(let i=k?1:0;i<=m;i++){const f=i/m,a=snap(cu.getPoint((k+f)/(feet.length-1)),feet[k].n.clone().lerp(feet[k+1].n,f).normalize());p.push(a.p);n.push(a.n)}}
 ids.forEach((v,k)=>{if(k)ids[k]=v-1});ids.push(p.length-1);
 // next to a snapped end, the braid it meets is not an obstacle
 const at=arc(p),end=p.length-1,far=Math.ceil(w*5/.035),ends=[[ctrl[0],feet[0].up,0],[ctrl[ctrl.length-1],feet[feet.length-1].up,at[end]]].map(([c,up,from])=>{
  const t=c.snap,skip=new Set();if(t){const run=arc(t.s.p);t.s.p.forEach((v,j)=>{if(Math.abs(run[j]-run[t.j])<w*6)skip.add(v)})}return{t,up,from,skip,reach:Math.max(w*6,up*1.1)}});
 const lift=p.map((v,i)=>{let y=0;const near=ends.filter(e=>e.t&&Math.abs(at[i]-e.from)<w*7);
  const test=q=>{const d=v.clone().sub(q),h=d.dot(n[i]);if(d.addScaledVector(n[i],-h).length()<w*1.5)y=Math.max(y,Math.min(3,-h+w*1.15))};
  under.forEach(q=>{if(!near.some(e=>e.skip.has(q)))test(q)});for(let j=0;j<i-far;j++)test(p[j]);
  // come down gently from a raised end
  ends.forEach(e=>{if(e.t)y=Math.max(y,e.up*ease(1-Math.abs(at[i]-e.from)/e.reach))});return y});
 for(let k=0;k<3;k++)for(let i=1;i<end;i++)lift[i]=Math.max(lift[i],(lift[i-1]+lift[i+1])/2);
 p.forEach((v,i)=>v.addScaledVector(n[i],lift[i]));
 if(ends[0].t){p[0].copy(ctrl[0].p);n[0].copy(ctrl[0].n)}if(ends[1].t){p[end].copy(ctrl[ctrl.length-1].p);n[end].copy(ctrl[ctrl.length-1].n)}
 return{p,n,ids};
}
const dots=new THREE.Group();scene.add(dots);let ghost=null;
function showPending(){
 if(ghost){drop(ghost);ghost=null}dots.clear();panel();if(!pend)return;
 pend.forEach((c,i)=>{const m=new THREE.Mesh(dot,c.snap?orange:i?yellow:blue);m.position.copy(c.p).addScaledVector(c.n,.08);m.renderOrder=2;dots.add(m)});
 const r=pendingPath();if(r){ghost=build({...penLook(),hang:0,p:r.p,n:r.n});braidGroup.add(ghost)}
}
function nearCentre(e){
 if(tool!=='points'||pmode==='path'||!pend)return false;const c=pend[pend.length-1],v=c.p.clone().addScaledVector(c.n,.08).project(cam);
 return Math.hypot((v.x+1)/2*cv.clientWidth-e.clientX,(1-v.y)/2*cv.clientHeight-e.clientY)<34;
}
let centreWait=0;
function moveCentre(e){
 const h=cast(e,head);if(!h||!pend)return;const n=h.face.normal.clone().transformDirection(h.object.matrixWorld);if(n.dot(ray.ray.direction)>0)n.negate();
 pend=[{p:h.point.clone(),n}];if(!centreWait)centreWait=setTimeout(()=>{centreWait=0;showPending()},50);
}
function finishPoints(){
 if(!pend)return;const r=pendingPath(),c=continuing(),look=penLook(),first=pend[0].snap,t=pend.length>1&&pend[pend.length-1].snap,flat=pmode==='path';
 const coilInfo=flat?undefined:{p:pend[pend.length-1].p.clone(),n:pend[pend.length-1].n.clone(),mode:pmode,cr:$('cr').value,ctl:$('ctl').value,clf:$('clf').value,cw:$('cw').value,ch:$('ch').value,ct:$('ct').value,spin};
 if(ghost){drop(ghost);ghost=null}dots.clear();pend=null;ringAt=null;panel();
 if(!r)return;const old=editing;editing=null;
 if(!flat){
  anchors.set(r.p,r.ids);let q={...settings(),hang:0,p:r.p,n:r.n,coil:coilInfo};
  if(old){old.hidden=false;const k=old.coil&&old.coil.len;Object.assign(q,{name:old.name,link:old.link,side:old.side,mir:old.mir,solo:old.solo});
   // a braid that was carried on from this coil keeps its run, moved to the new tip
   if(k&&k<old.p.length){const from=old.p.slice(k-1),gap=r.p[r.p.length-1].clone().sub(from[0]),at=arc(from);
    q=extend(q,true,{p:from.map((v,i)=>v.clone().addScaledVector(gap,ease(1-at[i]/.5))),n:old.n.slice(k-1),ids:[0,...anchors.get(old.p).filter(i=>i>=k).map(i=>i-k+1)],hang:old.hang||0}).s}
   if(old.joins)q.joins=old.joins.map(j=>({...j,n:-1}))}
  commit(old?strokes.map(x=>x===old?q:x):[...strokes,q]);return}
 let q,i;
 if(c){const e=extend(c.s,c.end===1,{...r,hang:c.s.hang||0});q=e.s;i=c.end?q.p.length-1:0;if(q.joins)q.joins=q.joins.map(j=>({...j,n:-1}));$('msg').textContent=c.s.name+' carries on.'}
 else{anchors.set(r.p,r.ids);q={...look,hang:0,p:r.p,n:r.n};i=r.p.length-1;if(first)q.joins=[jointTo(q,0,'tuck',first)]}
 let list=c?strokes.map(x=>x===c.s?q:x):[...strokes,q];
 if(t&&strokes.includes(t.s)&&!(c&&t.s===c.s)){const k=defineJoint(q,i,t);
  if(k==='join'){const f=fuse(q,i,t.s,t.j).s;list=list.flatMap(x=>x===q?[]:x===t.s?[f]:[x]);$('msg').textContent='Joined into '+t.s.name+' as one braid.'}
  else{q.joins=[...(q.joins||[]),jointTo(q,i,k,t)];$('msg').textContent=KINDS[k]+': '+t.s.name+'.'}}
 commit(list);
}
// say what a tap here would do before it happens
function hoverSnap(e){
 const t=$('psn').checked?snapTarget(e.clientX,e.clientY,null,null):null;ringAt=null;if(!t)return;
 const own=pend&&continuing(),flat=pmode==='path';
 ringAt={p:t.p,text:!flat?'Centre here':!pend?(t.end!==null&&!t.s.locked?'Continue '+t.s.name:'Start underneath '+t.s.name):own&&own.s===t.s?'Cross over':t.end!==null?(fusable(penLook(),t.s)?'Join to ':'Tie to ')+t.s.name:'Cross over, or finish underneath'};
}
function tap(e){
 if(tool==='points'&&pmode==='patch'){patchTap(e);return}
 const h=cast(e,head),brush=tool==='points';let n=null;
 if(h){n=h.face.normal.clone().transformDirection(h.object.matrixWorld);if(n.dot(ray.ray.direction)>0)n.negate()}
 if(brush){
  const b=castB(e),on=$('psn').checked;let t=on?snapTarget(e.clientX,e.clientY,null,null):null,at=h&&{p:h.point.clone(),n};
  if(b&&(!h||b.distance<h.distance)){const s=b.object.userData.s,[j]=nearest(b.point,s.p);if(s!==ghost?.children[0].userData.s&&s.p[j]){at={p:s.p[j].clone(),n:s.n[j].clone()};if(on&&!t&&!s.baby&&!s.box)t={s,j,...at,end:null}}}
  if(t)at={p:t.p.clone(),n:t.n.clone(),snap:t};if(!at)return;
  if(pmode==='path')(pend=pend||[]).push(at);else pend=[at];ringAt=null;showPending();return}
 if(!h)return;
 commit([...strokes,{...settings(),box:true,hang:Math.max(.15,$('hg').value/100),...boxShape(h.point.clone(),n,$('rd').value*Math.PI/180),rs:$('rs').value/100}]);
}
let pmode='path',spin=1;
// a coil wound from the outside in; a cone also climbs as it goes
function coil(c){
 const[u,v]=basis(c.n),size=$('sz').value/100,turns=+$('ct').value,cone=pmode==='cone',p=[],n=[],end=turns*Math.PI*2;
 const rot=$('cr').value*Math.PI/180,tilt=$('ctl').value*Math.PI/180,lift=$('clf').value/100;u.applyAxisAngle(c.n,rot);v.applyAxisAngle(c.n,rot);
 const R=cone?.21*size*$('cw').value/100:turns*.085*size,H=cone?.34*size*$('ch').value/100:0;
 for(let a=0;a<end;){const t=a/end,r=R*(1-t)+.025*size,out=u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v,Math.sin(a)*spin);
  p.push(snap(c.p.clone().addScaledVector(out,r),c.n).p.addScaledVector(c.n,t*H));
  n.push(cone?out.multiplyScalar(.75).addScaledVector(c.n,.66).normalize():c.n.clone());a+=Math.min(.6,.045/r)}
 p.forEach((q,i)=>{q.sub(c.p).applyAxisAngle(u,tilt).add(c.p).addScaledVector(c.n,lift);n[i].applyAxisAngle(u,tilt)});
 return{p,n,ids:[...p.keys()].filter(i=>i%10===0||i===p.length-1)};
}
const pendingPath=()=>pmode==='path'?weavePath(pend):coil(pend[pend.length-1]);
function panel(){
 $('pmt').textContent={patch:'',path:continuing()?'Carries on '+continuing().s.name+'. Tap where the braid goes next, then create.':pend?'Tap the next points, then create.':'Tap the scalp to drop points, or tap the end of a braid or the tip of a cone to carry it on.',flat:'Tap to place the centre, or drag the blue point to move it.',cone:'Tap to place the centre, or drag the blue point to move it.'}[pmode];
 $('cww').hidden=$('chw').hidden=pmode!=='cone';$('ctw').hidden=$('cdw').hidden=$('crw').hidden=$('ctlw').hidden=$('clfw').hidden=pmode==='path';$('pmu').hidden=pmode!=='path';
 $('pmf').textContent=continuing()?'Continue braid':'Create braid';
 $('pmf').disabled=!pend||(pmode==='path'&&pend.length<2);
}
const pick=(sel_,fn)=>document.querySelectorAll(sel_+' button').forEach(b=>b.onclick=()=>{document.querySelectorAll(sel_+' button').forEach(x=>x.classList.toggle('on',x===b));fn(b.dataset)});
pick('#pmm',d=>{pmode=d.m;pend=null;showPending()});
pick('#cd',d=>{spin=+d.d;showPending()});
let wait=0;const later=()=>{clearTimeout(wait);wait=setTimeout(showPending,60)};
['cw','ch','ct','sz','cr','ctl','clf','tp'].forEach(i=>['input','change'].forEach(e=>$(i).addEventListener(e,later)));
document.querySelectorAll('#cols').forEach(el=>el.addEventListener('click',later));
$('pmf').onclick=finishPoints;
$('pmu').onclick=()=>{if(pend){pend.pop();if(!pend.length)pend=null;showPending()}};
$('pmx').onclick=()=>{pend=null;endEdit();showPending()};
panel();
// the built-in head
const bytes=b=>Uint8Array.from(atob(b),c=>c.charCodeAt(0)).buffer;
function defaultHead(){
 const q=new Int16Array(bytes(ASSETS.headPoints)),geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.BufferAttribute(Float32Array.from(q,v=>v/6696.729401069636),3));
 geo.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(ASSETS.headFaces)),1));
 const o=new THREE.Group();o.add(new THREE.Mesh(geo,skin));setHead(o);
}
$('sym').onclick=()=>{
 symmetry=!symmetry;$('sym').classList.toggle('on',symmetry);$('sym').setAttribute('aria-pressed',symmetry);
 if(!midline){const pts=[],c=new V(0,.15,0);for(let i=0;i<=90;i++){const a=i/90*Math.PI*2,d=new V(0,Math.cos(a),Math.sin(a));ray.set(c.clone().addScaledVector(d,5),d.clone().negate());const h=ray.intersectObject(head,true)[0];if(h)pts.push(h.point.clone().addScaledVector(d,.012))}
  midline=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0x1e90ff}));scene.add(midline)}
 midline.visible=symmetry;$('msg').textContent=symmetry?'Symmetry on. New braids and copies are mirrored and linked.':'Symmetry off. Edits affect one side only.';
};
function boxShape(p,n,turn){const d=new V(0,-.04,0).applyAxisAngle(n,turn),p1=p.clone().addScaledVector(n,.05);return{rd:turn,p:[p.clone(),p1,p1.clone().addScaledVector(n,.04).add(d)],n:[n.clone(),n.clone(),n.clone()]}}
function toggle(s){if(s===sel){sel=more.shift()||null}else if(more.includes(s))more=more.filter(x=>x!==s);else more.push(s)}
let editing=null;
function endEdit(){if(editing){editing.hidden=false;editing=null;redraw()}}
const setMulti=on=>{multiOn=on;$('multi').classList.toggle('on',on);$('tfp').checked=on;$('msg').textContent=on?'Tap points or braids to add or remove them.':'Multi-select off.'};
$('multi').onclick=()=>setMulti(!multiOn);$('tfp').onchange=()=>setMulti($('tfp').checked);
$('tfs2').onchange=()=>$('psn').checked=$('tfs2').checked;$('psn').addEventListener('change',()=>$('tfs2').checked=$('psn').checked);
$('ec').onclick=()=>{const s=sel,c=s&&s.coil;if(!c)return;document.querySelector('[data-t=points]').click();document.querySelector('[data-m='+c.mode+']').click();
 $('cr').value=c.cr||0;$('ctl').value=c.ctl||0;$('clf').value=c.clf||0;$('cw').value=c.cw;$('ch').value=c.ch;$('ct').value=c.ct;$('sz').value=s.size*100;pickColor(s.color);spin=c.spin;document.querySelectorAll('#cd button').forEach(b=>b.classList.toggle('on',+b.dataset.d===spin));
 editing=s;s.hidden=true;sel=null;pend=[{p:new V().copy(c.p),n:new V().copy(c.n)}];redraw();showPending();$('msg').textContent='Adjust the coil, then Create braid.'};
['rs','rd'].forEach(i=>$(i).addEventListener('change',()=>{if(sel?.box)edit(i==='rs'?{rs:$(i).value/100}:{rd:$(i).value*Math.PI/180})}));
$('braids').addEventListener('click',()=>$('boxc').hidden=!box);
const bumpU={value:0};
skin.onBeforeCompile=sh=>{sh.uniforms.bump=bumpU;sh.vertexShader='varying vec3 vP;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;');
 sh.fragmentShader='varying vec3 vP;uniform float bump;\n'+sh.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nvec3 q=vP*55.;normal=normalize(normal+bump*vec3(sin(q.x*1.7+sin(q.y*2.3))*sin(q.z*1.9),sin(q.y*2.1+sin(q.z*1.3))*sin(q.x*2.7),sin(q.z*1.5+sin(q.x*2.9))*sin(q.y*1.1)));')};
function skinSet(){skin.color.set($('sk').value);bumpU.value=$('sbu').value/220;skin.emissive.set($('sk').value);skin.emissiveIntensity=$('sem').value/130}
['sk','sbu','sem'].forEach(i=>['input','change'].forEach(e=>$(i).addEventListener(e,skinSet)));
$('pvk').onchange=()=>{$('sk').value=$('pvk').value;skinSet()};skinSet();
// camera: live try-on behind the braids, and guided photos for reconstruction
const video=$('vid'),ANGLES=['front','left side','right side','back','top'];
let stream=null,facing='user',shots=null,mesh=null,busy=false,saved=null,meshFail=false;
const say=t=>$('cas').textContent=t;
function headLook(){const v=shots?'solid':$('chd').value;skin.colorWrite=skin.depthWrite=true;skin.transparent=v==='ghost';skin.opacity=v==='ghost'?.35:1;if(v==='hide')skin.colorWrite=false;skin.needsUpdate=true}
const cdn=CONFIG.faceMesh;
async function tracker(){
 if(mesh||meshFail)return;say('Loading face tracking\u2026');
 try{await new Promise((ok,no)=>{const e=document.createElement('script');e.src=cdn+'face_mesh.js';e.onload=ok;e.onerror=no;document.head.append(e)});
  const m=new FaceMesh({locateFile:f=>cdn+f});m.setOptions({maxNumFaces:1,refineLandmarks:false,minDetectionConfidence:.5,minTrackingConfidence:.5});m.onResults(place);await m.initialize();mesh=m;say('Face the camera.')}
 catch{meshFail=true;say('Face tracking could not load here. Line the head up by hand, or try your hosted site.')}
}
// turn the 3D view until the head sits where the face is
function place(r){
 const f=r.multiFaceLandmarks&&r.multiFaceLandmarks[0];if(!stream||shots||!$('ctr').checked)return;if(!f){say('Looking for a face\u2026');return}
 say('Tracking.');
 const vw=video.videoWidth,vh=video.videoHeight,W=innerWidth,H=innerHeight,k=Math.max(W/vw,H/vh),flip=facing==='user'?-1:1;
 const P=i=>new V(flip*(f[i].x-.5)*vw*k,-(f[i].y-.5)*vh*k,-f[i].z*vw*k);
 // the head's own axes as seen on screen: across the cheeks, up the face, and out of the nose
 const[a,b]=flip<0?[P(454),P(234)]:[P(234),P(454)],top=P(10),chin=P(152),across=b.clone().sub(a),wide=across.length();if(wide<1)return;
 const X=across.divideScalar(wide),Y=top.clone().sub(chin);Y.addScaledVector(X,-Y.dot(X)).normalize();const Z=new V().crossVectors(X,Y);
 // moving the camera the opposite way around a still head looks the same as the head turning
 const q=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X,Y,Z)).invert(),lens=2*Math.tan(Math.PI/12);
 const d=Math.max(1,Math.min(20,H*1.22*($('cfs').value/100)/(wide*lens))),ppu=H/(d*lens),c=top.add(chin).multiplyScalar(.5);
 const face=new V(0,-.12+$('cfy').value/100,.72),p=face.sub(new V(c.x/ppu,c.y/ppu,-d).applyQuaternion(q));
 if(!pose)pose={p,q};else{pose.p.lerp(p,.5);pose.q.slerp(q,.5)}
 // keep the ordinary view in step, so nothing jumps when following is switched off
 const out=new V(0,0,1).applyQuaternion(pose.q),small=W<640;th=Math.atan2(out.x,out.z);ph=Math.max(.15,Math.min(2.9,Math.acos(Math.max(-1,Math.min(1,out.y)))));dist=d/(small?1.35:1);
 shift.copy(pose.p).addScaledVector(out,-d);if(small)shift.y+=.35;roll=Math.atan2(X.y,X.x);
}
let watching=false;
async function watch(){if(!stream){watching=false;return}if(mesh&&!busy&&!shots&&$('ctr').checked&&video.videoWidth){busy=true;try{await mesh.send({image:video})}catch{}busy=false}requestAnimationFrame(watch)}
function stopStream(){if(stream)stream.getTracks().forEach(t=>t.stop());stream=null}
async function openCamera(angles,next){
 $('im').hidden=true;stopStream();if(!saved)saved={th,ph,dist,shift:shift.clone()};shots=angles?(next&&shots||[]):null;
 $('cam').hidden=false;$('live').hidden=!!angles;$('cazip').hidden=true;$('cat').textContent=angles?'Angle photos':'Live try-on';say('Starting camera\u2026');
 try{stream=await camFeed(next);facing=stream.getVideoTracks()[0].getSettings().facingMode||'user'}
 catch(e){say('Live camera is blocked here ('+e.name+'). '+(angles?'Tap Take photo to use your camera app.':'Try your hosted site.'));return}
 video.srcObject=stream;video.hidden=false;video.style.transform=facing==='user'?'scaleX(-1)':'';await video.play().catch(()=>{});
 document.body.classList.add('camon');headLook();
 if(angles){braidGroup.visible=head.visible=false;zipReady()}else{say('Line up your face, or let it follow.');if(!watching){watching=true;watch()}tracker()}
}
function closeCamera(){
 stopStream();video.hidden=true;$('cam').hidden=true;document.body.classList.remove('camon');braidGroup.visible=head.visible=true;roll=0;pose=null;const taken=shots&&shots.length;shots=null;
 skin.colorWrite=true;skin.transparent=false;skin.opacity=1;skin.needsUpdate=true;
 if(saved){({th,ph,dist}=saved);shift.copy(saved.shift);saved=null}
 if(taken){if($('pv').hidden)$('pvb').click();choosePhoto(photos[photos.length-taken])}
}
function zipReady(){$('cazip').hidden=!shots.length;say(shots.length<5?(shots.length?'Kept under the studio preview. ':'')+'Photo '+(shots.length+1)+' of 5: '+ANGLES[shots.length]+'.':'All five are under the studio preview. Close the camera to use them.')}
$('imc').onclick=()=>openCamera(false);$('ima').onclick=()=>openCamera(true);$('cax').onclick=closeCamera;
$('caflip').onclick=async()=>{
 const other=facing==='user'?'environment':'user';
 if(!stream){facing=other;$('pick').setAttribute('capture',other);say('Take photo will ask for the '+(other==='user'?'front':'back')+' camera.');return}
 const cams=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput'),now=stream.getVideoTracks()[0].getSettings().deviceId;
 if(cams.length<2){say('Only one camera was found.');return}
 facing=other;openCamera(!!shots,cams[(cams.findIndex(d=>d.deviceId===now)+1)%cams.length].deviceId);
};
// ask for the front or back camera by name, then fall back to the next device in the list
async function camFeed(next){
 const get=video=>navigator.mediaDevices.getUserMedia({video:{width:{ideal:1280},...video},audio:false});
 if(!next)return get({facingMode:facing});
 try{return await get({facingMode:{exact:facing}})}catch{return get({deviceId:{exact:next}})}
}
$('chd').onchange=headLook;$('ctr').onchange=()=>{if(!$('ctr').checked)pose=null};
$('casnap').onclick=()=>{
 if(!stream){if(shots)$('pick').click();return}
 const c=document.createElement('canvas'),x=c.getContext('2d');
 if(shots){c.width=video.videoWidth;c.height=video.videoHeight;x.drawImage(video,0,0);c.toBlob(b=>keepShot(b),'image/jpeg',.92);return}
 c.width=cv.width;c.height=cv.height;const k=Math.max(c.width/video.videoWidth,c.height/video.videoHeight),w=video.videoWidth*k,h=video.videoHeight*k;
 x.save();if(facing==='user'){x.translate(c.width,0);x.scale(-1,1)}x.drawImage(video,(c.width-w)/2,(c.height-h)/2,w,h);x.restore();
 const unhide=hideTools();R.render(scene,cam);x.drawImage(cv,0,0);unhide();
 c.toBlob(b=>give('braid-tryon.png',b),'image/png');
};
const keepShot=b=>{if(!shots||!b)return;const label=ANGLES[shots.length]||'extra';shots.push(b);zipReady();addPhoto(b,label,'angle')};
$('pick').onchange=e=>{[...e.target.files].forEach(keepShot);e.target.value=''};
$('cazip').onclick=()=>{const n=shots.length;zipPhotos(photos.slice(-n),'angle-photos.zip')};
// ---- photos: preview captures and camera angle photos, kept under the preview in this browser only
const VIEWS={front:[0,1.5],'left side':[Math.PI/2,1.5],'right side':[-Math.PI/2,1.5],back:[Math.PI,1.5],top:[0,.15]};
let photos=[],chosen=null,shelf=null;
const shelve=(mode,fn)=>(shelf=shelf||new Promise((ok,no)=>{const r=indexedDB.open('braid-studio',1);r.onupgradeneeded=()=>r.result.createObjectStore('photos',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}))
 .then(db=>new Promise((ok,no)=>{const t=db.transaction('photos',mode),q=fn(t.objectStore('photos'));t.oncomplete=()=>ok(q&&q.result);t.onerror=t.onabort=()=>no(t.error)}));
const title=t=>t[0].toUpperCase()+t.slice(1);
function viewName(){
 if(ph<.6)return'top';const a=Math.atan2(Math.sin(th),Math.cos(th)),side=a>0?'left':'right',k=Math.abs(a);
 return k<.35?'front':k<1.2?'front '+side:k<1.95?side+' side':k<2.8?'back '+side:'back';
}
async function addPhoto(blob,label,kind,view=VIEWS[label]||[th,ph]){
 const shot={id:Date.now()+Math.random(),label,kind,blob,th:view[0],ph:view[1]};const record={...shot};photos.push(shot);showPhotos();
 try{await shelve('readwrite',s=>s.put(record))}catch{$('pvn').textContent='This browser is not storing photos. Save them to files before you close the page.'}
 return shot;
}
function showPhotos(){
 const strip=$('pvt');$('pvp').hidden=!photos.length;
 strip.replaceChildren(...photos.map(s=>{const b=document.createElement('button'),i=new Image(),t=document.createElement('span');s.url=s.url||URL.createObjectURL(s.blob);i.src=s.url;i.alt='';t.textContent=title(s.label);b.append(i,t);
  b.className=s===chosen?'on':'';b.setAttribute('aria-pressed',s===chosen);b.setAttribute('aria-label',title(s.label)+(s.kind==='angle'?' camera photo':' preview photo'));b.onclick=()=>choosePhoto(s===chosen?null:s);return b}));
 $('pva').hidden=!chosen;$('pvr').hidden=!chosen;if(chosen){$('pvr').src=chosen.url;$('pvr').style.opacity=$('pvo').value/100}
}
// choosing a photo turns the head to the angle it was taken from and lays the photo over the preview
function choosePhoto(s){
 chosen=s;if(s){th=s.th;ph=s.ph;$('pvo').value=s.kind==='angle'?55:100;$('pvn').textContent=s.kind==='angle'?'Head turned to match. Fade the photo to compare.':'Head turned to the angle of this photo.'}
 else $('pvn').textContent=NOTE;showPhotos();
}
const NOTE='Tap a photo to turn the head to its angle. Photos stay in this browser.';$('pvn').textContent=NOTE;
$('pvo').oninput=()=>$('pvr').style.opacity=$('pvo').value/100;
$('pvq').onclick=()=>{buildWaiting(Infinity);choosePhoto(null);const view=[th,ph],label=viewName();shoot(1200,1500);$('pvc').toBlob(async b=>{pt=0;sig='';await addPhoto(b,label,'render',view);$('pvt').scrollLeft=1e5},'image/jpeg',.92)};
$('pvd').onclick=()=>{const s=chosen;if(!s)return;photos=photos.filter(x=>x!==s);URL.revokeObjectURL(s.url);choosePhoto(null);shelve('readwrite',o=>o.delete(s.id)).catch(()=>{})};
const photoFile=(s,i)=>(i+1)+'-'+s.label.replace(/ /g,'-')+'.jpg';
$('pvf').onclick=()=>{if(chosen)give('braid-'+photoFile(chosen,photos.indexOf(chosen)),chosen.blob,true)};
$('pvz').onclick=()=>zipPhotos(photos,'braid-photos.zip');
async function zipPhotos(list,name){
 try{await need(ZIP);const z=new JSZip();list.forEach((s,i)=>z.file(photoFile(s,i),s.blob));give(name,await z.generateAsync({type:'blob'}),true)}
 catch(e){$('msg').textContent='Could not pack the photos. '+(e.message||'')}
}
shelve('readonly',s=>s.getAll()).then(list=>{photos=[...(list||[]).sort((a,b)=>a.id-b.id),...photos];showPhotos()}).catch(()=>{});
defaultHead();redraw();frame();

// compact icon buttons on the point and simulation panels
const svgI=d=>'<svg viewBox="0 0 24 24"><path d="'+d+'"/></svg>';
function iconise(b,d,label,text){b.innerHTML=svgI(d)+(text?'<span>'+text+'</span>':'');b.title=label;b.setAttribute('aria-label',label);b.classList.add('ic')}
function playIcon(on){iconise($('play'),on?'M7 7h10v10H7z':'M8 5l11 7-11 7z',on?'Stop':'Play')}
playIcon(false);
iconise($('shake'),'M8 6v12h8V6zM4 9l-2 3 2 3M20 9l2 3-2 3','Shake');
iconise($('rest'),'M4 12a8 8 0 1 0 3-6M4 4v5h5','Reset');
const [tMove,tRot,tScale]=document.querySelectorAll('#tfm button');
iconise(tMove,'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3','Move');
iconise(tRot,'M20 12a8 8 0 1 1-3-6M20 4v5h-5','Rotate');
iconise(tScale,'M4 14v6h6M20 10V4h-6M4 20l16-16','Scale');
iconise($('tfa'),'M4 4h16v16H4zM8 12l3 3 5-6','Select all','All');
iconise($('tfn'),'M4 4h16v16H4zM9 9l6 6M15 9l-6 6','Select none','None');
iconise($('pd'),'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14','Delete point','Delete');
iconise($('ph'),'M12 3v13m-5-5 5 5 5-5M6 21h12','Hang from here','Hang');
