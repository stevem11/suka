// Two built-in heads, chosen at launch or from the + button. Braids belong to one head, so changing head starts afresh.
const MODELS={classic:{name:'Studio head',thumb:'models/classic.jpg'},textured:{name:'Textured head',thumb:'models/female.jpg',file:'models/female.glb'}};
const plainSetHead=setHead;
setHead=function(o){skin.map=skin.normalMap=null;skin.needsUpdate=true;plainSetHead(o)};
function tint(hex){$('sk').value=hex;skin.color.set(hex);skin.emissive.set(hex)}
async function useModel(id){
 if(!MODELS[id])id='classic';
 const m=MODELS[id];let scene_=null,map=null,normalMap=null;
 $('msg').textContent='Loading '+m.name.toLowerCase()+'\u2026';
 if(m.file){
  try{const res=await fetch(m.file);if(!res.ok)throw 0;const data=await res.arrayBuffer();scene_=await loadModel({name:'head.glb',arrayBuffer:async()=>data})}
  catch{$('msg').textContent='That head could not be loaded. Check the models folder was uploaded.';return false}
  scene_.traverse(o=>{if(o.isMesh&&o.material){map=o.material.map||map;normalMap=o.material.normalMap||normalMap}});
 }
 stopSim();
 if(midline){scene.remove(midline);midline=null;symmetry=false;$('sym').classList.remove('on')}
 const textured=!!skin.map;
 if(scene_){setHead(scene_);if(map){map.encoding=THREE.LinearEncoding;map.anisotropy=4}skin.map=map;skin.normalMap=normalMap;tint('#ffffff')}
 else{defaultHead();if(textured)tint('#aaa6a2')}
 skin.needsUpdate=true;modelId=id;sel=null;more=[];strokes=[];past=[];future=[];redraw();sig='';$('msg').textContent=m.name+' ready.';return true;
}
const plainOpen=openProject;
openProject=function(text){const id=JSON.parse(text).head||'classic';if(id===modelId)return plainOpen(text);useModel(id).then(ok=>{if(ok)plainOpen(text)})};

const chooser=el('div',{id:'models',hidden:true},el('div',{className:'box'},el('b',{textContent:'Choose a head'}),el('div',{className:'cards'},
 ...Object.entries(MODELS).map(([id,m])=>el('button',{onclick:async()=>{if(strokes.length)await snap_.onclick();if(await useModel(id))chooser.hidden=true}},el('img',{src:m.thumb,alt:''}),el('span',{textContent:m.name})))),
 el('p',{id:'mnote'}),el('button',{id:'mclose',textContent:'Cancel',onclick:()=>{chooser.hidden=true}})));
document.body.append(chooser);
function choose_(){$('mnote').textContent=strokes.length?'Starts a new project. Your current one is saved to History first.':'';chooser.hidden=false}
$('new').onclick=choose_;
read('auto').then(t=>{if(!t||!JSON.parse(t).strokes.length)choose_()}).catch(choose_);
