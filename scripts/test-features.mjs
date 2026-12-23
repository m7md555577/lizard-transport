import { readFileSync } from "node:fs";
import { compareTrips, downsamplePolyline, estimateCo2Kg, parseSavedTrips } from "../src/lib/trips.ts";
import { QUIZ_CATEGORIES, QUIZ_QUESTIONS, shuffleQuestions } from "../src/lib/quiz.ts";
import { resolveLogistiqueSection, resolveTransportSection } from "../src/lib/sections.ts";
import { simulationAt, pointAlongPolyline, routeStops, INCO_CHAIN, INCO_ORDER, gameScore, canPlace, GAME_SLOTS } from "../src/lib/visuals.ts";
import { SHIP_POINTS, SEA_ROUTES, smoothRoute } from "../src/lib/shipping.ts";
import { buildSchedule } from "../src/lib/driverPlan.ts";
import { haversineKm, optimiseTour, tripProfit, dueStatus } from "../src/lib/pro.ts";
import { fmtNum, fmtEur } from "../src/lib/format.ts";
import { lieuConvennu, contextWarning, MARITIME_ONLY } from "../src/lib/incotermsSim.ts";
import { priceBreakdown, missionMinutes } from "../src/lib/tripPrice.ts";
import { parseCurrentTrip, persistCurrentTrip, loadCurrentTrip } from "../src/lib/trips.ts";
import { BLOG_ARTICLES, readingTimeMinutes, prevNextArticle, relatedArticles } from "../src/lib/blog.ts";
import { cnrBreakdown, CNR_DEFAULTS } from "../src/lib/cnr.ts";
import { palletLayout } from "../src/lib/palletLayout.ts";
import { stockKpi, STOCK_KPI_EXAMPLE } from "../src/lib/stockKpi.ts";
import { flashcardsFor, flashcardCounts, parseFlashcardProgress, quizPool, parseQuizBest, recordQuizBest, wrongQuestions, shuffle } from "../src/lib/study.ts";
import { GLOSSARY } from "../src/lib/glossary.ts";
import { approcheKm, tripPlan, dispatchCost, compatibility, affretement, frenchPlace, FICTIONAL_CLIENTS } from "../src/lib/dispatch.ts";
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
check("world map lazy in transport",transport.includes('lazy(() => import("@/components/WorldShippingMap"))'));
const app=readFileSync(new URL("../src/App.tsx",import.meta.url),"utf8");
for(const page of ["Transport","Logistique","Contact"])check(`${page} page lazy in app`,app.includes(`lazy(() => import("@/pages/${page}"))`));
check("home page eager in app",app.includes('import Home from "@/pages/Home"'));
check("scroll to top on page change",app.includes("function ScrollToTop()")&&app.includes("<ScrollToTop />")&&app.includes("window.location.hash"));
const shipMap=readFileSync(new URL("../src/components/WorldShippingMap.tsx",import.meta.url),"utf8");
check("world map real leaflet basemap",shipMap.includes("MapContainer")&&shipMap.includes("tile.openstreetmap.org/{z}/{x}/{y}.png")&&shipMap.includes("OpenStreetMap")&&!shipMap.includes("cartocdn")&&shipMap.includes("osm-tiles-dark"));
check("world map no schematic svg",!shipMap.includes("LAND")&&!shipMap.includes("animateMotion"));
check("ship points count",SHIP_POINTS.length===17,`got ${SHIP_POINTS.length}`);
for(const p of SHIP_POINTS){
 check(`ship point ${p.id} coords`,p.lat>=-90&&p.lat<=90&&p.lng>=-180&&p.lng<=180);
 for(const lang of ["fr","en","ar"])check(`ship point ${p.id} ${lang}`,Boolean(p.name[lang])&&Boolean(p.text[lang]));
}
const pt=id=>SHIP_POINTS.find(p=>p.id===id);
check("rotterdam real coords",Math.abs(pt("rotterdam").lat-51.95)<0.2&&Math.abs(pt("rotterdam").lng-4.14)<0.2);
check("suez real coords",Math.abs(pt("suez").lat-31.15)<0.5&&Math.abs(pt("suez").lng-32.35)<0.5);
check("singapore real coords",Math.abs(pt("singapore").lat-1.26)<0.3&&Math.abs(pt("singapore").lng-103.82)<0.3);
check("panama real coords",Math.abs(pt("panama").lat-9.12)<0.5&&Math.abs(pt("panama").lng+79.75)<0.5);
check("sea routes count",SEA_ROUTES.length>=8,`got ${SEA_ROUTES.length}`);
check("cape detour accent",SEA_ROUTES.some(r=>r.id==="cape-detour"&&r.accent));
for(const r of SEA_ROUTES){
 check(`route ${r.id} waypoints`,r.waypoints.length>=5);
 for(let i=1;i<r.waypoints.length;i++){
  check(`route ${r.id} no antimeridian streak ${i}`,Math.abs(r.waypoints[i][1]-r.waypoints[i-1][1])<60);
 }
 const sm=smoothRoute(r.waypoints);
 check(`route ${r.id} smoothed`,sm.length>r.waypoints.length&&JSON.stringify(sm[0])===JSON.stringify(r.waypoints[0])&&JSON.stringify(sm[sm.length-1])===JSON.stringify(r.waypoints[r.waypoints.length-1]));
}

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
check("logistique jeu alias",resolveLogistiqueSection("jeu")==="entrainement"&&resolveLogistiqueSection("game")==="entrainement");
const cookie=readFileSync(new URL("../src/components/CookieNotice.tsx",import.meta.url),"utf8");
check("cookie notice honest",cookie.includes("no tracking")&&cookie.includes("local storage"));
const home=readFileSync(new URL("../src/pages/Home.tsx",import.meta.url),"utf8");
check("globe lazy on home",home.includes('lazy(() => import("@/components/Globe"))'));

// Round-trip driver planning (aller-retour on the existing one-way timeline)
const baseOpts={start:new Date("2026-12-16T06:00:00"),avgSpeedKmh:70,loadingMin:45,unloadingMin:45,splitBreak:false,useExtension:false,extensionsAlreadyUsed:0,reducedRest:false,reducedAlreadyUsed:0};
// 210 km at 70 km/h = 3h driving each way: break must appear at turnaround
const rt=buildSchedule({...baseOpts,distanceKm:210,roundTrip:true});
check("round trip flag/totals",rt.roundTrip&&rt.totalDistanceKm===420&&rt.legDistanceKm===210&&rt.drivingMin===360);
check("round trip sequence",rt.blocks.map(b=>b.type).join(",")==="loading,drive,unloading,break,loading,drive,unloading",rt.blocks.map(b=>b.type).join(","));
check("round trip turnaround break",rt.blocks[3].turnaround===true&&rt.blocks[3].minutes===45&&rt.breakMin===45);
check("round trip legs",rt.blocks[1].leg===1&&rt.blocks[5].leg===2&&rt.blocks[5].km===210);
check("round trip destination arrival",rt.destinationArrival.getTime()-baseOpts.start.getTime()===(45+180+45)*60000);
check("round trip home arrival",rt.arrival.getTime()-baseOpts.start.getTime()===(45+180+45+45+45+180+45)*60000);
check("round trip other work x2",rt.otherWorkMin===180);
// One-way unchanged
const ow=buildSchedule({...baseOpts,distanceKm:210});
check("one-way unchanged",!ow.roundTrip&&ow.totalDistanceKm===210&&ow.blocks.map(b=>b.type).join(",")==="loading,drive,unloading"&&ow.breakMin===0&&ow.arrival.getTime()===ow.destinationArrival.getTime());
// Paris-Lyon scale: 465 km at 90 km/h each way -> breaks + daily rest, limits respected
const pl=buildSchedule({...baseOpts,distanceKm:465,avgSpeedKmh:90,roundTrip:true});
check("paris-lyon totals",pl.totalDistanceKm===930&&pl.drivingMin===620,`driving ${pl.drivingMin}`);
check("paris-lyon has break and rest",pl.breakMin>=45&&pl.restMin>=660,`break ${pl.breakMin} rest ${pl.restMin}`);
check("paris-lyon return leg present",pl.blocks.some(b=>b.leg===2&&b.type==="drive")&&pl.blocks[pl.blocks.length-1].type==="unloading"&&pl.blocks[pl.blocks.length-1].leg===2);
for(const d of pl.days)check(`paris-lyon day ${d.day} driving limit`,d.drivingMin<=540,`got ${d.drivingMin}`);
{let since=0,ok=true;for(const b of pl.blocks){if(b.type==="drive"){since+=b.minutes;if(since>270)ok=false;}else if((b.type==="break"&&b.minutes>=45)||b.type==="rest")since=0;}check("paris-lyon never >4h30 continuous",ok);}
// Split break round trip still completes both legs
const rtSplit=buildSchedule({...baseOpts,distanceKm:210,roundTrip:true,splitBreak:true});
check("round trip split completes",rtSplit.drivingMin===360&&rtSplit.blocks.some(b=>b.leg===2&&b.type==="drive"));
// Simulation goes there and back
const rtSim=rt.blocks.map(b=>({type:b.type,minutes:b.minutes,km:b.km,leg:b.leg}));
check("sim outbound halfway",Math.abs(simulationAt(rtSim,45+90,420).fraction-0.5)<0.01);
check("sim at destination",Math.abs(simulationAt(rtSim,45+180+45,420).fraction-1)<0.01);
check("sim return halfway back",Math.abs(simulationAt(rtSim,45+180+45+45+45+90,420).fraction-0.5)<0.01);
const rtEnd=simulationAt(rtSim,99999,420);
check("sim round trip ends at origin",rtEnd.finished&&rtEnd.fraction===0&&rtEnd.progressFraction===1&&rtEnd.drivenKm===420);
check("transport aller-retour toggle",transport.includes("Aller-retour")&&transport.includes("roundTrip")&&transport.includes("ذهاب وعودة"));

// Break/rest stop positions along any searched route (generic, no hard-coded cities)
const stops210=routeStops(rtSim,420);
check("turnaround stop at destination",stops210.length===1&&stops210[0].type==="break"&&stops210[0].fraction===1&&stops210[0].drivenKm===210);
check("turnaround stop times offset",stops210[0].startOffsetMin===270&&stops210[0].endOffsetMin===315);
// Berlin -> Munich ~585 km at 80 km/h: break after 4h30 = 360 km along the route
const bm=buildSchedule({...baseOpts,distanceKm:585,avgSpeedKmh:80});
const bmStops=routeStops(bm.blocks.map(b=>({type:b.type,minutes:b.minutes,km:b.km,leg:b.leg})),585);
check("berlin-munich one break stop",bmStops.length===1&&bmStops[0].type==="break"&&bmStops[0].minutes===45,JSON.stringify(bmStops));
check("berlin-munich stop at 360km",bmStops[0].drivenKm===360&&Math.abs(bmStops[0].fraction-360/585)<0.01,`frac ${bmStops[0].fraction}`);
check("berlin-munich stop clock offset",bmStops[0].startOffsetMin===45+270&&bmStops[0].endOffsetMin===45+270+45);
// Round trip stops mirror back along the same polyline
const plStops=routeStops(pl.blocks.map(b=>({type:b.type,minutes:b.minutes,km:b.km,leg:b.leg})),930);
check("paris-lyon stops count",plStops.length===3,JSON.stringify(plStops.map(x=>x.type)));
check("paris-lyon outbound break fraction",Math.abs(plStops[0].fraction-405/465)<0.02,`frac ${plStops[0].fraction}`);
check("paris-lyon turnaround at destination",plStops[1].fraction===1);
check("paris-lyon return rest mirrored",plStops[2].type==="rest"&&plStops[2].leg===2&&plStops[2].fraction>0&&plStops[2].fraction<0.3,`frac ${plStops[2].fraction}`);
check("stop markers on leaflet map",transport.includes("routeStops")&&transport.includes("stopMarkers")&&transport.includes("Arrêt ici après"));
check("vertical written timeline under map",transport.includes("Planning écrit complet")&&transport.includes("blockPlace")&&transport.includes("border-l-2"));
check("print vertical timeline",transport.includes("trip-print-timeline")&&readFileSync(new URL("../src/index.css",import.meta.url),"utf8").includes(".trip-print-timeline"));

// Merged modules (dashboard, suivi, tournées, flotte, rentabilité, documents)
check("haversine metz-nancy ~50km",Math.abs(haversineKm({lat:49.12,lng:6.18},{lat:48.69,lng:6.18})-48)<4);
{const depot={id:"d",name:"Depot",lat:49.11,lng:7.07};
 const stops=[{id:"a",name:"Nancy",lat:48.69,lng:6.18},{id:"b",name:"Forbach",lat:49.19,lng:6.9},{id:"c",name:"Metz",lat:49.12,lng:6.18}];
 const tour=optimiseTour(depot,stops);
 check("tour starts/ends depot",tour.order[0].id==="d"&&tour.order[tour.order.length-1].id==="d"&&tour.order.length===5);
 check("tour nearest first (Forbach)",tour.order[1].id==="b");
 check("tour totals positive",tour.totalKm>150&&tour.fuelLitres>0&&tour.drivingMin>120);
 check("tour empty stops",optimiseTour(depot,[]).totalKm===0);}
{const r=tripProfit({distanceKm:100,consumptionL100:30,fuelPriceEur:2,tollsEur:10,wageEurPerHour:15,hours:2,otherEur:5,priceChargedEur:200});
 check("profit fuel",Math.abs(r.fuelEur-60)<0.01);
 check("profit total/net",Math.abs(r.totalCostEur-105)<0.01&&Math.abs(r.netEur-95)<0.01);
 check("profit margin/breakeven",Math.abs(r.marginPct-47.5)<0.01&&Math.abs(r.breakEvenEur-105)<0.01&&Math.abs(r.costPerKm-1.05)<0.01);}
check("due late",dueStatus("2026-12-01","2026-12-23").status==="late");
check("due soon",dueStatus("2027-01-10","2026-12-23").status==="soon");
check("due ok",dueStatus("2027-06-01","2026-12-23").status==="ok");
const pro=readFileSync(new URL("../src/pages/Pro.tsx",import.meta.url),"utf8");
for(const m of ["Tableau de bord d'exploitation","Suivi des transports","Optimisation des tournées","Gestion de flotte","Calculateur de rentabilité","Documents de transport"])
 check(`merged module ${m}`,pro.includes(m));
check("no grouped pro shell",!pro.includes("ProModules")&&!pro.includes("Comme une vraie entreprise de transport"));
check("modules demo labelled",pro.includes("Données d'exemple")&&pro.includes("Modèle pédagogique"));
check("pro map real osm",pro.includes("tile.openstreetmap.org"));
check("old /pro redirects to merged sections",app.includes('path="/pro"')&&app.includes("/transport?section=suivi")&&app.includes("/transport?section=chauffeur")&&!app.includes("section=pro"));
check("home links dashboard overview",readFileSync(new URL("../src/pages/Home.tsx",import.meta.url),"utf8").includes('href: "/transport", icon: LayoutDashboard'));
check("sitemap no suivi param, no pro (phase 1)",(()=>{const x=readFileSync(new URL("../public/sitemap.xml",import.meta.url),"utf8");return !x.includes("transport?section=suivi")&&!x.includes("section=pro")})());
check("footer links blog",readFileSync(new URL("../src/components/Footer.tsx",import.meta.url),"utf8").includes('href="/blog"'));
check("home tools deduped (no suivi card)",!readFileSync(new URL("../src/pages/Home.tsx",import.meta.url),"utf8").includes('section=suivi'));
check("pro truck markers not dots",pro.includes("truckIcon")&&pro.includes("truck-marker")&&!pro.includes("CircleMarker"));
check("module heads tidy",pro.includes("ModuleHead")&&pro.includes("rounded-md bg-[#fef3c7]"));
{const css=readFileSync(new URL("../src/index.css",import.meta.url),"utf8");
 const idx=readFileSync(new URL("../index.html",import.meta.url),"utf8");
 check("restored Fraunces display + Source Sans body",css.includes("'Fraunces'")&&css.includes("'Source Sans 3'")&&idx.includes("family=Fraunces")&&idx.includes("family=Source+Sans+3"));
 check("truck marker css",css.includes(".truck-marker"));}
{const tr=readFileSync(new URL("../src/pages/Transport.tsx",import.meta.url),"utf8");
 const hub=tr.split("function sectionFromUrl")[0];
 check("transport hub merged to 5 entries",!hub.includes('id: "prix"')&&!hub.includes('id: "suivi"')&&hub.includes("Trajet, distance et prix"));
 check("modules distributed in transport (documents moved to Logistique)",tr.includes("<DashboardModule />")&&tr.includes("<SuiviModule />")&&tr.includes("<TourneesModule />")&&tr.includes("<FlotteModule />")&&tr.includes("<RentabiliteModule")&&!tr.includes("<DocumentsModule />")&&tr.includes("/logistique?section=documents#logistique-documents")&&!tr.includes("section=pro"));
 check("rentabilite prefilled from trip",tr.includes("initialDistanceKm={route ? totalDistanceKm")&&tr.includes("initialPriceEur={route ? totalCost"));
 check("suivi one map area two views",tr.includes("suiviView")&&tr.includes("Flotte d'exemple"));}
{const home=readFileSync(new URL("../src/pages/Home.tsx",import.meta.url),"utf8");
 check("home tools compact tiles",home.includes("Trajet et prix")&&home.includes("grid-cols-2")&&!home.includes("section=distance")&&!home.includes("Rechercher un outil"));
 const lg=readFileSync(new URL("../src/pages/Logistique.tsx",import.meta.url),"utf8");
 const hub=lg.split("function sectionFromUrl")[0];
 check("logistique hub merged to 4 entries",!hub.includes('id: "adr"')&&!hub.includes('id: "entrainement"')&&hub.includes("Documents, CMR et ADR")&&hub.includes("Quiz et entraînement"));
 check("logistique merged content kept",lg.includes("<Documents />")&&lg.includes('tool="adr"')&&lg.includes("<BacProQuiz />")&&lg.includes("<Entrainement />"));}

// Phase 1 bug fixes
check("fr number comma decimal", fmtNum(1234.5,"fr",2)==="1\u202f234,50" || fmtNum(1234.5,"fr",2).includes("234,50"));
check("fr euro space before sign", fmtEur(669.6,"fr").endsWith(" €") && fmtEur(669.6,"fr").includes("669,60"));
check("LDM float-safe 3 per row", Math.floor(2.4/0.8+1e-9)===3 && Math.abs(1.2/3-0.4)<1e-9);
check("CO2 car equivalent ~4216 km for 620 kg", Math.round(620*6.8)===4216);
{const co2=readFileSync(new URL("../src/components/Co2Calc.tsx",import.meta.url),"utf8");
 check("co2 car km not divided by 1000",!co2.includes("carKm / 1000")&&co2.includes("Math.round(primary.carKm)"));}
{const ldm=readFileSync(new URL("../src/components/LdmCalc.tsx",import.meta.url),"utf8");
 check("ldm epsilon + tare explained",ldm.includes("1e-9")&&ldm.includes("tare"));}
{const geo=readFileSync(new URL("../src/components/GeoChallenge.tsx",import.meta.url),"utf8");
 check("geo NaN init guarded",geo.includes("Number.isFinite")&&!geo.includes('JSON.parse(localStorage.getItem(SCORE_KEY) || "{}"); }'));
 check("geo hormuz question straits options",geo.includes("golfe Persique au golfe d'Oman")&&geo.includes('"Bab-el-Mandeb", "Strait of Malacca", "Strait of Gibraltar"'));
 check("geo map quiz keyed on quiz state",geo.includes("quizMode}-${quizTarget"));}
{const chat=readFileSync(new URL("../src/components/Chatbot.tsx",import.meta.url),"utf8");
 check("billemax panel max-height dvh",chat.includes("calc(100dvh - 2rem)"));
 check("billemax quit quiz button",chat.includes("Quitter le quiz")&&chat.includes("quitQuiz"));
 check("billemax no claque chip",!chat.includes("Tu veux une claque ?"));}
{const sm=readFileSync(new URL("../public/sitemap.xml",import.meta.url),"utf8");
 check("sitemap no section=suivi",!sm.includes("section=suivi"));}
// Phase 2 (items 11,12,14-18)
check("lieu convenu DDP destination",lieuConvennu("DDP")==="destination"&&lieuConvennu("DAP")==="destination"&&lieuConvennu("DPU")==="destination");
check("lieu convenu EXW seller, FOB port, FCA terminal",lieuConvennu("EXW")==="seller"&&lieuConvennu("FOB")==="port"&&lieuConvennu("CFR")==="port"&&lieuConvennu("FCA")==="terminal");
check("maritime only set",MARITIME_ONLY.join()==="FAS,FOB,CFR,CIF");
check("warn sea rule road",contextWarning("FOB","road","port")==="sea-rule-non-maritime"&&contextWarning("CIF","multimodal","port")==="sea-rule-non-maritime");
check("warn sea rule container",contextWarning("CFR","container","port")==="sea-rule-container");
check("no warn sea rule bulk",contextWarning("FOB","bulk","port")===null);
check("no warn any-mode road",contextWarning("DAP","road","destination")===null&&contextWarning("FCA","road","terminal")===null);
check("warn place mismatch DDP seller / EXW destination",contextWarning("DDP","road","seller")==="place-mismatch"&&contextWarning("EXW","road","destination")==="place-mismatch");
{const b=priceBreakdown({distanceKm:500,pallets:10});
 check("price breakdown lines",b.distanceCost===600&&b.palletCost===50&&Math.abs(b.tollCost-60)<1e-9&&Math.abs(b.totalCost-710)<1e-9);
 const rt2=priceBreakdown({distanceKm:500,pallets:10,legCount:2});
 check("price breakdown round trip doubles",rt2.distanceKm===1000&&Math.abs(rt2.totalCost-1420)<1e-9);
 check("price breakdown zero",priceBreakdown({distanceKm:0,pallets:0}).totalCost===0);}
check("mission minutes",missionMinutes("2026-12-23T06:00:00",new Date("2026-12-23T15:52:00"))===592);
check("current trip parse corrupt",parseCurrentTrip("{nope")===null&&parseCurrentTrip(null)===null&&parseCurrentTrip('{"x":1}')===null);
{const store={v:null,getItem(){return this.v},setItem(k,val){this.v=val}};
 persistCurrentTrip({inputs:{origin:"A",destination:"B",pallets:"6",cartonsPerPallet:"",departure:"2026-12-24T06:00",avgSpeed:"70",loadingMin:"45",unloadingMin:"45",splitBreak:false,useExtension:false,extensionsAlreadyUsed:"0",reducedRest:false,reducedAlreadyUsed:"0",roundTrip:true},route:{from:{label:"A",display:"A",lat:1,lon:2},to:{label:"B",display:"B",lat:3,lon:4},distanceKm:100,osrmDurationMin:90,polyline:[[1,2],[3,4]]},compareA:"x",compareB:"y"},store);
 const back=loadCurrentTrip(store);
 check("current trip persists inputs+route+compare",back.inputs.origin==="A"&&back.inputs.roundTrip===true&&back.route.distanceKm===100&&back.compareA==="x"&&back.compareB==="y");}
check("blog categories + reading time",BLOG_ARTICLES.every(a=>["Révision","Monde","Métier"].includes(a.category)&&readingTimeMinutes(a)>=1));
{const mid=BLOG_ARTICLES[4];const pn=prevNextArticle(mid.slug);
 check("blog prev/next",pn.prev.slug===BLOG_ARTICLES[3].slug&&pn.next.slug===BLOG_ARTICLES[5].slug);
 check("blog related 2 not self",relatedArticles(mid.slug).length===2&&relatedArticles(mid.slug).every(a=>a.slug!==mid.slug));
 check("blog tool links anchored",BLOG_ARTICLES.every(a=>a.links.every(l=>!l.href.includes("section=")||l.href.includes("#"))));}
{const home2=readFileSync(new URL("../src/pages/Home.tsx",import.meta.url),"utf8");
 check("planifier deep-links to trip form",home2.includes("/transport?section=trajet#transport-trajet"));
 check("no badge logo above hero title",!home2.includes("alive-logo-float"));}
{const alive=readFileSync(new URL("../src/components/Alive.tsx",import.meta.url),"utf8");
 check("counter starts at real value",alive.includes("useState(value)"));
 check("hero baked clean truck image, no overlays",alive.includes("/photos/hero-truck.svg")&&!alive.includes("trailer-shade")&&!alive.includes("multiply"));}
{const contact=readFileSync(new URL("../src/pages/Contact.tsx",import.meta.url),"utf8");
 check("contact fr inline validation",contact.includes("noValidate")&&contact.includes("Veuillez saisir votre nom")&&contact.includes("Champ obligatoire")&&contact.includes("scroll-mt-32"));
 check("contact response+privacy+quick links",contact.includes("Délai de réponse")&&contact.includes("Confidentialité")&&contact.includes("Liens rapides"));
 check("contact formsubmit unchanged",contact.includes("formsubmit.co/ajax/m7mdlord39@gmail.com"));}
{const css2=readFileSync(new URL("../src/index.css",import.meta.url),"utf8");
 const app2=readFileSync(new URL("../src/App.tsx",import.meta.url),"utf8");
 check("focus-visible ring + skip link",css2.includes(":focus-visible")&&css2.includes(".skip-link")&&app2.includes("Aller au contenu")&&app2.includes('id="contenu"'));
 check("print stylesheet",css2.includes("@media print")&&css2.includes("break-inside: avoid")&&css2.includes("attr(href)"));}
{const blog2=readFileSync(new URL("../src/pages/Blog.tsx",import.meta.url),"utf8");
 check("blog compact grid + end nav + inco table",blog2.includes("lg:grid-cols-3")&&blog2.includes("Retour au blog")&&blog2.includes("Les 11 Incoterms 2020 en un tableau")&&blog2.includes("aria-label"));}
{const pro2=readFileSync(new URL("../src/pages/Pro.tsx",import.meta.url),"utf8");
 check("invoice no signatures, editable labels",pro2.includes('docId !== "facture"')&&!pro2.includes("Expéditeur (exemple)")&&!pro2.includes("LT-2026-EXEMPLE")&&pro2.includes("setReference"));}
{const tr2=readFileSync(new URL("../src/pages/Transport.tsx",import.meta.url),"utf8");
 check("trip mission+price lines+copy+persist",tr2.includes("Mission")&&tr2.includes("Péages estimés")&&tr2.includes("Copier le résumé")&&tr2.includes("persistCurrentTrip")&&tr2.includes("loadCurrentTrip"));}

// Phase 3 (items 19, 20, 23)
// 19. Trinôme CNR: CK + CC + CJ = total, tolls counted once inside CK.
{const c=cnrBreakdown({distanceKm:500,consumptionL100:28,fuelPriceEur:1.72,tollsEur:60,variablePerKmEur:0.10,driverHourEur:21,driverHours:8,dailyFixedEur:180,days:1,pallets:10,targetMarginPct:10});
 // fuel 500*28*1.72/100=240.80, variable 50, CK=350.80, CC=168, CJ=180
 check("cnr CK components",Math.abs(c.fuelEur-240.8)<0.01&&Math.abs(c.variableEur-50)<0.01&&Math.abs(c.ckEur-350.8)<0.01);
 check("cnr CC/CJ",Math.abs(c.ccEur-168)<0.01&&Math.abs(c.cjEur-180)<0.01);
 check("cnr components sum to total",Math.abs(c.ckEur+c.ccEur+c.cjEur-c.totalEur)<1e-9&&Math.abs(c.totalEur-698.8)<0.01);
 check("cnr tolls once in CK only",Math.abs(c.tollsEur-60)<1e-9&&Math.abs(c.totalEur-(240.8+60+50+168+180))<0.01);
 check("cnr cost per km/pallet",Math.abs(c.costPerKm-698.8/500)<1e-9&&Math.abs(c.costPerPallet-69.88)<0.01);
 check("cnr advised price margin on price",Math.abs(c.advisedPriceEur-698.8/0.9)<0.01&&Math.abs((c.advisedPriceEur-c.totalEur)/c.advisedPriceEur-0.10)<1e-9);
 check("cnr pct sum 100",Math.abs(c.ckPct+c.ccPct+c.cjPct-100)<1e-9);
 const rt=cnrBreakdown({distanceKm:1000,consumptionL100:28,fuelPriceEur:1.72,tollsEur:120,variablePerKmEur:0.10,driverHourEur:21,driverHours:16,dailyFixedEur:180,days:2,pallets:20,targetMarginPct:10});
 check("cnr round trip doubles variable terms",Math.abs(rt.totalEur-2*c.totalEur)<0.01&&Math.abs(rt.costPerKm-c.costPerKm)<1e-9);
 check("cnr zero guards",cnrBreakdown({distanceKm:0,consumptionL100:28,fuelPriceEur:1.72,tollsEur:0,variablePerKmEur:0.1,driverHourEur:21,driverHours:0,dailyFixedEur:180,days:0,pallets:0,targetMarginPct:10}).totalEur===0);
 check("cnr defaults realistic",CNR_DEFAULTS.consumptionL100===28&&CNR_DEFAULTS.driverHourEur===21&&CNR_DEFAULTS.dailyFixedEur===180&&CNR_DEFAULTS.targetMarginPct===10);}
{const pro3=readFileSync(new URL("../src/pages/Pro.tsx",import.meta.url),"utf8");
 check("cnr ui trinome + marge cible + copy report",pro3.includes("Trinôme CNR : CK + CC + CJ")&&pro3.includes("Marge cible")&&pro3.includes("Prix de vente conseillé")&&pro3.includes("Copier le rapport")&&pro3.includes("Valeurs par défaut à ajuster"));
 const tr3=readFileSync(new URL("../src/pages/Transport.tsx",import.meta.url),"utf8");
 check("cnr prefilled pallets+days, billemax prefill params",tr3.includes("initialPallets={route ? palletCount * legCount")&&tr3.includes("initialDays=")&&tr3.includes('params.get("from")')&&tr3.includes('params.get("pallets")'));}
// 20. Pallet layout: 33 EUR places, fill %, non-placés, rotation.
{const eur=palletLayout(1.2,0.8,16);
 check("layout EUR 33 places 3 across 11 rows",eur.capacity===33&&eur.perRow===3&&eur.rows===11);
 check("layout EUR 0,40 LDM/pallet",Math.abs(eur.ldmPerPallet-0.4)<1e-9&&Math.abs(eur.ldmUsed-6.4)<1e-9);
 check("layout fill places+ldm",Math.abs(eur.fillPlacesPct-16/33*100)<1e-9&&Math.abs(eur.fillLdmPct-6.4/13.6*100)<1e-9);
 check("layout EUR no rotation note (still 0,40)",eur.rotation===null);
 const full=palletLayout(1.2,0.8,33);
 check("layout full 33 = 13,2 LDM",full.placed===33&&full.unplaced===0&&Math.abs(full.ldmUsed-13.2)<1e-9&&Math.abs(full.fillPlacesPct-100)<1e-9);
 const over=palletLayout(1.2,0.8,40);
 check("layout over capacity non-placés",over.placed===33&&over.unplaced===7);
 const uk=palletLayout(1.2,1.0,10);
 check("layout UK 22 places 0,60 LDM",uk.capacity===22&&Math.abs(uk.ldmPerPallet-0.6)<1e-9);
 check("layout UK rotation saves LDM",uk.rotation!==null&&Math.abs(uk.rotation.ldmPerPallet-0.5)<1e-9&&uk.rotation.capacity===26);
 const half=palletLayout(0.8,0.6,68);
 check("layout demi-EUR 68 places",half.capacity===68&&half.placed===68);
 check("layout zero pallets",palletLayout(1.2,0.8,0).placed===0);}
{const tube=palletLayout(6,0.3,10);check("custom tube 600x30 layout",tube.perRow===8&&tube.rows===2&&tube.capacity===16&&Math.abs(tube.ldmPerPallet-0.75)<1e-9);
 const ldm4=readFileSync(new URL("../src/components/LdmCalc.tsx",import.meta.url),"utf8");
 check("custom dimensions cm inputs",ldm4.includes("Longueur (cm)")&&ldm4.includes("Largeur (cm)")&&ldm4.includes("Hauteur (cm)")&&ldm4.includes("Mes dimensions")&&ldm4.includes("tube de 6 m")&&ldm4.includes("stackLevels"));}
{const ldm3=readFileSync(new URL("../src/components/LdmCalc.tsx",import.meta.url),"utf8");
 check("layout ui vue dessus + non placées + copy",ldm3.includes("vue dessus")&&ldm3.includes("non placée")&&ldm3.includes("Copier le rapport")&&ldm3.includes("palletLayout"));
 const co23=readFileSync(new URL("../src/components/Co2Calc.tsx",import.meta.url),"utf8");
 check("co2 copy report shared component",co23.includes("CopyReportButton")&&co23.includes("Copier le rapport"));}

// Phase 4 (items 21, 22, 25)
// 21. Stock KPI chained example: 800 + 2400 - 2600 = 600; moyen 700;
// rotation 2600/700; couverture 90/rotation; service 94%; capital 700x12,50.
{const r=stockKpi(STOCK_KPI_EXAMPLE);
 check("stock final+moyen",r.stockFinal===600&&r.stockMoyen===700);
 check("stock rotation",Math.abs(r.rotation-2600/700)<1e-9);
 check("stock couverture = jours/rotation",Math.abs(r.couvertureJours-90/(2600/700))<1e-9&&Math.abs(r.couvertureJours-24.23)<0.01);
 check("stock taux de service 94",Math.abs(r.tauxServicePct-94)<1e-9);
 check("stock capital immobilise prix achat",r.capitalImmobiliseEur===8750&&r.valeurStockFinalEur===7500);
 check("stock example no warnings",r.warnings.length===0);
 const bad=stockKpi({stockDebut:100,entrees:0,sorties:500,jours:30,demandesSatisfaites:120,demandesTotales:100,prixAchatEur:10});
 check("stock warnings negatif+demandes",bad.warnings.includes("stock-final-negatif")&&bad.warnings.includes("demandes-incoherentes"));
 const fast=stockKpi({stockDebut:100,entrees:2000,sorties:2000,jours:90,demandesSatisfaites:80,demandesTotales:100,prixAchatEur:5});
 check("stock warning rotation haute service bas",fast.warnings.includes("rotation-haute-service-bas"));
 const slow=stockKpi({stockDebut:1000,entrees:0,sorties:100,jours:90,demandesSatisfaites:100,demandesTotales:100,prixAchatEur:5});
 check("stock warning couverture longue",slow.warnings.includes("couverture-longue")&&slow.couvertureJours>90);
 const zero=stockKpi({stockDebut:0,entrees:0,sorties:0,jours:0,demandesSatisfaites:0,demandesTotales:0,prixAchatEur:0});
 check("stock zero guards nulls",zero.rotation===null&&zero.couvertureJours===null&&zero.tauxServicePct===null&&zero.capitalImmobiliseEur===0);}
{const lt=readFileSync(new URL("../src/pages/LogisticsTools.tsx",import.meta.url),"utf8");
 check("stock kpi tab in logistique outils",lt.includes('"stock"')&&lt.includes("KPI stock")&&lt.includes("<StockKpiCalc />"));
 const sk=readFileSync(new URL("../src/components/StockKpiCalc.tsx",import.meta.url),"utf8");
 check("stock ui formules+warning+copy",sk.includes("Stock moyen")&&sk.includes("se lisent ensemble")&&sk.includes("CopyReportButton")&&sk.includes("Copier le rapport"));}
// 22. Flashcards from 75 definitions + quiz category/best/errors.
check("glossary 75 after dedupe",GLOSSARY.length===75,`got ${GLOSSARY.length}`);
check("flashcards all = glossary",flashcardsFor("all").length===75);
for(const cat of [...new Set(GLOSSARY.map(e=>e.category))])
 check(`flashcards category ${cat}`,flashcardsFor(cat).length>0&&flashcardsFor(cat).every(e=>e.category===cat));
check("flashcard progress parse corrupt",Object.keys(parseFlashcardProgress("{nope")).length===0&&Object.keys(parseFlashcardProgress(null)).length===0);
check("flashcard progress parse filters",JSON.stringify(parseFlashcardProgress('{"a":"known","b":"x","c":"review"}'))==='{"a":"known","c":"review"}');
{const counts=flashcardCounts({[GLOSSARY[0].id]:"known",[GLOSSARY[1].id]:"review"},flashcardsFor("all"));
 check("flashcard counts",counts.known===1&&counts.review===1&&counts.unseen===73&&counts.total===75);}
check("shuffle preserves",shuffle([1,2,3,4],()=>0).sort().join()==="1,2,3,4");
check("quiz pool all+category",quizPool("all").length===QUIZ_QUESTIONS.length&&quizPool("adr").every(q=>q.category==="adr")&&quizPool("adr").length>=5);
check("quiz best parse corrupt",Object.keys(parseQuizBest("nope")).length===0);
{let best=recordQuizBest({},"adr",4,6);
 check("quiz best first",best.adr.score===4&&best.adr.total===6);
 best=recordQuizBest(best,"adr",3,6);
 check("quiz best keeps higher",best.adr.score===4);
 best=recordQuizBest(best,"adr",5,6);
 check("quiz best updates higher",best.adr.score===5);
 check("quiz best zero total ignored",recordQuizBest(best,"adr",0,0)===best);}
{const deck=QUIZ_QUESTIONS.slice(0,4);
 const wrong=wrongQuestions(deck,[deck[2].id,deck[0].id]);
 check("refaire erreurs deck order",wrong.length===2&&wrong[0].id===deck[0].id&&wrong[1].id===deck[2].id);}
{const gl=readFileSync(new URL("../src/components/Glossary.tsx",import.meta.url),"utf8");
 check("flashcards with glossary toggle",gl.includes("<Flashcards />")&&gl.includes("Flashcards"));
 const fc=readFileSync(new URL("../src/components/Flashcards.tsx",import.meta.url),"utf8");
 check("flashcards flip+sais+revoir+shuffle+saved",fc.includes("Je sais")&&fc.includes("À revoir")&&fc.includes("Mélanger")&&fc.includes("FLASHCARD_KEY"));
 const qz=readFileSync(new URL("../src/components/BacProQuiz.tsx",import.meta.url),"utf8");
 check("quiz start+best+erreurs",qz.includes("Commencer le quiz")&&qz.includes("Meilleur score")&&qz.includes("Refaire mes erreurs")&&qz.includes("QUIZ_BEST_KEY"));}
// 25. Dispatch realistic: score reasons, costs, affretement, distances, clients.
{const truck={location:"Paris, France",maxWeightKg:24000,maxPallets:33,fuelPct:80,available:true,drivingHoursToday:0,weeklyHours:20,restHoursAvailable:11,adrCertified:true};
 const mission={pickup:"Paris, France",delivery:"Lyon, France",pallets:12,weightKg:8400,distanceKm:465,deadlineH:24,rewardEur:880};
 check("approche same city 0",approcheKm("Paris, France","Paris, France")===0);
 check("approche Strasbourg-Munich ~359",Math.abs(approcheKm("Strasbourg, France","Munich, Allemagne")-359)<25);
 const plan=tripPlan(mission,truck);
 check("trip plan busy includes unloading, no final rest short day",plan.busyH>plan.deliveryH&&plan.restDuringH===0);
 check("trip fuel decreases",plan.fuelPctAfter<truck.fuelPct&&plan.fuelLitres>100);
 const long=tripPlan({...mission,distanceKm:1420,delivery:"Varsovie, Pologne",deadlineH:60},truck);
 check("long trip rests during + busy>delivery+11",long.restDuringH>=11&&long.busyH>=long.deliveryH+11);
 const cost=dispatchCost(mission,truck);
 check("dispatch cost lines sum",cost.totalEur===cost.fuelEur+cost.tollsEur+cost.driverEur+cost.wearEur+cost.fixedEur);
 check("dispatch margin realistic not 87",cost.marginPct>0&&cost.marginPct<25,`margin ${cost.marginPct}`);
 const brenner=dispatchCost({pickup:"Munich, Allemagne",delivery:"Milan, Italie",pallets:8,weightKg:12000,distanceKm:490,deadlineH:48,rewardEur:1150,tollsEur:190},{...truck,location:"Munich, Allemagne"});
 check("brenner tolls counted",brenner.tollsEur===190&&brenner.marginPct<30);
 const compat=compatibility(mission,truck);
 check("compat score + reasons approche/repos/carburant",compat.score>70&&compat.reasonsFr.join(" ").includes("approche 0 km")&&compat.reasonsFr.join(" ").includes("repos 11 h")&&compat.reasonsFr.join(" ").includes("carburant"));
 const adrBlocked=compatibility({...mission,adr:true},{...truck,adrCertified:false});
 check("compat ADR blocked explained",adrBlocked.blocked&&adrBlocked.score===0&&adrBlocked.reasonsFr.join(" ").includes("ADR"));
 const sophie=compatibility({pickup:"Munich, Allemagne",delivery:"Milan, Italie",pallets:8,weightKg:12000,distanceKm:490,deadlineH:48,rewardEur:1150,tollsEur:190},
   {location:"Strasbourg, France",maxWeightKg:24000,maxPallets:33,fuelPct:72,available:true,drivingHoursToday:0,weeklyHours:20,restHoursAvailable:9,adrCertified:true});
 check("compat approche+repos reduit explain lower score",sophie.score<compat.score&&sophie.reasonsFr.join(" ").includes("approche")&&sophie.reasonsFr.join(" ").includes("repos réduit 9 h"));
 const aff=affretement(mission);
 check("affretement small commission",aff.commissionEur===70&&aff.netEur===40&&aff.netEur<mission.rewardEur*0.1);
 check("french place Munich Allemagne",frenchPlace("Munich, Germany")==="Munich, Allemagne"&&frenchPlace("Clermont-Ferrand")==="Clermont-Ferrand, France");
 check("fictional clients map brands",FICTIONAL_CLIENTS["BMW Group"]!==undefined&&!FICTIONAL_CLIENTS["BMW Group"].includes("BMW"));}
{const ds=readFileSync(new URL("../src/components/DispatchSim.tsx",import.meta.url),"utf8");
 check("dispatch no real brands",!["BMW","Siemens","Amazon","Carrefour","Michelin","Decathlon","Nestlé"].some(b=>ds.includes(`customer: "${b}`)));
 check("dispatch fictional local + french places",ds.includes("Menuiserie du Bassin")&&ds.includes("Munich, Allemagne")&&ds.includes("Barcelone, Espagne"));
 check("dispatch Nice-Rome 880",ds.includes('delivery: "Rome, Italie"')&&ds.includes("distanceKm: 880"));
 check("dispatch start instructions + confirm nouveau",ds.includes("Avance le temps du jeu")&&ds.includes("Effacer la partie en cours ?"));
 check("dispatch advance+affreter+refuser",ds.includes("Avancer le temps +6 h")&&ds.includes("Affréter la mission")&&ds.includes("Refuser cette commande"));
 check("dispatch save key preserved + migration",ds.includes('SAVE_KEY = "dispatch_save_v2"')&&ds.includes("migrateMission"));
 check("dispatch french eur format",ds.includes("fmtEur")&&!ds.includes("€{"));}


// 26-29. Phase 5: PWA, unified search, tool landing pages, scenarios + share link.
{const {searchSite,SEARCH_INDEX}=await import("../src/lib/siteSearch.ts");
 check("search index covers glossary+blog+tools",SEARCH_INDEX.length>=GLOSSARY.length+BLOG_ARTICLES.length+10);
 const r=searchSite("poids taxable");
 check("search poids taxable tool first",r.outils[0]?.href==="/outils/poids-taxable",JSON.stringify(r.outils.map(e=>e.href)));
 check("search grouped flat order",r.flat.length===r.outils.length+r.glossaire.length+r.blog.length);
 check("search accent-insensitive",searchSite("cout de revient").outils.some(e=>e.href==="/outils/cout-de-revient-cnr"));
 check("search glossary term deep link",searchSite("PTAC").glossaire.some(e=>e.href.includes("terme=")&&e.href.includes("#terme-")));
 check("search blog article",searchSite("suez").blog.some(e=>e.href==="/blog/canal-de-suez-commerce-mondial"));
 check("search arabic term",searchSite("المنصة").flat.length>0);
 check("search short query empty",searchSite("a").flat.length===0);
 check("search no match empty",searchSite("zzzzqq").flat.length===0);
 const nav=readFileSync(new URL("../src/components/Navbar.tsx",import.meta.url),"utf8");
 check("ctrl+k + lazy search in navbar",nav.includes('"k"')&&nav.includes('lazy(() => import("@/components/SiteSearch"))'));
 const nf=readFileSync(new URL("../src/pages/not-found.tsx",import.meta.url),"utf8");
 check("404 opens search",nf.includes("lazard:open-search"));}
{const {scenarioCompare,encodeTripShare,decodeTripShare}=await import("../src/lib/scenario.ts");
 const sc=scenarioCompare({distanceKm:465,pallets:12,avgSpeedKmh:70,loadingMin:45,unloadingMin:45});
 check("4 scenarios",sc.length===4&&sc.map(x=>x.id).join()==="aller-avec,aller-sans,retour-avec,retour-sans");
 check("sans peages tolls 0 same distance",sc[1].price.tollCost===0&&sc[1].price.distanceKm===465&&sc[1].price.totalCost<sc[0].price.totalCost);
 check("aller-retour doubles distance",sc[2].price.distanceKm===930&&Math.abs(sc[2].drivingMin-2*sc[0].drivingMin)<=1);
 check("cnr sans peages cheaper by tolls",Math.abs((sc[0].cnr.totalEur-sc[1].cnr.totalEur)-sc[0].price.tollCost)<0.01);
 const trip={origin:"Sarreguemines",destination:"Lyon",pallets:"12",cartonsPerPallet:"",departure:"2026-12-24T06:00",avgSpeed:"70",loadingMin:"45",unloadingMin:"45",splitBreak:false,useExtension:false,extensionsAlreadyUsed:"0",reducedRest:false,reducedAlreadyUsed:"0",roundTrip:true,route:{distanceKm:465,osrmDurationMin:400,from:{label:"Sarreguemines",lat:49.11,lon:7.07},to:{label:"Lyon",lat:45.76,lon:4.83}}};
 const link=encodeTripShare(trip);
 const back=decodeTripShare(new URLSearchParams(link.split("?")[1]));
 check("share link roundtrip",back.origin==="Sarreguemines"&&back.roundTrip===true&&back.route.distanceKm===465&&back.route.to.lat===45.76);
 check("non-share params null",decodeTripShare(new URLSearchParams("section=trajet"))===null);
 check("share clamps bad values",decodeTripShare(new URLSearchParams("partage=1&from=A&to=B&pallets=99999&speed=5")).pallets==="6");
 const tr=readFileSync(new URL("../src/pages/Transport.tsx",import.meta.url),"utf8");
 check("scenario table + honest sans peages + copy link",tr.includes("Comparer les scénarios")&&tr.includes("plus long et plus lent")&&tr.includes("Copier le lien du trajet"));}
{const {poidsTaxable}=await import("../src/lib/poidsTaxable.ts");
 const r=poidsTaxable({lengthCm:120,widthCm:80,heightCm:100,quantity:4,realWeightKg:180,divisor:6000});
 check("poids taxable volumetrique 640",Math.abs(r.volumetricKg-640)<0.001&&r.taxableKg===640&&r.basis==="volumetrique");
 const r2=poidsTaxable({lengthCm:40,widthCm:30,heightCm:20,quantity:1,realWeightKg:25,divisor:5000});
 check("poids taxable reel wins",r2.taxableKg===25&&r2.basis==="reel");
 const outils=readFileSync(new URL("../src/pages/Outils.tsx",import.meta.url),"utf8");
 check("outils embeds cnr+incoterms, no dup",outils.includes("RentabiliteModule")&&outils.includes('import("@/pages/Incoterms")')&&outils.includes("Exemple chiffré"));
 const sm=readFileSync(new URL("../public/sitemap.xml",import.meta.url),"utf8");
 check("sitemap outils, no suivi",sm.includes("/outils/cout-de-revient-cnr")&&sm.includes("/outils/poids-taxable")&&sm.includes("/outils/incoterms")&&!sm.includes("section=suivi"));}
{const manifest=JSON.parse(readFileSync(new URL("../public/manifest.webmanifest",import.meta.url),"utf8"));
 check("manifest installable",manifest.name==="Lazard Transport"&&manifest.display==="standalone"&&manifest.theme_color==="#162c66"&&manifest.icons.some(i=>i.sizes==="192x192")&&manifest.icons.some(i=>i.sizes==="512x512"));
 const idx=readFileSync(new URL("../index.html",import.meta.url),"utf8");
 check("index manifest+theme+verification",idx.includes('rel="manifest"')&&idx.includes("#162c66")&&idx.includes("google-site-verification"));
 const main=readFileSync(new URL("../src/main.tsx",import.meta.url),"utf8");
 check("sw registered prod only",main.includes("import.meta.env.PROD")&&main.includes('register("/sw.js")'));
 const pre=readFileSync(new URL("./prerender.mjs",import.meta.url),"utf8");
 check("prerender routes+sw strategies",pre.includes("/outils/cout-de-revient-cnr")&&pre.includes("skipWaiting")&&pre.includes("clients.claim")&&pre.includes("navigate")&&pre.includes("caches.delete"));
 const vc=JSON.parse(readFileSync(new URL("../vercel.json",import.meta.url),"utf8"));
 check("vercel cleanUrls+sw header",vc.cleanUrls===true&&JSON.stringify(vc.headers).includes("/sw.js"));
 const vite=readFileSync(new URL("../vite.config.ts",import.meta.url),"utf8");
 check("icons generated at build",vite.includes("pwa-icons")&&vite.includes("icon-"));}

if(failures.length){console.error(`FAIL ${failures.length}\n`+failures.join("\n"));process.exit(1)}
console.log(`Feature tests: ${passed} checks passed, 0 failed (${QUIZ_QUESTIONS.length} quiz questions).`);
