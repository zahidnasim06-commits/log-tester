/* =====================================================================
   Schema migration. Runs once when older data is opened by a newer
   version. It only ever adds: nothing is deleted or rewritten.
   ===================================================================== */
function migrate(from){let ch=false;
  if(from<2){
    /* v1 sessions had no name of their own: keep them readable, and turn the days already trained into a starting plan */
    Object.keys(D.workouts).forEach(d=>{const w=D.workouts[d];if(w&&isTrainingType(w.type)&&!w.label){w.label=prettyType(w.type);ch=true;}});
    if(!planDays().length){const seen={};Object.keys(D.workouts).sort().forEach(d=>{const w=D.workouts[d];if(w&&isTrainingType(w.type)&&(w.exercises||[]).length)seen[w.type]=w;});
      const ids=Object.keys(seen);
      if(ids.length){D.plan.days=ids.map(t=>({id:t,name:seen[t].label||prettyType(t),ex:seen[t].exercises.filter(e=>e&&e.name).map(e=>({name:e.name,sets:Math.max(1,Math.min(6,(e.sets||[]).length||2))}))}));ch=true;}}
  }
  if(from<3){
    /* people who already log keep everything they had on Today; only brand-new users start with the lighter default */
    if(!(D.prefs&&D.prefs.home)&&DATED.some(k=>Object.keys(D[k]||{}).length)){const h=homeAll();if(!(D.shelf||[]).length)h.off.reading=1;D.prefs=Object.assign({},D.prefs||{},{home:h});ch=true;}
  }
  return ch;}
