"use strict";
// --- Quản trị: tài khoản người chơi + đặt lại mật khẩu ---
let accAdminLoaded=false,accRows=[],accSearchT=0,accSeq=0;
async function loadAcctAdmin(){
 accAdminLoaded=true;const seq=++accSeq;
 try{
  const d=await Supa.deviceAdmin('admin_accounts',{q:$('#accSearch').value});if(seq!==accSeq)return; // bỏ kết quả cũ về muộn
  accRows=d.rows||[];
  setHtmlKeepScroll($('#accRows'),accRows.length?accRows.map(r=>`<div class="acc-row"><span><b>${esc(r.username||r.display_name)}</b> ${r.username?'':`<span class="mut">(Google${r.email?' · '+esc(r.email):''})</span>`}<br><span class="mut" style="font-size:.85rem">${accState(r)}${r.reset_until&&Date.parse(r.reset_until)>Date.now()?' · <b>🔑 đang chờ đặt lại MK</b>':''} · 🪙 ${r.tokens??0} token · ${r.devices}/2 máy · ${r.online?'🟢 đang đăng nhập':'⚪ không đăng nhập'} · tạo ${new Date(r.created_at).toLocaleDateString('vi-VN')}</span></span><span class="row" style="gap:6px;flex-wrap:wrap;justify-content:flex-start"><button class="btn sm sec" data-acc-op="tokens" data-id="${esc(r.user_id)}" type="button">🪙 Token</button><button class="btn sm sec" data-acc-op="access" data-id="${esc(r.user_id)}" type="button">⏳ Thời hạn</button><button class="btn sm sec" data-acc-op="${r.locked?'unlock':'lock'}" data-id="${esc(r.user_id)}" type="button">${r.locked?'🔓 Mở khóa':'🔒 Khóa'}</button>${r.username?`<button class="btn sm" data-reset="${esc(r.user_id)}" type="button">🔑 Duyệt đặt lại MK</button>`:''}<button class="btn sm sec" data-acc-op="delete" data-id="${esc(r.user_id)}" type="button" style="color:#ff8a8a">🗑 Xóa</button></span></div>`).join(''):'<p class="mut">Không có tài khoản nào.</p>');
 }catch(e){$('#accRows').textContent='Không tải được danh sách tài khoản: '+e.message}
}
function accState(r){
 if(r.locked)return '<b style="color:#ff8a8a">🔒 Đã khóa</b>';
 if(!r.access_until)return '♾️ Không giới hạn';
 const ms=Date.parse(r.access_until)-Date.now(),d=new Date(r.access_until).toLocaleDateString('vi-VN');
 return ms<=0?`<b style="color:#ff8a8a">⛔ Hết hạn (${d})</b>`:`⏳ Còn ${Math.ceil(ms/864e5)} ngày (đến ${d})`;
}
async function accOp(r,op,extra={},b){
 btnLoading(b);
 try{await Supa.deviceAdmin('admin_account_set',{user_id:r.user_id,op,...extra});$('#modalOv').hidden=true;loadAcctAdmin();if(op==='tokens')acctPing()}
 catch(e){uiAlert('Chưa thực hiện được',e.message)}
 finally{btnLoading(b,false)}
}
$('#accSearch').addEventListener('input',()=>{clearTimeout(accSearchT);accSearchT=setTimeout(loadAcctAdmin,350)});
$('#accRefresh').onclick=e=>withLoading(e.currentTarget,loadAcctAdmin);
$('#accRows').addEventListener('click',e=>{
 const o=e.target.closest('[data-acc-op]');
 if(o){
  const r=accRows.find(x=>x.user_id===o.dataset.id);if(!r)return;const who=esc(r.username||r.display_name),op=o.dataset.accOp;
  if(op==='lock')return uiConfirm('Khóa tài khoản',`Khóa “${r.username||r.display_name}”? Máy đang dùng sẽ bị đăng xuất và không đăng nhập lại được cho tới khi bạn mở khóa.`,()=>accOp(r,'lock',{},o));
  if(op==='unlock')return accOp(r,'unlock',{},o);
  if(op==='delete')return uiConfirm('Xóa tài khoản',`Xóa vĩnh viễn “${r.username||r.display_name}”? Không khôi phục được; người này phải đăng ký lại.`,()=>accOp(r,'delete',{},o));
  const ov=$('#modalOv'),box=$('#modalBox');ov.hidden=false;
  if(op==='tokens'){
   box.innerHTML=`<h2 style="margin-top:0">🪙 Tặng / trừ token</h2><p>Tài khoản: <b>${who}</b><br><span class="mut">Hiện có: ${r.tokens??0} token</span></p>
    <label for="accTok"><b>Số token</b> (số âm để trừ)</label><input id="accTok" type="number" min="-1000" max="1000" value="5" inputmode="numeric"><p id="accTokErr" style="color:#ff8a8a;margin:6px 0 0" hidden></p>
    <div class="row" style="justify-content:flex-end;gap:8px;margin-top:12px"><button class="btn sec" id="accCancel" type="button">Huỷ</button><button class="btn" id="accSave" type="button">Lưu</button></div>`;
   $('#accCancel').onclick=()=>ov.hidden=true;
   $('#accSave').onclick=()=>{const n=+$('#accTok').value;if(!Number.isInteger(n)||!n||Math.abs(n)>1000){$('#accTokErr').textContent='Nhập số nguyên khác 0, từ -1000 đến 1000.';$('#accTokErr').hidden=false;return}accOp(r,'tokens',{n},$('#accSave'))};
   return;
  }
  box.innerHTML=`<h2 style="margin-top:0">⏳ Thời hạn truy cập</h2><p>Tài khoản: <b>${who}</b><br><span class="mut">Hiện tại: ${accState(r)}</span></p>
   <label for="accDays"><b>Cho chơi thêm</b> (tính từ hôm nay, hết hạn thì tự đóng)</label>
   <div class="row" style="gap:6px;flex-wrap:wrap;margin:6px 0">${[1,3,7,14,30].map(n=>`<button class="btn sm sec" data-days="${n}" type="button">${n} ngày</button>`).join('')}</div>
   <input id="accDays" type="number" min="1" max="30" value="7" inputmode="numeric"> <p id="accDaysErr" style="color:#ff8a8a;margin:6px 0 0" hidden></p>
   <div class="row" style="justify-content:flex-end;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn sec" id="accUnlimit" type="button">♾️ Bỏ giới hạn</button><button class="btn sec" id="accCancel" type="button">Huỷ</button><button class="btn" id="accSave" type="button">Lưu</button></div>`;
  box.querySelectorAll('[data-days]').forEach(b=>b.onclick=()=>{$('#accDays').value=b.dataset.days});
  $('#accCancel').onclick=()=>ov.hidden=true;
  $('#accUnlimit').onclick=e=>accOp(r,'unlimit',{},e.currentTarget);
  $('#accSave').onclick=()=>{const n=+$('#accDays').value;if(!Number.isInteger(n)||n<1||n>30){$('#accDaysErr').textContent='Nhập số ngày từ 1 đến 30.';$('#accDaysErr').hidden=false;return}accOp(r,'access',{days:n},$('#accSave'))};
  return;
 }
 const b=e.target.closest('[data-reset]');if(!b)return;
 const r=accRows.find(x=>x.user_id===b.dataset.reset);if(!r)return;
 uiConfirm('Duyệt đặt lại mật khẩu',`Cho “${r.username}” tự đặt mật khẩu mới trong 30 phút tới? Chỉ duyệt khi đã xác nhận đúng người nhắn qua Facebook.`,()=>accOp(r,'allow_reset',{},b));
});
$('#bAdminHome').onclick = () => Tracker.openProtected();
$('#bBackAdmin').onclick = () => { renderSaved(); renderPubDecks(); show('home'); };
$('#bChangePin').onclick = () => Tracker.changePin();
$('#bSimPlayer').onclick = () => Tracker.simulate();
$('#bRefreshAdmin').onclick = async e => {
 const b=e.currentTarget;b.disabled=true;b.textContent='↻ Đang cập nhật…';
 const ok=await Tracker.renderAdmin();
 b.disabled=false;b.textContent=ok?'✓ Đã cập nhật':'⚠ Thử lại';
 setTimeout(()=>{if(b.isConnected)b.textContent='↻ Cập nhật';},1800);
};
$('#fSearch').oninput = () => Tracker.renderAdmin();
$('#fStatus').onchange = () => Tracker.renderAdmin();
$('#bClearHist').onclick = () => {
  uiConfirm('Xóa toàn bộ lịch sử?', 'Hành động này sẽ xóa danh sách lịch sử các lượt đã tham gia.', () => {
    Store.set(Tracker.KEY_HIST, []);
    Tracker.cloudHist = [];
    Supa.clearHistory().then(()=>Tracker.renderAdmin()).catch(e=>uiAlert('Không xóa được lịch sử',e.message));
    Tracker.renderAdmin();
  });
};

$('#adminPubList').addEventListener('click', e => {
  const editIdx = e.target.dataset.pubEdit;
  const delIdx = e.target.dataset.pubDel;
  if(editIdx !== undefined){
    const d = PubDecks.all()[+editIdx];
    if(!d) return;
    deck = JSON.parse(JSON.stringify(d));
    uploadTarget = 'public';
    openReview('<div class="msg info">Đang chỉnh sửa bộ đề cộng đồng. Sau khi sửa xong, bấm <b>🌐 Đăng lên cộng đồng (Admin)</b> để lưu lại.</div>');
  }
  if(delIdx !== undefined){
    uiConfirm('Gỡ bộ đề khỏi cộng đồng?', 'Người chơi khác trên tất cả các thiết bị sẽ không còn thấy bộ đề này ở trang chủ nữa.', async () => {
      await PubDecks.del(+delIdx);
      renderPubDecks();
      Tracker.renderAdmin();
    });
  }
});

