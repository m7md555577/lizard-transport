import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, GraduationCap, Play, RotateCcw, Trophy, XCircle } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { QUIZ_CATEGORIES, QUIZ_QUESTIONS, pickTri, shuffleQuestions, type QuizQuestion } from "@/lib/quiz";
import {
  QUIZ_BEST_KEY, parseQuizBest, quizPool, recordQuizBest, wrongQuestions,
  type QuizBest, type QuizSelection,
} from "@/lib/study";

// Quiz Bac Pro (item 22) : écran de départ avec choix de catégorie, nombre
// de questions et meilleur score sauvegardé ; « Refaire mes erreurs » en
// fin de manche. Les questions et la correction immédiate sont inchangées.
export default function BacProQuiz(){
 const {lang}=useApp();
 const L=(fr:string,en:string,ar:string)=>lang==="ar"?ar:lang==="en"?en:fr;
 const [phase,setPhase]=useState<"start"|"playing">("start");
 const [category,setCategory]=useState<QuizSelection>("all");
 const [deck,setDeck]=useState<QuizQuestion[]>([]);
 const [index,setIndex]=useState(0); const [selected,setSelected]=useState<number|null>(null);
 const [score,setScore]=useState(0); const [answered,setAnswered]=useState(0);
 const [wrongIds,setWrongIds]=useState<string[]>([]);
 const [isErrorRound,setIsErrorRound]=useState(false);
 const [best,setBest]=useState<QuizBest>(()=>{try{return parseQuizBest(localStorage.getItem(QUIZ_BEST_KEY))}catch{return{}}});
 const pool=useMemo(()=>quizPool(category),[category]);
 const current=deck[index];
 const finished=phase==="playing"&&!current&&deck.length>0;
 const errors=useMemo(()=>wrongQuestions(deck,wrongIds),[deck,wrongIds]);

 useEffect(()=>{try{localStorage.setItem(QUIZ_BEST_KEY,JSON.stringify(best))}catch{/* storage unavailable */}},[best]);
 // Record the best score once, when a normal (non-error) round finishes.
 useEffect(()=>{
   if(finished&&!isErrorRound&&answered===deck.length&&deck.length>0){
     setBest(b=>recordQuizBest(b,category,score,deck.length));
   }
   // eslint-disable-next-line react-hooks/exhaustive-deps
 },[finished]);

 const start=(cat:QuizSelection=category)=>{
   setCategory(cat);setDeck(shuffleQuestions(quizPool(cat)));
   setIndex(0);setSelected(null);setScore(0);setAnswered(0);setWrongIds([]);
   setIsErrorRound(false);setPhase("playing");
 };
 const startErrors=()=>{
   if(!errors.length)return;
   setDeck(shuffleQuestions(errors));
   setIndex(0);setSelected(null);setScore(0);setAnswered(0);setWrongIds([]);
   setIsErrorRound(true);setPhase("playing");
 };
 const choose=(i:number)=>{if(selected!==null||!current)return;setSelected(i);setAnswered(a=>a+1);
   if(i===current.correct)setScore(s=>s+1);else setWrongIds(w=>[...w,current.id])};
 const next=()=>{setSelected(null);setIndex(i=>i+1)};
 const catLabel=(id:QuizSelection)=>id==="all"
   ?L("Tout mélanger","Mixed all","خلط الكل")
   :pickTri(lang,QUIZ_CATEGORIES.find(c=>c.id===id)!.label);
 const bestFor=(id:QuizSelection)=>best[id]
   ?`${best[id]!.score} / ${best[id]!.total}`:null;

 return <div className="mx-auto max-w-6xl px-4 py-10">
  <div className="rounded-3xl bg-[#ffffff] p-6 ring-1 ring-[#e2e8f0] dark:bg-[#1e293b] dark:ring-[#334155] md:p-8">
   <h2 className="flex items-center gap-3 text-3xl font-bold"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1e3a8a] text-white"><GraduationCap className="h-6 w-6"/></span>{L("Quiz Bac Pro Transport","Bac Pro Transport quiz","اختبار بكالوريا النقل")}</h2>
   <p className="mt-3 max-w-3xl text-[#4b5563] dark:text-[#cbd5e1]">{L(`${QUIZ_QUESTIONS.length} questions : Incoterms, documents, ADR, conduite/repos, calculs, modes et routes. Correction immédiate avec explication.`,`${QUIZ_QUESTIONS.length} questions: Incoterms, documents, ADR, driving/rest, calculations, modes and routes. Immediate correction with explanations.`,`${QUIZ_QUESTIONS.length} سؤالًا: إنكوترمز والوثائق وADR والقيادة/الراحة والحسابات والوسائل والمسارات. تصحيح فوري مع شرح.`)}</p>

   {phase==="start"?<div className="mt-6">
     <p className="font-bold">{L("Choisis une catégorie, puis lance le quiz :","Choose a category, then start the quiz:","اختر فئة ثم ابدأ الاختبار:")}</p>
     <div className="mt-3 flex flex-wrap gap-2" role="tablist" aria-label={L("Catégories du quiz","Quiz categories","فئات الاختبار")}>
      {(["all",...QUIZ_CATEGORIES.map(c=>c.id)] as QuizSelection[]).map(id=>
       <button key={id} onClick={()=>setCategory(id)} aria-pressed={category===id}
        className={`rounded-full px-4 py-2 text-sm font-bold ${category===id?"bg-[#1e3a8a] text-white dark:bg-[#2f54b8]":"bg-[#e6f0ff] dark:bg-[#0f1117]"}`}>
        {catLabel(id)} ({quizPool(id).length})
        {bestFor(id)&&<span className="ms-2 rounded-full bg-[#f39c12] px-2 py-0.5 text-xs font-black text-[#0f172a]">★ {bestFor(id)}</span>}
       </button>)}
     </div>
     <div className="mt-6 rounded-3xl bg-[#e6f0ff]/70 p-6 ring-1 ring-[#e2e8f0] dark:bg-[#0f1117]">
       <p className="text-lg font-black text-[#162c66] dark:text-[#e6f0ff]">{catLabel(category)} — {pool.length} {L("questions","questions","سؤالًا")}</p>
       <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-[#4b5563] dark:text-[#cbd5e1]">
         <Trophy className="h-4 w-4 text-[#f39c12]"/>
         {bestFor(category)
           ?L(`Meilleur score sauvegardé : ${bestFor(category)}`,`Saved best score: ${bestFor(category)}`,`أفضل نتيجة محفوظة: ${bestFor(category)}`)
           :L("Pas encore de score sauvegardé pour cette catégorie.","No saved score yet for this category.","لا نتيجة محفوظة بعد لهذه الفئة.")}
       </p>
       <button onClick={()=>start()} className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#f39c12] px-6 py-3 font-black text-[#0f172a] transition hover:bg-[#f4c06a]">
         <Play className="h-4 w-4"/>{L("Commencer le quiz","Start the quiz","بدء الاختبار")}
       </button>
     </div>
   </div>:<>
   <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm font-bold">
    <span>{finished?L("Terminé","Finished","انتهى"):`${L("Question","Question","السؤال")} ${index+1} / ${deck.length}`}{isErrorRound&&` · ${L("Refaire mes erreurs","Redo my mistakes","إعادة أخطائي")}`}</span>
    <span>{L("Score","Score","النتيجة")} : {score} / {answered}{bestFor(category)&&!isErrorRound?` · ★ ${bestFor(category)}`:""}</span>
   </div>
   <div className="mt-2 h-3 overflow-hidden rounded-full bg-[#e2e8f0] dark:bg-[#334155]" aria-label={L("Progression","Progress","التقدم")}><div className="h-full bg-[#1e3a8a] transition-all dark:bg-[#2f54b8]" style={{width:`${deck.length?((finished?deck.length:index)/deck.length)*100:0}%`}}/></div>
   {finished?<div className="mt-8 rounded-3xl bg-[#e6f0ff]/70 p-6 text-center ring-1 ring-[#e2e8f0] dark:bg-[#0f1117]">
     <p className="text-4xl font-black text-[#1e3a8a] dark:text-[#e6f0ff]">{score} / {deck.length}</p>
     <p className="mt-2">{score===deck.length?L("Parfait, sans faute !","Perfect, no mistakes!","ممتاز، دون أخطاء!"):score>=deck.length*0.7?L("Très bien. Relis les explications des erreurs.","Very good. Review explanations for mistakes.","جيد جدًا. راجع شرح الأخطاء."):L("Continue : refais le quiz et lis chaque explication.","Keep going: retry and read each explanation.","تابع: أعد الاختبار واقرأ كل شرح.")}</p>
     {!isErrorRound&&bestFor(category)&&<p className="mt-2 inline-flex items-center gap-2 text-sm font-bold"><Trophy className="h-4 w-4 text-[#f39c12]"/>{L(`Meilleur score : ${bestFor(category)}`,`Best score: ${bestFor(category)}`,`أفضل نتيجة: ${bestFor(category)}`)}</p>}
     <div className="mt-5 flex flex-wrap justify-center gap-3">
       {errors.length>0&&<button onClick={startErrors} className="inline-flex items-center gap-2 rounded-full bg-[#9a3412] px-6 py-3 font-bold text-white"><RotateCcw className="h-4 w-4"/>✕ {L(`Refaire mes erreurs (${errors.length})`,`Redo my mistakes (${errors.length})`,`إعادة أخطائي (${errors.length})`)}</button>}
       <button onClick={()=>start()} className="inline-flex items-center gap-2 rounded-full bg-[#1e3a8a] px-6 py-3 font-bold text-white"><RotateCcw className="h-4 w-4"/>{L("Recommencer","Restart","إعادة")}</button>
       <button onClick={()=>setPhase("start")} className="rounded-full bg-[#e6f0ff] px-6 py-3 font-bold text-[#162c66] dark:bg-[#334155] dark:text-[#f8fafc]">{L("Changer de catégorie","Change category","تغيير الفئة")}</button>
     </div>
    </div>:current&&<div className="mt-8">
     <p className="text-xs font-bold uppercase tracking-widest text-[#162c66] dark:text-[#f4c06a]">{pickTri(lang,QUIZ_CATEGORIES.find(c=>c.id===current.category)!.label)}</p>
     <h3 className="mt-2 text-2xl font-bold leading-snug">{pickTri(lang,current.question)}</h3>
     <div className="mt-5 grid gap-3 sm:grid-cols-2">
      {current.options.map((o,i)=>{const isCorrect=i===current.correct;const isSelected=i===selected;return <button key={i} onClick={()=>choose(i)} disabled={selected!==null} aria-pressed={isSelected}
       className={`flex min-h-16 items-center gap-3 rounded-2xl p-4 text-left font-semibold ring-1 transition disabled:cursor-default ${selected!==null&&isCorrect?"bg-[#e6f0ff] text-[#162c66] ring-[#1e3a8a] dark:bg-[#162c66] dark:text-[#f8fafc]":selected!==null&&isSelected?"bg-[#f39c12]/15 text-[#9a6206] ring-[#f39c12] dark:bg-[#431407] dark:text-[#fdba74]":"bg-[#ffffff] ring-[#e2e8f0] hover:ring-[#1e3a8a] dark:bg-[#0f1117] dark:ring-[#334155]"}`}>
       <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1e3a8a] font-black text-white">{String.fromCharCode(65+i)}</span>
       <span className="flex-1">{pickTri(lang,o)}</span>
       {selected!==null&&isCorrect&&<span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#1e3a8a] px-2 py-0.5 text-xs font-bold text-white"><CheckCircle2 className="h-4 w-4"/>✓ {L("Correct","Correct","صحيح")}</span>}
       {selected!==null&&isSelected&&!isCorrect&&<span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#9a3412] px-2 py-0.5 text-xs font-bold text-white"><XCircle className="h-4 w-4"/>✕ {L("Faux","Wrong","خطأ")}</span>}
      </button>})}
     </div>
     {selected!==null&&<div className={`mt-5 rounded-2xl p-5 ring-1 ${selected===current.correct?"bg-[#e6f0ff] ring-[#1e3a8a]/50 dark:bg-[#162c66]/60":"bg-[#f39c12]/10 ring-[#f39c12]/50 dark:bg-[#431407]/60"}`} role="status">
       <p className="font-black">{selected===current.correct?L("✓ Bonne réponse","✓ Correct","✓ إجابة صحيحة"):L("✕ Pas tout à fait","✕ Not quite","✕ ليست صحيحة تمامًا")}</p>
       <p className="mt-1 leading-relaxed">{pickTri(lang,current.explanation)}</p>
       <button onClick={next} className="mt-4 rounded-full bg-[#1e3a8a] px-6 py-3 font-bold text-white">{index+1>=deck.length?L("Voir le résultat","See result","عرض النتيجة"):L("Question suivante","Next question","السؤال التالي")}</button>
     </div>}
     <button onClick={()=>setPhase("start")} className="mt-6 text-sm font-bold text-[#64748b] underline dark:text-[#cbd5e1]">{L("Quitter et changer de catégorie","Quit and change category","الخروج وتغيير الفئة")}</button>
    </div>}
   </>}
   <p className="mt-6 text-xs text-[#64748b] dark:text-[#cbd5e1]">{L("Questions pédagogiques pour réviser ; vérifie toujours les textes officiels et les consignes de ton professeur.","Study questions; always check official texts and your teacher’s instructions.","أسئلة للمراجعة؛ تحقق دائمًا من النصوص الرسمية وتعليمات الأستاذ.")}</p>
  </div>
 </div>
}
