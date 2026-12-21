/* =====================================================================
   T2.16 Rival: keep one mate's challenge and see the gap on your PB cards.
   ===================================================================== */
function rvGap(name){const R=D.rival;if(!R||!Array.isArray(R.l))return null;const k=chKey(name),t=R.l.find(x=>x.k===k);if(!t)return null;const b=liftBest(name);if(!b)return null;
  return {who:R.name||'Rival',them:t.e,me:Math.round(b.est),d:Math.round(b.est)-t.e};}
function rvSave(){if(!CHAL)return;D.rival={name:CHAL.name||'Rival',l:CHAL.l,at:todayStr()};save();toast(`${CHAL.name||'Rival'} is your rival`,'Their numbers show on your PB cards','good');renderSheet();}
function rvDrop(){const n=D.rival&&D.rival.name;delete D.rival;save();toast('Rival removed',n||'');renderSheet();refresh();}
function rvTag(name){const g=rvGap(name);if(!g)return '';
  const t=g.d>=0?`${g.d===0?'Level with':'Ahead of'} ${esc(g.who)}${g.d>0?' by '+kg(g.d)+' '+U():''}`:`${esc(g.who)} ${kg(g.them)} · ${kg(-g.d)} ${U()} to beat`;
  return `<div class="hf-rival${g.d>=0?' ahead':''}">${ic('target')}${t}</div>`;}
function rvBtn(){const same=D.rival&&D.rival.name===(CHAL.name||'Rival')&&JSON.stringify(D.rival.l)===JSON.stringify(CHAL.l);
  return same?`<button class="btn" onclick="rvDrop()">Stop the rivalry</button>`:`<button class="btn" onclick="rvSave()">${ic('target')} Make ${esc(CHAL.name||'them')} my rival</button>`;}
function rvCard(){return D.rival?`<div class="rv-card">${ic('target')}<b>Your rival: ${esc(D.rival.name)}</b><button class="btn sm" onclick="CHAL={name:D.rival.name,l:D.rival.l};renderSheet()">See the gap</button></div>`:'';}
