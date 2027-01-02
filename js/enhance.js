// AI enhance: sends the studio preview to our Netlify function and shows before and after.
const aiBtn=el('button',{id:'aigo',textContent:'AI enhance'});$('gifrow').after(aiBtn);
const note=el('input',{id:'ainote',type:'text',maxLength:300,placeholder:'Optional, e.g. warm evening light'}),
 pass=el('input',{id:'aipass',type:'password',placeholder:'Passcode',autocomplete:'off'}),
 run=el('button',{textContent:'Enhance'}),flip=el('button',{textContent:'Show original',hidden:true}),keep=el('button',{textContent:'Save AI image',hidden:true}),shut=el('button',{textContent:'Close'}),
 pic=el('img',{alt:'Preview'}),status_=el('p',{role:'status'});
const dialog=el('div',{id:'ai',hidden:true},el('div',{className:'box'},el('b',{textContent:'AI enhance'}),pic,status_,note,pass,el('div',{className:'btns'},run,flip,keep,shut),
 el('p',{textContent:'Sends this picture to Google Gemini. Each image is billed to your key. AI may change braids or face, so compare before sharing.'})));
document.body.append(dialog);
try{pass.value=localStorage.getItem('braid-ai-pass')||''}catch{}
let aiBefore='',aiAfter='',blob=null;
aiBtn.onclick=()=>{
 shoot(1024,1280);aiBefore=$('pvc').toDataURL('image/jpeg',.92);sig='';
 aiAfter='';blob=null;pic.src=aiBefore;status_.textContent='';flip.hidden=keep.hidden=true;dialog.hidden=false;
};
run.onclick=async()=>{
 if(!pass.value){status_.textContent='Enter your passcode.';return}
 run.disabled=true;status_.textContent='Enhancing\u2026 this can take up to a minute.';
 try{
  const res=await fetch('api/enhance',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({image:aiBefore.split(',')[1],note:note.value,passcode:pass.value})});
  const data=await res.json().catch(()=>({error:res.status===404?'The function is not deployed. Upload the netlify folder.':'Server error '+res.status}));
  if(!res.ok||!data.image)throw new Error(data.error||'No picture returned.');
  try{localStorage.setItem('braid-ai-pass',pass.value)}catch{}
  aiAfter='data:'+data.type+';base64,'+data.image;blob=await(await fetch(aiAfter)).blob();pic.src=aiAfter;flip.textContent='Show original';flip.hidden=keep.hidden=false;status_.textContent='Done. Check the braids against the original.';
 }catch(e){status_.textContent=e.message}
 run.disabled=false;
};
flip.onclick=()=>{const showing=pic.src===aiAfter;pic.src=showing?aiBefore:aiAfter;flip.textContent=showing?'Show AI image':'Show original'};
keep.onclick=()=>give(blob.type==='image/jpeg'?'braid-ai.jpg':'braid-ai.png',blob);
shut.onclick=()=>{dialog.hidden=true};
