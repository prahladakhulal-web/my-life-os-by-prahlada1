import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut,sendPasswordResetEmail } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { getFirestore,collection,doc,onSnapshot,runTransaction,serverTimestamp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

const firebaseConfig={apiKey:"AIzaSyDhGuz0ka9cX__e4xS-guwIkx24LMblYvE",authDomain:"my-life-os-byprahlada.firebaseapp.com",projectId:"my-life-os-byprahlada",storageBucket:"my-life-os-byprahlada.firebasestorage.app",messagingSenderId:"207407257070",appId:"1:207407257070:web:3705b3e30f88e245be6aff",measurementId:"G-15PX8PVKPS"};
const owner='vX4UlLCR5EQ7W8t1ki97dNZWLLr2';
const app=initializeApp(firebaseConfig), auth=getAuth(app), db=getFirestore(app), records=collection(db,'users',owner,'v1records');
const $=id=>document.getElementById(id), repair=$('repairForm'), sale=$('saleForm');

const brandList=['Mi','Redmi','Xiaomi','OPPO','vivo','Samsung','iPhone','Apple','realme','Huawei','HONOR','Infinix','TECNO','itel','POCO','OnePlus','Nokia','Motorola','Google Pixel','ASUS','Sony','Lenovo','Nothing','ZTE'];
const modelInput=$('repairModel'), brandOptions=$('brandOptions');
function hideBrands(){brandOptions.hidden=true;brandOptions.replaceChildren();modelInput.setAttribute('aria-expanded','false');}
function pickBrand(brand){modelInput.value=brand+' ';hideBrands();modelInput.focus();}
function showBrands(){const raw=modelInput.value;const q=raw.trim().toLowerCase();hideBrands();if(!q||raw!==raw.trim())return;const found=brandList.filter(b=>b.toLowerCase().startsWith(q));if(!found.length)return;for(const brand of found){const b=document.createElement('button');b.type='button';b.textContent=brand;b.addEventListener('click',()=>pickBrand(brand));brandOptions.append(b);}brandOptions.hidden=false;modelInput.setAttribute('aria-expanded','true');}
modelInput.addEventListener('input',showBrands);
modelInput.addEventListener('keydown',e=>{if(e.key==='Escape'){hideBrands();}else if(e.key==='ArrowDown'&&!brandOptions.hidden){e.preventDefault();brandOptions.querySelector('button')?.focus();}});
brandOptions.addEventListener('keydown',e=>{const buttons=[...brandOptions.querySelectorAll('button')],i=buttons.indexOf(document.activeElement);if(e.key==='Escape'){hideBrands();modelInput.focus();}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const n=i+(e.key==='ArrowDown'?1:-1);if(n<0)modelInput.focus();else buttons[Math.min(n,buttons.length-1)]?.focus();}});
$('brandWrap').addEventListener('focusout',e=>{if(e.relatedTarget&&!$('brandWrap').contains(e.relatedTarget))hideBrands();});
document.addEventListener('pointerdown',e=>{if(!$('brandWrap').contains(e.target))hideBrands();});

let list=[],unsub=null,synced=false,busy=false,editing=null,activeKind=null,session=0;
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const fmt=n=>Number(n||0).toLocaleString('en-US');
function status(s,cls=''){ $('status').textContent=s;$('status').className=cls; }
function setSync(ok){synced=ok;for(const b of document.querySelectorAll('#editor button[type=submit],#newRepair,#newSale'))b.disabled=!ok||busy;}
function recordList(){return list.filter(r=>r.kind==='repair'||r.kind==='sale');}
function activeRecordList(){return recordList().filter(r=>!r.deletedAt);}
function activeRepairList(){return activeRecordList().filter(r=>r.kind==='repair'&&!r.voided);}
function permanentDeleteEntries(){return historyEntries().filter(e=>e.action==='permanently_deleted');}
function trashedRecordList(){return recordList().filter(r=>!!r.deletedAt);}
function showHome(){hideBrands();editing=null;activeKind=null;$('home').hidden=false;$('editor').hidden=true;$('historyPage').hidden=true;$('recyclePage').hidden=true;$('receivedPage').hidden=true;$('deletedPage').hidden=true;$('formError').textContent='';render();}
function openForm(kind,r=null){if(!synced||busy)return;activeKind=kind;editing=r;const f=kind==='repair'?repair:sale;f.reset();f.elements.date.value=today();if(kind==='sale'){f.elements.qty.value=1;f.elements.price.value=0;}else if(!r){f.elements.phone.value='09';}hideBrands();if(r)for(const el of f.elements)if(el.name&&r[el.name]!==undefined)el.value=r[el.name];$('formTitle').textContent=(kind==='repair'?'ဖုန်းလက်ခံ':'အရောင်း')+(r?' ပြင်မယ်':' မှတ်မယ်');$('formError').textContent='';$('notice').textContent='';$('home').hidden=true;$('historyPage').hidden=true;$('recyclePage').hidden=true;$('receivedPage').hidden=true;$('deletedPage').hidden=true;$('editor').hidden=false;repair.hidden=kind!=='repair';sale.hidden=kind!=='sale';updateTotal();}
function updateTotal(){$('saleTotal').textContent='စုစုပေါင်း: '+fmt(Number(sale.elements.qty.value||0)*Number(sale.elements.price.value||0))+' Ks';}
function matches(r,q){return [r.id,r.kind==='repair'?'ဖုန်းလက်ခံ repair':'အရောင်း sale',r.date,r.name,r.phone,r.model,r.issue,r.item,r.note].filter(Boolean).join(' ').normalize('NFC').toLowerCase().includes(q);}
function render(){$('recycleCount').textContent=String(trashedRecordList().length);$('receivedCount').textContent=String(activeRepairList().length);$('deletedCount').textContent=String(permanentDeleteEntries().length);const q=$('search').value.trim().normalize('NFC').toLowerCase();$('results').hidden=!q;$('records').replaceChildren();if(!q)return;const found=activeRecordList().filter(r=>matches(r,q)).sort((a,b)=>String(b.date).localeCompare(String(a.date))||(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0));$('count').textContent=found.length+' records';if(!found.length){$('records').textContent='မှတ်တမ်း မတွေ့ပါ။';return;}for(const r of found){const box=document.createElement('article');box.className='record';const title=document.createElement('strong');title.textContent=(r.kind==='repair'?'ဖုန်း • '+r.model:'အရောင်း • '+r.item)+(r.voided?' (ပယ်ဖျက်ပြီး)':'');box.append(title);const detail=document.createElement('p');detail.textContent=r.date+'\n'+(r.kind==='repair'?[r.name,r.phone,r.issue,r.note].filter(Boolean).join('\n'):`${fmt(r.qty)} ခု × ${fmt(r.price)} Ks = ${fmt(r.qty*r.price)} Ks${r.note?'\n'+r.note:''}`);box.append(detail);const line=document.createElement('div');line.className='line';if(!r.voided){const edit=document.createElement('button');edit.textContent='ပြင်မယ်';edit.disabled=!synced||busy;edit.onclick=()=>openForm(r.kind,r);const cancel=document.createElement('button');cancel.textContent='ပယ်ဖျက်မယ်';cancel.className='danger';cancel.disabled=!synced||busy;cancel.onclick=()=>voidRecord(r);line.append(edit,cancel);}else{line.append(undoCancelButton(r));}const trash=document.createElement('button');trash.textContent='ဖျက်ပုံးထဲထည့်';trash.className='danger';trash.disabled=!synced||busy;trash.onclick=()=>moveToTrash(r);line.append(trash);box.append(line);}}
function setBusy(v){busy=v;setSync(synced);$('back').disabled=v;$('logout').disabled=v;render();if(!$('historyPage').hidden)renderHistory();if(!$('recyclePage').hidden)renderRecycleBin();if(!$('receivedPage').hidden)renderReceived();if(!$('deletedPage').hidden)renderDeleted();}
function readForm(f,kind){const raw=Object.fromEntries(new FormData(f));const r={kind,date:raw.date,note:raw.note.trim()};if(!/^\d{4}-\d{2}-\d{2}$/.test(r.date))throw Error('ရက်စွဲ စစ်ဆေးပါ။');if(kind==='repair'){Object.assign(r,{name:raw.name.trim(),phone:(!editing&&raw.phone.trim()==='09')?'':raw.phone.trim(),model:raw.model.trim(),issue:raw.issue.trim()});if(!r.name||!r.model||!r.issue)throw Error('လိုအပ်သော အချက်အလက်များ ဖြည့်ပါ။');}else{Object.assign(r,{item:raw.item.trim(),qty:Number(raw.qty),price:Number(raw.price)});if(!r.item||!Number.isSafeInteger(r.qty)||r.qty<1||r.qty>1000000||!Number.isSafeInteger(r.price)||r.price<0||r.price>1000000000)throw Error('ပစ္စည်း၊ အရေအတွက်နှင့် ဈေးနှုန်း စစ်ဆေးပါ။');}return r;}
function snapshotOf(r){return {kind:r.kind||'',date:r.date||'',note:r.note||'',name:r.name||'',phone:r.phone||'',model:r.model||'',issue:r.issue||'',item:r.item||'',qty:Number(r.qty||0),price:Number(r.price||0)};}
function makeActivity(action,targetId,targetKind,date,snapshot,extra={}){return {kind:'activity',action,targetId,targetKind,date:date||today(),eventDate:today(),eventAt:serverTimestamp(),actorUid:auth.currentUser?.uid||'',snapshot,...extra};}
async function save(e,kind){e.preventDefault();if(!synced||busy||activeKind!==kind)return;let r;try{r=readForm(e.currentTarget,kind);}catch(err){$('formError').textContent=err.message;return;}const old=editing,ref=old?doc(records,old.id):doc(records),activityRef=doc(records),legacyCreatedRef=doc(records);const token=session;setBusy(true);$('formError').textContent='';try{await runTransaction(db,async tx=>{if(old){const snap=await tx.get(ref);if(!snap.exists()||snap.data().voided||snap.data().deletedAt||snap.data().revision!==old.revision)throw Error('မှတ်တမ်း ပြောင်းလဲသွားပါသည် သို့မဟုတ် ဖျက်ပုံးထဲ ရောက်နေပါသည်။ နောက်သို့ပြန်ပြီး ပြန်ဖွင့်ပါ။');const before=snap.data();if(!before.historyInitialized){tx.set(legacyCreatedRef,makeActivity(kind==='repair'?'received':'sold',old.id,kind,before.date,snapshotOf(before),{eventAt:before.createdAt||serverTimestamp(),eventDate:before.date||today(),legacyBackfill:true,summary:'V1.2 မှတ်တမ်းမှ မူလမှတ်တမ်းကို ပြန်လည်ထည့်သွင်းထားသည်'}));}const after={...before,...r};tx.update(ref,{...r,revision:old.revision+1,historyInitialized:true,updatedAt:serverTimestamp()});tx.set(activityRef,makeActivity('edited',old.id,kind,r.date,snapshotOf(after),{before:snapshotOf(before),after:snapshotOf(after),summary:kind==='repair'?'ဖုန်းလက်ခံမှတ်တမ်း ပြင်ဆင်ခဲ့သည်':'အရောင်းမှတ်တမ်း ပြင်ဆင်ခဲ့သည်'}));}else{const snapshot=snapshotOf(r);tx.set(ref,{...r,revision:1,voided:false,historyInitialized:true,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});tx.set(activityRef,makeActivity(kind==='repair'?'received':'sold',ref.id,kind,r.date,snapshot,{summary:kind==='repair'?'ဖုန်းလက်ခံမှု အသစ်':'အရောင်းမှတ်တမ်း အသစ်'}));}});if(token!==session)return;$('search').value=kind==='repair'?r.name:r.item;showHome();$('notice').textContent='✓ သိမ်းပြီးပါပြီ။';}catch(err){if(token===session)$('formError').textContent='သိမ်း၍မရပါ — '+err.message;}finally{if(token===session)setBusy(false);}}
async function voidRecord(r){if(!synced||busy||!confirm('ဒီမှတ်တမ်းကို ပယ်ဖျက်မှာ သေချာပါသလား။ All History ထဲမှာ မူရင်းမှတ်တမ်းနဲ့ ပယ်ဖျက်မှု မှတ်တမ်း နှစ်ခုစလုံး ကျန်ရှိပါမယ်။'))return;const token=session,ref=doc(records,r.id),activityRef=doc(records),legacyCreatedRef=doc(records);setBusy(true);try{await runTransaction(db,async tx=>{const snap=await tx.get(ref);if(!snap.exists()||snap.data().voided||snap.data().deletedAt||snap.data().revision!==r.revision)throw Error('မှတ်တမ်း ပြောင်းလဲပြီးဖြစ်ပါသည် သို့မဟုတ် ဖျက်ပုံးထဲ ရောက်နေပါသည်။ ပြန်ဖွင့်ပြီး စစ်ဆေးပါ။');const before=snap.data();if(!before.historyInitialized){tx.set(legacyCreatedRef,makeActivity(r.kind==='repair'?'received':'sold',r.id,r.kind,before.date,snapshotOf(before),{eventAt:before.createdAt||serverTimestamp(),eventDate:before.date||today(),legacyBackfill:true,summary:'V1.2 မူလမှတ်တမ်း'}));}tx.update(ref,{voided:true,historyInitialized:true,revision:r.revision+1,updatedAt:serverTimestamp()});tx.set(activityRef,makeActivity('cancelled',r.id,r.kind,before.date,snapshotOf(before),{summary:r.kind==='repair'?'ဖုန်းလက်ခံမှတ်တမ်း ပယ်ဖျက်ခဲ့သည်':'အရောင်းမှတ်တမ်း ပယ်ဖျက်ခဲ့သည်'}));});if(token===session)$('notice').textContent='✓ ပယ်ဖျက်ပြီးပါပြီ။ All History ထဲမှာ မှတ်တမ်းကျန်ရှိပါမယ်။';}catch(err){if(token===session)$('notice').textContent='ပယ်ဖျက်၍မရပါ — '+err.message;}finally{if(token===session)setBusy(false);}}

function legacyCancellation(r){
 const known=!r.historyInitialized&&!!r.updatedAt;
 return {kind:'activity',action:'cancelled',targetId:r.id,targetKind:r.kind,date:r.date||'',eventDate:known?localDate(r.updatedAt):'',eventAt:known?r.updatedAt:null,snapshot:snapshotOf(r),legacyBackfill:true,legacy:true,summary:known?'V1.2 ရှိပြီးသား ပယ်ဖျက်မှု':'အရင် Version တွင် ပယ်ဖျက်ထားသည်။ ပယ်ဖျက်ချိန် အတိအကျ မသိပါ။'};
}
function localDate(t){const d=new Date(timeMs(t));return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
function undoCancelButton(r){const b=document.createElement('button');b.type='button';b.textContent='↶ ပယ်ဖျက်မှု ပြန်ယူမယ်';b.disabled=!synced||busy;b.onclick=()=>undoCancel(r);return b;}
async function undoCancel(r){
 if(!synced||busy||!r?.voided||r.deletedAt||auth.currentUser?.uid!==owner)return;
 if(!confirm('ပယ်ဖျက်ထားသော မှတ်တမ်းကို ပြန်အသက်သွင်းမည်။ မူရင်းပယ်ဖျက်မှုနှင့် ပြန်ယူမှု History ထဲတွင် ကျန်ပါမည်။ ဆက်လုပ်မလား?'))return;
 const token=session,ref=doc(records,r.id),activityRef=doc(records),legacyCreatedRef=doc(records),legacyCancelledRef=doc(records);
 const hasCancel=list.some(e=>e.kind==='activity'&&e.targetId===r.id&&e.action==='cancelled');
 setBusy(true);
 try{
  await runTransaction(db,async tx=>{
   const snap=await tx.get(ref);
   if(!snap.exists())throw Error('မှတ်တမ်း မရှိတော့ပါ။');
   const before=snap.data();
   if(before.kind!==r.kind||!['repair','sale'].includes(before.kind)||!before.voided||before.deletedAt||before.revision!==r.revision)throw Error('မှတ်တမ်း ပြောင်းလဲပြီးဖြစ်ပါသည်။ ပြန်ဖွင့်ပြီး စစ်ဆေးပါ။');
   if(!before.historyInitialized)tx.set(legacyCreatedRef,makeActivity(before.kind==='repair'?'received':'sold',r.id,before.kind,before.date,snapshotOf(before),{eventAt:before.createdAt||null,eventDate:before.date||'',legacyBackfill:true,summary:'V1.2 မူလမှတ်တမ်း'}));
   if(!hasCancel){const legacy=legacyCancellation({...before,id:r.id});tx.set(legacyCancelledRef,{...legacy,actorUid:'',legacyBackfill:true});}
   tx.update(ref,{voided:false,historyInitialized:true,revision:(before.revision??0)+1,updatedAt:serverTimestamp()});
   tx.set(activityRef,makeActivity('undo_cancelled',r.id,before.kind,before.date,snapshotOf(before),{summary:'ပယ်ဖျက်ထားသော မှတ်တမ်းကို ပြန်အသက်သွင်းခဲ့သည်',beforeVoided:true,afterVoided:false}));
  });
  if(token===session)$('notice').textContent='✓ ပယ်ဖျက်မှု ပြန်ယူပြီးပါပြီ။ All History ထဲတွင် မှတ်တမ်းကျန်ပါမည်။';
 }catch(err){if(token===session)$('notice').textContent='ပယ်ဖျက်မှု ပြန်ယူ၍မရပါ — '+err.message;}
 finally{if(token===session)setBusy(false);}
}

async function moveToTrash(r){
 if(!synced||busy||!r||r.deletedAt)return;
 if(!confirm('ဒီမှတ်တမ်းကို Recycle Bin (ဖျက်ပုံး) ထဲ ရွှေ့မှာ သေချာပါသလား။ နောက်မှ Restore ပြန်လုပ်နိုင်ပါတယ်။'))return;
 const token=session,ref=doc(records,r.id),activityRef=doc(records),legacyCreatedRef=doc(records);
 setBusy(true);
 try{
  await runTransaction(db,async tx=>{
   const snap=await tx.get(ref);
   if(!snap.exists()||snap.data().deletedAt||snap.data().revision!==r.revision)throw Error('မှတ်တမ်း ပြောင်းလဲပြီးဖြစ်ပါသည်။ ပြန်ဖွင့်ပြီး စစ်ဆေးပါ။');
   const before=snap.data();
   if(!before.historyInitialized){tx.set(legacyCreatedRef,makeActivity(r.kind==='repair'?'received':'sold',r.id,r.kind,before.date,snapshotOf(before),{eventAt:before.createdAt||serverTimestamp(),eventDate:before.date||today(),legacyBackfill:true,summary:'V1.2 မူလမှတ်တမ်း'}));}
   tx.update(ref,{deletedAt:serverTimestamp(),deletedBy:auth.currentUser?.uid||'',deletedReason:'Owner moved to Recycle Bin',historyInitialized:true,revision:r.revision+1,updatedAt:serverTimestamp()});
   tx.set(activityRef,makeActivity('moved_to_trash',r.id,r.kind,before.date,snapshotOf(before),{summary:'မှတ်တမ်းကို Recycle Bin ထဲ ရွှေ့ခဲ့သည်'}));
  });
  if(token===session)$('notice').textContent='✓ Recycle Bin ထဲ ရွှေ့ပြီးပါပြီ။ လိုအပ်ပါက Restore ပြန်လုပ်နိုင်ပါတယ်။';
 }catch(err){if(token===session)$('notice').textContent='ဖျက်ပုံးထဲ ရွှေ့၍မရပါ — '+err.message;}
 finally{if(token===session)setBusy(false);}
}

function openRecycleBin(){
 $('home').hidden=true;$('editor').hidden=true;$('historyPage').hidden=true;$('receivedPage').hidden=true;$('deletedPage').hidden=true;$('recyclePage').hidden=false;
 $('recycleSearch').value='';renderRecycleBin();
}

function renderRecycleBin(){
 const host=$('recycleRecords');if(!host||$('recyclePage').hidden)return;
 host.replaceChildren();
 const q=$('recycleSearch').value.trim().normalize('NFC').toLowerCase();
 const found=trashedRecordList().filter(r=>!q||matches(r,q)||snapshotText(snapshotOf(r)).normalize('NFC').toLowerCase().includes(q)).sort((a,b)=>timeMs(b.deletedAt)-timeMs(a.deletedAt));
 $('recycleSummary').textContent=`ဖျက်ပုံးထဲတွင် ${found.length} ခု ရှိသည်`;
 if(!found.length){const empty=document.createElement('p');empty.className='history-empty';empty.textContent='ဖျက်ပုံးထဲတွင် မှတ်တမ်းမရှိပါ။';host.append(empty);return;}
 for(const r of found){
  const box=document.createElement('article');box.className='recycle-entry';
  const head=document.createElement('div');head.className='history-head';
  const title=document.createElement('strong');title.textContent=(r.kind==='repair'?'📱 ဖုန်းလက်ခံ · '+(r.model||'ဖုန်း'):'🛒 အရောင်း · '+(r.item||'ပစ္စည်း'));
  const badge=document.createElement('span');badge.className='history-badge';badge.textContent='ဖျက်ပုံးထဲ';head.append(title,badge);box.append(head);
  const detail=document.createElement('pre');detail.textContent=snapshotText(snapshotOf(r));detail.className='recycle-details';box.append(detail);
  const meta=document.createElement('div');meta.className='history-meta';meta.textContent='ဖျက်ပုံးထဲ ရွှေ့သည့်အချိန်: '+(timeLabel(r.deletedAt)||r.date||'');box.append(meta);
  const actions=document.createElement('div');actions.className='recycle-actions';
  const restore=document.createElement('button');restore.textContent='↶ Restore ပြန်ယူမယ်';if(r.voided){const hint=document.createElement('p');hint.className='history-meta';hint.textContent='ပယ်ဖျက်ထားသော မှတ်တမ်း — ဖျက်ပုံးမှ ပြန်ယူပြီးမှ ပယ်ဖျက်မှုကို သီးခြား ပြန်ယူနိုင်ပါသည်။';box.append(hint);}restore.disabled=!synced||busy;restore.onclick=()=>restoreRecord(r);
  const permanent=document.createElement('button');permanent.textContent='အပြီးတိုင်ဖျက်မယ်';permanent.className='danger';permanent.disabled=!synced||busy;permanent.onclick=()=>permanentlyDelete(r);
  actions.append(restore,permanent);box.append(actions);host.append(box);
 }
}

function openReceived(){
 $('home').hidden=true;$('editor').hidden=true;$('historyPage').hidden=true;$('recyclePage').hidden=true;$('deletedPage').hidden=true;$('receivedPage').hidden=false;
 $('receivedSearch').value='';renderReceived();
}
function renderReceived(){
 const host=$('receivedRecords');if(!host||$('receivedPage').hidden)return;
 host.replaceChildren();
 const q=$('receivedSearch').value.trim().normalize('NFC').toLowerCase();
 const found=activeRepairList().filter(r=>!q||matches(r,q)||snapshotText(snapshotOf(r)).normalize('NFC').toLowerCase().includes(q)).sort((a,b)=>String(b.date).localeCompare(String(a.date))||timeMs(b.createdAt)-timeMs(a.createdAt));
 $('receivedSummary').textContent=`လက်ရှိ လက်ခံထားသောဖုန်း ${found.length} လုံး`;
 if(!found.length){const empty=document.createElement('p');empty.className='history-empty';empty.textContent='လက်ခံထားသော ဖုန်းမှတ်တမ်း မရှိပါ။';host.append(empty);return;}
 for(const r of found){
  const box=document.createElement('article');box.className='view-entry';
  const head=document.createElement('div');head.className='history-head';
  const title=document.createElement('strong');title.textContent='📱 '+(r.model||'ဖုန်း');
  const badge=document.createElement('span');badge.className='history-badge';badge.textContent='လက်ခံထားဆဲ';head.append(title,badge);box.append(head);
  const detail=document.createElement('p');detail.textContent=[r.name?'Customer: '+r.name:'',r.phone?'Phone: '+r.phone:'','ရက်စွဲ: '+(r.date||'-'),r.issue?'Error: '+r.issue:'',r.note?'မှတ်ချက်: '+r.note:''].filter(Boolean).join('\n');box.append(detail);
  const actions=document.createElement('div');actions.className='view-actions';
  const edit=document.createElement('button');edit.textContent='ပြင်မယ်';edit.disabled=!synced||busy;edit.onclick=()=>openForm('repair',r);
  const cancel=document.createElement('button');cancel.textContent='ပယ်ဖျက်မယ်';cancel.className='danger';cancel.disabled=!synced||busy;cancel.onclick=()=>voidRecord(r);
  const trash=document.createElement('button');trash.textContent='ဖျက်ပုံးထဲထည့်';trash.className='danger';trash.disabled=!synced||busy;trash.onclick=()=>moveToTrash(r);
  actions.append(edit,cancel,trash);box.append(actions);host.append(box);
 }
}
function openDeleted(){
 $('home').hidden=true;$('editor').hidden=true;$('historyPage').hidden=true;$('recyclePage').hidden=true;$('receivedPage').hidden=true;$('deletedPage').hidden=false;
 $('deletedSearch').value='';renderDeleted();
}
function renderDeleted(){
 const host=$('deletedRecords');if(!host||$('deletedPage').hidden)return;
 host.replaceChildren();
 const q=$('deletedSearch').value.trim().normalize('NFC').toLowerCase();
 const found=permanentDeleteEntries().filter(e=>!q||[e.targetId,e.targetKind,e.date,e.eventDate,e.summary].join(' ').normalize('NFC').toLowerCase().includes(q)).sort((a,b)=>timeMs(b.eventAt)-timeMs(a.eventAt));
 $('deletedSummary').textContent=`အပြီးတိုင်ဖျက်ထားသော Audit Log ${found.length} ခု`;
 if(!found.length){const empty=document.createElement('p');empty.className='history-empty';empty.textContent='အပြီးတိုင်ဖျက်ထားသော မှတ်တမ်း မရှိပါ။';host.append(empty);return;}
 for(const e of found){
  const box=document.createElement('article');box.className='audit-entry';
  const head=document.createElement('div');head.className='history-head';
  const title=document.createElement('strong');title.textContent=e.targetKind==='repair'?'⛔ ဖုန်းလက်ခံမှတ်တမ်း အပြီးဖျက်ခဲ့သည်':'⛔ အရောင်းမှတ်တမ်း အပြီးဖျက်ခဲ့သည်';
  const badge=document.createElement('span');badge.className='history-badge';badge.textContent='ပြန်ယူမရပါ';head.append(title,badge);box.append(head);
  const id=document.createElement('div');id.className='audit-id';id.textContent='Record ID: '+(e.targetId||'-');box.append(id);
  const meta=document.createElement('div');meta.className='history-meta';meta.textContent='ဖျက်ခဲ့သည့်အချိန်: '+(e.eventDate||e.date||'ရက်စွဲမသိ')+(timeLabel(e.eventAt)?' · '+timeLabel(e.eventAt):'');box.append(meta);
  const summary=document.createElement('p');summary.className='history-meta';summary.textContent=e.summary||'မူရင်းအချက်အလက်ကို အပြီးဖယ်ရှားထားသည်။';box.append(summary);
  host.append(box);
 }
}

async function restoreRecord(r){
 if(!synced||busy||!r?.deletedAt)return;
 if(!confirm('ဒီမှတ်တမ်းကို Recycle Bin ထဲမှ ပြန်ယူမှာ သေချာပါသလား။'))return;
 const token=session,ref=doc(records,r.id),activityRef=doc(records);setBusy(true);
 try{
  await runTransaction(db,async tx=>{
   const snap=await tx.get(ref);
   if(!snap.exists()||!snap.data().deletedAt||snap.data().revision!==r.revision)throw Error('မှတ်တမ်း ပြောင်းလဲပြီးဖြစ်ပါသည်။ ပြန်ဖွင့်ပြီး စစ်ဆေးပါ။');
   const before=snap.data();
   tx.update(ref,{deletedAt:null,deletedBy:null,deletedReason:null,revision:r.revision+1,updatedAt:serverTimestamp()});
   tx.set(activityRef,makeActivity('restored',r.id,r.kind,before.date,snapshotOf(before),{summary:'Recycle Bin ထဲမှ မှတ်တမ်းကို Restore ပြန်လုပ်ခဲ့သည်'}));
  });
  if(token===session)$('notice').textContent='✓ Restore ပြန်လုပ်ပြီးပါပြီ။';
 }catch(err){if(token===session)$('notice').textContent='Restore မအောင်မြင်ပါ — '+err.message;}
 finally{if(token===session)setBusy(false);}
}

async function permanentlyDelete(r){
 if(!synced||busy||!r?.deletedAt)return;
 if(auth.currentUser?.uid!==owner){$('notice').textContent='Owner အကောင့်သာ အပြီးဖျက်နိုင်ပါသည်။';return;}
 if(!confirm('သတိပြုပါ။ ဒီမှတ်တမ်းကို အပြီးတိုင်ဖျက်ပါမည်။ မူရင်းအချက်အလက်ကို Restore ပြန်မလုပ်နိုင်တော့ပါ။ ဆက်လုပ်မလား?'))return;
 const typed=prompt('အပြီးဖျက်ရန် DELETE ဟု အတိအကျ ရိုက်ထည့်ပါ။');
 if(typed!=='DELETE'){$('notice').textContent='အပြီးဖျက်ခြင်းကို ပယ်ဖျက်လိုက်ပါပြီ။';return;}
 const token=session,ref=doc(records,r.id),auditRef=doc(records);
 const related=list.filter(x=>x.kind==='activity'&&x.targetId===r.id).map(x=>doc(records,x.id));
 if(related.length>450){$('notice').textContent='ဒီမှတ်တမ်းမှာ History အလွန်များနေသောကြောင့် တစ်ကြိမ်တည်း အပြီးမဖျက်နိုင်ပါ။ Support လိုအပ်ပါသည်။';return;}
 setBusy(true);
 try{
  await runTransaction(db,async tx=>{
   const snap=await tx.get(ref);
   if(!snap.exists()||!snap.data().deletedAt||snap.data().revision!==r.revision)throw Error('မှတ်တမ်း ပြောင်းလဲပြီးဖြစ်ပါသည်။ Recycle Bin ကို Refresh လုပ်ပါ။');
   const before=snap.data();
   const auditSnaps=await Promise.all(related.map(a=>tx.get(a)));
   for(let i=0;i<auditSnaps.length;i++){
    const a=auditSnaps[i];if(!a.exists())continue;
    const d=a.data();
    tx.update(related[i],{snapshot:null,before:null,after:null,reason:null,redacted:true,summary:(d.action||'လုပ်ဆောင်မှု')+' — မူရင်းမှတ်တမ်းကို အပြီးဖျက်ထားသည်'});
   }
   tx.delete(ref);
   tx.set(auditRef,makeActivity('permanently_deleted',r.id,r.kind,before.date,null,{redacted:true,summary:'မှတ်တမ်းကို Owner က အပြီးတိုင်ဖျက်ခဲ့သည်။ မူရင်းအသေးစိတ်ကို ဖယ်ရှားထားသည်။'}));
  });
  if(token===session)$('notice').textContent='✓ အပြီးတိုင်ဖျက်ပြီးပါပြီ။ Audit Log ကိုတော့ ထိန်းသိမ်းထားပါတယ်။';
 }catch(err){if(token===session)$('notice').textContent='အပြီးတိုင်ဖျက်၍မရပါ — '+err.message+' (Firestore Rules က delete ခွင့်ပြုထားရန် လိုအပ်နိုင်ပါသည်။)';}
 finally{if(token===session)setBusy(false);}
}

function timeMs(value){if(value?.toDate)return value.toDate().getTime();if(typeof value?.seconds==='number')return value.seconds*1000;if(value instanceof Date)return value.getTime();if(typeof value==='string')return Date.parse(value)||0;return 0;}
function timeLabel(value){const ms=timeMs(value);return ms?new Date(ms).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):'';}
function historyEntries(){const events=list.filter(r=>r.kind==='activity');const createdIds=new Set(events.filter(e=>e.action==='received'||e.action==='sold').map(e=>e.targetId));const cancelledIds=new Set(events.filter(e=>e.action==='cancelled').map(e=>e.targetId));const out=events.map(e=>({...e,legacy:!!e.legacyBackfill}));for(const r of recordList()){if(!createdIds.has(r.id)){out.push({kind:'activity',action:r.kind==='repair'?'received':'sold',targetId:r.id,targetKind:r.kind,date:r.date,eventDate:r.date,eventAt:r.createdAt||null,snapshot:snapshotOf(r),legacy:true,voided:!!r.voided,summary:'V1.2 ရှိပြီးသားမှတ်တမ်း'});}if(r.voided&&!cancelledIds.has(r.id))out.push(legacyCancellation(r));}return out.sort((a,b)=>timeMs(b.eventAt)-timeMs(a.eventAt)||String(b.eventDate||b.date).localeCompare(String(a.eventDate||a.date)));}
const actionInfo={received:{icon:'📱',title:'ဖုန်းလက်ခံ'},sold:{icon:'🛒',title:'အရောင်းမှတ်တမ်း'},edited:{icon:'✏️',title:'မှတ်တမ်းပြင်ဆင်'},cancelled:{icon:'↩️',title:'မှတ်တမ်းပယ်ဖျက်'},undo_cancelled:{icon:'↶',title:'ပယ်ဖျက်မှု ပြန်ယူ'},moved_to_trash:{icon:'🗑️',title:'Recycle Bin ထဲရွှေ့'},restored:{icon:'↶',title:'Recycle Bin မှ ပြန်ယူ'},permanently_deleted:{icon:'⛔',title:'အပြီးတိုင်ဖျက်'},status_changed:{icon:'🔧',title:'Repair Status ပြောင်းလဲ'},payment_received:{icon:'💵',title:'ငွေလက်ခံ'}};
function snapshotText(s){if(!s)return '';if(s.kind==='repair')return [`Customer: ${s.name||'-'}`,`Phone: ${s.phone||'-'}`,`Model: ${s.model||'-'}`,`Error: ${s.issue||'-'}`,s.note?`မှတ်ချက်: ${s.note}`:''].filter(Boolean).join('\n');return [`ပစ္စည်း: ${s.item||'-'}`,`အရေအတွက်: ${fmt(s.qty)} ခု`,`တစ်ခုဈေး: ${fmt(s.price)} Ks`,`စုစုပေါင်း: ${fmt(Number(s.qty||0)*Number(s.price||0))} Ks`,s.note?`မှတ်ချက်: ${s.note}`:''].filter(Boolean).join('\n');}
function entrySearchText(e){return [e.action,e.targetKind,e.targetId,e.date,e.eventDate,e.summary,e.reason,JSON.stringify(e.snapshot||{}),JSON.stringify(e.before||{}),JSON.stringify(e.after||{})].join(' ').normalize('NFC').toLowerCase();}
function renderHistory(){const host=$('historyRecords');if(!host||$('historyPage').hidden)return;host.replaceChildren();const all=historyEntries();const repairs=all.filter(e=>e.action==='received').length,sales=all.filter(e=>e.action==='sold').length,changes=all.filter(e=>['edited','cancelled','undo_cancelled','moved_to_trash','restored','permanently_deleted'].includes(e.action)).length;$('historySummary').textContent=`စုစုပေါင်း ${all.length} ခု  ·  ဖုန်းလက်ခံ ${repairs}  ·  အရောင်း ${sales}  ·  ပြင်/ပယ် ${changes}`;const q=$('historySearch').value.trim().normalize('NFC').toLowerCase(),type=$('historyType').value,from=$('historyFrom').value,to=$('historyTo').value;const found=all.filter(e=>{if(type==='repair'&&e.targetKind!=='repair')return false;if(type==='sale'&&e.targetKind!=='sale')return false;if(type==='edited'&&e.action!=='edited')return false;if(type==='cancelled'&&e.action!=='cancelled')return false;if(type==='undo_cancelled'&&e.action!=='undo_cancelled')return false;if(type==='trash'&&e.action!=='moved_to_trash')return false;if(type==='restored'&&e.action!=='restored')return false;if(type==='deleted'&&e.action!=='permanently_deleted')return false;const d=e.eventDate||(e.legacy&&e.action==='cancelled'?'':e.date)||'';if((from||to)&&!d)return false;if(from&&d<from)return false;if(to&&d>to)return false;if(q&&!entrySearchText(e).includes(q))return false;return true;});if(!found.length){const empty=document.createElement('p');empty.className='history-empty';empty.textContent='မှတ်တမ်း မတွေ့ပါ။';host.append(empty);return;}const current=new Map(activeRecordList().map(r=>[r.id,r]));const offered=new Set();for(const e of found){const box=document.createElement('article');box.className='history-entry';const head=document.createElement('div');head.className='history-head';const left=document.createElement('div');const info=actionInfo[e.action]||{icon:'•',title:e.action||'လုပ်ဆောင်မှု'};const title=document.createElement('div');title.className='history-title';title.textContent=info.icon+'  '+info.title;left.append(title);const snap=e.snapshot||e.after||e.before||{};const subject=document.createElement('div');subject.className='history-meta';subject.textContent=e.targetKind==='repair'?`${snap.model||'ဖုန်း'}${snap.name?' · '+snap.name:''}`:`${snap.item||'ပစ္စည်းရောင်း'}${snap.name?' · '+snap.name:''}`;left.append(subject);const badge=document.createElement('span');badge.className='history-badge';badge.textContent=e.action==='cancelled'?'ပယ်ဖျက်':e.action==='undo_cancelled'?'ပြန်ယူ':e.targetKind==='repair'?'ဖုန်းလက်ခံ':'အရောင်း';head.append(left,badge);box.append(head);const meta=document.createElement('div');meta.className='history-meta';meta.textContent=`${e.eventDate||(e.legacy&&e.action==='cancelled'?'ပယ်ဖျက်ရက် မသိပါ':e.date)||''}${timeLabel(e.eventAt)?' · '+timeLabel(e.eventAt):''}${e.date&&e.eventDate&&e.date!==e.eventDate?' · စာရင်းရက်စွဲ '+e.date:''}`;box.append(meta);if(e.summary){const summary=document.createElement('div');summary.className='history-meta';summary.textContent=e.summary;box.append(summary);}if(e.voided){const cancelled=document.createElement('div');cancelled.className='history-meta danger';cancelled.textContent='ပယ်ဖျက်ထားသော မှတ်တမ်း';box.append(cancelled);}if(e.redacted){const red=document.createElement('div');red.className='history-meta danger';red.textContent='အပြီးဖျက်မှုကြောင့် ကိုယ်ရေးအချက်အလက်အသေးစိတ်ကို ဖယ်ရှားထားသည်။';box.append(red);}else{const details=document.createElement('details');details.className='history-details';const sum=document.createElement('summary');sum.textContent=e.action==='edited'?'ပြင်ဆင်မှု အသေးစိတ်ကြည့်ရန်':'အသေးစိတ်ကြည့်ရန်';details.append(sum);const pre=document.createElement('pre');if(e.action==='edited'&&e.before&&e.after){pre.textContent='မပြင်မီ:\n'+snapshotText(e.before)+'\n\nပြင်ပြီးနောက်:\n'+snapshotText(e.after);}else{pre.textContent=snapshotText(snap)||'အသေးစိတ် မရှိပါ။';}details.append(pre);box.append(details);}const r=current.get(e.targetId);if(e.action==='cancelled'&&!e.redacted&&r?.voided&&!offered.has(r.id)){offered.add(r.id);const actions=document.createElement('div');actions.className='recycle-actions';actions.append(undoCancelButton(r));box.append(actions);}host.append(box);}}
function openHistory(){ $('home').hidden=true;$('editor').hidden=true;$('recyclePage').hidden=true;$('receivedPage').hidden=true;$('deletedPage').hidden=true;$('historyPage').hidden=false;renderHistory(); }

$('search').oninput=render;$('newRepair').onclick=()=>openForm('repair');$('newSale').onclick=()=>openForm('sale');$('openHistory').onclick=openHistory;$('openRecycle').onclick=openRecycleBin;$('openReceived').onclick=openReceived;$('openDeleted').onclick=openDeleted;$('historyBack').onclick=showHome;$('recycleBack').onclick=showHome;$('receivedBack').onclick=showHome;$('deletedBack').onclick=showHome;$('receivedSearch').oninput=renderReceived;$('deletedSearch').oninput=renderDeleted;$('recycleSearch').oninput=renderRecycleBin;$('historySearch').oninput=renderHistory;$('historyType').onchange=renderHistory;$('historyFrom').onchange=renderHistory;$('historyTo').onchange=renderHistory;$('clearHistoryFilters').onclick=()=>{$('historySearch').value='';$('historyType').value='all';$('historyFrom').value='';$('historyTo').value='';renderHistory();};$('back').onclick=showHome;sale.oninput=updateTotal;repair.onsubmit=e=>save(e,'repair');sale.onsubmit=e=>save(e,'sale');$('logout').onclick=async()=>{try{await signOut(auth)}catch(err){$('notice').textContent=err.message}};

let authBusy=false;
const loginForm=$('loginForm'), pw=$('loginPassword');
function showPassword(show){pw.type=show?'text':'password';$('togglePassword').textContent=show?'Hide':'Show';$('togglePassword').setAttribute('aria-pressed',String(show));}
function setAuthBusy(v){authBusy=v;$('loginSubmit').disabled=v;$('resetPassword').disabled=v;}
function clearAuthMessages(){$('loginError').textContent='';$('resetNotice').textContent='';}
$('togglePassword').onclick=()=>showPassword(pw.type==='password');
loginForm.onsubmit=async e=>{e.preventDefault();if(authBusy)return;setAuthBusy(true);clearAuthMessages();try{await signInWithEmailAndPassword(auth,loginForm.elements.email.value.trim(),pw.value);loginForm.reset();showPassword(false);}catch(err){$('loginError').textContent=['auth/invalid-credential','auth/wrong-password','auth/user-not-found'].includes(err.code)?'Email သို့မဟုတ် Password မမှန်ပါ။ ပြန်စစ်ပါ သို့မဟုတ် Password Reset လုပ်ပါ။':'ဝင်၍မရပါ — '+err.message;}finally{setAuthBusy(false);}};
$('resetPassword').onclick=async()=>{if(authBusy)return;clearAuthMessages();const email=loginForm.elements.email;email.value=email.value.trim();if(!email.reportValidity())return;if(!confirm('ရိုက်ထားသော Email သို့ Password Reset Link ပို့မည်။ ဆက်လုပ်မလား?'))return;setAuthBusy(true);try{await sendPasswordResetEmail(auth,email.value);$('resetNotice').textContent='အကောင့်ရှိပါက Password Reset Email ပို့ပေးပါမည်။ Inbox နှင့် Spam ကို စစ်ပါ။';pw.value='';showPassword(false);}catch(err){if(err.code==='auth/user-not-found'){$('resetNotice').textContent='အကောင့်ရှိပါက Password Reset Email ပို့ပေးပါမည်။ Inbox နှင့် Spam ကို စစ်ပါ။';}else{$('loginError').textContent=err.code==='auth/too-many-requests'?'အကြိမ်များလွန်းပါသည်။ ခဏကြာမှ ပြန်စမ်းပါ။':'Password Reset မအောင်မြင်ပါ — '+err.message;}}finally{setAuthBusy(false);}};

onAuthStateChanged(auth,user=>{session++;if(unsub)unsub();unsub=null;list=[];busy=false;setSync(false);$('search').value='';$('notice').textContent='';$('editor').hidden=true;$('home').hidden=true;$('historyPage').hidden=true;$('recyclePage').hidden=true;$('receivedPage').hidden=true;$('deletedPage').hidden=true;$('logout').hidden=true;$('login').hidden=true;if(!user){$('login').hidden=false;status('Sign in');return;}if(user.uid!==owner){$('loginError').textContent='Owner အကောင့်သာ အသုံးပြုနိုင်ပါသည်။';signOut(auth).catch(()=>{});return;}$('logout').hidden=false;$('loginError').textContent='';showHome();status('Syncing…');unsub=onSnapshot(records,{includeMetadataChanges:true},snap=>{list=snap.docs.map(d=>({...d.data(),id:d.id}));const ok=!snap.metadata.fromCache&&!snap.metadata.hasPendingWrites;setSync(ok);status(ok?'Cloud synced ✓':'Syncing / offline',ok?'ok':'');render();if(!$('historyPage').hidden)renderHistory();if(!$('recyclePage').hidden)renderRecycleBin();if(!$('receivedPage').hidden)renderReceived();if(!$('deletedPage').hidden)renderDeleted();},err=>{setSync(false);status('Sync failed','bad');$('notice').textContent='Firebase: '+err.message;render();if(!$('historyPage').hidden)renderHistory();if(!$('recyclePage').hidden)renderRecycleBin();if(!$('receivedPage').hidden)renderReceived();if(!$('deletedPage').hidden)renderDeleted();});},err=>{status('Sign-in error','bad');$('notice').textContent=err.message;});
window.addEventListener('offline',()=>{setSync(false);status('Offline','bad');render();if(!$('historyPage').hidden)renderHistory();if(!$('recyclePage').hidden)renderRecycleBin();if(!$('receivedPage').hidden)renderReceived();if(!$('deletedPage').hidden)renderDeleted();});
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
