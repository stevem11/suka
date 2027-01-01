// Collapsing braid card, context greying, autosave with snapshots, and GIF capture.
const el=(tag,props,...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e};

// ---- braid card: the side panel folds into one small card a few seconds after you leave it
const side=$('side'),thumb=el('button',{id:'mthumb',title:'Open braid gallery'}),msz=el('input',{id:'msz',type:'range',min:$('sz').min,max:$('sz').max,ariaLabel:'Braid size'}),
 mdot=el('button',{id:'mdot',title:'Open colours'}),mini=el('div',{id:'mini'},thumb,el('div',{id:'mrow'},msz,mdot));
side.append(mini);
let foldWait=0,picking=false,hovering=false;
function drawMini(){
 const on=$('braids').querySelector('.on')||$('braids').firstElementChild,img=on.querySelector('img');
 const key=img?img.src:on.textContent;if(thumb.dataset.key!==key){thumb.dataset.key=key;thumb.replaceChildren(img?el('img',{src:img.src,alt:on.title||''}):el('span',{textContent:on.textContent}))}
 msz.max=$('sz').max;if(document.activeElement!==msz)msz.value=$('sz').value;mdot.style.background=color;
}
let classic=false;
function morph(toMini){
 if(side.classList.contains('mini')===toMini)return;
 const from=side.offsetHeight,wide=side.offsetWidth;side.classList.toggle('mini',toMini);if(toMini)drawMini();placeGrip();
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const ease={duration:320,easing:'cubic-bezier(.22,.8,.24,1)'};
 side.animate([{height:from+'px',width:wide+'px',overflow:'hidden'},{height:side.offsetHeight+'px',width:side.offsetWidth+'px',overflow:'hidden'}],ease);
 [...side.children].forEach(c=>{if(c.offsetParent)c.animate([{opacity:0,transform:'translateY(-6px) scale(.97)'},{opacity:1,transform:'none'}],ease)});
}
function fold(){if(classic||hovering||picking||!$('sim').hidden||document.activeElement?.className==='typed')return later_();morph(true)}
function later_(){clearTimeout(foldWait);foldWait=setTimeout(fold,3500)}
function unfold(){morph(false);later_()}
side.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hovering=true;unfold()}});
side.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){hovering=false;later_()}});
['pointerdown','input'].forEach(t=>side.addEventListener(t,later_));
thumb.onclick=mdot.onclick=unfold;
msz.oninput=()=>{$('sz').value=msz.value;later_()};msz.onchange=()=>$('sz').dispatchEvent(new Event('change'));
document.addEventListener('pointerdown',e=>{picking=e.target.id==='addc'},true);
later_();

// ---- grey out whatever does nothing right now
function enable(id,on){const i=$(id);if(!i||i.disabled===!on)return;i.disabled=!on;const box=i.closest('.pill')||i;box.classList.toggle('off',!on);box.querySelectorAll('button').forEach(b=>b.disabled=!on)}
function context(){
 const baby_=sel?!!sel.baby:baby,root=sel?!!sel.box:box,erasing=tool==='erase',hanging=strokes.some(s=>s.hang&&!s.baby);
 enable('sz',!erasing);enable('msz',!erasing);enable('hg',!erasing&&!baby_);enable('tp',!erasing&&!baby_);
 $('boxc').hidden=false;$('bx').hidden=false;['rs','rd'].forEach(i=>enable(i,!erasing&&root));['dn','cl','di','wv','sn','bo'].forEach(i=>enable(i,!erasing&&baby_));
 ['sw','ss','sd','sv','sq','sc','play','shake','rest'].forEach(i=>enable(i,hanging));enable('sa',hanging&&+$('sv').value>0);
 ['li','lc','px','py','pz'].forEach(i=>enable(i,$('lo').checked));
 $('cols').classList.toggle('off',erasing);
 // root and baby-hair controls only take room while they apply
 $('boxc').classList.toggle('dim',!root);$('bx').classList.toggle('dim',!baby_);
 if(side.classList.contains('mini'))drawMini();
}
setInterval(context,250);

// ---- drag dots: bottom right corner of the visible card (the Paths list keeps them in its title strip)
const grip=side.querySelector('.drag');
function placeGrip(){const host=side.classList.contains('mini')?mini:$('sim').hidden?$('braids'):$('sim');if(grip.parentNode!==host)host.append(grip)}
['pv','lp','pm','tf','cam'].forEach(i=>{const g=$(i).querySelector(':scope>.drag');if(g)$(i).append(g)});
placeGrip();$('simb').addEventListener('click',placeGrip);

// ---- sliders: type a value, or push past the end of the track
const MORE={sz:600,hg:300,rs:600,dn:900,ct:30,cw:600,ch:900,clf:150,sw:250,sv:300,sq:600,li:500,px:250,py:250,pz:250};
const native=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
ranges.forEach((r,i)=>{
 const limit=MORE[r.id],max=+r.max||100,min=+r.min||0,out=outs[i],plus=r.parentNode.querySelectorAll('button')[1];
 const widen=v=>{if(!limit)return;r.max=Math.max(max,Math.min(limit,v));if(min<0)r.min=Math.min(min,Math.max(-limit,v))};
 // a selected braid can carry a value beyond the usual range
 Object.defineProperty(r,'value',{get(){return native.get.call(this)},set(v){widen(+v);native.set.call(this,v)}});
 plus.addEventListener('click',()=>{if(limit&&+r.value>=+r.max)widen(+r.value+25)},true);
 r.parentNode.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>r.dispatchEvent(new Event('input'))));
 out.title=limit?'Tap to type a value, up to '+limit+(r.id==='sq'?' (100 = 1×)':''):'Tap to type a value';
 out.onclick=()=>{
  if(r.disabled)return;
  const t=el('input',{type:'number',className:'typed',value:r.value,ariaLabel:r.getAttribute('aria-label')});r.parentNode.append(t);t.focus();t.select();
  let done=false;const close=apply=>{if(done)return;done=true;const v=parseFloat(t.value);t.remove();if(!apply||!isFinite(v))return;r.value=v;['input','change'].forEach(e=>r.dispatchEvent(new Event(e)))};
  t.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')close(true);if(e.key==='Escape')close(false)};t.onblur=()=>close(true);
 };
});

// ---- theme switch, kept under Lighting
const skinLink=document.querySelector('link[href="css/theme.css"]'),classicBox=el('input',{type:'checkbox',id:'classic'});
$('lph').after(el('label',{id:'classicl'},classicBox,' Classic theme'));
function setTheme(on){classic=on;classicBox.checked=on;skinLink.disabled=on;document.body.classList.toggle('classic',on);if(on)morph(false)}
classicBox.onchange=()=>{setTheme(classicBox.checked);try{localStorage.setItem('braid-classic',classicBox.checked?'1':'')}catch{}};
try{setTheme(!!localStorage.getItem('braid-classic'))}catch{}

// ---- autosave and snapshots, kept in this browser
const db=new Promise((ok,no)=>{const r=indexedDB.open('braid-studio-history',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=no});
const kv=async(mode,fn)=>{const d=await db;return new Promise((ok,no)=>{const t=d.transaction('kv',mode),q=fn(t.objectStore('kv'));t.oncomplete=()=>ok(q.result);t.onerror=no})};
const read=k=>kv('readonly',s=>s.get(k)),write=(k,v)=>kv('readwrite',s=>s.put(v,k));
const state=()=>strokes.map(s=>[s.name,s.hidden,s.locked].join()).join('|');
let lastList=strokes,lastState=state();
async function autosave(){
 if(strokes===lastList&&state()===lastState)return;
 try{await write('auto',projectText());lastList=strokes;lastState=state()}catch{$('msg').textContent='Autosave failed. Use Save to keep a file.'}
}
const panel_=el('div',{id:'hist',hidden:true}),list_=el('div',{id:'hlist'}),snap_=el('button',{textContent:'Save snapshot'});
panel_.append(el('b',{textContent:'History'}),snap_,list_,el('p',{textContent:'Kept in this browser only. Imported heads are not stored.'}));document.body.append(panel_);
const hbtn=el('button',{title:'History',ariaLabel:'History',innerHTML:'<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 3-6M4 4v5h5M12 8v5l3 2"/></svg>'});$('top').append(hbtn);
async function showHistory(){
 const snaps=await read('snaps')||[];
 list_.replaceChildren(...snaps.map((s,i)=>el('div',{className:'snap'},el('span',{textContent:new Date(s.at).toLocaleString([], {day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+' · '+s.count}),
  el('button',{textContent:'Restore',onclick:()=>{openProject(s.text);panel_.hidden=true;hbtn.classList.remove('on')}}),
  el('button',{textContent:'✕',ariaLabel:'Delete snapshot',onclick:async()=>{snaps.splice(i,1);await write('snaps',snaps);showHistory()}}))));
}
hbtn.onclick=()=>{panel_.hidden=!panel_.hidden;hbtn.classList.toggle('on',!panel_.hidden);if(!panel_.hidden)showHistory()};
snap_.onclick=async()=>{const snaps=await read('snaps')||[];snaps.unshift({at:Date.now(),count:strokes.length+' paths',text:projectText()});await write('snaps',snaps.slice(0,30));showHistory();$('msg').textContent='Snapshot saved.'};
read('auto').then(t=>{if(t&&!strokes.length&&JSON.parse(t).strokes.length){openProject(t);$('msg').textContent='Restored your last session.'}}).catch(()=>{}).finally(()=>{setInterval(autosave,2500);addEventListener('pagehide',autosave)});

// ---- GIF capture of the studio preview
let recording=false;
const livePreview=pvFrame;pvFrame=function(){if(!recording)livePreview()};
const turnBtn=el('button',{textContent:'Turntable GIF'}),recBtn=el('button',{textContent:'Record 4 s GIF'}),gifRow=el('div',{id:'gifrow'},turnBtn,recBtn);
$('pvs').after(gifRow);
async function gif(turn){
 if(recording)return;recording=true;turnBtn.disabled=recBtn.disabled=true;const start=th;
 try{
  const{GIFEncoder,quantize,applyPalette}=await import(CONFIG.gifenc),out=GIFEncoder(),c=el('canvas',{width:360,height:450}),x=c.getContext('2d',{willReadFrequently:true});
  for(let i=0;i<36;i++){
   if(turn)th=start+i/36*Math.PI*2;shoot(360,450);x.drawImage($('pvc'),0,0,360,450);
   const{data}=x.getImageData(0,0,360,450),palette=quantize(data,256);out.writeFrame(applyPalette(data,palette),360,450,{palette,delay:110});
   $('msg').textContent='Recording '+(i+1)+' of 36';await new Promise(r=>setTimeout(r,turn?20:110));
  }
  out.finish();$('msg').textContent='GIF ready.';give(turn?'braid-turntable.gif':'braid-capture.gif',out.bytes(),false);
 }catch(e){$('msg').textContent='GIF capture failed: '+String(e.message||e).slice(0,80)}
 th=start;recording=false;turnBtn.disabled=recBtn.disabled=false;sig='';
}
turnBtn.onclick=()=>gif(true);recBtn.onclick=()=>gif(false);

// ---- view gizmo: every axis end snaps to its own view
const SIDES=[['F','Front',[0,0,1],0,1.5708,'#56c'],['B','Back',[0,0,-1],Math.PI,1.5708,'#56c'],['L','Left',[1,0,0],1.5708,1.5708,'#5b4'],['R','Right',[-1,0,0],-1.5708,1.5708,'#5b4'],['T','Top',[0,1,0],0,.02,'#e44'],['U','Underside',[0,-1,0],0,3.12,'#e44']];
const viewGiz=$('giz'),gsvg=viewGiz.querySelector('svg'),NS='http://www.w3.org/2000/svg';
['gx','gy','gz'].forEach(i=>$(i).style.display='none');
const axisEnds=SIDES.map(v=>{const g=document.createElementNS(NS,'g');g.innerHTML='<line x1="0" y1="0" stroke="'+v[5]+'" stroke-width="2.5"/><circle r="9.5" fill="'+v[5]+'"/><text text-anchor="middle" dy="3.5" font-size="10" font-weight="700" fill="#fff" stroke="none">'+v[0]+'</text><title>'+v[1]+' view</title>';g.style.cursor='pointer';gsvg.append(g);return g});
let seen_='';
function drawGizmo(){
 const q=cam.quaternion.clone().invert(),key=q.toArray().map(n=>n.toFixed(3)).join();
 if(key!==seen_){seen_=key;SIDES.map((v,i)=>({i,a:new V(...v[2]).applyQuaternion(q)})).sort((a,b)=>a.a.z-b.a.z).forEach(({i,a})=>{const g=axisEnds[i],x=a.x*37,y=-a.y*37;g.children[0].setAttribute('x2',x);g.children[0].setAttribute('y2',y);[g.children[1],g.children[2]].forEach(e=>{e.setAttribute(e.tagName==='circle'?'cx':'x',x);e.setAttribute(e.tagName==='circle'?'cy':'y',y)});g.style.opacity=a.z<-.2?.45:1;gsvg.append(g)})}
 requestAnimationFrame(drawGizmo);
}
drawGizmo();
viewGiz.title='Tap a letter for that view, or the middle to reset';
viewGiz.onclick=e=>{
 const r=gsvg.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*100-50,y=(e.clientY-r.top)/r.height*100-50,q=cam.quaternion.clone().invert();
 let best=null,bd=14,near=-2;SIDES.forEach(v=>{const a=new V(...v[2]).applyQuaternion(q),d=Math.hypot(a.x*37-x,-a.y*37-y);if(d<14&&a.z>near){near=a.z;best=v}});
 shift.set(0,0,0);if(best){th=best[3];ph=best[4];$('msg').textContent=best[1]+' view'}else{th=-1.35;ph=1.5;dist=5.6}
};
