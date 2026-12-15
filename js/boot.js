"use strict";
(async function boot(){
 try {
  $('#gacha').hidden = true;
  $('#modalOv').hidden = true;
  await Promise.all([PubDecks.init(), Decks.init()]);
  renderSaved();
  await loadResumeCard();
  renderPubDecks();
  Tracker.updateBadge();
  LB.load();
  setInterval(async()=>{
   if(!$('#admin').hidden && await Supa.getSession()) await Tracker.renderAdmin();
  },5000);
  if(new URLSearchParams(location.search).get('admin') === '1'){
   Tracker.openProtected();
  }
 } catch(e) {
  console.error("Boot error:", e);
 }
})();
