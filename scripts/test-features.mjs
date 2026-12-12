import { readFileSync } from "node:fs";
import { compareTrips, downsamplePolyline, estimateCo2Kg, parseSavedTrips } from "../src/lib/trips.ts";
import { QUIZ_CATEGORIES, QUIZ_QUESTIONS, shuffleQuestions } from "../src/lib/quiz.ts";
import { resolveLogistiqueSection, resolveTransportSection } from "../src/lib/sections.ts";
let passed=0;const failures=[];
const check=(name,ok,detail="")=>ok?passed++:failures.push(`${name} ${detail}`);
check("corrupted storage -> []",parseSavedTrips("{nope").length===0);
check("non-array storage -> []",parseSavedTrips('{"x":1}').length===0);
check("invalid entries filtered",parseSavedTrips(JSON.stringify([{id:1},null])).length===0);
check("downsample caps points",downsamplePolyline(Array.from({length:1000},(_,i)=>[i,i])).length===240);
check("co2 estimate",Math.abs(estimateCo2Kg(1000,10)-310)<0.001);
const mk=(id,cost,arrival)=>({id,name:id,savedAt:"2026-01-01",inputs:{origin:"A",destination:"B"},summary:{distanceKm:100,costEur:cost,durationMin:120,drivingMin:90,breakMin:0,restMin:0,otherWorkMin:30,arrivalIso:arrival,pallets:6,cartons:null,co2Kg:20},route:{polyline:[]}});
const cmp=compareTrips(mk("a",100,"2026-01-02T10:00:00Z"),mk("b",120,"2026-01-02T09:00:00Z"));
check("compare cost winner",cmp.winners.costEur==="a");
check("compare arrival winner",cmp.arrivalWinner==="b");
check("compare tie",cmp.winners.distanceKm==="tie");
check("quiz at least 30",QUIZ_QUESTIONS.length>=30,`got ${QUIZ_QUESTIONS.length}`);
for(const c of QUIZ_CATEGORIES)check(`quiz category ${c.id} >=5`,QUIZ_QUESTIONS.filter(q=>q.category===c.id).length>=5);
for(const q of QUIZ_QUESTIONS){
 check(`${q.id} 4 options`,q.options.length===4);
 check(`${q.id} correct range`,q.correct>=0&&q.correct<4);
 for(const lang of ["fr","en","ar"]){
  check(`${q.id} ${lang} complete`,Boolean(q.question[lang])&&Boolean(q.explanation[lang])&&q.options.every(o=>Boolean(o[lang])));
 }
}
check("shuffle preserves items",shuffleQuestions([1,2,3],()=>0).sort().join()==="1,2,3");
const inco=readFileSync(new URL("../src/pages/Incoterms.tsx",import.meta.url),"utf8");
for(const code of ["EXW","FCA","CPT","CIP","DAP","DPU","DDP","FAS","FOB","CFR","CIF"])check(`incoterm ${code}`,inco.includes(`code: "${code}"`));
check("incoterms simulator present",inco.includes("Simulateur : qui fait quoi ?")&&inco.includes("simMode"));
check("incoterms loading step",inco.includes("Loading / handover"));
const transport=readFileSync(new URL("../src/pages/Transport.tsx",import.meta.url),"utf8");
check("print export present",transport.includes("window.print()")&&transport.includes("trip-print"));
check("saved trips localStorage present",transport.includes("loadSavedTrips")&&transport.includes("persistSavedTrips"));
check("no world map added in transport",!transport.toLowerCase().includes("world map"));

check("transport hub default",resolveTransportSection(null)===null&&resolveTransportSection("unknown")===null);
check("transport incoterms direct",resolveTransportSection("incoterms")==="incoterms");
check("transport distance alias",resolveTransportSection("distance")==="prix");
check("transport driver alias",resolveTransportSection("driver")==="chauffeur");
check("logistique hub default",resolveLogistiqueSection(undefined)===null);
check("logistique adr direct",resolveLogistiqueSection("adr")==="adr");
check("logistique tools alias",resolveLogistiqueSection("tools")==="outils");
check("logistique definitions alias",resolveLogistiqueSection("glossaire")==="definitions");
const hub=readFileSync(new URL("../src/components/SectionHub.tsx",import.meta.url),"utf8");
check("section hub cards and back",hub.includes("SectionHub")&&hub.includes("SectionBar")&&hub.includes("onBack"));
const logistique=readFileSync(new URL("../src/pages/Logistique.tsx",import.meta.url),"utf8");
check("logistique renders one subsection",logistique.includes('active === null')&&logistique.includes('active === "quiz"'));
check("transport renders one subsection",transport.includes('activeSection === null')&&transport.includes('activeSection === "incoterms"'));
const avatar=readFileSync(new URL("../public/billemax.svg",import.meta.url),"utf8");
check("billemax avatar svg",avatar.includes("<svg")&&avatar.includes("billemax")&&avatar.includes("#163a6b")&&avatar.includes("#d9b75f"));
check("billemax avatar no red",!/#(ff5964|e11d48|dc2626|ef4444)/i.test(avatar));
const chatbot=readFileSync(new URL("../src/components/Chatbot.tsx",import.meta.url),"utf8");
check("billemax avatar used",chatbot.includes('src="/billemax.svg"')&&chatbot.includes("BillemaxAvatar"));
if(failures.length){console.error(`FAIL ${failures.length}\n`+failures.join("\n"));process.exit(1)}
console.log(`Feature tests: ${passed} checks passed, 0 failed (${QUIZ_QUESTIONS.length} quiz questions).`);
