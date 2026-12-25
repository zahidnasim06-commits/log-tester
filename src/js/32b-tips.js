/* =====================================================================
   One-time tips: what the long tour used to say, told in the place it is
   about, the first time someone gets there. Only for people who joined
   after the short intro; everything is also in Settings > About.
   ===================================================================== */
const TIPS={
  today:['today','This is today','Tap a circle to log it, or hold it to log your usual. The gear, top left, changes what shows here.'],
  train:['dumbbell','Your next session is first','Tap Start when you are ready. Swipe the cards to pick another day, and tap an exercise below to change its sets.'],
  session:['check','Log as you lift','Tap the tick to log a set, or tap a number to change it. Swipe a row left for more. Green beat last time, yellow matched it, red is below.'],
  food:['scan','Log it in a tap or two','Scan a packet, search, or repeat what you had yesterday. What can I eat? picks meals that fit what you have left.'],
  progress:['trends','This fills in as you train','Give it a few sessions. Tap a muscle on the body to see what has trained it.'],
  history:['calendar','Every day stays open','Tap any day to see or fix it, however old. Rest and sick days never break a streak.']};
function tipHTML(k){const p=P(),t=TIPS[k];if(!p.tipsOn||!t||(p.tips||{})[k]||cur!==todayStr())return '';
  return `<aside class="tip1" data-k="tip-${k}"><span class="ti">${ic(t[0])}</span><span class="grow"><b>${t[1]}</b><span>${t[2]}</span></span><button class="iconbtn flat" onclick="tipOff('${k}')" aria-label="Got it, hide this tip">${ic('x')}</button></aside>`;}
function tipOff(k){D.prefs=Object.assign({},D.prefs||{},{tips:Object.assign({},(D.prefs||{}).tips||{},{[k]:1})});quietSave();refresh();}
