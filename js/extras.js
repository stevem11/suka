// Hair patches, Paths renaming and ordering, panel stacking and the compact phone layout.

// ---- hair patch: a polygon on the scalp filled with short loose hair
let outline=[];const marks=new THREE.Group();scene.add(marks);
const PATCH={pa:'dens',pl:'hlen',pf:'lean',pr:'turn',pe:'edge'};
const patchValues=()=>({dens:+$('pa').value,hlen:+$('pl').value,lean:+$('pf').value,turn:+$('pr').value,edge:+$('pe').value,short:$('ps').checked});
function patchGroup(s){
 const g=new THREE.Group(),centre=s.p.reduce((a,v)=>a.add(v),new V()).divideScalar(s.p.length),up=s.n.reduce((a,v)=>a.add(v),new V()).normalize();
 const u=new V(0,1,0).addScaledVector(up,-up.y);if(u.lengthSq()<.01)u.set(0,0,-1).addScaledVector(up,up.z);u.normalize();const w=new V().crossVectors(up,u);
 const flat=s.p.map(v=>{const d=v.clone().sub(centre);return new THREE.Vector2(d.dot(w),d.dot(u))});
 const tris=THREE.ShapeUtils.triangulateShape(flat,[]),areas=tris.map(([a,b,c])=>Math.abs((flat[b].x-flat[a].x)*(flat[c].y-flat[a].y)-(flat[c].x-flat[a].x)*(flat[b].y-flat[a].y))/2),total=areas.reduce((a,b)=>a+b,0);
 const count=Math.min(6000,Math.max(20,Math.round(total*s.dens*120))),pos=[],tg=[],lean=s.lean*Math.PI/180,turn=s.turn*Math.PI/180;
 const edgeDistance=p=>{let m=9;flat.forEach((a,i)=>{const b=flat[(i+1)%flat.length],ab=b.clone().sub(a),k=Math.max(0,Math.min(1,p.clone().sub(a).dot(ab)/(ab.lengthSq()||1)));m=Math.min(m,p.distanceTo(a.clone().addScaledVector(ab,k)))});return m};
 for(let h=0;h<count&&total>0;h++){
  let pick=rnd(h+.1)*total,t=0;while(t<tris.length-1&&pick>areas[t])pick-=areas[t++];
  let x=rnd(h+.3),y=rnd(h+.7);if(x+y>1){x=1-x;y=1-y}
  const[a,b,c]=tris[t],mix=list=>list[a].clone().multiplyScalar(1-x-y).addScaledVector(list[b],x).addScaledVector(list[c],y);
  const p=stick(mix(s.p),.002),nm=outward(p),along=u.clone().multiplyScalar(-Math.cos(turn)).addScaledVector(w,Math.sin(turn));along.addScaledVector(nm,-along.dot(nm)).normalize();
  const e=Math.min(1,edgeDistance(mix(flat))/.12),taper=1-(s.edge/100)*(1-e*e*(3-2*e))*.85;
  const low=s.short?Math.max(0,Math.min(1,(.15-p.y)/.35))*Math.max(0,Math.min(1,(.25-p.z)/.35)):0;
  const L=.12*(s.hlen/100)*taper*(1-.65*low)*(.7+rnd(h+2)*.6),dir=nm.clone().multiplyScalar(Math.cos(lean)).addScaledVector(along,Math.sin(lean)).add(new V(rnd(h+4)-.5,rnd(h+5)-.5,rnd(h+6)-.5).multiplyScalar(.35)).normalize();
  let q=p.clone();
  for(let k=0;k<3;k++){const next=q.clone().addScaledVector(dir,L/3),side=new V().crossVectors(dir,nm).normalize().multiplyScalar(.0021),w0=side.clone().multiplyScalar(1-k/3.2),w1=side.multiplyScalar(1-(k+1)/3.2);
   [q.clone().add(w0),q.clone().sub(w0),next.clone().add(w1),q.clone().sub(w0),next.clone().sub(w1),next.clone().add(w1)].forEach(v=>{pos.push(v.x,v.y,v.z);tg.push(dir.x,dir.y,dir.z)});q=next;dir.y-=.12;dir.normalize()}
 }
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('tg',new THREE.Float32BufferAttribute(tg,3));geo.computeVertexNormals();
 const mat=hairMat(s.color);mat.side=THREE.DoubleSide;const m=new THREE.Mesh(geo,mat);m.userData.s=s;g.add(m);return g;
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
 const p=sel&&sel.patch?sel:null;$('hp').hidden=!(tool==='patch'||p);
 if(tool!=='patch'&&outline.length){outline=[];showOutline()}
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
function restack(){FLOAT.forEach(id=>$(id).classList.toggle('covered',phone.matches&&order.length>0&&order[order.length-1]!==id))}
const watch_=new MutationObserver(list=>list.forEach(m=>{
 const e=m.target,id=e.id,open=!e.hidden,was=order.includes(id);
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
