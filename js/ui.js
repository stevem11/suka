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
 if(document.activeElement!==msz)msz.value=$('sz').value;mdot.style.background=color;
}
function fold(){if(hovering||picking||!$('sim').hidden)return later_();drawMini();side.classList.add('mini')}
function later_(){clearTimeout(foldWait);foldWait=setTimeout(fold,3500)}
function unfold(){side.classList.remove('mini');later_()}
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
