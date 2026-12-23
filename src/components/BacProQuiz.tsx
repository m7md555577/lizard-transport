import { useMemo, useState } from "react";
import { CheckCircle2, GraduationCap, RotateCcw, Shuffle, XCircle } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { QUIZ_CATEGORIES, QUIZ_QUESTIONS, pickTri, shuffleQuestions, type QuizCategory, type QuizQuestion } from "@/lib/quiz";

export default function BacProQuiz(){
 const {lang}=useApp();
 const L=(fr:string,en:string,ar:string)=>lang==="ar"?ar:lang==="en"?en:fr;
 const [category,setCategory]=useState<"all"|QuizCategory>("all");
 const [deck,setDeck]=useState<QuizQuestion[]>(()=>shuffleQuestions(QUIZ_QUESTIONS));
 const [index,setIndex]=useState(0); const [selected,setSelected]=useState<number|null>(null);
 const [score,setScore]=useState(0); const [answered,setAnswered]=useState(0);
 const pool=useMemo(()=>category==="all"?QUIZ_QUESTIONS:QUIZ_QUESTIONS.filter(q=>q.category===category),[category]);
 const current=deck[index];
 const restart=(cat:"all"|QuizCategory=category)=>{setCategory(cat);setDeck(shuffleQuestions(cat==="all"?QUIZ_QUESTIONS:QUIZ_QUESTIONS.filter(q=>q.category===cat)));setIndex(0);setSelected(null);setScore(0);setAnswered(0)};
 const choose=(i:number)=>{if(selected!==null||!current)return;setSelected(i);setAnswered(a=>a+1);if(i===current.correct)setScore(s=>s+1)};
 const next=()=>{setSelected(null);setIndex(i=>i+1)};
 const finished=!current;
 return <div className="mx-auto max-w-6xl px-4 py-10">
  <div className="rounded-3xl bg-[#ffffff] p-6 ring-1 ring-[#e2e8f0] dark:bg-[#1e293b] dark:ring-[#334155] md:p-8">
   <h2 className="flex items-center gap-3 text-3xl font-bold"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1e3a8a] text-white"><GraduationCap className="h-6 w-6"/></span>{L("Quiz Bac Pro Transport","Bac Pro Transport quiz","اختبار بكالوريا النقل")}</h2>
   <p className="mt-3 max-w-3xl text-[#4b5563] dark:text-[#cbd5e1]">{L(`${QUIZ_QUESTIONS.length} questions : Incoterms, documents, ADR, conduite/repos, calculs, modes et routes. Correction immédiate avec explication.`,`${QUIZ_QUESTIONS.length} questions: Incoterms, documents, ADR, driving/rest, calculations, modes and routes. Immediate correction with explanations.`,`${QUIZ_QUESTIONS.length} سؤالًا: إنكوترمز والوثائق وADR والقيادة/الراحة والحسابات والوسائل والمسارات. تصحيح فوري مع شرح.`)}</p>
   <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label={L("Catégories du quiz","Quiz categories","فئات الاختبار")}>
    <button onClick={()=>restart("all")} className={`rounded-full px-4 py-2 text-sm font-bold ${category==="all"?"bg-[#1e3a8a] text-white dark:bg-[#2f54b8]":"bg-[#e6f0ff] dark:bg-[#0f1117]"}`}>{L("Tout mélanger","Mixed all","خلط الكل")} ({QUIZ_QUESTIONS.length})</button>
    {QUIZ_CATEGORIES.map(c=><button key={c.id} onClick={()=>restart(c.id)} className={`rounded-full px-4 py-2 text-sm font-bold ${category===c.id?"bg-[#1e3a8a] text-white dark:bg-[#2f54b8]":"bg-[#e6f0ff] dark:bg-[#0f1117]"}`}>{pickTri(lang,c.label)} ({QUIZ_QUESTIONS.filter(q=>q.category===c.id).length})</button>)}
    <button onClick={()=>restart()} className="inline-flex items-center gap-2 rounded-full bg-[#162c66] px-4 py-2 text-sm font-bold text-white"><Shuffle className="h-4 w-4"/>{L("Mélanger / recommencer","Shuffle / restart","خلط / إعادة")}</button>
   </div>
   <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm font-bold">
    <span>{finished?L("Terminé","Finished","انتهى"):`${L("Question","Question","السؤال")} ${index+1} / ${deck.length}`}</span>
    <span>{L("Score","Score","النتيجة")} : {score} / {answered}</span>
   </div>
   <div className="mt-2 h-3 overflow-hidden rounded-full bg-[#e2e8f0] dark:bg-[#334155]" aria-label={L("Progression","Progress","التقدم")}><div className="h-full bg-[#1e3a8a] transition-all dark:bg-[#2f54b8]" style={{width:`${deck.length?((finished?deck.length:index)/deck.length)*100:0}%`}}/></div>
   {finished?<div className="mt-8 rounded-3xl bg-[#e6f0ff]/70 p-6 text-center ring-1 ring-[#e2e8f0] dark:bg-[#0f1117]">
     <p className="text-4xl font-black text-[#1e3a8a] dark:text-[#e6f0ff]">{score} / {deck.length}</p>
     <p className="mt-2">{score===deck.length?L("Parfait, sans faute !","Perfect, no mistakes!","ممتاز، دون أخطاء!"):score>=deck.length*0.7?L("Très bien. Relis les explications des erreurs.","Very good. Review explanations for mistakes.","جيد جدًا. راجع شرح الأخطاء."):L("Continue : refais le quiz et lis chaque explication.","Keep going: retry and read each explanation.","تابع: أعد الاختبار واقرأ كل شرح.")}</p>
     <button onClick={()=>restart()} className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#1e3a8a] px-6 py-3 font-bold text-white"><RotateCcw className="h-4 w-4"/>{L("Recommencer","Restart","إعادة")}</button>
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
       <p className="font-black">{selected===current.correct?L("Bonne réponse","Correct","إجابة صحيحة"):L("Pas tout à fait","Not quite","ليست صحيحة تمامًا")}</p>
       <p className="mt-1 leading-relaxed">{pickTri(lang,current.explanation)}</p>
       <button onClick={next} className="mt-4 rounded-full bg-[#1e3a8a] px-6 py-3 font-bold text-white">{index+1>=deck.length?L("Voir le résultat","See result","عرض النتيجة"):L("Question suivante","Next question","السؤال التالي")}</button>
     </div>}
    </div>}
   <p className="mt-6 text-xs text-[#64748b] dark:text-[#cbd5e1]">{L("Questions pédagogiques pour réviser ; vérifie toujours les textes officiels et les consignes de ton professeur.","Study questions; always check official texts and your teacher’s instructions.","أسئلة للمراجعة؛ تحقق دائمًا من النصوص الرسمية وتعليمات الأستاذ.")} · {pool.length} {L("questions dans la sélection","questions in selection","سؤالًا في الاختيار")}</p>
  </div>
 </div>
}
