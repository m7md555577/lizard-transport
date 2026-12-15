import { readFileSync } from "node:fs";
import { compareTrips, downsamplePolyline, estimateCo2Kg, parseSavedTrips } from "../src/lib/trips.ts";
import { QUIZ_CATEGORIES, QUIZ_QUESTIONS, shuffleQuestions } from "../src/lib/quiz.ts";
import { resolveLogistiqueSection, resolveTransportSection } from "../src/lib/sections.ts";
import { simulationAt, pointAlongPolyline, INCO_CHAIN, INCO_ORDER, gameScore, canPlace, GAME_SLOTS } from "../src/lib/visuals.ts";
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
check("world map section in transport",transport.includes("WorldShippingMap")&&transport.includes('id: "monde"'));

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
check("billemax avatar svg",avatar.includes("<svg")&&avatar.includes("billemax")&&avatar.includes("#162c66")&&avatar.includes("#f39c12"));
check("billemax avatar no red/navy-gold",!/#(ff5964|e11d48|dc2626|ef4444)/i.test(avatar));
const chatbot=readFileSync(new URL("../src/components/Chatbot.tsx",import.meta.url),"utf8");
check("billemax avatar is site logo",chatbot.includes('src="/logo.png"')&&chatbot.includes("BillemaxAvatar")&&!chatbot.includes("/billemax.svg"));

// Visual features logic
const simBlocks=[{type:"loading",minutes:30},{type:"drive",minutes:270,km:300},{type:"break",minutes:45},{type:"drive",minutes:180,km:200},{type:"rest",minutes:660},{type:"unloading",minutes:30}];
check("sim loading no km",simulationAt(simBlocks,15,500).drivenKm===0);
check("sim mid drive km",Math.abs(simulationAt(simBlocks,165,500).drivenKm-150)<0.01);
check("sim break stops",simulationAt(simBlocks,320,500).block.type==="break"&&Math.abs(simulationAt(simBlocks,320,500).drivenKm-300)<0.01);
check("sim rest stops",simulationAt(simBlocks,600,500).block.type==="rest"&&Math.abs(simulationAt(simBlocks,600,500).drivenKm-500)<0.01);
check("sim finished",simulationAt(simBlocks,99999,500).finished&&simulationAt(simBlocks,99999,500).fraction===1);
check("sim clamps negative",simulationAt(simBlocks,-50,500).elapsedMin===0);
check("polyline midpoint",JSON.stringify(pointAlongPolyline([[0,0],[0,10]],0.5))==="[0,5]");
check("polyline ends",JSON.stringify(pointAlongPolyline([[1,2],[3,4]],1))==="[3,4]");
for(const code of INCO_ORDER){const c=INCO_CHAIN[code];check(`chain ${code}`,c&&c.stages.length===6&&c.riskAfter>=0&&c.riskAfter<=6);}
check("chain EXW risk first",INCO_CHAIN.EXW.riskAfter===0);
check("chain DPU risk last",INCO_CHAIN.DPU.riskAfter===6);
check("chain CIP seller insurance",INCO_CHAIN.CIP.stages[3]==="S"&&INCO_CHAIN.CPT.stages[3]==="-");
check("game full score",gameScore(33).fillPct===100&&gameScore(33).ldm===13.2);
check("game empty score",gameScore(0).fillPct===0&&gameScore(0).ldm===0);
check("game slots 33",GAME_SLOTS===33);
check("game collision",!canPlace(new Set([5]),5)&&canPlace(new Set([5]),6)&&!canPlace(new Set(),33)&&!canPlace(new Set(),-1));
check("transport monde alias",resolveTransportSection("monde")==="monde"&&resolveTransportSection("world")==="monde");
check("logistique jeu alias",resolveLogistiqueSection("jeu")==="jeu"&&resolveLogistiqueSection("game")==="jeu");
const cookie=readFileSync(new URL("../src/components/CookieNotice.tsx",import.meta.url),"utf8");
check("cookie notice honest",cookie.includes("no tracking")&&cookie.includes("local storage")&&cookie.includes("tous droits réservés"));
const home=readFileSync(new URL("../src/pages/Home.tsx",import.meta.url),"utf8");
check("globe lazy on home",home.includes('lazy(() => import("@/components/Globe"))'));
if(failures.length){console.error(`FAIL ${failures.length}\n`+failures.join("\n"));process.exit(1)}
console.log(`Feature tests: ${passed} checks passed, 0 failed (${QUIZ_QUESTIONS.length} quiz questions).`);
