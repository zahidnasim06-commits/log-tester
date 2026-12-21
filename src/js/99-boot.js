/* Runs last, once every function exists: remember slow results between draws, then start. */
['exerciseCounts','pbDays','prTracker','allSleep','allNutrition','allSteps','milestoneData','pbCards','achievements','possibleDupExercises','stalledExercises','deloadFlag','mealTiming','availableYears'].forEach(n=>{const f=window[n];if(typeof f==='function'&&!f.length)window[n]=()=>memo(n,f);});
load();
