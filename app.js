import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut,sendPasswordResetEmail } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { getFirestore,collection,doc,onSnapshot,runTransaction,serverTimestamp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

const firebaseConfig={apiKey:"AIzaSyDhGuz0ka9cX__e4xS-guwIkx24LMblYvE",authDomain:"my-life-os-byprahlada.firebaseapp.com",projectId:"my-life-os-byprahlada",storageBucket:"my-life-os-byprahlada.firebasestorage.app",messagingSenderId:"207407257070",appId:"1:207407257070:web:3705b3e30f88e245be6aff",measurementId:"G-15PX8PVKPS"};
const owner='vX4UlLCR5EQ7W8t1ki97dNZWLLr2';
const app=initializeApp(firebaseConfig), auth=getAuth(app), db=getFirestore(app), records=collection(db,'users',owner,'v1records');

const VERSION="V2.0.2",PRO=true,DEMO=false;

// constants
const brandList=['Mi','Redmi','Xiaomi','OPPO','vivo','Samsung','iPhone','Apple','realme','Huawei','HONOR','Infinix','TECNO','itel','POCO','OnePlus','Nokia','Motorola','Google Pixel','ASUS','Sony','Lenovo','Nothing','ZTE'];
const REPAIR_STATUSES=[
 {value:'received',label:'လက်ခံထား (Received)'},
 {value:'checking',label:'စစ်ဆေးနေ (Checking)'},
 {value:'waiting_parts',label:'ပစ္စည်းစောင့်နေ (Waiting Parts)'},
 {value:'repairing',label:'ပြင်ဆင်နေ (Repairing)'},
 {value:'repaired_ready',label:'ပြင်ပြီး / လာယူနိုင် (Repaired / Ready)'},
 {value:'cannot_repair',label:'ပြင်မရ (Cannot Repair)'},
 {value:'returned_unrepaired',label:'မပြင်ဘဲ ပြန်အပ်ပြီး (Returned Unrepaired)'},
 {value:'delivered',label:'Customer ထံ ပြန်အပ်ပြီး (Delivered)'}
];
const FINAL_REPAIR_STATUSES=new Set(['returned_unrepaired','delivered']);
const repairStatusValue=r=>REPAIR_STATUSES.some(x=>x.value===r?.repairStatus)?r.repairStatus:'received';
const repairStatusLabel=value=>REPAIR_STATUSES.find(x=>x.value===value)?.label||REPAIR_STATUSES[0].label;
const MYANMAR_DIGITS='၀၁၂၃၄၅၆၇၈၉';
function asciiDigits(value){return String(value??'').replace(/[၀-၉]/g,ch=>String(MYANMAR_DIGITS.indexOf(ch)));}
function normalizeSearch(value){return asciiDigits(value).normalize('NFC').toLowerCase().replace(/[\u200B-\u200D\uFEFF]/g,'').replace(/\s+/g,' ').trim();}
function digitsOnly(value){return asciiDigits(value).replace(/\D/g,'');}

// domain
// Calendar days are always shop days, even for an owner checking from abroad.
const dayAt=ms=>new Date(ms+23400000).toISOString().slice(0,10);
const today=()=>dayAt(Date.now());
const fmt=n=>Number(n||0).toLocaleString('en-US');
const money=n=>n==null?'—':fmt(n)+' Ks';
const validDate=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
function checkDate(d,min=''){
 if(!validDate(d)||d>today()||(min&&d<min))throw Error('ရက်စွဲ စစ်ပါ။ '+(min?min+' မှ ':'')+today()+' အထိသာ ရွေးပါ။');
 return d;
}
function timeMs(t){return t?.toMillis?.()??(typeof t?.seconds==='number'?t.seconds*1000+Math.floor((t.nanoseconds||0)/1e6):Date.parse(t)||0)}
const timeLabel=t=>timeMs(t)?new Date(timeMs(t)+23400000).toISOString().slice(11,16):'';
const recent=(a,b)=>String(b.date||'').localeCompare(String(a.date||''))||timeMs(b.createdAt)-timeMs(a.createdAt)||String(b.id).localeCompare(String(a.id));
const isTicket=r=>r.kind==='repair'||r.kind==='sale';
const live=r=>!!r&&!r.deletedAt&&!r.voided;
const closed=r=>r.kind==='repair'&&FINAL_REPAIR_STATUSES.has(repairStatusValue(r));
const inShop=r=>live(r)&&r.kind==='repair'&&!closed(r);
const low=r=>r.stock<=r.minimum;
function amount(raw,title='ငွေပမာဏ',optional=false,min=0,max=99999999999){
 let s=asciiDigits(raw).trim();
 if(optional&&!s)return null;
 if(/^\d{1,3}(,\d{3})+$/.test(s))s=s.replace(/,/g,'');
 if(!/^\d+$/.test(s)||!Number.isSafeInteger(+s)||+s<min||+s>max)throw Error(title+' ကို '+fmt(min)+' မှ '+fmt(max)+' အတွင်း ကိန်းပြည့်ဖြင့် ဖြည့်ပါ။');
 return +s;
}
function sum(rows,fn=x=>x){
 return rows.reduce((a,r)=>{const n=a+fn(r);if(!Number.isSafeInteger(n))throw Error('ပမာဏ အလွန်များနေပါသည်။');return n},0);
}
function cleanPhone(input){
 const s=asciiDigits(input).normalize('NFC').replace(/[\u200B-\u200D\uFEFF]/g,'').trim().replace(/\s+/g,' ');
 return /^0\s*9$/.test(s)?'':s;
}
function canonicalPhone(input){
 const raw=cleanPhone(input).replace(/[\s().\-\u2010-\u2015]/g,'');
 if(!/^\+?\d+$/.test(raw))return '';
 let n=raw;
 if(/^(?:\+|00)?950?9\d{7,9}$/.test(n))n=n.replace(/^(?:\+|00)?950?9/,'09');
 else if(/^9\d{7,9}$/.test(n))n='0'+n;
 if(/^09\d{7,9}$/.test(n))return n;
 if(/^0[1-8]\d{6,9}$/.test(n))return n;
 if(/^\+(?!95)[1-9]\d{6,14}$/.test(n))return n;
 return '';
}
function customerKey(r){
 // Only the exact pair can link tickets. Incomplete tickets each keep their own key.
 const phone=canonicalPhone(r.phone),name=normalizeSearch(r.name);
 return name&&phone?JSON.stringify([name,phone]):'single:'+r.id;
}
const linked=c=>!c.key.startsWith('single:');
function phoneForms(value){
 const local=canonicalPhone(value);
 return [digitsOnly(value),local,local.startsWith('09')?'95'+local.slice(1):''].filter(Boolean);
}
function searchIn(q,fields,phones=[]){
 const query=normalizeSearch(q);if(!query)return true;
 const numbers=phones.flatMap(phoneForms);
 const text=normalizeSearch([...fields,...numbers].filter(Boolean).join(' '));
 if(/^[+\d\s().-]+$/.test(query)&&digitsOnly(query).length>=3){
  if(phoneForms(query).some(x=>numbers.some(n=>n.includes(x))))return true;
 }
 const compact=s=>s.replace(/[\s.-]/g,'');
 if(compact(query).length>1&&compact(text).includes(compact(query)))return true;
 return query.split(' ').every(t=>text.includes(t)||(/^[+\d().-]+$/.test(t)&&digitsOnly(t).length>=3&&numbers.some(n=>n.includes(digitsOnly(t)))));
}
function saleItemsOf(r){
 const rows=r?.items?.length?r.items:r?.item?[r]:[];
 return rows.map(x=>({item:String(x.item??x.name??'').trim(),qty:Number(x.qty??1),price:Number(x.price??0),cost:x.cost??null,stockId:x.stockId||''}));
}
function saleTotalOf(r){
 if(r.total!=null&&Number.isSafeInteger(+r.total))return +r.total;
 return sum(saleItemsOf(r),x=>x.qty*x.price);
}
function charge(r){return r.kind==='sale'?saleTotalOf(r):r.fee??null}
function costs(r){
 const items=r.kind==='sale'?saleItemsOf(r):(r.parts||[]);
 if(items.some(x=>x.cost==null)||(!items.length&&(r.kind==='sale'||r.cost==null)))return null;
 return sum([sum(items,x=>x.cost*x.qty),r.kind==='repair'?r.cost||0:0]);
}
const tracked=r=>Array.isArray(r.paymentLog);
const paid=r=>tracked(r)?sum(r.paymentLog,p=>p.amount):null;
const due=r=>tracked(r)&&charge(r)!=null?charge(r)-paid(r):null;
const debt=r=>live(r)&&due(r)>0;
const refCode=r=>(r.kind==='repair'?'R-':'S-')+String(r.id||'').slice(0,9).toUpperCase();
const methodNames={cash:'ငွေသား',kpay:'KBZPay',wave:'WavePay',bank:'Bank',other:'အခြား'};
const methodLabel=m=>methodNames[m]||'အခြား';
function matches(r,q){
 return searchIn(q,[r.id,refCode(r),r.kind,r.kind==='repair'?'ဖုန်းလက်ခံ':'အရောင်း',r.date,r.name,r.phone,r.model,r.issue,r.item,r.note,r.repairStatusNote,r.serial,r.sku,r.title,r.category,r.warranty,
  r.kind==='repair'?repairStatusLabel(repairStatusValue(r)):'',...(r.items||[]).map(x=>x.item||x.name),...(r.parts||[]).map(x=>x.item)],[r.phone]);
}
function collectCustomers(tickets){
 const map=new Map();
 for(const r of tickets.filter(r=>live(r)&&isTicket(r)).sort(recent)){
  const key=customerKey(r);
  if(!map.has(key))map.set(key,{key,name:r.name||'',phone:cleanPhone(r.phone),records:[],lastDate:r.date});
  map.get(key).records.push(r);
 }
 return [...map.values()].map(c=>{
  const sales=c.records.filter(r=>r.kind==='sale');
  return {...c,repairs:c.records.length-sales.length,sales:sales.length,total:sum(sales,saleTotalOf),
   paid:sum(c.records,r=>paid(r)||0),due:sum(c.records,r=>due(r)||0),unknown:c.records.filter(r=>due(r)==null).length};
 });
}
function payment(r,raw){
 const value=amount(raw.amount,'ငွေပမာဏ',false,1,Number.MAX_SAFE_INTEGER);
 const p={amount:raw.refund?-value:value,date:checkDate(raw.date,r.date),method:raw.method,reason:(raw.reason||'').trim()};
 if(!Object.hasOwn(methodNames,p.method))throw Error('ငွေပေးချေပုံကို ရွေးပါ။');
 if(raw.refund&&!p.reason)throw Error('ပြန်အမ်းရသည့်အကြောင်းရင်း ရေးပါ။');
 const paymentLog=[...(r.paymentLog||[]),p];
 validateTicket({...r,paymentLog});
 return paymentLog;
}
function validateTicket(r){
 checkDate(r.date);
 const bill=charge(r);
 if(bill!=null&&(!Number.isSafeInteger(bill)||bill<0))throw Error('ကျသင့်ငွေကို စစ်ပါ။');
 if(closed(r)&&bill==null)throw Error('ပြန်မအပ်မီ ပြင်ခ သတ်မှတ်ပါ။ အခမဲ့ဆိုလျှင် 0 ထည့်ပါ။');
 if(r.closedDate&&r.closedDate<r.date)throw Error('လက်ခံရက်သည် ပြန်အပ်ရက်ထက် နောက်ကျနေသည်။');
 if(!tracked(r))return;
 let balance=0;
 for(const p of [...r.paymentLog].sort((a,b)=>a.date.localeCompare(b.date))){
  checkDate(p.date,r.date);
  balance+=p.amount;
  if(!Number.isSafeInteger(balance)||balance<0)throw Error('လက်ခံထားသည့်ငွေထက် ပိုအမ်း၍ မရပါ။ ရက်စွဲကိုပါ စစ်ပါ။');
 }
 if(bill!=null&&paid(r)>bill)throw Error('လက်ခံငွေက ကျသင့်ငွေထက် များနေသည်။ ပိုငွေရှိလျှင် အရင် ပြန်အမ်းပါ။');
}
function usage(r){
 const result=new Map();
 if(!live(r)||!isTicket(r))return result;
 for(const x of (r.kind==='sale'?r.items:r.parts)||[]){
  if(x.stockId)result.set(x.stockId,(result.get(x.stockId)||0)+x.qty);
 }
 return result;
}
function stockChanges(before,after){
 const left=usage(before),right=usage(after),delta=new Map();
 for(const id of new Set([...left.keys(),...right.keys()])){
  const change=(left.get(id)||0)-(right.get(id)||0);
  if(change)delta.set(id,change);
 }
 return delta;
}
function projectedQuantity(product,delta){
 const n=product.stock+delta;
 if(!Number.isSafeInteger(n)||n<0||n>999999999||!Number.isSafeInteger(n*product.cost))throw Error(product.name+' လက်ကျန် '+fmt(product.stock)+' ခု။ အရေအတွက် ပြန်စစ်ပါ။');
 return n;
}
function report(all,from,to){
 const inside=d=>!!d&&(!from||d>=from)&&(!to||d<=to);
 const entries=all.filter(live);
 const tickets=entries.filter(isTicket);
 const sales=tickets.filter(r=>r.kind==='sale'&&inside(r.date));
 const repairs=tickets.filter(r=>closed(r)&&inside(r.closedDate||r.date));
 const expenses=entries.filter(r=>r.kind==='expense'&&inside(r.date));
 const payments=tickets.flatMap(r=>(r.paymentLog||[]).filter(p=>inside(p.date)).map(p=>({...p,ref:r})));
 const byMethod=new Map(),best=new Map();
 for(const p of payments)byMethod.set(p.method,(byMethod.get(p.method)||0)+p.amount);
 for(const r of sales)for(const x of saleItemsOf(r)){
  const key=x.stockId||'manual:'+normalizeSearch(x.item);
  const a=best.get(key)||{name:x.item,qty:0,revenue:0};a.qty+=x.qty;a.revenue+=x.qty*x.price;best.set(key,a);
 }
 const billed=sales.concat(repairs),income=sum(sales,saleTotalOf),fees=sum(repairs,r=>charge(r)||0);
 const overhead=sum(expenses,r=>r.amount),direct=sum(billed,r=>costs(r)??0);
 const missing=billed.filter(r=>charge(r)==null||costs(r)==null).length;
 return {sales,repairs,expenses,payments,byMethod,best:[...best.values()].sort((a,b)=>b.qty-a.qty),income,fees,overhead,direct,missing,
  unknown:tickets.filter(r=>inside(r.date)&&!tracked(r)).length,unpriced:repairs.filter(r=>r.fee==null).length,
  net:missing?null:income+fees-direct-overhead,received:sum(payments.filter(x=>x.amount>0),p=>p.amount),
  refunds:-sum(payments.filter(x=>x.amount<0),p=>p.amount),collected:sum(payments,p=>p.amount)};
}

// store
// A ticket, its inventory adjustments and the history event are one commit.
let list=[],byId=new Map(),tickets=[],products=[],people=[],shop={},activities=[];
let synced=false,busy=false,session=0,unsub=null,formDirty=false,isOwner=false,incompatible=false;
function indexData(rows){
 list=rows;
 byId=new Map(rows.map(r=>[r.id,r]));
 tickets=rows.filter(isTicket).sort(recent);
 people=collectCustomers(tickets);
 products=rows.filter(r=>r.kind==='product').sort((a,b)=>a.name.localeCompare(b.name));
 shop=byId.get('shop-profile')||{};
 activities=rows.filter(r=>r.kind==='activity');
 incompatible=!PRO&&rows.some(r=>r.release===2||r.kind==='product'||r.kind==='expense');
}
const actionLabels={
 received:'ဖုန်းလက်ခံ',sold:'အရောင်း',edited:'ပြင်ဆင်',cancelled:'ပယ်ဖျက်',undo_cancelled:'ပယ်ဖျက်မှု ပြန်ယူ',
 moved_to_trash:'ဖျက်ပုံးထဲ ရွှေ့',restored:'ဖျက်ပုံးမှ ပြန်ယူ',permanently_deleted:'အပြီးတိုင်ဖျက်',
 status_changed:'ပြင်ဆင်မှုအခြေအနေ ပြောင်း',payment_received:'ငွေလက်ခံ',refund:'ငွေပြန်အမ်း',verified:'ငွေစာရင်း အတည်ပြု',
 stock_added:'ပစ္စည်းအသစ်',stock_changed:'ပစ္စည်းစာရင်းပြင်',expense_added:'အသုံးစရိတ်',shop_changed:'ဆိုင်အချက်အလက်ပြင်'
};
const creation=r=>({repair:'received',sale:'sold',expense:'expense_added',product:'stock_added',shop:'shop_changed'})[r.kind];
function snapshotOf(r){
 if(!r)return null;
 const fields=['kind','date','name','phone','item','items','price','qty','total','totalQty','model','issue','serial','note','warranty',
  'repairStatus','repairStatusNote','closedDate','parts','cost','fee','sku','stock','minimum','amount','category','title','address','footer','showInCatalog'];
 const s={};
 for(const k of fields)if(r[k]!==undefined)s[k]=r[k];
 if(isTicket(r)&&tracked(r))s.paid=paid(r);
 return s;
}
function makeActivity(action,id,r,extra={}){
 return {kind:'activity',action,targetKind:r.kind,targetId:id,date:r.date||today(),eventDate:today(),eventAt:serverTimestamp(),
  actorUid:owner,snapshot:snapshotOf(r),summary:actionLabels[action],...extra};
}
function historyEntries(){
 const events=[...activities],created=new Set(),cancelled=new Set();
 for(const x of events){
  if(x.action==='sold'||x.action==='received')created.add(x.targetId);
  if(x.action==='cancelled')cancelled.add(x.targetId);
 }
 for(const r of tickets){
  const legacy={targetId:r.id,targetKind:r.kind,date:r.date,legacy:true,snapshot:snapshotOf(r)};
  if(!created.has(r.id))events.push({...legacy,action:creation(r),eventDate:r.date,eventAt:r.createdAt});
  if(r.voided&&!cancelled.has(r.id))events.push({...legacy,action:'cancelled',eventDate:'',eventAt:null});
 }
 return events.sort((a,b)=>String(b.eventDate||b.date||'').localeCompare(String(a.eventDate||a.date||''))||timeMs(b.eventAt)-timeMs(a.eventAt));
}
function historyMatch(e,q){
 if(!q)return true;
 const fields=[e.action,actionLabels[e.action],e.targetId,e.targetKind,e.summary,e.date,e.eventDate];
 if(e.redacted)return searchIn(q,fields);
 const snapshots=[e.snapshot,e.before,e.after,byId.get(e.targetId)].filter(Boolean);
 return searchIn(q,[...fields,e.statusNote,e.reason,e.beforeStatus,e.afterStatus,JSON.stringify(e.stockMoves||[]),...snapshots.map(s=>JSON.stringify(s))],snapshots.map(s=>s.phone));
}
function ready(){
 if(!isOwner||auth.currentUser?.uid!==owner||!synced||incompatible)throw Error('Cloud synced ဖြစ်မှ သိမ်းနိုင်ပါမည်။');
}
const conflict='အခြားနေရာမှ စာရင်းပြောင်းထားသည်။ နောက်သို့ပြန်ပြီး ပြန်ဖွင့်ပါ။';
async function commit(old,patch,action,extra={},customId=''){
 ready();
 const currentSession=session;
 const id=old?.id||customId,ref=id?doc(records,id):doc(records);
 const audit=doc(records),legacy=doc(records),legacyCancel=doc(records);
 const noCancel=old?.voided&&!activities.some(e=>e.targetId===old.id&&e.action==='cancelled');
 const deleting=action==='permanently_deleted';
 const related=deleting?activities.filter(a=>a.targetId===ref.id).map(a=>doc(records,a.id)):[];
 if(related.length>450)throw Error('မှတ်တမ်းများလွန်း၍ အပြီးဖျက်ခြင်း မပြုလုပ်နိုင်ပါ။ ဖျက်ပုံးတွင် ဆက်ထားပါ။');
 await runTransaction(db,async tx=>{
  if(currentSession!==session||auth.currentUser?.uid!==owner)throw Error('အကောင့် ပြောင်းသွားပါသည်။');
  const snap=await tx.get(ref),before=snap.exists()?snap.data():null;
  if(!old&&before)throw Error('ဒီကုဒ်ကို သုံးထားပြီးပါပြီ။ ပြန်စစ်ပါ။');
  if(old&&(!before||old.kind!==before.kind||old.revision!==before.revision||!!old.voided!==!!before.voided||!!old.deletedAt!==!!before.deletedAt))throw Error(conflict);
  if(before?.deletedAt&&!['restored','permanently_deleted'].includes(action))throw Error(conflict);
  if(before?.voided&&!['undo_cancelled','moved_to_trash','restored','permanently_deleted'].includes(action))throw Error(conflict);
  if((deleting||action==='restored')&&!before?.deletedAt)throw Error(conflict);
  if(action==='undo_cancelled'&&!before?.voided)throw Error(conflict);
  const changes={...patch,revision:(before?.revision||0)+1,historyInitialized:true,updatedAt:serverTimestamp(),release:PRO?2:1};
  if(!before)Object.assign(changes,{createdAt:serverTimestamp(),voided:false});
  const after=deleting?null:{...before,...changes};
  if(after&&isTicket(after)&&['edited','sold','received','payment_received','refund','verified','status_changed'].includes(action))validateTicket(after);
  const delta=stockChanges(before,after);
  const inventory=await Promise.all([...delta].map(async([stockId,change])=>{
   const target=doc(records,stockId),docSnap=await tx.get(target);
   const p=docSnap.exists()?docSnap.data():null;
   if(p?.kind!=='product')throw Error('Stock ပစ္စည်း မတွေ့ပါ။ ပြန်ရွေးပါ။');
   const qty=projectedQuantity(p,change);
   return {target,revision:(p.revision||0)+1,move:{id:stockId,sku:p.sku,name:p.name,change,from:p.stock,to:qty}};
  }));
  const toRedact=await Promise.all(related.map(a=>tx.get(a)));
  if(currentSession!==session||auth.currentUser?.uid!==owner)throw Error('အကောင့် ပြောင်းသွားပါသည်။');
  for(const a of inventory)tx.update(a.target,{stock:a.move.to,updatedAt:serverTimestamp(),revision:a.revision});
  if(deleting){
   for(const [i,s] of toRedact.entries()){
    if(!s.exists())continue;
    const e=s.data();if(e.targetId!==ref.id||e.kind!=='activity')throw Error(conflict);
    // Keep only audit metadata. Drop notes, customer details and payment snapshots.
    tx.set(related[i],{kind:'activity',targetId:ref.id,targetKind:before.kind,action:e.action,date:e.date||'',eventDate:e.eventDate||'',
     eventAt:e.eventAt||null,actorUid:e.actorUid||'',snapshot:null,redacted:true,summary:'မူရင်းအချက်အလက် အပြီးဖျက်ပြီး'});
   }
   tx.delete(ref);
   tx.set(audit,makeActivity(action,ref.id,before,{snapshot:null,redacted:true}));return;
  }
  if(before&&isTicket(before)&&!before.historyInitialized){
   tx.set(legacy,makeActivity(creation(before),ref.id,before,{eventAt:before.createdAt||null,eventDate:before.date||'',legacyBackfill:true}));
  }
  if(noCancel)tx.set(legacyCancel,makeActivity('cancelled',ref.id,before,{eventAt:null,eventDate:'',legacyBackfill:true}));
  if(before)tx.update(ref,changes);else tx.set(ref,changes);
  const detail={...extra};
  if(inventory.length)detail.stockMoves=inventory.map(i=>i.move);
  if(before&&['edited','status_changed','stock_changed','shop_changed','verified'].includes(action))detail.before=snapshotOf(before);
  if(before&&action==='edited')detail.after=snapshotOf(after);
  tx.set(audit,makeActivity(action,ref.id,after,detail));
 });
 return ref.id;
}
function stockPatch(p,data){
 const name=data.name.trim();
 if(!name)throw Error('ပစ္စည်းအမည် ဖြည့်ပါ။');
 const sku=p?.sku||asciiDigits(data.sku).trim().toUpperCase();
 if(!/^[A-Z0-9][A-Z0-9._-]{0,31}$/.test(sku))throw Error('ပစ္စည်းကုဒ်ကို A–Z၊ 0–9၊ . _ - ဖြင့် ရေးပါ။');
 const qty=amount(data.qty,'အရေအတွက်',false,0,999999999);
 const stock=p&&data.mode==='add'?projectedQuantity(p,qty):qty;
 if(p&&data.mode==='count'&&stock!==p.stock&&!data.reason.trim())throw Error('လက်ကျန်ပြောင်းရသည့်အကြောင်း ရေးပါ။');
 const unitCost=amount(data.cost,'အရင်းဈေး');
 if(!Number.isSafeInteger(unitCost*stock))throw Error('လက်ကျန်တန်ဖိုး အလွန်များနေပါသည်။');
 return {kind:'product',name,sku,stock,showInCatalog:data.catalogue==='yes',minimum:amount(data.minimum||0,'အနည်းဆုံးလက်ကျန်',false,0,999999999),
  cost:unitCost,price:amount(data.price,'အရောင်းဈေး')};
}
function nextStatus(r,status,note){
 if(!REPAIR_STATUSES.some(a=>a.value===status))throw Error('အခြေအနေ ရွေးပါ။');
 if(['waiting_parts','cannot_repair','returned_unrepaired'].includes(status)&&!note)throw Error('စောင့်နေသည့်ပစ္စည်း သို့မဟုတ် အကြောင်းရင်း ရေးပါ။');
 if(repairStatusValue(r)===status&&(r.repairStatusNote||'')===note)throw Error('အခြေအနေ မပြောင်းသေးပါ။');
 const patch={repairStatus:status,repairStatusNote:note,statusUpdatedAt:serverTimestamp(),statusUpdatedBy:owner,
  closedDate:FINAL_REPAIR_STATUSES.has(status)?(closed(r)?r.closedDate||r.date:today()):null};
 validateTicket({...r,...patch});
 return patch;
}

// ui
const $=id=>document.getElementById(id),repair=$('repairForm'),sale=$('saleForm'),body=$('body');
function el(tag,cls='',...kids){const e=document.createElement(tag);e.className=cls;e.append(...kids.filter(x=>x!=null&&x!==false));return e}
const div=(cls,...kids)=>el('div',cls,...kids);
const info=t=>div('meta',t);
const card=(...children)=>el('article','card',...children);
const line=(k,v,cls='')=>div('pair',el('span','',k),el('strong',cls,v));
const buttons=(...children)=>div('buttons',...children);
const head=(title,tag='',cls='')=>div('title-line',el('strong','',title),tag?el('span','pill '+cls,tag):null);
function icon(name){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),use=document.createElementNS(ns,'use');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');use.setAttribute('href','#i-'+name);svg.append(use);return svg;
}
function btn(label,fn,cls='',write=false){
 const b=el('button',cls,label);b.type='button';b.onclick=fn;
 if(write){b.dataset.write='';b.disabled=!synced||busy||incompatible}
 return b;
}
const editBtn=(s,f,c='')=>btn(s,f,c,true);
function fold(label,...kids){return el('details','',el('summary','',label),...kids)}
function input(name,value='',type='text',max=150){
 const e=el('input');e.name=name;e.type=type==='amount'?'text':type;e.value=value??'';e.maxLength=max;e.autocomplete='off';
 if(type==='amount')e.inputMode='numeric';
 if(type==='date')e.max=today();return e;
}
function choose(name,choices,value){
 const s=el('select');s.name=name;
 for(const [key,title] of Object.entries(choices))s.add(new Option(title,key));
 if(value!=null)s.value=value;
 return s;
}
const label=(name,ctrl)=>el('label','',name,ctrl);
const field=(title,name,value,type,max)=>label(title,input(name,value,type,max));
function status(s,c=''){$('status').textContent=s;$('status').className=c}
let toastTimer;
function notify(t='',bad=false){
 clearTimeout(toastTimer);const host=$('notice');host.hidden=!t;host.textContent=t;host.className=bad?'bad':'';
 if(t){host.scrollIntoView({block:'nearest'});if(!bad)toastTimer=setTimeout(()=>notify(),3800)}
}
function lockUI(){
 for(const b of document.querySelectorAll('[data-write]'))b.disabled=busy||!synced||incompatible;
 $('logout').disabled=busy;$('back').disabled=busy;$('pageBack').disabled=busy;
 for(const s of ['home','page','editor'])$(s).inert=busy;
}
let view={name:'home'},trail=[],editing=null,activeKind='';
const titles={received:'လက်ခံထားတဲ့ဖုန်း',sales:'အရောင်းမှတ်တမ်း',customers:'Customer များ',profile:'Customer Profile',ticket:'မှတ်တမ်း အသေးစိတ်',
 debt:'ကျန်ငွေစာရင်း',history:'All History',recycle:'Recycle Bin',deleted:'အပြီးဖျက်မှတ်တမ်း',stock:'ပစ္စည်းလက်ကျန်',expenses:'အသုံးစရိတ်',
 report:'ဆိုင်ရောင်းအား',receipt:'ဘောင်ချာ',settings:'ဆိုင်အချက်အလက်',payment:'ငွေစာရင်း',change:'ပြင်ဆင်မှုအခြေအနေ',product:'Stock စာရင်း',expense:'အသုံးစရိတ် မှတ်မယ်',catalog:'ဈေးနှုန်းစာရင်း',backup:'စာရင်းသိမ်းရန်'};
function clearPrivate(){
 indexData([]);formDirty=false;editing=null;activeKind='';trail=[];view={name:'home'};
 for(const id of ['home','page','editor','login','logout'])$(id).hidden=true;
 for(const id of ['menu','todayStats','homeFoot','records','body','filters','printArea','saleItems','partItems','brandOptions'])$(id).replaceChildren();
 for(const f of [repair,sale]){f.reset();f.querySelector('.contactOptions').replaceChildren();f.querySelector('.payHint').textContent=''}
 $('search').value='';$('formTitle').textContent='';$('saleTotal').textContent='';$('partCount').textContent='';notify();
}
function go(name,data={},replace=false){
 if(busy||!isOwner)return;
 if(!replace){view.top=window.scrollY;trail.push(view)}
 view={name,limit:40,q:'',filter:'',from:'',to:'',...data};mount();
}
function back(){
 if(busy||(formDirty&&!confirm('မသိမ်းရသေးတာတွေ ပျောက်သွားမယ်။ ထွက်မလား။')))return;
 view=trail.pop()||{name:'home'};mount();window.scrollTo(0,view.top||0);
}
function mount(){
 formDirty=false;editing=null;activeKind='';notify();hideBrands();
 const n=view.name;
 $('home').hidden=n!=='home';$('page').hidden=n==='home'||n==='edit';$('editor').hidden=n!=='edit';
 $('filters').replaceChildren();body.replaceChildren();$('printArea').replaceChildren();
 $('pageTitle').textContent=titles[n]||'';
 window.scrollTo(0,0);
 if(n==='edit')return prepareEditor();
 if(['settings','payment','change','product','expense'].includes(n))return sheet();
 setupFilters();paint();lockUI();
}
function refresh(){
 if(!isOwner||busy)return;
 if(view.name==='edit'&&editing&&byId.get(editing.id)?.revision!==editing.revision)notify(conflict,true);
 if(!['edit','payment','change','settings','expense','product'].includes(view.name))paint();
 lockUI();
}
async function write(task,finish){
 if(busy)return;
 const token=session;
 try{
  ready();busy=true;notify('သိမ်းနေသည်…');lockUI();const id=await task();
  if(token!==session)return;
  busy=false;formDirty=false;lockUI();finish?finish(id):back();notify('✓ သိမ်းပြီးပါပြီ။');
 }catch(e){if(token===session){busy=false;lockUI();notify('မသိမ်းနိုင်ပါ။ '+e.message,true)}}
}
function limited(host,items,render,empty='မှတ်တမ်း မတွေ့ပါ။'){
 if(!items.length){host.append(div('empty',empty));return}
 for(const i of items.slice(0,view.limit||40))host.append(render(i));
 if(items.length>(view.limit||40))host.append(btn('နောက်ထပ်ပြမယ်',()=>{view.limit=(view.limit||40)+40;paint()},'wide'));
}
function setupFilters(){
 const n=view.name,host=$('filters');
 const update=()=>{view.limit=40;paint()};
 if(['sales','received','customers','stock','expenses','history','recycle','deleted','debt'].includes(n)){
  const search=input(n+'Search',view.q,'search');search.id=n+'Search';search.placeholder='နာမည်၊ ဖုန်း၊ ပစ္စည်း၊ ID ဖြင့် ရှာပါ';search.setAttribute('aria-label','ရှာရန်');
  search.oninput=()=>{view.q=search.value;update()};
  host.append(div('search',icon('Search'),search,btn(icon('X'),()=>{view.q=search.value='';update();search.focus()},'bare')));
  host.querySelector('.bare').setAttribute('aria-label','ရှင်းမယ်');
 }
 const options={
  received:{...Object.fromEntries(REPAIR_STATUSES.filter(x=>!FINAL_REPAIR_STATUSES.has(x.value)).map(x=>[x.value,x.label]))},
  customers:{linked:'အမည်နှင့် ဖုန်းနံပါတ်စုံ',single:'အချက်အလက်မစုံသော မှတ်တမ်း'},
  debt:{debt:'ကျန်ငွေရှိ',unknown:'ငွေစာရင်း မသိရသေး',unpriced:'ပြင်ခ မသတ်မှတ်ရသေး'},
  sales:{live:'ရောင်းပြီး',voided:'ပယ်ဖျက်ပြီး'},stock:{low:'လက်ကျန်နည်း',out:'ကုန်နေသောပစ္စည်း'},
  history:{repair:'ဖုန်းပြင်',sale:'အရောင်း',payment:'ငွေလက်ခံ / ပြန်အမ်း',...actionLabels}
 }[n];
 if(options){
  const choice=choose('filter',{'':'အားလုံး',...options},view.filter);choice.setAttribute('aria-label','အမျိုးအစား');
  choice.onchange=()=>{view.filter=choice.value;update()};host.append(choice);
 }
 if(['sales','expenses','history','report'].includes(n)){
  const a=input('from',view.from,'date'),b=input('to',view.to,'date');
  const changed=()=>{view.from=a.value;view.to=b.value;update()};a.onchange=b.onchange=changed;
  const set=(from,to=today())=>{a.value=from;b.value=to;changed()};
  host.append(div('dates',label('စတင်ရက်',a),label('ဆုံးရက်',b)),div('wrap',
   btn('ဒီနေ့',()=>set(today()),'chip'),btn('၇ ရက်',()=>set(dayAt(Date.now()-6*86400000)),'chip'),
   btn('ဒီလ',()=>set(today().slice(0,8)+'01'),'chip'),btn('အားလုံး',()=>set('',''),'chip')));
 }
}
function home(){
 const q=$('search').value.trim();$('results').hidden=!q;$('start').hidden=!!q;$('clearSearch').hidden=!q;
 const host=$('records');host.replaceChildren();
 if(q){const found=tickets.filter(r=>!r.deletedAt&&matches(r,q));host.append(info('ရှာတွေ့သော မှတ်တမ်း '+found.length+' ခု'));limited(host,found,ticketCard);return}
 const d=today(),repairs=tickets.filter(inShop),debts=tickets.filter(debt),sales=tickets.filter(r=>r.kind==='sale'&&live(r));
 const stats=report(list,d,d),readyCount=repairs.filter(x=>x.repairStatus==='repaired_ready').length;
 $('day').textContent=d;
 const metric=(title,value,unit,cls,target)=>{const b=btn(el('small','',title),target,'metric '+cls);b.append(el('strong','',fmt(value)),el('span','',unit));return b};
 $('todayStats').replaceChildren(metric('ရရှိငွေ',stats.collected,'Ks · အမ်းငွေနုတ်ပြီး','green',()=>go('report',{from:d,to:d})),
  metric('ဆိုင်ရှိဖုန်း',repairs.length,'လာယူနိုင် '+readyCount,'blue',()=>go('received')),
  metric('ကျန်ငွေ',sum(debts,due),'Ks · ရက်အားလုံး','gold',()=>go('debt',{filter:'debt'})));
 const menu=$('menu');menu.replaceChildren();
 function tile(id,name,sub,glyph,color='blue',data={}){
  const b=btn(div('glyph '+color,icon(glyph)),()=>go(id,data),'tile');
  b.id='open'+id[0].toUpperCase()+id.slice(1);b.append(div('',name,el('small','',sub)));menu.append(b);
 }
 tile('received','လက်ခံထားတဲ့ဖုန်း',repairs.length+' လုံး · ပြင်ပြီး '+readyCount,'Wrench');
 tile('sales','အရောင်းမှတ်တမ်း',sales.length+' ဘောင်ချာ','ReceiptText','green');
 tile('customers','Customer များ',people.filter(linked).length+' ဦး · နံပါတ်နှင့်အမည်စုံ','Users');
 tile('debt','ကျန်ငွေစာရင်း',debts.length+' ဘောင်ချာ','Wallet','gold');
 if(PRO){
  tile('stock','Stock လက်ကျန်',products.length+' မျိုး · နည်းနေ '+products.filter(low).length,'Boxes','green');
  tile('expenses','အသုံးစရိတ်','ဒီနေ့ '+money(stats.overhead),'Banknote','gold');
 }
 tile('report','ဆိုင်ရောင်းအား','နေ့စဉ် / လစဉ်','ChartColumn','green',{from:d,to:d});
 tile('history','All History','လုပ်ဆောင်မှုအားလုံး','History');
 if(PRO)tile('catalog','ဈေးနှုန်းစာရင်း','ကြည့်ရန် / မျှဝေရန်','Share2','gold');
 $('homeFoot').replaceChildren(btn('ဖျက်ပုံး ('+tickets.filter(r=>r.deletedAt).length+')',()=>go('recycle'),'link'),btn('အပြီးဖျက်မှတ်တမ်း',()=>go('deleted'),'link'),btn('Backup',()=>go('backup'),'link'));
}
function paint(){
 const {name:n,filter:f,q,from,to,id}=view;
 if(n==='home')return home();
 body.replaceChildren();
 if(from&&to&&from>to){body.append(div('warning','စတင်ရက်နှင့် ဆုံးရက် ပြန်စစ်ပါ။'));return}
 const inRange=d=>(!from||d>=from)&&(!to||d<=to);
 const r=byId.get(id);
 if(n==='ticket'||n==='receipt'){
  if(!r||r.deletedAt){body.append(info('မှတ်တမ်း မရှိတော့ပါ။'));return}
  if(n==='receipt'&&live(r))return showReceipt(r);
  return detailTicket(r);
 }
 if(n==='customers'||n==='profile')return customerView();
 if(n==='report')return reportView();
 if(n==='catalog')return showPaper(catalogue());
 if(n==='backup')return backupView();
 if(n==='stock'||n==='expenses')return commerce(inRange);
 if(n==='history'||n==='deleted'){
  const items=historyEntries().filter(e=>{
   if(n==='deleted'&&e.action!=='permanently_deleted')return false;
   if(f==='payment'){if(!['payment_received','refund','verified'].includes(e.action)&&!e.payment)return false}
   else if(f&&e.action!==f&&e.targetKind!==f)return false;
   return inRange(e.eventDate||e.date||'')&&historyMatch(e,q);
  });
  body.append(info('လုပ်ဆောင်မှု '+items.length+' ခု'));limited(body,items,eventCard);return;
 }
 const rows=tickets.filter(r=>{
  if(!matches(r,q))return false;
  if(n==='recycle')return !!r.deletedAt;
  if(n==='received')return inShop(r)&&(!f||repairStatusValue(r)===f);
  if(n==='sales')return !r.deletedAt&&r.kind==='sale'&&inRange(r.date)&&(!f||(f==='voided'?r.voided:!r.voided));
  if(n==='debt')return live(r)&&(f==='unknown'?!tracked(r):f==='unpriced'?charge(r)==null:f==='debt'?debt(r):debt(r)||due(r)==null);
  return false;
 });
 if(n==='recycle')rows.sort((a,b)=>timeMs(b.deletedAt)-timeMs(a.deletedAt));
 body.append(info('မှတ်တမ်း '+rows.length+' ခု'+(n==='sales'?' · အရောင်း '+money(sum(rows.filter(live),saleTotalOf)):n==='debt'?' · ကျန်ငွေ '+money(sum(rows,r=>due(r)||0)):'')));
 if(n==='debt')body.append(info('ငွေလက်ခံမှု မသိရသေးသော ဘောင်ချာများနှင့် ပြင်ခ မသတ်မှတ်ရသေးသော ဖုန်းများကို ကျန်ငွေထဲ မတွက်ပါ။'));
 limited(body,rows,ticketCard);
}

// views
const nameLine=r=>[r.name||'အမည်မပါ',cleanPhone(r.phone)].filter(Boolean).join(' · ');
const ticketName=r=>r.kind==='repair'?r.model||'ဖုန်း':saleItemsOf(r).map(x=>x.item).join(' / ')||'အရောင်း';
const payState=r=>!tracked(r)?'ငွေရှင်းမှု မသိရသေး':charge(r)==null?'ပြင်ခ မသတ်မှတ်ရသေး':due(r)?'ကျန် '+money(due(r)):'ငွေရှင်းပြီး';
function descriptions(r){
 if(!r)return '';
 const rows=[r.date,r.name,r.phone,r.sku,r.title,r.category,r.address,r.footer,r.model,r.serial,r.issue];
 if(r.kind==='repair')rows.push(repairStatusLabel(repairStatusValue(r)),r.repairStatusNote,r.closedDate?'ပြန်အပ်ရက် '+r.closedDate:'');
 if(r.kind==='sale')rows.push(...saleItemsOf(r).map(x=>x.item+' · '+fmt(x.qty)+' × '+money(x.price)+' = '+money(x.qty*x.price)+(x.cost!=null?' • အရင်း '+money(x.cost)+'/ခု':'')));
 if(r.kind==='product')rows.push('လက်ကျန် '+r.stock+' · ဈေး '+money(r.price)+' · အနည်းဆုံး '+r.minimum+(r.showInCatalog?' · မျှဝေရန် ရွေးထား':''));
 if(r.kind==='expense')rows.push(money(r.amount));
 if(isTicket(r))rows.push('ကျသင့်ငွေ '+money(charge(r)),r.paid!=null?'ရငွေ '+money(r.paid):'');
 if(r.cost!=null)rows.push('အရင်း '+money(r.cost));
 for(const p of r.parts||[])rows.push(p.item+' × '+p.qty+' · '+money(p.qty*p.cost));
 rows.push(r.note,r.warranty);return rows.filter(Boolean).join('\n');
}
function ticketCard(r){
 const repair=r.kind==='repair',tag=r.voided?'ပယ်ဖျက်ပြီး':repair?repairStatusLabel(repairStatusValue(r)):'အရောင်း';
 const box=card(head(ticketName(r),tag,r.voided?'bad':r.repairStatus==='repaired_ready'?'green':'blue'),
  info(r.date+' · '+refCode(r)),div('detail',nameLine(r)),repair?info(r.issue):null,
  line(money(charge(r)),r.voided?'ပယ်ဖျက်ပြီး':payState(r),debt(r)?'gold':''));
 if(r.deletedAt){
  box.append(fold('အသေးစိတ်',div('detail',descriptions(snapshotOf(r)))),buttons(actionButton(r,'restored'),actionButton(r,'permanently_deleted')));return box;
 }
 box.append(buttons(btn('အသေးစိတ်',()=>go('ticket',{id:r.id})),
  r.voided?actionButton(r,'undo_cancelled'):repair?editBtn('အခြေအနေ',()=>go('change',{id:r.id})):btn('ဘောင်ချာ',()=>go('receipt',{id:r.id})),
  debt(r)?editBtn('ငွေယူမယ်',()=>go('payment',{id:r.id}),'primary'):null));
 return box;
}
function actionButton(r,action,returnAfter=false){
 const params={cancelled:{voided:true},undo_cancelled:{voided:false},moved_to_trash:{deletedAt:serverTimestamp(),deletedBy:owner,deletedReason:'Owner moved to Recycle Bin'},restored:{deletedAt:null,deletedBy:null,deletedReason:null},permanently_deleted:{}};
 const destructive=['cancelled','moved_to_trash','permanently_deleted'].includes(action);
 return editBtn(actionLabels[action],()=>{
  const effect=live(r)&&isTicket(r)?'ငွေစာရင်းမှ ဖယ်ပြီး ချိတ်ထားသော Stock ကို ပြန်ပေါင်းမယ်။ အမှန်တကယ် ငွေပြန်အမ်းတာအတွက် ငွေပြန်အမ်းကို သုံးပါ။':action==='permanently_deleted'?'မူရင်းအချက်အလက်ကို ပြန်ယူမရတော့ပါ။':'လုပ်ဆောင်မှုမှတ်တမ်း ကျန်ပါမယ်။';
  if(!confirm(actionLabels[action]+' မလား။\n'+effect))return;
  if(action==='permanently_deleted'&&prompt('အပြီးဖျက်ရန် DELETE ရိုက်ပါ။')!=='DELETE')return;
  write(()=>commit(r,params[action],action),returnAfter?back:refresh);
 },destructive?'danger':'');
}
function detailTicket(r){
 const repair=r.kind==='repair',id=r.id;
 const box=card(head(ticketName(r),r.voided?'ပယ်ဖျက်ပြီး':refCode(r),'gold'),info(r.date+' · '+id),div('detail',nameLine(r)));
 if(repair)box.append(line('အခြေအနေ',repairStatusLabel(repairStatusValue(r)),'blue'),div('detail',[r.serial,r.issue,r.repairStatusNote,r.closedDate?'ပြန်အပ်ရက် '+r.closedDate:''].filter(Boolean).join('\n')));
 else for(const x of saleItemsOf(r))box.append(line(x.item+' · '+fmt(x.qty)+' × '+fmt(x.price),money(x.qty*x.price)));
 if(r.note)box.append(info('ဆိုင်တွင်းမှတ်ချက် • '+r.note));
 if(r.warranty)box.append(info('အာမခံ • '+r.warranty));
 if(r.parts?.length)box.append(info('သုံးထားသောပစ္စည်း • '+r.parts.map(x=>x.item+' × '+x.qty).join(' / ')));
 box.append(line('ကျသင့်ငွေ',money(charge(r))),line('လက်ခံပြီးငွေ',money(paid(r)),'green'),line('ကျန်ငွေ',money(due(r)),'gold'),info(payState(r)));
 if(PRO)box.append(info('စုစုပေါင်းအရင်း '+money(costs(r))));
 if(r.paymentLog?.length)box.append(fold('ငွေလက်ခံ / ပြန်အမ်း မှတ်တမ်း',...r.paymentLog.map(p=>line([p.date,methodLabel(p.method),p.reason].filter(Boolean).join(' · '),money(p.amount)))));
 if(!r.voided){
  box.append(buttons(repair?editBtn('အခြေအနေပြောင်း',()=>go('change',{id})):null,
   btn('ဘောင်ချာ',()=>go('receipt',{id})),
   (due(r)!==0||paid(r)>0)?editBtn(!tracked(r)?'ငွေစာရင်း ဖြည့်မယ်':due(r)===0?'ငွေပြန်အမ်း':'ငွေလက်ခံ / အမ်း',()=>go('payment',{id}),'primary'):null));
  box.append(buttons(editBtn('ပြင်မယ်',()=>go('edit',{id,kind:r.kind})),btn('Customer',()=>go('profile',{key:customerKey(r)})),btn('History',()=>go('history',{q:id}))));
 }else box.append(buttons(actionButton(r,'undo_cancelled')));
 box.append(fold('ပယ်ဖျက် / ဖျက်ပုံး',buttons(!r.voided?actionButton(r,'cancelled',true):null,actionButton(r,'moved_to_trash',true))));
 body.append(box);
}
function eventCard(e){
 const s=e.redacted?{}:e.snapshot||e.after||e.before||{};
 const title=actionLabels[e.action]||e.action;
 const box=card(head(title,e.targetKind,'blue'),info([e.eventDate||e.date,timeLabel(e.eventAt),e.legacy?'မှတ်တမ်းဟောင်း':''].filter(Boolean).join(' · ')),info(e.targetId));
 if(e.redacted){box.append(info('မူရင်းအချက်အလက် အပြီးဖျက်ပြီး'));return box}
 box.append(div('detail',[s.name,s.model||s.item||s.title,e.reason].filter(Boolean).join(' · ')));
 if(e.payment)box.append(line(e.payment.date+' · '+methodLabel(e.payment.method),money(e.payment.amount)),info(e.payment.reason||''));
 if(e.action==='status_changed')box.append(info(repairStatusLabel(e.beforeStatus)+' → '+repairStatusLabel(e.afterStatus)));
 const log=fold('အသေးစိတ်',e.before?div('detail','မပြင်မီ\n'+descriptions(e.before)+'\n\nပြင်ပြီးနောက်'):null,div('detail',descriptions(s)));
 for(const m of e.stockMoves||[])log.append(line(m.name,m.from+' → '+m.to));
 box.append(log);
 const r=byId.get(e.targetId);if(r&&isTicket(r)&&!r.deletedAt)box.append(btn('မူရင်းမှတ်တမ်း',()=>go('ticket',{id:r.id}),'link'));
 return box;
}
function customerView(){
 if(view.name==='profile'){
  const c=people.find(x=>x.key===view.key);
  if(!c){body.append(info('မူလမှတ်တမ်း ပြောင်းလဲသွားပါပြီ။ Customer စာရင်း ပြန်ဖွင့်ပါ။'));return}
  body.append(card(head(c.name||'အမည်မပါ',c.phone||'ဖုန်းမပါ','blue'),info('ဖုန်းပြင် '+c.repairs+' ကြိမ် · အရောင်း '+c.sales+' ဘောင်ချာ'),
   line('အရောင်းတန်ဖိုး',money(c.total)),line('ပြင်ခနှင့် အရောင်း ရပြီးငွေ',money(c.paid),'green'),line('ကျန်ငွေ',money(c.due),'gold'),
   c.unknown?info('ငွေစာရင်းမစုံသေး '+c.unknown+' ခု'):null,
   linked(c)?buttons(...['repair','sale'].map(k=>editBtn(k==='repair'?'ဖုန်းလက်ခံမယ်':'အရောင်းမှတ်မယ်',()=>go('edit',{kind:k,contact:{name:c.name,phone:c.phone}})))):info('နာမည်နှင့် နံပါတ်စုံအောင် မူရင်းမှတ်တမ်းမှာ ပြင်နိုင်တယ်။')));
  limited(body,c.records,ticketCard);return;
 }
 const found=people.filter(c=>(!view.filter||(linked(c)?'linked':'single')===view.filter)&&c.records.some(r=>matches(r,view.q)));
 body.append(info('နာမည်နဲ့ ဖုန်းနံပါတ် နှစ်ခုလုံးတူမှ ပေါင်းထားတယ်။ Customer '+found.filter(linked).length+' ဦး · အချက်အလက်မစုံ '+found.filter(c=>!linked(c)).length+' ခု'));
 limited(body,found,c=>card(head(nameLine(c),linked(c)?c.lastDate:'မစုံသေး','blue'),info('ဖုန်းပြင် '+c.repairs+' ကြိမ် · အရောင်း '+c.sales+' ဘောင်ချာ'),
  line('အရောင်း '+money(c.total),'ကျန် '+money(c.due),'gold'),btn('မှတ်တမ်း ကြည့်မယ်',()=>go('profile',{key:c.key}),'wide')));
}
function commerce(inRange){
 const stock=view.name==='stock',q=view.q,f=view.filter;
 const rows=stock?products.filter(p=>matches(p,q)&&(!f||(f==='low'?low(p):!p.stock))):list.filter(r=>r.kind==='expense'&&inRange(r.date)&&matches(r,q)).sort(recent);
 body.append(editBtn(stock?'＋ ပစ္စည်းအသစ်':'＋ အသုံးစရိတ်မှတ်မယ်',()=>go(stock?'product':'expense'),'primary wide'),
  info(stock?rows.length+' မျိုး · လက်ကျန်အရင်း '+money(sum(rows,p=>p.stock*p.cost)):'အသုံးစရိတ် '+money(sum(rows.filter(live),r=>r.amount))));
 limited(body,rows,r=>stock?card(head(r.name,r.stock+' ခု',low(r)?'gold':'green'),info(r.sku+' · အနည်းဆုံး '+r.minimum+(r.showInCatalog?' · ဈေးစာရင်းတွင် ပြမည်':'')),
  line('အရင်း '+money(r.cost),'ရောင်းဈေး '+money(r.price)),buttons(editBtn('Stock ထပ်ဖြည့် / ပြင်',()=>go('product',{id:r.id})),btn('History',()=>go('history',{q:r.id}))),
  low(r)?div('warning',r.stock?'လက်ကျန် နည်းနေပြီ':'လက်ကျန် ကုန်နေပြီ'):null):
  card(head(r.title,money(r.amount)),info([r.date,r.category,r.voided?'ပယ်ဖျက်ပြီး':''].join(' · ')),
   buttons(live(r)?editBtn('ပြင်မယ်',()=>go('expense',{id:r.id})):null,actionButton(r,r.voided?'undo_cancelled':'cancelled'))));
}
function reportView(){
 const s=report(list,view.from,view.to);
 const bills=card(head('အရောင်းနှင့် ပြင်ခ','MMK','blue'),line('အရောင်း '+s.sales.length+' ဘောင်ချာ',money(s.income)),line('ပြန်အပ်ပြီး '+s.repairs.length+' လုံး',money(s.fees)),
  line('ကျသင့်ငွေ ပေါင်း',money(s.income+s.fees),'gold'),info('အရောင်းရက်နှင့် ဖုန်းပြန်အပ်ရက်အလိုက် တွက်ထားသည်။ မှတ်တမ်းဟောင်းမှာ ပြန်အပ်ရက်မရှိလျှင် လက်ခံရက်ကို သုံးထားသည်။'));
 if(PRO)bills.append(line('မှတ်ထားသည့် တိုက်ရိုက်အရင်း',money(s.direct)),line('ဆိုင်အသုံးစရိတ်',money(s.overhead)),line('ခန့်မှန်းအမြတ်',money(s.net),s.net<0?'bad':'green'),
  s.missing?div('warning','အရင်း သို့မဟုတ် ပြင်ခ မစုံသော ဘောင်ချာ '+s.missing+' ခုရှိလို့ အမြတ် မတွက်သေးပါ။'):info('အရောင်းနှင့် ပြင်ခမှ အရင်းနှင့် ဆိုင်အသုံးစရိတ် နုတ်ထားသည်။'));
 if(s.unknown)bills.append(info('ကာလအတွင်း မှတ်တမ်းတင်ထားပြီး ငွေရှင်းမှု မသိရသေး '+s.unknown+' ခု'));
 if(s.unpriced)bills.append(info('ပြင်ခ မသတ်မှတ်ရသေး '+s.unpriced+' ခု'));
 const cash=card(head('ငွေလက်ခံစာရင်း','ငွေရှင်းရက်အလိုက်','green'),line('လက်ခံငွေ',money(s.received)),line('ပြန်အမ်းငွေ',money(s.refunds)),
  line('အမ်းငွေနုတ်ပြီး',money(s.collected),'green'),...[...s.byMethod].map(([key,v])=>line(methodLabel(key),money(v))));
 if(PRO)cash.append(line('ဆိုင်အသုံးစရိတ် နုတ်ပြီး',money(s.collected-s.overhead)),info('Stock ဝယ်ငွေနှင့် အရင်းပေးချေမှု မပါဝင်ပါ။'));
 cash.append(info('ကြိုတင်ငွေ ပါဝင်သည်။ ငွေလက်ခံမှု မသိရသေးသည့် မှတ်တမ်းဟောင်းများ မပါဝင်ပါ။'));
 const best=card(head('အရောင်းရဆုံး ပစ္စည်းများ'),...s.best.slice(0,12).map(x=>line(x.name+' · '+x.qty+' ခု',money(x.revenue))));
 body.append(cash,bills);if(s.best.length)body.append(best);
 body.append(info('ပယ်ဖျက်ထားသော၊ ဖျက်ပုံးရှိသော မှတ်တမ်းများ ဖယ်ထားသည်။ မြန်မာစံတော်ချိန်ဖြင့် တွက်သည်။'),btn('စာရင်းထုတ်ရန် · CSV',()=>exportCSV(s),'wide'));
}

// forms
function contacts(f){
 const raw=f.elements,phone=cleanPhone(raw.phone.value),name=normalizeSearch(raw.name.value),number=canonicalPhone(phone);
 const target=f.querySelector('.contactOptions');target.replaceChildren();
 if(!phone&&!name)return;
 const candidates=people.filter(linked);
 const exact=candidates.find(c=>canonicalPhone(c.phone)===number&&normalizeSearch(c.name)===name);
 if(exact){target.append(div('tip','မှတ်တမ်းရှိပြီး · '+nameLine(exact)+' · ကျန်ငွေ '+money(exact.due)));return}
 if(number&&name&&candidates.some(c=>canonicalPhone(c.phone)===number))target.append(div('warning','ဒီနံပါတ်နဲ့ အခြားနာမည်ရှိတယ်။ ဒီအတိုင်းသိမ်းရင် သီးခြားလူအဖြစ် ထားမယ်။'));
 if(phone&&!number&&digitsOnly(phone).length>=7)target.append(info('နံပါတ်ပုံစံကို စစ်ပါ။ မကိုက်ညီလျှင် သီးခြားထားမည်။'));
 const hits=candidates.filter(c=>(name&&searchIn(name,[c.name]))||(phone&&searchIn(phone,[c.phone],[c.phone]))).slice(0,4);
 if(hits.length)target.append(div('options',...hits.map(c=>btn(nameLine(c),()=>{raw.name.value=c.name;raw.phone.value=c.phone;formDirty=true;contacts(f)}))));
}
function addRow(part=false,x={},focus=false){
 const host=$(part?'partItems':'saleItems');
 if(host.children.length>=100)return notify('ဘောင်ချာတစ်ခုတွင် ၁၀၀ မျိုးအထိ ထည့်နိုင်သည်။',true);
 const row=div('item'),name=input('rowName',x.item),qty=input('qty',x.qty??1,'amount'),price=input('price',x.price,'amount'),cost=input('unitCost',x.cost,'amount');
 name.placeholder='ပစ္စည်းအမည်';price.placeholder='ရောင်းဈေး';cost.placeholder='မသိလျှင် ဗလာ';
 const picker=choose('stockId',{'':part?'Stock မှ ရွေးမယ်':'ကိုယ်တိုင်ရေးမယ် · လက်ကျန်မနုတ်ပါ',...Object.fromEntries(products.map(p=>[p.id,p.sku+' · '+p.name+' ('+p.stock+')']))},x.stockId||'');
 const remove=btn('ဖယ်မယ်',()=>{
  if(!part&&host.children.length===1)return notify('အနည်းဆုံး ပစ္စည်းတစ်ခု ထည့်ပါ။',true);
  row.remove();formDirty=true;calculate();
 },'danger');
 const total=div('amount');
 row.append(div('line',el('h3'),remove));
 if(PRO)row.append(label('Stock',picker));
 if(!part)row.append(label('ပစ္စည်းအမည်',name));
 row.append(div('grid',label('အရေအတွက်',qty),label(part?'တစ်ခုအရင်း (Ks)':'တစ်ခုဈေး (Ks)',part?cost:price)));
 if(!part)row.append(label('တစ်ခုအရင်း (Ks)',cost));
 row.append(total);host.append(row);
 function bind(){
  const product=byId.get(picker.value);
  name.readOnly=!!product;cost.readOnly=!!product;
  if(product){
   name.value=product.name;cost.value=product.cost;price.value=product.price;
  }else{name.value='';cost.value='';price.value=''}
  calculate();
 }
 name.readOnly=cost.readOnly=!!x.stockId;picker.onchange=bind;
 row.parts={name,qty,price,cost,picker,total};if(focus){formDirty=true;(PRO?picker:name).focus()}
 calculate();
}
function readRows(part){
 return [...$(part?'partItems':'saleItems').children].map((row,i)=>{
  const {name,qty,price,cost,picker,total}=row.parts;
  row.querySelector('h3').textContent=(part?'အပိုပစ္စည်း ':'ပစ္စည်း ')+(i+1);
  const stockId=picker.value,item=name.value.trim();
  
  if(!item||part&&!stockId||stockId&&!byId.has(stockId))throw Error('ပစ္စည်း '+(i+1)+' အမည် သို့မဟုတ် Stock ရွေးပါ။');
  const unit=amount(cost.value,'တစ်ခုအရင်း',!part&&!stockId);
  const n=amount(qty.value,'အရေအတွက်',false,1,1000000),p=part?unit:amount(price.value,'တစ်ခုဈေး');
  if(!Number.isSafeInteger(n*p)||!Number.isSafeInteger(n*unit))throw Error('ပမာဏ များလွန်းသည်။');
  total.textContent=money(n*p);
  const out={item,qty:n,cost:unit,stockId};
  if(!part)Object.assign(out,{price:p,lineTotal:n*p});
  return out;
 });
}
function calculate(){
 if(!activeKind)return;
 const f=activeKind==='repair'?repair:sale;
 const a=f.elements,mode=a.payMode.value;
 f.querySelector('.initialPayment').hidden=!!editing;
 f.querySelector('.firstAmount').hidden=mode!=='partial';f.querySelector('.method').hidden=mode==='none';
 $('partCount').textContent='('+$('partItems').children.length+')';
 let total=null;
 for(const [id,part] of [['partItems',true],['saleItems',false]]){
  [...$(id).children].forEach((row,i)=>{
   row.querySelector('h3').textContent=(part?'အပိုပစ္စည်း ':'ပစ္စည်း ')+(i+1);
   const {qty,cost,price,total}=row.parts;
   try{total.textContent=money(amount(qty.value,'',false,1)*amount((part?cost:price).value))}catch{total.textContent='—'}
  });
 }
 try{
  if(f===sale){total=sum(readRows(false),x=>x.lineTotal);$('saleTotal').textContent='စုစုပေါင်း '+money(total)}
  else{total=amount(a.fee.value,'ပြင်ခ',true);readRows(true)}
 }catch{if(f===sale)$('saleTotal').textContent='စုစုပေါင်း —'}
 const hint=f.querySelector('.payHint');
 if(editing){hint.textContent=tracked(editing)?'လက်ခံထားပြီး '+money(paid(editing))+' · ငွေထပ်ယူ / ပြန်အမ်းရန် အသေးစိတ်ထဲ ဝင်ပါ။':'ငွေရှင်းထားမှု မသိရသေးပါ။ အသေးစိတ်ထဲမှ သတ်မှတ်ပါ။';return}
 try{
  const received=mode==='full'?total:mode==='none'?0:amount(a.firstAmount.value);
  hint.textContent=total==null?(f===repair?'ပြင်ခ မသတ်မှတ်ရသေးလည်း စရံယူနိုင်သည်။':'ပစ္စည်းစာရင်း ဖြည့်ပါ။'):
   received>total?'လက်ခံငွေ များနေသည်။':'ရငွေ '+money(received)+' · ကျန်ငွေ '+money(total-received);
 }catch{hint.textContent='စရံ သို့မဟုတ် လက်ခံငွေ ဖြည့်ပါ။'}
}
function prepareEditor(){
 const kind=view.kind,r=view.id?byId.get(view.id):null;
 if(view.id&&!live(r)){back();notify(conflict,true);return}
 activeKind=kind;editing=r;
 const f=kind==='repair'?repair:sale;repair.hidden=f!==repair;sale.hidden=f!==sale;
 $('saleItems').replaceChildren();$('partItems').replaceChildren();$('partsArea').open=false;
 f.reset();const a=f.elements;a.date.value=today();a.date.max=today();a.phone.value='09';a.payMode.value=f===repair?'none':'full';
 if(r||view.contact){
  const source=r||view.contact;
  for(const key of ['date','name','phone','model','issue','serial','fee','cost','note','warranty'])if(a[key]&&source[key]!=null)a[key].value=source[key];
 }
 if(f===sale)for(const x of r?saleItemsOf(r):[{}])addRow(false,x);
 if(f===repair&&r?.parts?.length){$('partsArea').open=true;for(const x of r.parts)addRow(true,x)}
 $('formTitle').textContent=kind==='repair'?(r?'ဖုန်းမှတ်တမ်း ပြင်မယ်':'ဖုန်းလက်ခံမယ်'):(r?'အရောင်း ပြင်မယ်':'အရောင်းမှတ်မယ်');
 contacts(f);calculate();lockUI();
}
function readTicket(f){
 const raw=Object.fromEntries(new FormData(f)),r={kind:activeKind,date:checkDate(raw.date),name:raw.name.trim(),phone:cleanPhone(raw.phone),note:raw.note.trim(),warranty:raw.warranty.trim()};
 if(f===repair){
  Object.assign(r,{serial:raw.serial.trim(),model:raw.model.trim(),issue:raw.issue.trim(),fee:amount(raw.fee,'ပြင်ခ',true),cost:amount(raw.cost,'အခြားအရင်း',true),parts:readRows(true)});
  if(!r.name||!r.model||!r.issue)throw Error('နာမည်၊ Model နဲ့ Error ဖြည့်ပါ။');
  if(!editing)Object.assign(r,{repairStatus:'received',repairStatusNote:'',statusUpdatedAt:serverTimestamp(),statusUpdatedBy:owner});
 }else{
  const items=readRows(false),total=sum(items,x=>x.lineTotal);
  if(!items.length)throw Error('ပစ္စည်း ထည့်ပါ။');
  Object.assign(r,{items,total,item:items.map(x=>x.item).join(' / '),totalQty:sum(items,x=>x.qty),qty:items.length===1?items[0].qty:1,price:items.length===1?items[0].price:total});
 }
 if(!editing){
  r.paymentLog=[];
  const m=raw.payMode;
  if(m==='full'&&charge(r)==null)throw Error('အပြည့်ပေးချေလျှင် ပြင်ခ ဖြည့်ပါ။');
  if(m==='partial'||m==='full'&&charge(r)>0)r.paymentLog=payment(r,{method:raw.method,date:r.date,amount:m==='partial'?raw.firstAmount:charge(r)});
 }
 if(r.kind==='sale'||r.parts?.length)costs(r);
 if(editing&&charge(editing)!=null&&charge(r)==null&&paid(editing)>0)throw Error('ပေးထားငွေရှိလို့ ပြင်ခကို ဗလာ မထားနိုင်ပါ။');
 validateTicket({...editing,...r});
 return r;
}
for(const form of [repair,sale]){
 const change=e=>{formDirty=true;if(['name','phone'].includes(e.target.name))contacts(form);calculate()};
 form.oninput=form.onchange=change;
 form.onsubmit=e=>{
  e.preventDefault();if(busy)return;
  try{
   const r=readTicket(form),old=editing;
   if(!old&&debt(r)&&!canonicalPhone(r.phone)&&!confirm('ကျန်ငွေရှိပေမယ့် ဖုန်းနံပါတ် မပြည့်စုံပါ။ ဆက်သိမ်းမလား။'))return;
   const action=old?'edited':creation(r);
   write(()=>commit(old,r,action,r.paymentLog?.length?{payment:r.paymentLog[0]}:{}),id=>{
    if(old&&trail.at(-1)?.name==='ticket')back();else go('ticket',{id},true);
   });
  }catch(e){notify(e.message,true)}
 };
}
$('addSaleItem').onclick=()=>addRow(false,{},true);
$('addPart').onclick=()=>{if(!products.length)return notify('Stock ထဲတွင် ပစ္စည်းအရင်ထည့်ပါ။',true);addRow(true,{},true)};
$('issueSuggestions').onclick=e=>{
 const issue=e.target.dataset.issue;if(!issue)return;const a=repair.elements.issue;
 if(!a.value.includes(issue))a.value=[a.value.trim(),issue].filter(Boolean).join(' / ');formDirty=true;a.focus();
};

function sheet(){
 const n=view.name,r=byId.get(view.id),f=el('form','panel narrow'),d=today();
 if(view.id&&!live(r)){back();notify(conflict,true);return}
 body.append(f);f.oninput=f.onchange=()=>{formDirty=true};
 const dateField=()=>field('ရက်စွဲ','date',r?.date||d,'date');
 let submit;
 if(n==='settings'){
  const old=shop.id?shop:null;
  f.append(field('ဆိုင်အမည်','name',shop.name),field('ဖုန်းနံပါတ်','phone',shop.phone,'tel'),field('ဆိုင်လိပ်စာ','address',shop.address,'text',350),field('ဘောင်ချာအောက်ခြေစာသား','footer',shop.footer,'text',350));
  submit=x=>write(()=>commit(old,{kind:'shop',...x},'shop_changed',{},'shop-profile'));
 }
 if(n==='payment'){
  const legacy=!tracked(r),initial=legacy?'verify':due(r)===0?'refund':'pay';
  const type=choose('mode',legacy?{verify:'ရထားပြီးငွေ အတည်ပြုရန်'}:paid(r)>0?{pay:'ထပ်လက်ခံမယ်',refund:'ပြန်အမ်းမယ်'}:{pay:'လက်ခံမယ်'},initial);
  f.append(head(ticketName(r),refCode(r)),info(nameLine(r)),line('ကျသင့်ငွေ',money(charge(r))),line('လက်ခံပြီး',money(paid(r))),line('ကျန်ငွေ',money(due(r)),'gold'));
  if(legacy)f.append(div('warning','ယခင်က ရထားပြီးငွေနဲ့ တကယ်ရတဲ့ရက်ကို အတည်ပြုပါ။ လုံးဝမရသေးပါက 0 ရိုက်ပါ။ ရက်စွဲမသိသေးရင် မဖြည့်သေးပါနဲ့။'));
  f.append(label('လုပ်ဆောင်မှု',type),field('ငွေပမာဏ (Ks)','amount',!legacy&&due(r)>0?due(r):'','amount'),field('ငွေရှင်းရက်','date',legacy?r.date:d,'date'),
   label('ငွေပေးချေပုံ',choose('method',methodNames)),field('မှတ်ချက် / အမ်းရသည့်အကြောင်း','reason',''));
  type.onchange=()=>{f.elements.amount.value=''};
  submit=x=>{
   const refund=x.mode==='refund',zero=legacy&&amount(x.amount)===0;
   const paymentLog=zero?[]:payment(r,{...x,refund});
   const p=paymentLog.at(-1);
   if(!confirm((refund?'ငွေပြန်အမ်း ':'ငွေလက်ခံမှု အတည်ပြု ')+money(Math.abs(p?.amount||0))+' · '+x.date+' · '+methodLabel(x.method)+' ?'))return;
   write(()=>commit(r,{paymentLog},legacy?'verified':refund?'refund':'payment_received',{payment:p||null}));
  };
 }
 if(n==='change'){
  f.append(head(ticketName(r),nameLine(r)),info(payState(r)),label('အခြေအနေ',choose('status',Object.fromEntries(REPAIR_STATUSES.map(x=>[x.value,x.label])),repairStatusValue(r))),
   field('အကြောင်းရင်း / မှတ်ချက်','note',r.repairStatusNote,'text',500),field('ပြင်ခ (Ks) · အခမဲ့ဆို 0','fee',r.fee,'amount'));
  f.elements.status.onchange=()=>{f.elements.note.value=''};
  submit=x=>{
   const updated={...r,fee:amount(x.fee,'ပြင်ခ',true)};
   if(r.fee!=null&&updated.fee==null&&paid(r)>0)throw Error('ပြင်ခ ထည့်ပါ။');
   const patch=nextStatus(updated,x.status,x.note.trim());patch.fee=updated.fee;
   if((closed(r)||FINAL_REPAIR_STATUSES.has(x.status))&&!confirm(repairStatusLabel(x.status)+' · '+payState(updated)+' ။ ဆက်လုပ်မလား။'))return;
   write(()=>commit(r,patch,'status_changed',{beforeStatus:repairStatusValue(r),afterStatus:x.status,statusNote:patch.repairStatusNote}));
  };
 }
 if(n==='product'){
  f.append(field('ပစ္စည်းအမည်','name',r?.name),field('ပစ္စည်းကုဒ် (ဥပမာ USB-01)','sku',r?.sku),div('grid',field('တစ်ခုအရင်း (Ks)','cost',r?.cost,'amount'),field('တစ်ခုဈေး (Ks)','price',r?.price,'amount')));
  f.elements.sku.readOnly=!!r;
  if(r)f.append(info('လက်ရှိ '+fmt(r.stock)+' ခု'),label('လုပ်ဆောင်မှု',choose('mode',{add:'အရေအတွက် ထပ်ဖြည့်',count:'လက်တွေ့ရေတွက်ပြီး လက်ကျန်ပြင်'})));
  f.append(field(r?'အရေအတွက် · ဈေးပဲပြင်ရင် 0':'စလက်ကျန်','qty','','amount'),field('လက်ကျန်နည်း သတိပေးမည့် အရေအတွက်','minimum',r?.minimum,'amount'),field('အကြောင်းရင်း / မှတ်ချက်','reason',''));
  f.append(label('မျှဝေမည့် ဈေးနှုန်းစာရင်း',choose('catalogue',{no:'မပြပါ',yes:'လက်ကျန်ရှိရင် ပြမယ်'},r?.showInCatalog?'yes':'no')));
  submit=x=>{const patch=stockPatch(r,x);write(()=>commit(r,patch,r?'stock_changed':'stock_added',{reason:x.reason},'sku-'+patch.sku))};
 }
 if(n==='expense'){
  f.append(info('အရင်းထဲ ထည့်ပြီးသား ပစ္စည်းဖိုးနှင့် Stock ဝယ်ရင်းငွေကို ထပ်မထည့်ပါနှင့်။'),dateField(),
   label('အမျိုးအစား',choose('category',Object.fromEntries(['ဆိုင်ခန်းငှား','လစာ','မီး / ရေ / အင်တာနက်','သယ်ယူပို့ဆောင်ရေး','အထွေထွေ'].map(t=>[t,t])),r?.category)),
   field('အသေးစိတ်','title',r?.title),field('သုံးငွေ (Ks)','amount',r?.amount,'amount'));
  submit=x=>{const patch={kind:'expense',title:x.title.trim()||x.category,date:checkDate(x.date),category:x.category,amount:amount(x.amount,'သုံးငွေ',false,1)};
   write(()=>commit(r,patch,r?'edited':'expense_added'))};
 }
 const save=editBtn('သိမ်းမယ်',null,'primary wide');save.type='submit';f.append(save);
 f.onsubmit=e=>{e.preventDefault();try{submit(Object.fromEntries(new FormData(f)))}catch(err){notify(err.message,true)}};
 lockUI();
}

// export
// Public outputs are allowlisted. Internal notes, unit costs and the rest of the ledger stay private.
// Customer receipts. All renderers consume this allowlist. Never export an entire ticket.
function receiptModel(r){
 const sale=r.kind==='sale',done=!sale&&closed(r);
 const total=charge(r),received=paid(r),balance=due(r);
 const methods=[...new Set((r.paymentLog||[]).filter(p=>p.amount>0).map(p=>methodLabel(p.method)))];
 const status=received==null?'ငွေရှင်းမှု မသိရသေး':total==null?(received>0?'စရံပေးပြီး':'ပြင်ခ မသတ်မှတ်ရသေး'):
    balance===0?'ငွေရှင်းပြီး':balance<0?'ပိုပေးထားသည်':received?'တစ်စိတ်တစ်ပိုင်း ပေးပြီး':'ငွေပေးရန်ကျန်';
 const rows=sale?saleItemsOf(r).map(x=>({item:x.item,qty:x.qty,price:x.price,amount:x.qty*x.price})):[];
 const fields=sale?[]:[['ဖုန်းအမျိုးအစား',r.model],['ပြဿနာ',r.issue],['အခြေအနေ',repairStatusLabel(repairStatusValue(r)).split(' (')[0]],
  ['ပြန်အပ်ရက်',done?r.closedDate:'']].filter(x=>x[1]);
 return {
  store:String(shop.name||'').trim()||'MY LIFE OS',trade:'ဖုန်းအမျိုးမျိုးပြုပြင် ရောင်းဝယ်ရေး',
  contact:cleanPhone(shop.phone),address:String(shop.address||'').trim(),
  heading:sale?'အရောင်းဘောင်ချာ':done?'ဖုန်းပြန်အပ်ဘောင်ချာ':'ဖုန်းလက်ခံဘောင်ချာ',
  english:sale?'SALES RECEIPT':done?'DEVICE RETURN':'SERVICE RECEIPT',
  code:refCode(r),date:r.date||'—',customer:String(r.name||'').trim(),phone:cleanPhone(r.phone),
  customerLabel:sale?'ဝယ်ယူသူ':'အပ်နှံသူ',sale,fields,rows,total,received,balance,status,
  method:received>0&&methods.length?methods.join(' / '):'',
  warranty:String(r.warranty||'').trim(),footer:String(shop.footer||'').trim()||'အားပေးမှုအတွက် ကျေးဇူးတင်ပါတယ်။'
 };
}
function receiptText(m){
 const lines=[m.store,m.trade,m.contact,m.address,'\n'+m.heading,m.code+'  ·  '+m.date,
  m.customer?m.customerLabel+'  '+m.customer:'',m.phone?'ဖုန်း  '+m.phone:''];
 if(m.sale)m.rows.forEach((x,i)=>lines.push('\n'+(i+1)+'. '+x.item,fmt(x.qty)+' × '+money(x.price)+' = '+money(x.amount)));
 else for(const [k,v] of m.fields)lines.push(k+'  '+v);
 lines.push('\nကျသင့်ငွေ  '+(m.total==null?'မသတ်မှတ်ရသေး':money(m.total)));
 if(m.received!=null)lines.push((m.total==null?'စရံငွေ':'ပေးပြီးငွေ')+'  '+money(m.received));
 if(m.balance!=null)lines.push((m.balance<0?'ပိုပေးငွေ':'ကျန်ငွေ')+'  '+money(Math.abs(m.balance)));
 lines.push([m.status,m.method].filter(Boolean).join(' · '));
 if(m.warranty)lines.push('\nအာမခံ  '+m.warranty);
 lines.push('\n'+m.footer);
 return lines.filter(Boolean).join('\n');
}
function receipt(r){return receiptText(receiptModel(r))}

// Two paths implement the phone and open spanner in the shop's mark. The same
// geometry goes into the DOM and standalone SVG. No network or font dependency.
const slipEmblem=[
 ['#112c46','M965 385V249C965 162 896 94 809 94H390C304 94 236 163 236 249V997Q236 1037 264 1066L334 1138C364 1169 406 1169 441 1135C418 1109 421 1068 446 1041L574 899Q541 899 509 930L384 1054L315 980V290C315 257 340 233 372 233H827C859 233 884 258 884 290V404Q923 385 965 385ZM528 153H689A16.5 16.5 0 0 1 689 186H528A16.5 16.5 0 0 1 528 153Z'],
 ['#e29a21','M992 421C999 423 999 429 994 434L902 523Q881 544 900 564L945 608Q963 625 979 606L1063 503Q1071 493 1078 505C1114 566 1104 645 1045 694Q983 746 904 731Q895 729 890 736L535 1131C509 1160 469 1164 441 1135C418 1109 421 1068 446 1041L786 658Q794 648 789 635C739 510 862 383 992 421ZM476 1072A32 32 0 1 0 540 1072A32 32 0 1 0 476 1072Z']
];
function slipMark(cx,top,height,mono,watermark=false){
 const scale=height/1067;
 const transform='translate('+cx+' '+top+') scale('+scale+') translate(-668 -94)';
 return slipEmblem.map(([ink,d])=>({tag:'path',attrs:{
  d,transform,fill:mono?'#111111':ink,'fill-rule':'evenodd',stroke:'none',
  opacity:watermark?0.10:1,'aria-hidden':'true','pointer-events':'none',
  class:watermark?'ml-watermark':'ml-emblem'
 }}));
}

// Shared vector page layout for the screen, print, PDF and image export.
// Measure with the device's own Myanmar typeface and wrap long words by grapheme.
const slipFont='Inter, "Segoe UI", Arial, "Myanmar Text", "Noto Sans Myanmar", "Myanmar Sangam MN", sans-serif';
function receiptPages(m,roll=false,ctx=document.createElement('canvas').getContext('2d')){
 const W=roll?360:760,M=roll?14:36,R=W-M,C=R-M,limit=roll?1220:1020;
 const navy=roll?'#111111':'#132840',ink=roll?'#000000':'#172f49',muted=roll?'#222222':'#53687d';
 const rule=roll?'#606060':'#d6e0e8',accent=roll?'#111111':'#e3ad42',soft=roll?'#ffffff':'#f2f6fa';
 const yes=m.balance===0,unknown=m.balance==null;
 const tone=roll?'#111111':yes?'#087352':unknown?navy:'#954709';
 const tint=roll?'white':yes?'#e4f6ef':unknown?'#eaf0f6':'#fff1dc';
 const widths=new Map(),pages=[];
 const seg=typeof Intl.Segmenter==='function'?new Intl.Segmenter('my',{granularity:'grapheme'}):null;
 const wordSeg=typeof Intl.Segmenter==='function'?new Intl.Segmenter('my',{granularity:'word'}):null;
 let ops=[],y=0,table=false,stamp=null,headerEnd=0;
 function measure(s,sz,w){
  const key=[sz,w,s].join('|');
  if(!widths.has(key)){
   ctx.font=w+' '+sz+'px '+slipFont;
   widths.set(key,ctx.measureText(s).width);
  }
  return widths.get(key);
 }
 function wrap(raw,max,sz=17,w=400){
  const lines=[];
  for(const p of String(raw??'').split(/\r?\n/)){
   if(!p.trim()){lines.push('');continue}
   let run='';
   const add=x=>{
    if(run&&measure(run+x,sz,w)>max*.965){lines.push(run.trimEnd());run=''}
    run+=run?x:x.trimStart();
   };
   const tokens=wordSeg?Array.from(wordSeg.segment(p),x=>x.segment):p.split(/(\s+)/);
   for(const part of tokens){
    if(measure(part,sz,w)<=max*.965){add(part);continue}
    const units=seg?Array.from(seg.segment(part),x=>x.segment):Array.from(part);
    for(const unit of units)add(unit);
   }
   if(run)lines.push(run.trimEnd());
  }
  return lines.length?lines:[''];
 }
 function draw(tag,attrs,content){ops.push({tag,attrs,content})}
 function rect(x,y,width,height,fill,rx=0){draw('rect',{x,y,width,height,fill,rx,stroke:'none'})}
 function line(x,a,b,c,color=rule,weight=1){draw('line',{x1:x,y1:a,x2:b,y2:c,stroke:color,'stroke-width':weight})}
 function art(d,stroke,size,x,b,scale=1){
  draw('path',{d,transform:'translate('+x+' '+b+') scale('+scale+')',fill:'none',stroke,'stroke-width':size,'stroke-linecap':'round','stroke-linejoin':'round'});
 }
 function text(raw,x,baseline,sz=17,w=400,fill=ink,align='start',max=0,extra=0){
  const s=String(raw??'');if(!s)return;
  const natural=measure(s,sz,w)+extra*s.length;
  const size=max&&natural>max?Math.max(1,Math.floor(sz*max/natural*10)/10):sz;
  const attrs={x,y:baseline,fill,stroke:'none','font-family':slipFont,'font-size':size,'font-weight':w,'text-anchor':align};
  if(extra)attrs['letter-spacing']=extra;
  draw('text',attrs,s);
 }
 function right(s,x,y,sz,w,fill,max){text(s,x,y,sz,w,fill,'end',max)}
 function mid(s,x,y,sz,w,fill,max){text(s,x,y,sz,w,fill,'middle',max)}
 // Burmese marks can extend well below the baseline. Reserve their ink bounds.
 function storeTitle(sz){
  const myanmar=/[\u1000-\u109f\uaa60-\uaa7f\ua9e0-\ua9ff]/u.test(m.store);
  const pad=roll?14:18;
  if(myanmar)y+=roll?5:4;
  for(const s of wrap(m.store,C,sz,700)){
   mid(s,W/2,y+sz,sz,700,navy,C);
   ctx.font='700 '+sz+'px '+slipFont;
   const descent=Math.max(ctx.measureText(s).actualBoundingBoxDescent||0,myanmar?sz*.5:0);
   y+=sz+Math.max(pad,Math.ceil(descent)+(roll?10:13));
  }
 }
 function tradeLine(b,compact=false){
  const sz=roll?14:compact?14:17;
  const cap=roll?C-6:C-125;
  mid(m.trade,W/2,b,sz,700,navy,cap);
  if(!roll){
   const dx=Math.min(measure(m.trade,sz,700),cap)/2+16;
   for(const side of [-1,1])line(W/2+side*dx,b-6,W/2+side*(dx+34),b-6,accent,2);
  }
 }
 function addPage(){
  // A single decoration per sheet, even if only rows or a note are carried over.
  if(!stamp){
   const h=Math.min(roll?92:132,Math.max(32,y-headerEnd-8));
   stamp=slipMark(W/2,Math.max(headerEnd,y-h-5),h,roll,true);
  }
  const panel=ops.findIndex(op=>!roll&&op.tag==='rect'&&op.attrs.fill===soft);
  ops.splice(panel+1,0,...stamp);
  pages.push({width:W,height:Math.ceil(y)+(roll?28:38),ops});
  ops=[];table=false;stamp=null;
 }
 function more(){
  addPage();
  rect(0,0,W,roll?2:5,navy);rect(W/2-54,0,108,roll?2:5,accent);
  mid(m.store,W/2,32,roll?16:20,700,navy,C);
  ops.push(...slipMark(W/2,52,33,roll));
  right(m.code,R,74,roll?14:17,700,navy,C*.39);
  tradeLine(110,true);
  line(M,126,R,126);y=137;headerEnd=126;
 }
 function need(h){if(y+h>limit)more()}
 function paragraph(lines,x,step,sz,w,color,max){
  for(const s of lines){need(step+2);text(s,x,y+sz,sz,w,color,'start',max);y+=step}
 }
 function top(){
  if(roll){
   y=9;storeTitle(23);
   ops.push(...slipMark(W/2,y,43,true));y+=52;
   tradeLine(y+15);y+=32;
   for(const s of [m.contact,m.address].filter(Boolean)){
    for(const z of wrap(s,C,15)){mid(z,W/2,y+15,15,400,ink,C);y+=25}
   }
   line(M,y+4,R,y+4,ink,1.5);y+=15;headerEnd=y;
   mid(m.heading,W/2,y+17,18,700,ink,C);y+=34;
   text(m.code,M,y+15,15,700,ink,'start',C*.55);right(m.date,R,y+15,15,400,ink,C*.41);
   y+=28;
   if(m.customer||m.phone)paragraph(wrap([m.customer,m.phone].filter(Boolean).join('  ·  '),C,16,700),M,28,16,700,ink,C);
   y+=6;return;
  }
  rect(0,0,W,7,navy);rect(W/2-85,0,170,7,accent);
  y=23;
  const titleSize=measure(m.store,31,700)>C*.96?25:31;
  storeTitle(titleSize);
  // Shop name always precedes the full-colour emblem on the same centre line.
  const logoTop=y;
  ops.push(...slipMark(W/2,logoTop,76,false));
  const contactWidth=250;
  const phones=m.contact?wrap(m.contact,contactWidth,16):[];
  const streets=m.address?wrap(m.address,contactWidth,15):[];
  const fullAddress=streets.length>2;
  const hasContact=phones.length+streets.length>0;
  if(hasContact){
   const cy=logoTop+38;
   text(m.english,R,cy-10,12,700,muted,'end',258,1.6);
   right(m.heading,R,cy+23,23,700,navy,267);
   const n=phones.length+(fullAddress?0:streets.length);
   y=cy-Math.min(38,n*13);
   if(phones.length){
    art('M4 1H7L9 6L6 8Q8 13 13 15L15 12L20 14V17Q20 20 16 20Q3 17 1 5Q1 1 4 1Z',muted,1.8,M,y+3,.76);
    paragraph(phones,M+24,27,16,400,ink,contactWidth);
   }
   if(streets.length&&!fullAddress){
    art('M10 21Q2 13 2 8A8 8 0 1 1 18 8Q18 13 10 21ZM13 8A3 3 0 1 1 7 8A3 3 0 1 1 13 8',muted,1.8,M,y+3,.76);
    paragraph(streets,M+24,26,15,400,muted,contactWidth);
   }
   y=Math.max(y,logoTop+76);
  }else{
   y=logoTop+76;
   text(m.english,M,y-29,12,700,muted,'start',253,1.6);
   right(m.heading,R,y-29,23,700,navy,267);
  }
  tradeLine(y+31);y+=39;
  if(fullAddress){
   y+=7;
   for(const s of wrap(m.address,C,15)){mid(s,W/2,y+15,15,400,muted,C);y+=26}
  }
  y+=20;line(M,y,R,y);headerEnd=y;y+=21;
  const base=y;
  text(m.customerLabel,M,base+14,15,400,muted);
  text('ဘောင်ချာအမှတ်',R-274,base+18,15,400,muted);
  right(m.code,R,base+18,17,700,navy,150);
  text(m.sale?'ရက်စွဲ':'လက်ခံရက်',R-274,base+51,15,400,muted);
  right(m.date,R,base+51,17,400,navy,150);
  y+=28;
  if(m.customer)paragraph(wrap(m.customer,C-304,20,700),M,32,20,700,ink,C-304);
  if(m.phone||!m.customer)paragraph(wrap(m.phone||'—',C-304,16),M,26,16,400,muted,C-304);
  y=Math.max(y,base+64)+17;
 }
 function tableHeader(){
  if(roll){
   line(M,y,R,y,ink,1.4);text('ပစ္စည်းနှင့် အရေအတွက်',M,y+24,15,700,ink,'start',205);
   right('တန်ဖိုး (Ks)',R,y+24,15,700,ink,115);line(M,y+36,R,y+36,ink);y+=36;
  }else{
   rect(M,y,C,49,navy,7);const base=y+31;
   mid('စဉ်',M+24,base,15,700,'#fff',32);
   text('ပစ္စည်းအမည်',M+54,base,16,700,'#fff');
   mid('အရေအတွက်',M+357,base,15,700,'#fff',102);
   right('တစ်ခုဈေး',M+520,base,15,700,'#fff',104);
   right('တန်ဖိုး (Ks)',R-16,base,15,700,'#fff',132);y+=49;
  }
  table=true;
 }
 function itemRow(x,i){
  const itemWidth=roll?C:237,sz=roll?16:17;
  const names=wrap(x.item||'—',itemWidth,sz,roll?700:400),step=roll?26:28;
  let h=(roll?47:26)+step*names.length;
  need(h+(table?0:55));
  if(!table)tableHeader();
  if(roll){
   for(const s of names){text(s,M,y+24,sz,700,ink,'start',C);y+=step}
   text(fmt(x.qty)+' × '+fmt(x.price),M,y+25,15,400,ink,'start',C*.53);
   right(fmt(x.amount),R,y+25,17,700,navy,C*.45);
   y+=39;
  }else{
   const baseline=y+33;
   mid(i+1,M+24,baseline,15,400,muted,38);
   names.forEach((s,j)=>text(s,M+54,baseline+j*step,sz,400,ink,'start',itemWidth));
   mid(fmt(x.qty),M+357,baseline,17,400,ink,96);
   right(fmt(x.price),M+520,baseline,17,400,ink,110);
   right(fmt(x.amount),R-16,baseline,17,700,navy,132);
   y+=h;
  }
  line(M,y,R,y);
 }
 function jobRows(){
  const cap=roll?16:17,lw=roll?118:178;
  function labelBar(){
   if(!roll){rect(M,y,C,46,navy,7);text('ဖုန်းပြင်ဆင်မှု အချက်အလက်',M+17,y+29,16,700,'#fff');y+=46}
   else line(M,y,R,y,ink);
  }
  labelBar();
  for(const [k,v] of m.fields){
   const ww=C-lw-(roll?0:18),lines=wrap(v,ww,cap,400);
   let a=0;
   while(a<lines.length){
    if(y+59>limit){more();labelBar()}
    const take=Math.min(lines.length-a,Math.max(1,Math.floor((limit-y-21)/29)));
    text(k,M+(roll?0:16),y+29,roll?14:16,400,muted,'start',lw-(roll?9:27));
    for(let j=0;j<take;j++)text(lines[a+j],M+lw,y+29+j*29,cap,400,ink,'start',ww);
    a+=take;y+=21+take*29;line(M,y,R,y);
   }
  }
 }
 function summary(){
  const amounts=[['ကျသင့်ငွေ',m.total==null?'မသတ်မှတ်ရသေး':money(m.total)]];
  if(m.received!=null)amounts.push([m.total==null?'စရံငွေ':'ပေးပြီးငွေ',money(m.received)]);
  if(!unknown)amounts.push([m.balance<0?'ပိုပေးငွေ':'ကျန်ငွေ',money(Math.abs(m.balance))]);
  need((roll?77:29)+Math.max(88,amounts.length*39));
  const x=roll?M:R-274,end=roll?R:R-16;
  const before=y;
  y+=18;
  if(!roll){
   rect(M,y+2,Math.min(244,Math.max(147,68+measure(m.status,16,700))),47,tint,23);
   if(yes){
    art('M20 10A10 10 0 1 1 0 10A10 10 0 1 1 20 10M5 10L9 14L15 6',tone,2,M+17,y+15);
   }else{
    art('M20 10A10 10 0 1 1 0 10A10 10 0 1 1 20 10M10 4V10L15 13',tone,2,M+17,y+15);
   }
   text(m.status,M+48,y+31,16,700,tone,'start',177);
   if(m.method){text('ပေးချေပုံ',M+2,y+82,15,400,muted,'start',83);text(m.method,M+90,y+82,16,700,ink,'start',201)}
  }
  const origin=y;
  amounts.forEach(([k,v],i)=>{
   const emphasis=!i||i===2;
   if(i===2){line(x,y+1,end,y+1,rule);y+=9}
   const color=i===2?tone:emphasis?ink:muted;
   text(k,x,y+22,roll?15:16,emphasis?700:400,color,'start',roll?102:123);
   const valueWidth=roll?217:end-x-Math.min(123,measure(k,16,emphasis?700:400))-12;
   right(v,end,y+22,emphasis?(roll?20:23):18,emphasis?700:400,color,valueWidth);
   y+=roll?33:35;
  });
  if(roll){
   mid([m.status,m.method].filter(Boolean).join(' · '),W/2,y+23,16,700,ink,C);y+=38;
  }else y=Math.max(y,origin+(m.method?98:63));
  y+=8;
  // Keep the mark below the items, underneath the ink, clear of the prices.
  const h=Math.min(roll?92:116,y-before-14);
  stamp=slipMark(W/2,before+(y-before-h)/2-(roll?11:0),h,roll,true);
 }
 function endNotes(){
  const pad=roll?0:18,iconSpace=roll?0:36;
  if(m.warranty){
   const space=C-pad*2-iconSpace,sz=roll?15:16,parts=wrap(m.warranty,space,sz);
   const ht=parts.length*27+61;
   need(ht+8);
   if(!roll){
    rect(M,y,C,ht,soft,9);
    art('M11 1L21 5V12Q21 20 11 25Q1 20 1 12V5ZM6 12L10 16L16 9',navy,1.9,M+18,y+16,.96);
   }else line(M,y,R,y,ink);
   text('အာမခံ',M+pad+iconSpace,y+32,16,700,ink);
   y+=43;
   paragraph(parts,M+pad+iconSpace,27,sz,400,ink,space);y+=18;
  }
  const sz=roll?14:15,lines=wrap(m.footer,C-(roll?0:14),sz);
  need(27*lines.length+36);y+=17;
  line(M,y,R,y,rule);
  if(!roll)rect(W/2-29,y-1,58,3,accent);
  y+=16;
  for(const s of lines){mid(s,W/2,y+sz,sz,400,muted,C);y+=27}
  y+=2;
 }
 top();
 if(m.sale)m.rows.forEach(itemRow);else jobRows();
 summary();endNotes();addPage();
 for(const [i,p] of pages.entries()){
  if(pages.length>1){
   ops=p.ops;
   right((i+1)+' / '+pages.length,R,p.height-11,roll?12:13,400,muted);
   if(i+1<pages.length)text(m.code,M,p.height-11,roll?12:13,400,muted);
  }
  p.ops.unshift({tag:'rect',attrs:{width:W,height:p.height,fill:'#ffffff',stroke:'none'}});
 }
 return pages;
}
// Escape XML text and attributes before creating the self-contained vector.
function voucherXML(s){
 const special={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'};
 return String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replace(/[&<>"']/g,k=>special[k]);
}
function receiptSVG(page,title){
 const {width,height,ops}=page;
 const parts=ops.map(({tag,attrs,content})=>{
  const attr=Object.entries(attrs).map(([k,v])=>k+'="'+voucherXML(v)+'"').join(' ');
  return '<'+tag+' '+attr+(content==null?'/>':'>'+voucherXML(content)+'</'+tag+'>');
 });
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'" role="img" class="ml-slip"><title>'+voucherXML(title)+'</title>'+parts.join('')+'</svg>';
}
function vectorReceipt(page,title){
 const ns='http://www.w3.org/2000/svg';
 const make=(type,attrs,txt)=>{
  const node=document.createElementNS(ns,type);
  for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));
  if(txt!=null)node.textContent=txt;
  return node;
 };
 const root=make('svg',{xmlns:ns,width:page.width,height:page.height,viewBox:'0 0 '+page.width+' '+page.height,role:'img',class:'ml-slip','aria-label':title});
 root.append(make('title',{},title));
 for(const item of page.ops)root.append(make(item.tag,item.attrs,item.content));
 return root;
}
async function voucherPNG(page,title){
 const canvas=document.createElement('canvas'),scale=page.width===360?4:3;
 canvas.width=page.width*scale;canvas.height=page.height*scale;
 const raw=receiptSVG(page,title).replace('width="'+page.width+'" height="'+page.height+'"','width="'+canvas.width+'" height="'+canvas.height+'"');
 const url=URL.createObjectURL(new Blob([raw],{type:'image/svg+xml;charset=utf-8'}));
 try{
  const img=new Image();
  await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url});
  canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
  return await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('PNG')),'image/png'));
 }finally{URL.revokeObjectURL(url);canvas.width=canvas.height=0}
}
function stageReceipt(){
 const nodes=Array.from(document.querySelectorAll('#body .ml-page .ml-slip'));
 if(!nodes.length)return;
 $('printArea').replaceChildren(...nodes.map(node=>div('ml-print',node.cloneNode(true))));
}
window.addEventListener('beforeprint',stageReceipt);
function showReceipt(r){
 const model=receiptModel(r),full=receiptText(model),title=model.store+' · '+model.code;
 const size=view.receiptSize||'A5',roll=size==='80',pages=receiptPages(model,roll);
 const host=div('ml-wrap'),bar=div('ml-bar'),opts=div('ml-options');
 for(const [key,caption] of [['A5','A5'],['A4','A4'],['80','80 mm']]){
  const b=btn(caption,()=>{view.receiptSize=key;paint()},key===size?'ml-chosen':'');
  b.setAttribute('aria-pressed',String(key===size));opts.append(b);
 }
 opts.setAttribute('aria-label','စာရွက်အရွယ်');opts.setAttribute('role','group');
 const policy=el('style');
 const pageHeight=Math.ceil(Math.max(...pages.map(p=>p.height))*72/360)+6;
 const spec=roll?'size:80mm '+pageHeight+'mm;margin:2mm 4mm':size==='A4'?'size:A4 portrait;margin:12mm':'size:A5 portrait;margin:8mm';
 policy.textContent='@media print{@page{'+spec+'}#printArea .ml-print{width:'+(roll?72:size==='A4'?186:132)+'mm}}';
 bar.append(opts,btn('Print / PDF',()=>{stageReceipt();window.print()},'primary'));
 host.append(policy,bar);
 const fileName=i=>model.code+(pages.length>1?'-'+(i+1):'')+'.png';
 const savePNG=async i=>{
  try{
   const image=await voucherPNG(pages[i],title);
   if(!host.isConnected)return;
   download(fileName(i),image,'image/png');
  }catch{notify('PNG ဖိုင်မထုတ်နိုင်ပါ။ Print / PDF ဖြင့် သိမ်းနိုင်ပါတယ်။',true)}
 };
 const copy=async()=>{
  try{await navigator.clipboard.writeText(full);notify('ဘောင်ချာစာသား ကူးပြီးပါပြီ။')}
  catch{prompt('ဘောင်ချာစာသားကို ကူးပါ။',full)}
 };
 const share=async()=>{
  try{
   if(pages.length===1&&navigator.canShare&&typeof File==='function'){
    let file;
    try{file=new File([await voucherPNG(pages[0],title)],fileName(0),{type:'image/png'})}catch{}
    if(!host.isConnected)return;
    if(file&&navigator.canShare({files:[file]})){await navigator.share({title,files:[file]});return}
   }
   await navigator.share({title,text:full});
  }catch(e){if(e.name!=='AbortError')notify('မျှဝေ၍ မရပါ။ PNG သိမ်းပြီး ပို့နိုင်ပါတယ်။',true)}
 };
 pages.forEach((page,i)=>{
  const sheet=div('ml-page'+(roll?' ml-roll':''),vectorReceipt(page,title));
  host.append(sheet);
  if(pages.length>1)host.append(btn('စာမျက်နှာ '+(i+1)+' / '+pages.length+' · PNG သိမ်းမယ်',()=>savePNG(i),'ml-each'));
 });
 const actions=div('ml-actions',pages.length===1?btn('PNG သိမ်းမယ်',()=>savePNG(0)):null,btn('စာသားကူးမယ်',copy),navigator.share?btn('မျှဝေမယ်',share):null);
 host.append(actions,info(roll?'ပရင်တာမှာ 80 mm စာရွက်ကို ရွေးပါ။':'ဖောက်သည် အချက်အလက်ပါလို့ မမျှဝေမီ လက်ခံမယ့်သူကို စစ်ပါ။'));
 host.append(el('pre','ml-a11y',full));body.append(host);
}
function catalogue(){
 const items=products.filter(r=>r.showInCatalog===true&&r.stock>0);
 return ['ဈေးနှုန်းစာရင်း · '+today(),...items.map(r=>r.name+'   '+money(r.price)),!items.length?'မျှဝေရန် ပစ္စည်း မရှိသေးပါ။':''].filter(Boolean).join('\n');
}
function showPaper(text){
 const title=shop.name||'MY LIFE OS',message=[shop.phone,shop.address,'\n'+text].filter(Boolean).join('\n');
 const paper=div('paper',el('strong','',title),message);
 const full=title+'\n'+message;
 const copy=async()=>{try{await navigator.clipboard.writeText(full);notify('ကူးယူပြီးပြီ။')}catch{prompt('စာသားကို ကူးယူပါ။',full)}};
 const share=async()=>{try{await navigator.share({title,text:full})}catch(e){if(e.name!=='AbortError')await copy()}};
 body.append(paper,buttons(btn('Print / PDF',()=>{$('printArea').replaceChildren(paper.cloneNode(true));window.print()},'primary'),btn('Copy',copy),navigator.share?btn('Share',share):null));
 body.append(info(view.name==='catalog'?'Stock ပြင်သည့်နေရာမှ မျှဝေရန် ရွေးထားပြီး လက်ကျန်ရှိသည့် ပစ္စည်းများသာ ပြမည်။':'ဖောက်သည် အချက်အလက် ပါသဖြင့် မျှဝေမည့်သူ စစ်ပါ။'));
}
window.addEventListener('afterprint',()=>$('printArea').replaceChildren());
function download(name,content,type){
 const url=URL.createObjectURL(new Blob([content],{type})),a=el('a');
 a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function exportCSV(s){
 const rows=[['Type','Date','Reference','Description','Bill (Ks)','Direct cost (Ks)','Payment (Ks)','Method','Expense (Ks)']];
 for(const r of [...s.sales,...s.repairs])rows.push([r.kind,r.closedDate||r.date,refCode(r),ticketName(r),charge(r),costs(r),'','','']);
 for(const p of s.payments)rows.push([p.amount<0?'refund':'payment',p.date,refCode(p.ref),ticketName(p.ref),'','',p.amount,methodLabel(p.method),'']);
 for(const x of s.expenses)rows.push(['expense',x.date,x.id,x.title,'','','','',x.amount]);
 const protect=v=>'"'+(typeof v==='string'&&/^[\s\u0000-\u001f]*[=+\-@]/.test(v)?"'":'')+String(v??'').replace(/"/g,'""')+'"';
 download('Shop-'+(view.from||'all')+'-'+(view.to||'all')+'.csv','\uFEFF'+rows.map(row=>row.map(protect).join(',')).join('\r\n'),'text/csv;charset=utf-8');
}
function backupView(){
 body.append(card(head('Backup · JSON',list.length+' records'),div('warning','ဖုန်းနံပါတ်၊ မှတ်ချက်နဲ့ ငွေစာရင်းတွေ ပါတယ်။ ကိုယ်ပိုင်စက်မှာ သီးသန့်သိမ်းပါ။ GitHub ထဲ မတင်ပါနှင့်။'),
  info('Firebase မှ လက်ရှိရရှိထားတဲ့ စာရင်းနဲ့ History မိတ္တူဖြစ်တယ်။ အလိုအလျောက် ပြန်သွင်းခြင်း မပါသေးပါ။'),
  editBtn('JSON ဖိုင် သိမ်းမယ်',()=>{
   if(!synced)return;
   const data={app:'MY LIFE OS',version:VERSION,exportedAt:new Date().toISOString(),records:list};
   download('MY-LIFE-OS-'+today()+'.json',JSON.stringify(data,null,2),'application/json');
  },'primary wide')));
}

// login
const modelInput=$('repairModel'), brandOptions=$('brandOptions');
function hideBrands(){brandOptions.hidden=true;brandOptions.replaceChildren();modelInput.setAttribute('aria-expanded','false');}
function pickBrand(brand){modelInput.value=brand+' ';if(!$('editor').hidden&&!busy)formDirty=true;hideBrands();modelInput.focus();}
function showBrands(){const raw=modelInput.value;const q=raw.trim().toLowerCase();hideBrands();if(!q||raw!==raw.trim())return;const found=brandList.filter(b=>b.toLowerCase().startsWith(q));if(!found.length)return;for(const brand of found){const b=document.createElement('button');b.type='button';b.textContent=brand;b.addEventListener('click',()=>pickBrand(brand));brandOptions.append(b);}brandOptions.hidden=false;modelInput.setAttribute('aria-expanded','true');}
modelInput.addEventListener('input',showBrands);
modelInput.addEventListener('keydown',e=>{if(e.key==='Escape'){hideBrands();}else if(e.key==='ArrowDown'&&!brandOptions.hidden){e.preventDefault();brandOptions.querySelector('button')?.focus();}});
brandOptions.addEventListener('keydown',e=>{const buttons=[...brandOptions.querySelectorAll('button')],i=buttons.indexOf(document.activeElement);if(e.key==='Escape'){hideBrands();modelInput.focus();}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const n=i+(e.key==='ArrowDown'?1:-1);if(n<0)modelInput.focus();else buttons[Math.min(n,buttons.length-1)]?.focus();}});
$('brandWrap').addEventListener('focusout',e=>{if(e.relatedTarget&&!$('brandWrap').contains(e.relatedTarget))hideBrands();});
document.addEventListener('pointerdown',e=>{if(!$('brandWrap').contains(e.target))hideBrands();});
let authBusy=false;
const loginForm=$('loginForm'), pw=$('loginPassword');
function showPassword(show){pw.type=show?'text':'password';$('togglePassword').textContent=show?'Hide':'Show';$('togglePassword').setAttribute('aria-pressed',String(show));}
function setAuthBusy(v){authBusy=v;$('loginSubmit').disabled=v;$('resetPassword').disabled=v;}
function clearAuthMessages(){$('loginError').textContent='';$('resetNotice').textContent='';}
$('togglePassword').onclick=()=>showPassword(pw.type==='password');
loginForm.onsubmit=async e=>{e.preventDefault();if(authBusy)return;setAuthBusy(true);clearAuthMessages();try{await signInWithEmailAndPassword(auth,loginForm.elements.email.value.trim(),pw.value);loginForm.reset();showPassword(false);}catch(err){$('loginError').textContent=['auth/invalid-credential','auth/wrong-password','auth/user-not-found'].includes(err.code)?'Email သို့မဟုတ် Password မမှန်ပါ။ ပြန်စစ်ပါ သို့မဟုတ် Password Reset လုပ်ပါ။':'ဝင်၍မရပါ — '+err.message;}finally{setAuthBusy(false);}};
$('resetPassword').onclick=async()=>{if(authBusy)return;clearAuthMessages();const email=loginForm.elements.email;email.value=email.value.trim();if(!email.reportValidity())return;if(!confirm('ရိုက်ထားသော Email သို့ Password Reset Link ပို့မည်။ ဆက်လုပ်မလား?'))return;setAuthBusy(true);try{await sendPasswordResetEmail(auth,email.value);$('resetNotice').textContent='အကောင့်ရှိပါက Password Reset Email ပို့ပေးပါမည်။ Inbox နှင့် Spam ကို စစ်ပါ။';pw.value='';showPassword(false);}catch(err){if(err.code==='auth/user-not-found'){$('resetNotice').textContent='အကောင့်ရှိပါက Password Reset Email ပို့ပေးပါမည်။ Inbox နှင့် Spam ကို စစ်ပါ။';}else{$('loginError').textContent=err.code==='auth/too-many-requests'?'အကြိမ်များလွန်းပါသည်။ ခဏကြာမှ ပြန်စမ်းပါ။':'Password Reset မအောင်မြင်ပါ — '+err.message;}}finally{setAuthBusy(false);}};

$('pageBack').onclick=$('back').onclick=back;
$('search').oninput=()=>{view.limit=40;home()};
$('clearSearch').onclick=()=>{$('search').value='';home();$('search').focus()};
$('newSale').onclick=()=>go('edit',{kind:'sale'});
$('newRepair').onclick=()=>go('edit',{kind:'repair'});
$('settings').onclick=()=>go('settings');
$('homeLink').onclick=()=>{
 if(!isOwner||busy||formDirty&&!confirm('မသိမ်းရသေးတဲ့ စာရင်းကို ပယ်ပြီး ပင်မစာမျက်နှာသို့ သွားမလား။'))return;
 trail=[];$('search').value='';go('home',{},true);
};
$('logout').onclick=async()=>{
 if(busy||formDirty&&!confirm('မသိမ်းရသေးတဲ့စာရင်းရှိတယ်။ ထွက်မလား။'))return;
 try{await signOut(auth)}catch(e){notify(e.message,true)}
};
window.addEventListener('beforeunload',e=>{if(formDirty||busy){e.preventDefault();e.returnValue=''}});
window.addEventListener('offline',()=>{if(DEMO)return;synced=false;status('Offline','bad');lockUI();notify('Cloud ချိတ်ဆက်ပြီးမှ သိမ်းနိုင်ပါမည်။ Form မပိတ်ပါနှင့်။',true)});
window.addEventListener('online',()=>{if(isOwner&&!synced)status('Syncing…')});
function reset(){
 session++;unsub?.();unsub=null;busy=false;isOwner=false;synced=false;clearPrivate();lockUI();showPassword(false);pw.value='';
}
onAuthStateChanged(auth,user=>{
 reset();
 if(!user){$('login').hidden=false;status('Sign in');return}
 if(user.uid!==owner){$('loginError').textContent='Owner အကောင့်သာ သုံးနိုင်သည်။';signOut(auth).catch(()=>{$('logout').hidden=false});return}
 isOwner=true;const token=session;
 $('logout').hidden=false;clearAuthMessages();status('Syncing…');mount();
 unsub=onSnapshot(records,{includeMetadataChanges:true},snap=>{
  if(token!==session||auth.currentUser?.uid!==owner)return;
  if(snap.metadata.hasPendingWrites){synced=false;lockUI();return}
  indexData(snap.docs.map(d=>({...d.data(),id:d.id})));
  const was=synced;synced=DEMO||(!snap.metadata.fromCache&&navigator.onLine!==false);
  status(DEMO?'Offline demo':synced?'Cloud synced ✓':'Syncing / offline',synced?'ok':'');
  if(!was&&synced&&$('notice').textContent.startsWith('Cloud'))notify();
  if(incompatible)notify('V2.0 ဒေတာရှိပြီးသားဖြစ်လို့ V2.0 နဲ့ပဲ ဆက်သုံးပါ။',true);
  refresh();
 },err=>{
  if(token!==session)return;
  synced=false;lockUI();status('Sync failed','bad');notify('Firebase • '+err.message,true);
 });
},err=>{reset();status('Sign-in error','bad');notify(err.message,true)});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&isOwner&&view.name==='home')home()});
setInterval(()=>{if(isOwner&&view.name==='home'&&$('day').textContent!==today())home()},60000);
if(!DEMO&&'serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
window.shopBooted=true;$('bootError').hidden=true;
