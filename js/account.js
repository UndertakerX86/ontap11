"use strict";
const GOOGLE_CLIENT_ID='511479274385-7kdv5aeq7jqdi1u3utt3k11jpijjo3s0.apps.googleusercontent.com'; // dán Client ID (loại Web) từ Google Cloud vào đây; để trống = ẩn phần đăng nhập
const Acct={
 KEY:'qz.user.session',s:Store.get('qz.user.session',null),
 save(s){this.s=s;Store.set(this.KEY,s)},
 async token(){
  const s=this.s;if(!s)return null;
  if(s.expires_at>Date.now()/1000+60)return s.access_token;
  try{const n=await Supa.auth('token?grant_type=refresh_token',{refresh_token:s.refresh_token});this.save({...s,...n});return n.access_token}
  catch(e){if(!(e instanceof TypeError))acctClear('Phiên đăng nhập đã hết hạn, hãy đăng nhập lại.');return null} // TypeError = mất mạng: giữ phiên
 },
 async call(action,extra={}){
  const t=await this.token();if(!t)throw new Error('Bạn chưa đăng nhập.');
  const res=await fetch(`${SUPABASE_URL}/functions/v1/device-gate`,{method:'POST',cache:'no-store',headers:{'apikey':SUPABASE_PUBLISHABLE_KEY,'Authorization':`Bearer ${t}`,'Content-Type':'application/json'},body:JSON.stringify({action,browser_id:browserCredentials().id,...extra})});
  const d=await res.json().catch(()=>({}));if(!res.ok)throw Object.assign(new Error(d.error||`Lỗi tài khoản (${res.status})`),{code:d.error_code});return d;
 }
};
let gNonce='',acctToggle=()=>{};
function acctClear(msg){
 const t=Acct.s?.access_token;Acct.save(null);
 if(t)fetch(`${SUPABASE_URL}/auth/v1/logout`,{method:'POST',headers:{'apikey':SUPABASE_PUBLISHABLE_KEY,'Authorization':`Bearer ${t}`}}).catch(()=>{});
 try{google.accounts.id.disableAutoSelect()}catch(e){}
 ['#liPass','#rgPass','#rgPass2'].forEach(k=>{$(k).value='';$(k).type='password'});$$('.pw-eye').forEach(b=>b.textContent='👁');renderPwRules();acctToggle(false);
 renderAcct();initGoogle(false);if($('#game').hidden)acctGate();if(msg)uiAlert('Đã đăng xuất',msg);
}
// Màn đăng nhập trước khi vào trang chơi; "Chơi thử" chỉ nhớ trong phiên trình duyệt này
function acctGate(){if(!Acct.s?.sid)show('login')}
function renderAcct(){
 const box=$('#acctBox'),name=$('#name'),on=!!Acct.s?.sid;
 box.hidden=!on;
 name.readOnly=on;
 if(on){
  name.value=Acct.s.display_name;Store.set('qz.name',Acct.s.display_name);
  box.innerHTML=`<div class="row" style="align-items:center;gap:8px;flex-wrap:wrap"><span>👤 Đã đăng nhập: <b>${esc(Acct.s.display_name)}</b> <span class="mut">${esc(/@users\.ontap11\.local$/.test(Acct.s.user?.email||'')?'':Acct.s.user?.email||'')}</span></span><span>🪙 <b>${Acct.s.tokens??0}</b> token</span><button class="btn sec" id="acctBuy" type="button">Nạp token</button><button class="btn ghost" id="acctOut" type="button">Đăng xuất</button></div>`;
  $('#acctBuy')?.addEventListener('click',()=>showBuy());
  $('#acctOut').onclick=()=>uiConfirm('Đăng xuất?','Bạn sẽ quay về màn đăng nhập.',async()=>{try{await Acct.call('acct_logout',{session_id:Acct.s.sid})}catch(e){}acctClear()});
 }
 if(!on&&GOOGLE_CLIENT_ID&&window.google){
  google.accounts.id.renderButton($('#gBtnLogin'),{theme:'filled_blue',size:'large',shape:'pill',text:'signin_with',locale:'vi',width:260});
 }
}
async function initGoogle(prompt){
 if(!GOOGLE_CLIENT_ID||!window.google)return;
 gNonce=crypto.randomUUID(); // Google nhận bản băm, Supabase nhận bản gốc để đối chiếu
 const h=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(gNonce)))].map(x=>x.toString(16).padStart(2,'0')).join('');
 google.accounts.id.initialize({client_id:GOOGLE_CLIENT_ID,callback:onGoogleCredential,nonce:h,auto_select:true,use_fedcm_for_prompt:true,cancel_on_tap_outside:true});
 renderAcct();
 if(prompt&&!Acct.s?.sid)google.accounts.id.prompt(); // One Tap: gợi ý đăng nhập nhanh bằng tài khoản Google đã dùng
}
async function onGoogleCredential(r){
 const card=$('#login .auth-card');card?.classList.add('wait');
 try{const s=await Supa.auth('token?grant_type=id_token',{provider:'google',id_token:r.credential,nonce:gNonce});Acct.save(s);await acctBind()}
 catch(e){Acct.save(null);renderAcct();uiAlert('Đăng nhập chưa được',e.message);initGoogle(false)}
 finally{card?.classList.remove('wait')}
}
// Tài khoản tên đăng nhập dùng email nội bộ (máy chủ tạo khi đăng ký), người dùng chỉ thấy tên đăng nhập
const PW_RULES=[['8 ký tự trở lên',p=>p.length>=8],['Có chữ viết hoa (A–Z)',p=>/[A-Z]/.test(p)],['Có chữ số (0–9)',p=>/[0-9]/.test(p)]];
const pwStrong=p=>PW_RULES.every(([,f])=>f(p))&&p.length<=72;
function renderPwRules(){const p=$('#rgPass').value,ul=$('#pwRules');if(ul)ul.innerHTML=PW_RULES.map(([t,f])=>`<li class="${f(p)?'ok':''}">${f(p)?'✓':'•'} ${t}</li>`).join('')}
// Nút đang chờ máy chủ: hiện vòng xoay + khoá bấm lại. Trả về hàm tắt.
function btnLoading(b,on=true){if(!b)return;b.disabled=on;b.classList.toggle('loading',on);b.setAttribute('aria-busy',on)}
async function withLoading(b,fn){if(b?.classList.contains('loading'))return;btnLoading(b);try{return await fn()}finally{btnLoading(b,false)}}
// Quên mật khẩu: nhắn admin qua Facebook -> admin bấm duyệt -> trong 30 phút tự đặt mật khẩu mới tại đây
const ADMIN_FB='https://www.facebook.com/vladimir.teo.2024/';
function showForgotPw(){
 const ov=$('#modalOv'),box=$('#modalBox');ov.hidden=false;
 box.innerHTML=`<h2 style="margin-top:0">🔑 Đặt lại mật khẩu</h2>
 <p><b>Bước 1.</b> Nhắn quản trị viên qua <a href="${ADMIN_FB}" target="_blank" rel="noopener">Facebook</a>, ghi tên đăng nhập của bạn để xin đặt lại mật khẩu.</p>
 <p><b>Bước 2.</b> Khi được duyệt, trong vòng <b>30 phút</b> hãy nhập mật khẩu mới dưới đây rồi đăng nhập lại.</p>
 <form id="fpForm"><input id="fpUser" autocomplete="username" placeholder="Tên đăng nhập" maxlength="20" autocapitalize="none" spellcheck="false" required>
 <input id="fpPass" type="password" autocomplete="new-password" placeholder="Mật khẩu mới" maxlength="72" required>
 <input id="fpPass2" type="password" autocomplete="new-password" placeholder="Nhập lại mật khẩu mới" maxlength="72" required>
 <p class="mut" style="font-size:.85rem;margin:4px 0">Ít nhất 8 ký tự, có 1 chữ viết hoa và 1 chữ số.</p><p id="fpErr" role="alert" style="color:#ff8a8a;margin:6px 0 0" hidden></p>
 <div class="row" style="justify-content:flex-end;gap:8px;margin-top:12px"><button class="btn sec" id="fpCancel" type="button">Huỷ</button><button class="btn" type="submit">Đặt mật khẩu mới</button></div></form>`;
 $('#fpUser').value=$('#liUser').value.trim().toLowerCase();
 $('#fpCancel').onclick=()=>ov.hidden=true;
 $('#fpForm').onsubmit=e=>{e.preventDefault();const u=$('#fpUser').value.trim().toLowerCase(),p=$('#fpPass').value,err=m=>{$('#fpErr').textContent=m;$('#fpErr').hidden=false};
  if(!/^[a-z0-9_.]{3,20}$/.test(u))return err('Tên đăng nhập chưa hợp lệ.');
  if(!pwStrong(p))return err('Mật khẩu cần ít nhất 8 ký tự, có ít nhất 1 chữ viết hoa và 1 chữ số.');
  if(p!==$('#fpPass2').value)return err('Hai ô mật khẩu phải giống nhau.');
  withLoading(e.target.querySelector('button[type=submit]'),async()=>{
   try{await Supa.deviceCall('acct_reset_password',{username:u,password:p})}catch(x){return err(x instanceof TypeError?'Mất kết nối mạng, hãy thử lại.':x.message)}
   ov.hidden=true;$('#liUser').value=u;$('#liPass').value='';uiAlert('Đã đặt mật khẩu mới ✅','Hãy đăng nhập lại bằng mật khẩu mới.',()=>$('#liPass').focus());
  });
 };
}
async function acctPasswordLogin(u,p){
 const s=await Supa.auth('token?grant_type=password',{email:`${String(u).trim().toLowerCase()}@users.ontap11.local`,password:p});
 Acct.save(s);try{await acctBind()}catch(e){Acct.save(null);throw e}
}
async function acctBind(){
 const d=await Acct.call('acct_login',{device_info:deviceInfoText()});
 if(d.error_code==='device_limit')return showDeviceLimit(d);
 Acct.save({...Acct.s,sid:d.session_id,display_name:d.display_name,plan:d.plan,tokens:d.tokens});renderAcct();beep([523,659,784]);if(!$('#login').hidden)show('home');
}
function showDeviceLimit(d){
 const ov=$('#modalOv'),box=$('#modalBox');ov.hidden=false;
 box.innerHTML=`<h2 style="margin-top:0">📵 Tài khoản đã dùng đủ ${d.max} máy</h2><p>Muốn đăng nhập trên máy này, hãy gỡ một máy cũ. Mỗi 30 ngày chỉ gỡ được <b>2 lần</b> — còn <b>${Math.max(0,d.removals_left)}</b> lần.</p>
 ${d.devices.map(x=>`<div class="row" style="justify-content:space-between;align-items:center;gap:8px;margin:6px 0"><span>💻 ${esc(x.device_info||'Máy không rõ tên')}<br><span class="mut" style="font-size:.85rem">Dùng lần cuối: ${new Date(x.last_seen).toLocaleString('vi-VN')}</span></span><button class="btn" data-rm="${esc(x.browser_id)}" type="button" ${d.removals_left>0?'':'disabled'}>Gỡ máy này</button></div>`).join('')}
 <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn ghost" id="dlCancel" type="button">Huỷ</button></div>`;
 $('#dlCancel').onclick=()=>{ov.hidden=true;acctClear()};
 $$('[data-rm]').forEach(b=>b.onclick=async()=>{btnLoading(b);try{await Acct.call('acct_remove_device',{remove_browser_id:b.dataset.rm});ov.hidden=true;await acctBind()}catch(e){acctClear();uiAlert('Chưa gỡ được',e.message)}});
}
// Nạp token: chọn gói -> mã VietQR có sẵn số tiền + mã đơn -> chờ Casso báo đã nhận tiền (hỏi máy chủ 4 giây/lần). Mỗi ván mới trừ 1 token.
// Trả về false (và đăng xuất) nếu tài khoản vừa được đăng nhập ở máy khác
async function acctPing(){
 if(!Acct.s?.sid)return true;
 let d;try{d=await Acct.call('acct_ping',{session_id:Acct.s.sid});if(d.active){if(d.tokens!=null&&d.tokens!==Acct.s.tokens){Acct.save({...Acct.s,tokens:d.tokens});renderAcct()}return true}}catch(e){return !!Acct.s} // lỗi mạng: không đá người dùng
 acctClear(d.reason||'Tài khoản của bạn vừa được đăng nhập trên máy khác nên máy này đã tự đăng xuất. Mỗi tài khoản chỉ dùng được trên một máy cùng lúc.');
 return false;
}
function acctBoot(){
 if(Acct.s&&!Acct.s.sid)Acct.save(null); // đăng nhập dở (chưa gắn máy) thì bỏ
 renderAcct();acctGate();
 $('#gOr').hidden=!GOOGLE_CLIENT_ID;
 $$('#login input[type=password]').forEach(inp=>{const w=document.createElement('div');w.className='pw-wrap';inp.before(w);w.append(inp);
  const b=document.createElement('button');b.type='button';b.className='pw-eye';b.textContent='👁';b.title=b.ariaLabel='Hiện mật khẩu';w.append(b);
  b.onclick=()=>{const show=inp.type==='password';inp.type=show?'text':'password';b.textContent=show?'🙈':'👁';b.title=b.ariaLabel=show?'Ẩn mật khẩu':'Hiện mật khẩu';inp.focus()}});
 $('#rgPass').closest('.pw-wrap').after(Object.assign(document.createElement('ul'),{className:'pw-rules',id:'pwRules'}));
 $('#rgPass').addEventListener('input',renderPwRules);renderPwRules();
 const toggle=acctToggle=reg=>{$('#loginForm').hidden=reg;$('#regForm').hidden=!reg;$('#authSwitch').innerHTML=reg?'Đã có tài khoản? <a href="#" id="toLogin">Đăng nhập</a>':'Chưa có tài khoản? <a href="#" id="toReg">Đăng ký ngay</a>';$(reg?'#toLogin':'#toReg').onclick=e=>{e.preventDefault();toggle(!reg)};$(reg?'#rgUser':'#liUser').focus()};
 $('#toReg').onclick=e=>{e.preventDefault();toggle(true)};
 $('#forgotPw').onclick=e=>{e.preventDefault();showForgotPw()};
 const busy=(f,on)=>btnLoading(f.querySelector('button[type=submit]'),on);
 $('#loginForm').onsubmit=async e=>{e.preventDefault();const f=e.target;busy(f,true);
  try{await acctPasswordLogin($('#liUser').value,$('#liPass').value)}catch(err){uiAlert('Đăng nhập chưa được',/invalid/i.test(err.message)?'Sai tên đăng nhập hoặc mật khẩu.':err.message)}finally{busy(f,false)}};
 $('#regForm').onsubmit=async e=>{e.preventDefault();const f=e.target,u=$('#rgUser').value.trim().toLowerCase(),p=$('#rgPass').value;
  if(!/^[a-z0-9_.]{3,20}$/.test(u))return uiAlert('Tên đăng nhập chưa hợp lệ','Dùng 3–20 ký tự: chữ thường không dấu, số, dấu chấm hoặc gạch dưới.');
  if(!pwStrong(p))return uiAlert('Mật khẩu chưa đủ mạnh','Mật khẩu cần ít nhất 8 ký tự, có ít nhất 1 chữ viết hoa và 1 chữ số.');
  if(p!==$('#rgPass2').value)return uiAlert('Mật khẩu không khớp','Hai ô mật khẩu phải giống nhau.');
  busy(f,true);try{await Supa.deviceCall('acct_register',{username:u,password:p});await acctPasswordLogin(u,p)}catch(err){uiAlert('Đăng ký chưa được',err.message)}finally{busy(f,false)}};
 if(GOOGLE_CLIENT_ID){const sc=document.createElement('script');sc.src='https://accounts.google.com/gsi/client';sc.async=true;sc.onload=()=>initGoogle(true);document.head.appendChild(sc)}
 setInterval(()=>{if(!document.hidden&&Date.now()-(Acct.okAt||0)>30000)acctPing()},30000); // bỏ qua nếu vừa gửi cập nhật ván thành công (máy chủ đã kiểm tra phiên)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)acctPing()});
}
function deviceInfoText(){
 const ua=navigator.userAgent||'';
 const br=/Edg\//.test(ua)?'Edge':/coc_coc|CocCoc/i.test(ua)?'Cốc Cốc':/OPR\/|Opera/.test(ua)?'Opera':/Firefox\//.test(ua)?'Firefox':/SamsungBrowser/.test(ua)?'Samsung Internet':/Zalo/i.test(ua)?'Zalo':/FBAN|FBAV/.test(ua)?'Facebook':/CriOS|Chrome\//.test(ua)?'Chrome':/Safari\//.test(ua)?'Safari':'Trình duyệt khác';
 const os=/iPhone/.test(ua)?'iPhone':/iPad/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1)?'iPad':/Android/.test(ua)?'Android':/Windows/.test(ua)?'Windows':/Mac OS X/.test(ua)?'Mac':/CrOS/.test(ua)?'Chromebook':/Linux/.test(ua)?'Linux':'';
 return os?`${br} · ${os}`:br;
}
// Chỉ vẽ lại khi nội dung thật sự đổi, và giữ nguyên vị trí cuộn -> hết giật trang khi tự làm mới.
function setHtmlKeepScroll(el,html){
 if(!el||el._html===html)return false;
 const y=window.scrollY,b=el.getBoundingClientRect();
 el.innerHTML=html;el._html=html;
 // Phần bị vẽ lại nằm hẳn phía trên chỗ đang xem -> bù đúng phần chênh chiều cao; còn lại giữ nguyên vị trí cuộn.
 const target=b.bottom<=0?y+(el.getBoundingClientRect().height-b.height):y;
 if(Math.abs(window.scrollY-target)>1)window.scrollTo(0,target);
 return true;
}
