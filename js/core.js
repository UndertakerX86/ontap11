"use strict";
const RED_MARK = "\x01";
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const Store={
  get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},
  set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
};

const SUPABASE_URL = 'https://gbbrcccyongqpqctjzzk.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_3nZS7-WSUyPjocNv6KRb3A_qmAVv0SO';
const SUPABASE_ADMIN_UID = '9e7d3175-e383-4e86-9625-ddb9c35ae407';
const DEVICE_KEY='qz.browser.id',DEVICE_SECRET_KEY='qz.browser.secret';
function browserCredentials(){let id=Store.get(DEVICE_KEY,'');if(!/^[0-9a-f-]{36}$/i.test(id)){id=crypto.randomUUID();Store.set(DEVICE_KEY,id)}let secret=Store.get(DEVICE_SECRET_KEY,'');if(!secret){const b=new Uint8Array(32);crypto.getRandomValues(b);secret=[...b].map(x=>x.toString(16).padStart(2,'0')).join('');Store.set(DEVICE_SECRET_KEY,secret)}return{id,secret}}
const Supa = {
  SESSION_KEY: 'qz.supabase.session',
  session: null,
  loadSession(){ this.session=Store.get(this.SESSION_KEY,null); return this.session; },
  async auth(path,body,method='POST'){
    const res=await fetch(`${SUPABASE_URL}/auth/v1/${path}`,{method,headers:{'apikey':SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
    const data=await res.json().catch(()=>({}));
    if(!res.ok) throw new Error(data.msg||data.message||data.error_description||data.error||`Supabase Auth HTTP ${res.status}`);
    return data;
  },
  async signIn(email,password){
    const s=await this.auth('token?grant_type=password',{email,password});
    if(!s.user||s.user.id!==SUPABASE_ADMIN_UID){
      this.session=null; Store.set(this.SESSION_KEY,null);
      throw new Error('Tài khoản này không phải tài khoản quản trị đã cấu hình.');
    }
    this.session=s; Store.set(this.SESSION_KEY,s); return s;
  },
  async getSession(){
    if(!this.session)this.loadSession();
    if(!this.session)return null;
    if(this.session.user?.id!==SUPABASE_ADMIN_UID){this.signOut();return null;}
    if(this.session.expires_at && this.session.expires_at>Date.now()/1000+60)return this.session;
    if(!this.session.refresh_token){this.signOut();return null;}
    try{
      const s=await this.auth('token?grant_type=refresh_token',{refresh_token:this.session.refresh_token});
      if(!s.user||s.user.id!==SUPABASE_ADMIN_UID)throw new Error('Tài khoản quản trị không hợp lệ.');
      this.session=s;Store.set(this.SESSION_KEY,s);return s;
    }catch(e){this.signOut();return null;}
  },
  signOut(){this.session=null;Store.set(this.SESSION_KEY,null);},
  async api(path,{method='GET',body,admin=false,prefer}={}){
    const headers={'apikey':SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'};
    if(prefer)headers.Prefer=prefer;
    if(admin){const s=await this.getSession();if(!s)throw new Error('Đăng nhập quản trị đã hết hạn. Hãy đăng nhập lại.');headers.Authorization=`Bearer ${s.access_token}`;}
    const res=await fetch(`${SUPABASE_URL}/rest/v1/${path}`,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
    const data=await res.json().catch(()=>null);
    if(!res.ok)throw new Error(data?.message||data?.hint||data?.details||`Supabase Database HTTP ${res.status}`);
    return data;
  },
  async deviceCall(action,extra={}){const c=browserCredentials();const res=await fetch(`${SUPABASE_URL}/functions/v1/device-gate`,{method:'POST',headers:{'apikey':SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({action,browser_id:c.id,secret:c.secret,...extra})});const d=await res.json().catch(()=>({}));if(!res.ok)throw new Error(d.error||`Không kiểm tra được thiết bị (${res.status})`);return d;},
  async deviceAdmin(action,extra={}){const s=await this.getSession();if(!s)throw new Error('Đăng nhập quản trị đã hết hạn.');const res=await fetch(`${SUPABASE_URL}/functions/v1/device-gate`,{method:'POST',cache:'no-store',headers:{'apikey':SUPABASE_PUBLISHABLE_KEY,'Authorization':`Bearer ${s.access_token}`,'Content-Type':'application/json'},body:JSON.stringify({action,...extra})});const d=await res.json().catch(()=>({}));if(!res.ok)throw new Error(d.error||`Lỗi quản lý thiết bị (${res.status})`);return d;},
  async getDecks(){
    const rows=await this.api('quiz_decks?select=id,name,questions,updated_at&order=updated_at.desc');
    return (rows||[]).map(r=>({name:r.name,qs:Array.isArray(r.questions)?r.questions:[],docId:r.id,builtin:false,updatedAt:r.updated_at}));
  },
  async saveDeck(deck){
    const id=deck.docId||('pub_'+encodeURIComponent(deck.name).replace(/%/g,'_').slice(0,60));
    const row={id,name:deck.name,questions:deck.qs,updated_at:new Date().toISOString()};
    await this.api('quiz_decks?on_conflict=id',{method:'POST',body:row,admin:true,prefer:'resolution=merge-duplicates,return=minimal'});
    return {...deck,docId:id,builtin:false};
  },
  async deleteDeck(id){
    await this.api(`quiz_decks?id=eq.${encodeURIComponent(id)}`,{method:'DELETE',admin:true,prefer:'return=minimal'});
  },
  // Ghi dữ liệu chơi bằng tài khoản: máy chủ chỉ nhận khi đây là phiên đăng nhập đang hoạt động
  playEvent(target,record){return Acct.call('event',{session_id:Acct.s?.sid,ticket:gameTicket,target,record})}, // vé của ván hiện hành (đặt trước startSession)
  async saveLive(session){await this.playEvent('live',session)},
  async deleteLive(id){await this.playEvent('delete_live',{id})},
  async saveHistory(record){await this.playEvent('history',record)},
  async lbAdd(row){await this.playEvent('leaderboard',row)},
  async getTracking(){
    const [events,history]=await Promise.all([
      // Chỉ lấy sự kiện 24 giờ gần nhất (bảng có hàng nghìn dòng cũ; nạp hết mỗi 5 giây rất nặng)
      this.api('quiz_live_sessions?select=session_id,data,updated_at&order=updated_at.desc&updated_at=gte.'+encodeURIComponent(new Date(Date.now()-864e5).toISOString()),{admin:true}),
      this.api('quiz_play_history?select=id,data,updated_at&order=updated_at.desc',{admin:true})
    ]);
    const latest=new Map();
    for(const row of (events||[])) if(!latest.has(row.session_id)) latest.set(row.session_id,row);
    return {live:[...latest.values()],history:history||[]};
  },
  async clearHistory(){
    await this.api('quiz_play_history?id=not.is.null',{method:'DELETE',admin:true,prefer:'return=minimal'});
  },
  async changePassword(password){
    const s=await this.getSession();if(!s)throw new Error('Đăng nhập quản trị đã hết hạn.');
    const res=await fetch(`${SUPABASE_URL}/auth/v1/user`,{method:'PUT',headers:{'apikey':SUPABASE_PUBLISHABLE_KEY,'Authorization':`Bearer ${s.access_token}`,'Content-Type':'application/json'},body:JSON.stringify({password})});
    const data=await res.json().catch(()=>({}));if(!res.ok)throw new Error(data.msg||data.message||`Supabase Auth HTTP ${res.status}`);return data;
  }
};

/* Kho lưu trữ dung lượng lớn bằng IndexedDB */
const BigStore={
  dbp:null,
  open(){
    if(this.dbp)return this.dbp;
    this.dbp=new Promise(res=>{
      if(!('indexedDB' in window)){res(null);return}
      const req=indexedDB.open('qz_unlimited_db',1);
      req.onupgradeneeded=e=>e.target.result.createObjectStore('kv');
      req.onsuccess=e=>res(e.target.result);
      req.onerror=()=>res(null);
    });
    return this.dbp;
  },
  async get(k,def){
    const db=await this.open();
    if(!db)return Store.get(k,def);
    return new Promise(res=>{
      const tx=db.transaction('kv','readonly');
      const r=tx.objectStore('kv').get(k);
      r.onsuccess=()=>res(r.result!==undefined?r.result:Store.get(k,def));
      r.onerror=()=>res(Store.get(k,def));
    });
  },
  async set(k,v){
    const db=await this.open();
    if(!db){Store.set(k,v);return}
    return new Promise(res=>{
      const tx=db.transaction('kv','readwrite');
      tx.objectStore('kv').put(v,k);
      tx.oncomplete=()=>res(true);
      tx.onerror=()=>{Store.set(k,v);res(false)};
    });
  }
};
const shuf=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const L="ABCDEF";let AC;
let uploadTarget = 'personal';

function uiAlert(title, msg, cb){
  const ov=$('#modalOv'), box=$('#modalBox');
  ov.hidden=false;
  box.innerHTML=`<h2 style="margin-top:0">${esc(title)}</h2><p>${esc(msg)}</p><div style="text-align:right;margin-top:14px"><button class="btn" id="mOk">Đã hiểu</button></div>`;
  $('#mOk').focus();
  $('#mOk').onclick=()=>{ov.hidden=true;if(cb)cb()};
}
function uiConfirm(title, msg, onYes){
  const ov=$('#modalOv'), box=$('#modalBox');
  ov.hidden=false;
  box.innerHTML=`<h2 style="margin-top:0">${esc(title)}</h2><p>${esc(msg)}</p><div style="text-align:right;margin-top:14px"><button class="btn sec" id="mNo">Hủy</button><button class="btn danger" id="mYes">Xác nhận</button></div>`;
  $('#mNo').onclick=()=>{ov.hidden=true};
  $('#mYes').onclick=()=>{ov.hidden=true;onYes()};
}

function show(id){
  if(id!=='login'&&id!=='admin'&&typeof Acct!=='undefined'&&!Acct.s?.sid)id='login'; // bắt buộc đăng nhập
  $$('.scr').forEach(s=>s.hidden=s.id!==id);
  if(id!=='game')BGM.stop();
  if(id==='admin')Tracker.renderAdmin();
  scrollTo(0,0);
}
function beep(seq){if(!$('#snd').checked)return;try{AC=AC||new AudioContext();if(AC.state==='suspended')AC.resume();seq.forEach((f,i)=>{const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=f;g.gain.value=.06;o.connect(g);g.connect(AC.destination);const t=AC.currentTime+i*.12;o.start(t);o.stop(t+.11)})}catch(e){}}

