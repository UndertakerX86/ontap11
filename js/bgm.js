"use strict";
/* ===== Trình tạo nhạc nền Lofi Ambient bằng Web Audio API ===== */
const BGM={
 timer:null,step:0,
 chords:[
  [261.63,329.63,392.00,493.88],
  [220.00,261.63,329.63,392.00],
  [174.61,220.00,261.63,329.63],
  [196.00,246.94,293.66,349.23]
 ],
 start(){
  this.stop();
  if(!$('#bgm').checked)return;
  try{
   AC=AC||new AudioContext();
   if(AC.state==='suspended')AC.resume();
   this.playBar();
   this.timer=setInterval(()=>this.playBar(),2800);
  }catch(e){}
 },
 playBar(){
  if(!$('#bgm').checked||$('#game').hidden){this.stop();return}
  try{
   const notes=this.chords[this.step%this.chords.length];
   this.step++;
   const now=AC.currentTime;
   notes.forEach((freq,idx)=>{
    const osc=AC.createOscillator(),gain=AC.createGain(),flt=AC.createBiquadFilter();
    osc.type=idx===0?'sine':'triangle';
    osc.frequency.setValueAtTime(freq,now+idx*0.08);
    flt.type='lowpass';flt.frequency.value=750;
    gain.gain.setValueAtTime(0.0001,now+idx*0.08);
    gain.gain.exponentialRampToValueAtTime(0.024,now+idx*0.08+0.4);
    gain.gain.exponentialRampToValueAtTime(0.0001,now+2.7);
    osc.connect(flt);flt.connect(gain);gain.connect(AC.destination);
    osc.start(now+idx*0.08);osc.stop(now+2.75);
   });
  }catch(e){}
 },
 stop(){if(this.timer){clearInterval(this.timer);this.timer=null}}
};

function syncBgmBtn(){
 const on=$('#bgm').checked;
 $('#gbgm').textContent=on?'🎵 Nhạc: Bật':'🔇 Nhạc: Tắt';
}
$('#gbgm').onclick=()=>{
 $('#bgm').checked=!$('#bgm').checked;
 syncBgmBtn();
 if($('#bgm').checked)BGM.start();else BGM.stop();
};

