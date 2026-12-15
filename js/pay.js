"use strict";
// 1.000đ = 1 token, nạp nhiều được thưởng. Giữ khớp TOKEN_BONUS/tokensFor trong device-gate (máy chủ mới là nơi tính thật).
const TOKEN_BONUS=[[50000,.3],[20000,.25],[10000,.1]];
const tokensFor=a=>Math.floor(a/1000*(1+((TOKEN_BONUS.find(([m])=>a>=m)||[])[1]||0))+1e-9);
function showBuy(msg){
 const ov=$('#modalOv'),box=$('#modalBox'),vnd=n=>n.toLocaleString('vi-VN')+'đ';ov.hidden=false;delete box.dataset.order;
 const close=()=>{ov.hidden=true;delete box.dataset.order};
 box.innerHTML=`<h2 style="margin-top:0">🪙 Nạp token</h2>${msg?`<p>${esc(msg)}</p>`:''}<p class="mut">Mỗi ván mới dùng 1 token. Nhập số tiền rồi quét mã QR bằng app ngân hàng, token được cộng tự động sau khi tiền về.</p>
  <p style="margin:8px 0 4px"><b>🎁 Bảng khuyến mãi</b> <span class="mut">(1.000đ = 1 token)</span></p>
  <table style="width:100%;border-collapse:collapse;font-size:.9rem;margin-bottom:6px"><thead><tr style="text-align:left"><th style="padding:3px 6px">Mỗi lần nạp</th><th style="padding:3px 6px">Tặng thêm</th><th style="padding:3px 6px">Ví dụ</th></tr></thead><tbody>
  ${[[1000,0],...TOKEN_BONUS.slice().reverse()].map(([m,b],k,a)=>`<tr style="border-top:1px solid rgba(255,255,255,.12)"><td style="padding:3px 6px">${a[k+1]?`${vnd(m)} – ${vnd(a[k+1][0]-1000)}`:`từ ${vnd(m)}`}</td><td style="padding:3px 6px"><b>${b?`+${Math.round(b*100)}%`:'Không'}</b></td><td style="padding:3px 6px">${vnd(Math.max(m,5000))} → ${tokensFor(Math.max(m,5000))} token</td></tr>`).join('')}
  </tbody></table>
  <p class="mut" style="font-size:.85rem;margin:0 0 8px">💡 Khuyến mãi tính theo số tiền của <b>mỗi lần nạp</b>, không cộng dồn các lần nạp nhỏ: nạp một lần 20.000đ được ${tokensFor(20000)} token, còn nạp hai lần 10.000đ chỉ được ${2*tokensFor(10000)} token. Số token lẻ được làm tròn xuống. Token không hết hạn.</p>
  <form id="buyForm" class="row" style="gap:8px;flex-wrap:wrap;justify-content:flex-start;align-items:center"><label for="buyAmt" class="mut">Số tiền (đ)</label>
  <input id="buyAmt" type="number" min="1000" max="1000000" step="1000" value="10000" inputmode="numeric" style="width:150px">
  <button class="btn" id="buyGo" type="submit">Tạo mã QR</button></form>
  <p id="buyPreview" aria-live="polite" style="margin:6px 0"></p>
 <div id="buyPay"></div><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn ghost" id="buyClose" type="button">Đóng</button></div>`;
 $('#buyClose').onclick=close;
  const amt=()=>+$('#buyAmt').value,valid=a=>Number.isInteger(a)&&a>=1000&&a<=1000000&&a%1000===0;
  const preview=()=>{const a=amt(),t=tokensFor(a);$('#buyPreview').innerHTML=valid(a)?`Bạn nhận <b>🪙 ${t} token</b>${t>a/1000?` <span class="mut">(tặng thêm ${t-a/1000})</span>`:''}`:'<span style="color:#f87171">Nhập từ 1.000đ đến 1.000.000đ, là bội số của 1.000đ.</span>'};
  $('#buyAmt').oninput=preview;preview();
  $('#buyForm').onsubmit=e=>{e.preventDefault();const b=$('#buyGo'),a=amt();if(!valid(a))return preview();withLoading(b,async()=>{
   let o;try{o=await Acct.call('acct_buy',{amount:a})}catch(e){$('#buyPay').innerHTML=`<p role="alert" style="color:#f87171">Chưa tạo được đơn: ${esc(e.message)}</p>`;return}
  box.dataset.order=o.code;
  $('#buyPay').innerHTML=`<div style="text-align:center;margin-top:12px"><img src="${esc(o.qr)}" alt="Mã QR chuyển khoản ${vnd(o.amount)}, nội dung ${esc(o.code)}" style="width:240px;max-width:100%;background:#fff;border-radius:8px"></div>
  <p>Ngân hàng: <b>${esc(o.bank)}</b><br>Số tài khoản: <b>${esc(o.account)}</b>${o.account_name?`<br>Chủ tài khoản: <b>${esc(o.account_name)}</b>`:''}<br>Số tiền: <b>${vnd(o.amount)}</b><br>Nội dung: <b style="font-size:1.2em">${esc(o.code)}</b> <span class="mut">(ghi đúng để được cộng ${o.tokens} token)</span></p>
  <p class="mut" id="buyWait" aria-live="polite">⏳ Đang chờ nhận tiền…</p>`;$('#buyPay').scrollIntoView({block:'nearest'});
  const code=o.code,poll=async()=>{
   if(ov.hidden||box.dataset.order!==code)return;
   try{const r=await Acct.call('acct_order',{code});if(r.status==='paid'){ov.hidden=true;delete box.dataset.order;beep([523,659,784]);
    if(Acct.s)Acct.save({...Acct.s,tokens:r.tokens});renderAcct();uiAlert('Đã nhận tiền 🎉',`Bạn đang có ${r.tokens} token.`);return}}catch(e){}
   setTimeout(poll,4000)};
   setTimeout(poll,4000);
  })};
 }
