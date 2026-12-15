"use strict";
/* ===== Mô-đun Theo dõi Người chơi & đăng nhập Supabase ===== */
const Tracker = {
  KEY_ACTIVE: 'qz.live.active',
  KEY_HIST: 'qz.live.history',
  PIN_KEY: 'qz.admin.pin',
  bc: ('BroadcastChannel' in window) ? new BroadcastChannel('qz_live_sync') : null,
  simTimer: null,
  cloudActive: {},
  cloudHist: [],
  expiringSessions: new Set(),
  idleTimer: null,
  idleSessionId: null,

  getPin(){
    return Store.get(this.PIN_KEY, '') || EMBEDDED_ADMIN_PIN || '';
  },

  async syncPinFromCloud(){
    if(this.getPin()) return this.getPin();
    try {
      const st = await Promise.race([
        Cloud.getState(),
        new Promise(r => setTimeout(() => r(null), 1500))
      ]);
      if(st && st.admin_pin){
        Store.set(this.PIN_KEY, st.admin_pin);
        return st.admin_pin;
      }
    } catch(e){}
    return '';
  },

  async savePinEverywhere(pin){
    const ok = await Cloud.mutate(cur => { cur.admin_pin = pin; });
    if(ok) Store.set(this.PIN_KEY, pin);
    return ok;
  },

  async openProtected(onSuccess){
    const ov=$('#modalOv'),box=$('#modalBox');
    const session=await Supa.getSession();
    if(session){ov.hidden=true;if(onSuccess)onSuccess();else show('admin');return;}
    ov.hidden=false;
    box.innerHTML=`<h2 style="margin-top:0">🔐 Đăng nhập quản trị</h2><p class="mut">Đăng nhập bằng tài khoản quản trị Supabase đã tạo.</p><input id="adminEmail" type="email" autocomplete="username" placeholder="Email quản trị" style="margin-bottom:8px"><input id="adminPassword" type="password" autocomplete="current-password" placeholder="Mật khẩu" style="margin-bottom:8px"><div id="pinErr" class="msg" hidden></div><div style="text-align:right;margin-top:14px"><button class="btn sec" id="pinCancel">Hủy</button><button class="btn" id="pinSubmit">Đăng nhập</button></div>`;
    $('#adminEmail').focus();
    $('#pinCancel').onclick=()=>{ov.hidden=true;};
    const login=async()=>{
      const email=$('#adminEmail').value.trim(),password=$('#adminPassword').value;
      if(!email||!password){$('#pinErr').textContent='Nhập email và mật khẩu quản trị.';$('#pinErr').hidden=false;return;}
      const b=$('#pinSubmit');b.disabled=true;b.textContent='Đang xác thực…';
      try{await Supa.signIn(email,password);ov.hidden=true;if(onSuccess)onSuccess();else show('admin');}
      catch(e){$('#pinErr').textContent=e.message;$('#pinErr').hidden=false;b.disabled=false;b.textContent='Đăng nhập';}
    };
    $('#pinSubmit').onclick=login;
    $('#adminPassword').onkeydown=e=>{if(e.key==='Enter')login();};
  },

  changePin(){
    const ov=$('#modalOv'),box=$('#modalBox');ov.hidden=false;
    box.innerHTML=`<h2 style="margin-top:0">🔑 Đổi mật khẩu quản trị</h2><input id="newAdminPassword" type="password" minlength="8" autocomplete="new-password" placeholder="Mật khẩu mới (ít nhất 8 ký tự)" style="margin-bottom:8px"><input id="newAdminPassword2" type="password" autocomplete="new-password" placeholder="Nhập lại mật khẩu mới"><div id="pinErr" class="msg" hidden></div><div style="text-align:right;margin-top:14px"><button class="btn sec" id="pinCancel">Hủy</button><button class="btn" id="pinSave">Cập nhật mật khẩu</button></div>`;
    $('#newAdminPassword').focus();$('#pinCancel').onclick=()=>{ov.hidden=true;};
    $('#pinSave').onclick=async()=>{
      const p1=$('#newAdminPassword').value,p2=$('#newAdminPassword2').value;
      if(p1.length<8){$('#pinErr').textContent='Mật khẩu cần ít nhất 8 ký tự.';$('#pinErr').hidden=false;return;}
      if(p1!==p2){$('#pinErr').textContent='Hai mật khẩu chưa khớp.';$('#pinErr').hidden=false;return;}
      const b=$('#pinSave');b.disabled=true;b.textContent='Đang cập nhật…';
      try{await Supa.changePassword(p1);ov.hidden=true;uiAlert('Đã đổi mật khẩu','Mật khẩu tài khoản quản trị Supabase đã được cập nhật.');}
      catch(e){$('#pinErr').textContent=e.message;$('#pinErr').hidden=false;b.disabled=false;b.textContent='Cập nhật mật khẩu';}
    };
  },

  resetIdleTimer(id){
    clearTimeout(this.idleTimer);
    this.idleSessionId=id;
    this.idleTimer=setTimeout(()=>this.endSession(id,'incomplete'),5*60*1000);
  },

  getActive(){
    const local = Store.get(this.KEY_ACTIVE, {});
    const merged = { ...local, ...this.cloudActive };
    const now = Date.now();
    let changed = false;
    Object.keys(merged).forEach(id => {
      if(now - (merged[id].updatedAt || merged[id].startedAt) > 5 * 60 * 1000){
        delete merged[id];
        changed = true;
      }
    });
    if(changed) Store.set(this.KEY_ACTIVE, merged);
    return merged;
  },

  getHistory(){
    const local = Store.get(this.KEY_HIST, []);
    const map = new Map();
    [...local, ...this.cloudHist].forEach(h => { if(h && h.id) map.set(h.id, h); });
    const list = [...map.values()];
    list.sort((a,b) => (b.endedAt || b.startedAt || 0) - (a.endedAt || a.startedAt || 0));
    return list;
  },

  saveActive(map){
    Store.set(this.KEY_ACTIVE, map);
    this.notify();
  },

  pushHistory(record){
    const hist = Store.get(this.KEY_HIST, []).filter(x => x.id !== record.id);
    hist.unshift(record);
    Store.set(this.KEY_HIST, hist.slice(0, 200));
    this.notify();
    Supa.saveHistory(record).catch(e=>console.warn('Không lưu được lịch sử:',e.message));
  },

  notify(){
    this.updateBadge();
    if(this.bc) this.bc.postMessage({ type: 'sync' });
    if(!$('#admin').hidden) this.renderAdmin();
  },

  startSession(playerName, deckName, totalQs){
    const id = 'sess_' + Date.now() + '_' + Math.random().toString(36).slice(2,7);
    const active = Store.get(this.KEY_ACTIVE, {});
    const sessData = {
      id,
      name: playerName,
      deck: deckName || 'Đề cương tự tải',
      total: totalQs,
      answered: 0,
      correct: 0,
      score: 0,
      startedAt: Date.now(),
      updatedAt: Date.now()
    };
    active[id] = sessData;
    this.saveActive(active);
    this.resetIdleTimer(id);
    Supa.saveLive(sessData).catch(e=>console.warn('Không lưu được phiên chơi:',e.message));
    return id;
  },

  updateSession(id, patch){
    if(!id) return;
    const active = Store.get(this.KEY_ACTIVE, {});
    if(!active[id]) return;
    Object.assign(active[id], patch, { updatedAt: Date.now() });
    const snap = { ...active[id] };
    this.saveActive(active);
    this.resetIdleTimer(id);
    Supa.saveLive(snap).catch(e=>console.warn('Không cập nhật được phiên chơi:',e.message));
  },

  endSession(id, status){
    if(!id) return;
    const active = Store.get(this.KEY_ACTIVE, {});
    const s = active[id] || this.cloudActive[id];
    if(!s) return;
    delete active[id];
    delete this.cloudActive[id];
    if(this.idleSessionId===id){clearTimeout(this.idleTimer);this.idleTimer=null;this.idleSessionId=null;}
    this.saveActive(active);
    Supa.saveLive({...s,status:'ended',updatedAt:Date.now()}).catch(e=>console.warn('Không đóng được phiên chơi:',e.message));
    const endedAt = Date.now();
    this.pushHistory({
      ...s,
      status,
      endedAt,
      duration: Math.max(1, Math.round((endedAt - s.startedAt) / 1000))
    });
  },

  updateBadge(){
    const count = Object.keys(this.getActive()).length;
    const badge = $('#liveCountBadge');
    if(badge) badge.textContent = `${count} đang chơi`;
  },

  fmtDuration(sec){
    if(sec < 60) return sec + 's';
    const m = Math.floor(sec / 60), s = sec % 60;
    return `${m}p ${s}s`;
  },

  fmtTime(ts){
    const d = new Date(ts);
    return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + ' ' + d.toLocaleDateString('vi-VN');
  },

  async renderAdmin(){
    // Không cho 2 lần vẽ chồng nhau (vòng 5 giây + sự kiện đồng bộ) — chồng nhau là nguyên nhân giật trang.
    if(this._rendering){this._renderAgain=true;return this._rendering}
    this._rendering=this._renderAdmin().finally(()=>{this._rendering=null;if(this._renderAgain){this._renderAgain=false;this.renderAdmin()}});
    return this._rendering;
  },
  async _renderAdmin(){
    let remoteOk=false;
    try{
      const tracking=await Supa.getTracking();
      remoteOk=true;
      const now=Date.now(),idleLimit=5*60*1000,liveRows=tracking.live.filter(r=>r.data?.status!=='ended');
      // Phiên bỏ dở (>5 phút không cập nhật): chỉ HIỂN THỊ tạm ở đây, việc ghi "kết thúc" do máy chủ làm
      // bằng quyền admin (1 lệnh, tối đa 1 lần/phút) — không gửi từng phiên bằng mã thiết bị như trước (bị 403 liên tục).
      const histIds=new Set(tracking.history.map(r=>r.id)),timedOut=[];
      for(const row of liveRows){
        const last=Date.parse(row.updated_at)||row.data.updatedAt||row.data.startedAt||now;
        if(now-last<=idleLimit||histIds.has(row.session_id))continue;
        const data=row.data;
        timedOut.push({...data,id:row.session_id,status:'incomplete',endedAt:last,duration:Math.max(1,Math.round((last-(data.startedAt||last))/1000))});
      }
      if(timedOut.length&&now-(this._lastStaleClose||0)>60000){
        this._lastStaleClose=now;
        Supa.deviceAdmin('admin_close_stale').catch(e=>console.warn('Không đóng được phiên bỏ dở:',e.message));
      }
      const activeRows=liveRows.filter(r=>now-(Date.parse(r.updated_at)||r.data.updatedAt||r.data.startedAt||now)<=idleLimit);
      this.cloudActive=Object.fromEntries(activeRows.map(r=>[r.session_id,{...r.data,id:r.session_id,updatedAt:Date.parse(r.updated_at)||r.data.updatedAt||Date.now()}]));
      this.cloudHist=[...timedOut,...tracking.history.map(r=>({...r.data,id:r.id}))];
      this.updateBadge();
    }catch(e){console.warn('Không tải được theo dõi từ Supabase:',e.message);}
    const activeMap = this.getActive();
    const activeArr = Object.values(activeMap).sort((a,b) => b.updatedAt - a.updatedAt);
    const histArr = this.getHistory();
    const completedCount = histArr.filter(h => h.status === 'completed').length;
    const incompleteCount = histArr.filter(h => h.status === 'incomplete').length;

    setHtmlKeepScroll($('#adminStats'), `
      <div class="stat-box"><div class="v" style="color:var(--ok)">${activeArr.length}</div><div class="l">🟢 Đang chơi trực tiếp</div></div>
      <div class="stat-box"><div class="v">${histArr.length + activeArr.length}</div><div class="l">👥 Tổng lượt tham gia</div></div>
      <div class="stat-box"><div class="v" style="color:var(--ok)">${completedCount}</div><div class="l">✅ Đã hoàn thành bài</div></div>
      <div class="stat-box"><div class="v" style="color:var(--warn)">${incompleteCount}</div><div class="l">🟠 Chưa hoàn thành (thoát sớm)</div></div>
    `);

    const pubList = PubDecks.all();
    setHtmlKeepScroll($('#adminPubList'), pubList.length ? pubList.map((d, idx) => `
      <div class="deck-item">
        <div>
          <b>📘 ${esc(d.name)}</b> <span class="deck-badge">${d.qs.length} câu</span>
          ${d.builtin ? '<span class="mut" style="font-size:.8rem"> · Mặc định</span>' : '<span class="mut" style="font-size:.8rem"> · Đã đăng</span>'}
        </div>
        <div style="display:flex;gap:6px">
          <button class="btn sm sec" data-pub-edit="${idx}">✏️ Sửa đề</button>
          <button class="btn sm danger" data-pub-del="${idx}">🗑 Gỡ khỏi cộng đồng</button>
        </div>
      </div>
    `).join('') : '<p class="mut">Chưa có bộ đề cộng đồng nào.</p>');

    setHtmlKeepScroll($('#liveList'), activeArr.length ? activeArr.map(s => {
      const pct = s.total ? Math.min(100, Math.round((s.answered / s.total) * 100)) : 0;
      const elapsed = Math.max(1, Math.round((Date.now() - s.startedAt) / 1000));
      return `<div class="live-card">
        <div class="row" style="margin-bottom:4px">
          <b>🎮 ${esc(s.name)}</b>
          <span class="st-pill st-live">Đang làm bài</span>
        </div>
        <div class="mut" style="font-size:.84rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">📚 ${esc(s.deck)}</div>
        <div class="pbar"><i style="width:${pct}%"></i></div>
        <div class="row" style="font-size:.88rem">
          <span>Đã làm: <b>${s.answered}/${s.total}</b> câu (đúng ${s.correct})</span>
          <b style="color:var(--pri)">🏆 ${s.score} điểm</b>
        </div>
        <div class="mut" style="font-size:.78rem;margin-top:4px">Thời gian đã chơi: ${this.fmtDuration(elapsed)}</div>
      </div>`;
    }).join('') : '<p class="mut" style="grid-column:1/-1;margin:4px 0">Hiện chưa có người chơi nào đang làm bài trực tiếp.</p>');

    const kw = ($('#fSearch').value || '').trim().toLowerCase();
    const st = $('#fStatus').value;
    const rows = [
      ...activeArr.map(s => ({ ...s, status: 'live', endedAt: s.updatedAt, duration: Math.round((Date.now() - s.startedAt) / 1000) })),
      ...histArr
    ].filter(item => {
      if(st !== 'all' && item.status !== st) return false;
      if(kw && !item.name.toLowerCase().includes(kw) && !(item.deck || '').toLowerCase().includes(kw)) return false;
      return true;
    });

    setHtmlKeepScroll($('#histTable'), rows.length ? `<table>
      <tr>
        <th>Người chơi</th>
        <th>Bộ đề</th>
        <th>Trạng thái</th>
        <th>Tiến độ làm bài</th>
        <th>Điểm số</th>
        <th>Thời gian</th>
      </tr>
      ${rows.map(r => {
        const badge = r.status === 'live'
          ? '<span class="st-pill st-live">🔵 Đang chơi</span>'
          : r.status === 'completed'
            ? '<span class="st-pill st-done">🟢 Hoàn thành</span>'
            : '<span class="st-pill st-drop">🟠 Chưa hoàn thành</span>';
        return `<tr>
          <td><b>${esc(r.name)}</b></td>
          <td class="mut">${esc(r.deck || '—')}</td>
          <td>${badge}</td>
          <td><b>${r.answered}/${r.total}</b> câu <span class="mut">(đúng ${r.correct})</span></td>
          <td><b style="color:var(--pri)">${r.score}</b></td>
          <td class="mut" style="font-size:.82rem">${this.fmtDuration(r.duration || 0)}<br>${this.fmtTime(r.endedAt || r.startedAt)}</td>
        </tr>`;
      }).join('')}
    </table>` : '<p class="mut">Chưa có dữ liệu lịch sử phù hợp.</p>');
    if(!accAdminLoaded)loadAcctAdmin();
    return remoteOk;
  },

  simulate(){
    if(this.simTimer){
      clearInterval(this.simTimer);
      this.simTimer = null;
      $('#bSimPlayer').textContent = '🤖 Mô phỏng người chơi';
      return;
    }
    const bots = ['Minh Anh', 'Hoàng Nam', 'Khánh Linh', 'Tuấn Kiệt', 'Thảo Vy'];
    const botName = bots[Math.floor(Math.random() * bots.length)];
    const total = 8;
    const id = this.startSession(botName, 'Kiến thức chung', total);
    let step = 0, ok = 0, score = 0;
    $('#bSimPlayer').textContent = '⏹ Dừng mô phỏng';
    this.renderAdmin();

    this.simTimer = setInterval(() => {
      step++;
      const isRight = Math.random() > 0.3;
      if(isRight){ ok++; score += 115; } else { score = Math.max(0, score - 20); }
      this.updateSession(id, { answered: step, correct: ok, score });

      if(step === 4 && Math.random() > 0.55){
        clearInterval(this.simTimer);
        this.simTimer = null;
        $('#bSimPlayer').textContent = '🤖 Mô phỏng người chơi';
        this.endSession(id, 'incomplete');
        return;
      }
      if(step >= total){
        clearInterval(this.simTimer);
        this.simTimer = null;
        $('#bSimPlayer').textContent = '🤖 Mô phỏng người chơi';
        this.endSession(id, 'completed');
        LB.add({ name: botName, score, time: total * 6, bot: true });
      }
    }, 1500);
  }
};

if(Tracker.bc){
  Tracker.bc.onmessage = () => {
    Tracker.updateBadge();
    if(!$('#admin').hidden) Tracker.renderAdmin();
  };
}
addEventListener('storage', e => {
  if(e.key === Tracker.KEY_ACTIVE || e.key === Tracker.KEY_HIST || e.key === 'qz.lb'){
    Tracker.updateBadge();
    if(!$('#admin').hidden) Tracker.renderAdmin();
    $$('.lbbox').forEach(b=>b.innerHTML=LB.html());
  }
});
addEventListener('beforeunload', () => {
  if(G && G.sessionId && !G.finished){
  if($('#gacha').hidden){
   const savedAt=Date.now(),stepKey=resumeStepKey(G),remainingMs=G.lock?0:Math.max(0,G.dl-Date.now());
   Store.set(GAME_RESUME_CLOCK,{savedAt,stepKey,remainingMs});
   saveGameProgress();
  }
    Tracker.endSession(G.sessionId, 'incomplete');
  }
});

$('#bAdminTop').onclick = () => Tracker.openProtected();
// Mô tả ngắn loại máy, vd "Chrome · Android" — giúp admin nhận ra thiết bị thay vì mã dài
// ===== Tài khoản người chơi (tên đăng nhập + mật khẩu, hoặc Google). Bắt buộc đăng nhập để chơi. =====
// Chống chia sẻ do máy chủ quyết định: 1 phiên cùng lúc (đăng nhập máy khác -> máy này bị đăng xuất), tối đa 2 máy.
