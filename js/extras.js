// Hair patches, Paths renaming and ordering, panel stacking and the compact phone layout.

// ---- hair patch: a polygon on the scalp filled with short loose hair
let outline=[];const marks=new THREE.Group();scene.add(marks);
const PATCH={pa:'dens',pl:'hlen',pf:'lean',pr:'turn',pe:'edge'};
const patchValues=()=>({dens:+$('pa').value,hlen:+$('pl').value,lean:+$('pf').value,turn:+$('pr').value,edge:+$('pe').value,short:$('ps').checked});
// The outline is unrolled around the skull so a patch covering half the head neither folds nor thins out
const skull=new V(0,.2,0),surfaces=new WeakMap();
function patchSurface(s){
 let c=surfaces.get(s.p);if(c)return c;
 const axis=s.p.reduce((a,v)=>a.add(v.clone().sub(skull).normalize()),new V());if(axis.lengthSq()<.01)axis.copy(s.n[0]);axis.normalize();
 const u=new V(0,1,0).addScaledVector(axis,-axis.y);if(u.lengthSq()<.01)u.set(0,0,-1).addScaledVector(axis,axis.z);u.normalize();const w=new V().crossVectors(axis,u);
 const flat=s.p.map(v=>{const d=v.clone().sub(skull).normalize(),t=Math.acos(Math.max(-1,Math.min(1,d.dot(axis)))),a=Math.atan2(d.dot(u),d.dot(w));return new THREE.Vector2(Math.cos(a)*t,Math.sin(a)*t)});
 const onScalp=q=>{const t=q.length(),d=axis.clone().multiplyScalar(Math.cos(t));if(t>1e-6)d.addScaledVector(w,q.x/t*Math.sin(t)).addScaledVector(u,q.y/t*Math.sin(t));
  ray.set(skull.clone().addScaledVector(d,4),d.clone().negate());const h=ray.intersectObject(head,true)[0];
  if(!h)return{p:skull.clone().addScaledVector(d,.8),n:d,q};
  const n=h.face.normal.clone().transformDirection(h.object.matrixWorld);if(n.dot(d)<0)n.negate();return{p:h.point.clone(),n,q}};
 const tris=[],split=(a,b,c,depth)=>{if(depth<6&&Math.max(a.distanceTo(b),b.distanceTo(c),c.distanceTo(a))>.095){const ab=a.clone().add(b).multiplyScalar(.5),bc=b.clone().add(c).multiplyScalar(.5),ca=c.clone().add(a).multiplyScalar(.5);[[a,ab,ca],[ab,b,bc],[ca,bc,c],[ab,bc,ca]].forEach(t=>split(...t,depth+1))}else tris.push([a,b,c])};
 THREE.ShapeUtils.triangulateShape(flat,[]).forEach(([a,b,d])=>split(flat[a],flat[b],flat[d],0));
 const seen=new Map(),vert=q=>{const k=q.x.toFixed(4)+','+q.y.toFixed(4);let v=seen.get(k);if(!v)seen.set(k,v=onScalp(q));return v};
 const mesh=tris.map(t=>t.map(vert)),areas=mesh.map(([a,b,c])=>b.p.clone().sub(a.p).cross(c.p.clone().sub(a.p)).length()/2);
 surfaces.set(s.p,c={flat,u,w,mesh,areas,total:areas.reduce((a,b)=>a+b,0)});return c;
}
function patchGroup(s){
 const g=new THREE.Group(),{flat,u,w,mesh,areas,total}=patchSurface(s),pos=[],tg=[],lean=s.lean*Math.PI/180,turn=s.turn*Math.PI/180;
 const count=Math.min(48000,Math.max(60,Math.round(total*s.dens*90)));
 const edgeDistance=p=>{let m=9;flat.forEach((a,i)=>{const b=flat[(i+1)%flat.length],ab=b.clone().sub(a),k=Math.max(0,Math.min(1,p.clone().sub(a).dot(ab)/(ab.lengthSq()||1)));m=Math.min(m,p.distanceTo(a.clone().addScaledVector(ab,k)))});return m};
 const soft=q=>{const e=Math.min(1,edgeDistance(q)/.14);return 1-(s.edge/100)*(1-e*e*(3-2*e))*.9};
 const cum=[];areas.reduce((a,v,i)=>cum[i]=a+v,0);
 for(let h=0;h<count&&total>0;h++){
  const pick=(h+rnd(h+.1))/count*total;let lo=0,hi=cum.length-1;while(lo<hi){const m=lo+hi>>1;if(cum[m]<pick)lo=m+1;else hi=m}
  let x=rnd(h+.3),y=rnd(h+.7);if(x+y>1){x=1-x;y=1-y}
  const[a,b,c]=mesh[lo],mix=(k,v)=>v.copy(a[k]).multiplyScalar(1-x-y).addScaledVector(b[k],x).addScaledVector(c[k],y);
  const p=mix('p',new V()),nm=mix('n',new V()).normalize(),q2=mix('q',new THREE.Vector2());p.addScaledVector(nm,.002);
  const along=u.clone().multiplyScalar(-Math.cos(turn)).addScaledVector(w,Math.sin(turn));along.addScaledVector(nm,-along.dot(nm)).normalize();
  const low=s.short?Math.max(0,Math.min(1,(.15-p.y)/.35))*Math.max(0,Math.min(1,(.25-p.z)/.35)):0;
  const L=.12*(s.hlen/100)*soft(q2)*(1-.65*low)*(.7+rnd(h+2)*.6),dir=nm.clone().multiplyScalar(Math.cos(lean)).addScaledVector(along,Math.sin(lean)).add(new V(rnd(h+4)-.5,rnd(h+5)-.5,rnd(h+6)-.5).multiplyScalar(.4)).normalize();
  const side=new V().crossVectors(dir,nm).normalize().multiplyScalar(.0032),mid=p.clone().addScaledVector(dir,L*.55);dir.y-=.16;dir.normalize();const tip=mid.clone().addScaledVector(dir,L*.45);
  const l=p.clone().add(side),r=p.clone().sub(side),ml=mid.clone().addScaledVector(side,.65),mr=mid.clone().addScaledVector(side,-.65);
  [l,r,ml,r,mr,ml,ml,mr,tip].forEach(v=>{pos.push(v.x,v.y,v.z);tg.push(dir.x,dir.y,dir.z)});
 }
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('tg',new THREE.Float32BufferAttribute(tg,3));geo.computeVertexNormals();
 const mat=hairMat(s.color);mat.side=THREE.DoubleSide;const m=new THREE.Mesh(geo,mat);m.userData.s=s;g.add(m);
 // a soft root layer on the skin, so the scalp does not shine through between hairs
 const bp=[],bc=[],bn=[],strength=Math.min(.92,.3+s.dens/230);
 mesh.forEach(t=>t.forEach(v=>{const p=v.p.clone().addScaledVector(v.n,.0045);bp.push(p.x,p.y,p.z);bn.push(v.n.x,v.n.y,v.n.z);bc.push(1,1,1,strength*Math.min(1,edgeDistance(v.q)/(.03+s.edge/700)))}));
 const base=new THREE.BufferGeometry();base.setAttribute('position',new THREE.Float32BufferAttribute(bp,3));base.setAttribute('normal',new THREE.Float32BufferAttribute(bn,3));base.setAttribute('color',new THREE.Float32BufferAttribute(bc,4));
 const under=new THREE.Mesh(base,new THREE.MeshStandardMaterial({color:s.color,roughness:1,vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide}));under.userData.s=s;g.add(under);return g;
}
function showOutline(){
 while(marks.children.length){const c=marks.children[0];marks.remove(c);if(c.isLine)c.geometry.dispose()}
 outline.forEach((c,i)=>{const m=new THREE.Mesh(dot,i?yellow:blue);m.position.copy(c.p).addScaledVector(c.n,.02);m.renderOrder=2;marks.add(m)});
 if(outline.length>1)marks.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(outline.map(c=>c.p.clone().addScaledVector(c.n,.02))),new THREE.LineBasicMaterial({color:0x1e90ff,depthTest:false})));
 $('hpc').disabled=outline.length<3;$('hpu').disabled=$('hpx').disabled=!outline.length;
}
function patchTap(e){
 const h=cast(e,head);if(!h)return;const n=h.face.normal.clone().transformDirection(h.object.matrixWorld);if(n.dot(ray.ray.direction)>0)n.negate();
 sel=null;more=[];outline.push({p:h.point.clone(),n});showOutline();redraw();
}
$('hpc').onclick=()=>{
 const p=outline.map(c=>c.p),n=outline.map(c=>c.n);anchors.set(p,[...p.keys()]);outline=[];showOutline();
 commit([...strokes,{patch:true,p,n,...patchValues(),color,size:1,style:0,hang:0,baby:false}]);
};
$('hpu').onclick=()=>{outline.pop();showOutline()};$('hpx').onclick=()=>{outline=[];showOutline()};
Object.keys(PATCH).concat('ps').forEach(id=>$(id).addEventListener('change',()=>{if(sel&&sel.patch){const v=patchValues(),k=id==='ps'?'short':PATCH[id];edit({[k]:v[k]})}}));
let shownFor=null;
setInterval(()=>{
 const p=sel&&sel.patch?sel:null,drawing=tool==='points'&&pmode==='patch',hp=$('hp'),host=p&&tool!=='points'?document.body:$('pm');
 if(hp.parentNode!==host)host.append(hp);hp.classList.toggle('inside',host===$('pm'));hp.hidden=!(drawing||(p&&tool!=='points'));$('pm').classList.toggle('patching',pmode==='patch');
 $('hpb').hidden=!drawing;if(host===$('pm'))hp.classList.remove('covered');
 if(!drawing&&outline.length){outline=[];showOutline()}
 if(p&&p!==shownFor){Object.entries(PATCH).forEach(([id,k])=>$(id).value=p[k]);$('ps').checked=p.short}shownFor=p;
 // several points can only be chosen while the box is ticked
 $('tfa').disabled=!$('tfp').checked;
},200);
showOutline();
$('tfp').addEventListener('change',()=>{if(!$('tfp').checked){picks.clear();showHandles()}});

// ---- Paths: double tap or hold a name to rename it; drag it to reorder or to move it into a group
const tl=$('tl');let held_=null,skipClick=false;
const membersOf=row=>{const s=strokes[+row.dataset.i];return row.classList.contains('folder')?strokes.filter(x=>x.group===s.group):[s]};
function rename(row){
 const items=membersOf(row),folder=row.classList.contains('folder'),name=row.querySelector('.name');if(!items[0]||!name)return;
 const old=folder?items[0].groupName||name.textContent.replace(/ \(\d+\)$/,''):items[0].name;
 const box_=el('input',{className:'rename',value:old,maxLength:32,ariaLabel:'New name'});name.replaceWith(box_);box_.focus();box_.select();
 let done=false;const end=ok=>{if(done)return;done=true;let v=box_.value.trim();if(ok&&v){if(folder)items.forEach(s=>s.groupName=v);else{while(strokes.some(s=>s!==items[0]&&s.name===v))v+=' 2';items[0].name=v}}renderTree()};
 box_.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')end(true);if(e.key==='Escape')end(false)};box_.onblur=()=>end(true);
}
function reorder(from,to,after){
 const moving=membersOf(from),target=membersOf(to);if(target.some(s=>moving.includes(s)))return;
 const folder=from.classList.contains('folder'),into=to.classList.contains('folder')&&after&&!folder,intoGroup=to.classList.contains('child')||into;
 const rest=strokes.filter(s=>!moving.includes(s)),edge=to.classList.contains('folder')&&!into?(after?target[target.length-1]:target[0]):(after&&!into?target[target.length-1]:target[0]);
 let at=rest.indexOf(edge)+(after&&!into?1:0);
 const mate=target[0],moved=folder?moving:moving.map(s=>({...s,group:intoGroup?mate.group:undefined,groupName:intoGroup?mate.groupName:undefined}));
 if(!folder&&to.classList.contains('folder')&&after&&!into)at=rest.indexOf(target[target.length-1])+1;
 // a group stays in one piece
 if(folder&&mate.group){const all=rest.filter(s=>s.group===mate.group);at=rest.indexOf(after?all[all.length-1]:all[0])+(after?1:0)}
 moved.forEach((s,i)=>{if(s!==moving[i]&&anchors.has(moving[i].p))anchors.set(s.p,anchors.get(moving[i].p))});
 rest.splice(at,0,...moved);sel=null;more=[];commit(rest);
}
const rowAt=e=>document.elementFromPoint(e.clientX,e.clientY)?.closest('#tl .node');
const clearDrop=()=>tl.querySelectorAll('.above,.below').forEach(r=>r.classList.remove('above','below'));
tl.addEventListener('pointerdown',e=>{
 const name=e.target.closest('.name');if(!name)return;const row=name.parentNode;
 held_={row,y:e.clientY,drag:false,wait:setTimeout(()=>{held_=null;skipClick=true;rename(row)},600)};
});
addEventListener('pointermove',e=>{
 if(!held_)return;if(!held_.drag&&Math.abs(e.clientY-held_.y)<9)return;clearTimeout(held_.wait);held_.drag=true;clearDrop();
 const r=rowAt(e);if(r&&r!==held_.row){const b=r.getBoundingClientRect();r.classList.add(e.clientY>b.y+b.height/2?'below':'above')}
});
['pointerup','pointercancel'].forEach(t=>addEventListener(t,e=>{
 if(!held_)return;clearTimeout(held_.wait);const h=held_;held_=null;if(!h.drag)return;skipClick=true;const r=rowAt(e),after=r&&r.classList.contains('below');clearDrop();if(t==='pointerup'&&r&&r!==h.row)reorder(h.row,r,after);
}));
tl.addEventListener('click',e=>{if(skipClick){skipClick=false;e.stopPropagation();e.preventDefault()}},true);
let lastTap={t:0,i:null};
tl.addEventListener('click',e=>{const name=e.target.closest('.name');if(!name)return;const i=name.parentNode.dataset.i,now=Date.now();
 if(now-lastTap.t<400&&lastTap.i===i){e.stopPropagation();lastTap={t:0,i:null};rename(name.parentNode);return}lastTap={t:now,i}},true);

// ---- panels: the one opened last sits on top; menus close each other; phones show one at a time
const FLOAT=['pv','lp','pm','tf','cam','im','ex','hist','hp'],MENUS=['im','ex','hist'],phone=matchMedia('(max-width:640px)');
let order=[],top_=20;
function restack(){FLOAT.forEach(id=>$(id).classList.toggle('covered',!$(id).classList.contains('inside')&&phone.matches&&order.length>0&&order[order.length-1]!==id))}
const watch_=new MutationObserver(list=>list.forEach(m=>{
 const e=m.target,id=e.id,open=!e.hidden&&!e.classList.contains('inside'),was=order.includes(id);
 if(open&&!was){order.push(id);e.style.zIndex=++top_;if(MENUS.includes(id))MENUS.forEach(o=>{if(o!==id)$(o).hidden=true});else MENUS.forEach(o=>$(o).hidden=true)}
 if(!open&&was)order=order.filter(x=>x!==id);
 restack();
}));
FLOAT.forEach(id=>{watch_.observe($(id),{attributes:true,attributeFilter:['hidden']});$(id).addEventListener('pointerdown',()=>{$(id).style.zIndex=++top_},true)});
phone.addEventListener('change',restack);

// ---- phones: start with the model clear, and keep the point tools to two short rows
if(phone.matches){
 $('sh').click();$('tl').hidden=true;$('th').textContent='Paths \u25be';
 [['tfp','Several'],['tfs2','Snap'],['tfs','Scalp']].forEach(([id,t])=>{const l=$(id).closest('label');[...l.childNodes].forEach(n=>{if(n.nodeType===3)n.remove()});l.append(' '+t)});
}

// ---- point brush modes shown as icons with one short word
[['path','M5 20a2 2 0 100-4 2 2 0 000 4zM12 8a2 2 0 100-4 2 2 0 000 4zM19 17a2 2 0 100-4 2 2 0 000 4zM6 16l5-8M13 8l5 5','Path'],
 ['flat','M12 12a2 2 0 112 2 4 4 0 11-4-4 6 6 0 016 6 8 8 0 11-8-12','Coil'],['cone','M12 3l8 17H4zM7 14h10M9 9h6','Cone'],['patch','M4 20l2-8 7-3 7 4-3 7zM9 9V4M13 9l2-6M17 11l4-4','Patch']]
.forEach(([m,d,t])=>{const b=document.querySelector('#pmm [data-m='+m+']');b.innerHTML='<svg viewBox="0 0 24 24"><path d="'+d+'"/></svg><span>'+t+'</span>';b.title={path:'Path',flat:'Flat coil',cone:'Cone',patch:'Hair patch'}[m];b.setAttribute('aria-label',b.title)});
