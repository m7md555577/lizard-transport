import { useMemo, useRef, useState } from "react";
import { Forklift, Minus, Plus, RotateCcw, Trophy } from "lucide-react";
import { useApp, type Lang } from "@/context/AppContext";
import { GAME_COLS, GAME_ROWS, GAME_SLOTS, canPlace, gameScore } from "@/lib/visuals";

/*
 * Truck loading game: drag EUR pallets (1.2 × 0.8 m) into a 13.6 m trailer
 * (11 × 3 = 33 slots). Pointer events so touch works; click-to-place also
 * works (tap a pallet, then tap a slot). Occupied slots reject drops.
 */

const pick = (lang: Lang, en: string, fr: string, ar: string) =>
  lang === "ar" ? ar : lang === "en" ? en : fr;

interface Pallet { id: number; slot: number | null }
const START = 12;

export default function LoadingGame() {
  const { lang } = useApp();
  const L = (en: string, fr: string, ar: string) => pick(lang, en, fr, ar);
  const [pallets, setPallets] = useState<Pallet[]>(() =>
    Array.from({ length: START }, (_, i) => ({ id: i + 1, slot: null })));
  const [selected, setSelected] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ id: number; x: number; y: number; startX: number; startY: number; fromSlot: number | null } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(START + 1);

  const occupied = useMemo(
    () => new Set(pallets.filter(p => p.slot !== null).map(p => p.slot!)),
    [pallets]);
  const placed = occupied.size;
  const docked = pallets.length - placed;
  const score = gameScore(placed);
  const won = pallets.length > 0 && docked === 0;

  const place = (palletId: number, slot: number) => {
    const others = new Set(pallets.filter(p => p.id !== palletId && p.slot !== null).map(p => p.slot!));
    if (!canPlace(others, slot)) {
      setMessage(L("That spot is already taken!", "Cette place est déjà prise !", "هذا المكان مشغول!"));
      return;
    }
    setPallets(ps => ps.map(p => (p.id === palletId ? { ...p, slot } : p)));
    setSelected(null);
    setMessage(null);
  };

  const slotFromPoint = (clientX: number, clientY: number): number | null => {
    const el = gridRef.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom) return null;
    const col = Math.floor(((clientX - r.left) / r.width) * GAME_COLS);
    const row = Math.floor(((clientY - r.top) / r.height) * GAME_ROWS);
    return row * GAME_COLS + col;
  };

  const onPointerDown = (e: React.PointerEvent, pallet: Pallet) => {
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    setDrag({ id: pallet.id, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, fromSlot: pallet.slot });
    setSelected(pallet.id);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (drag) setDrag({ ...drag, x: e.clientX, y: e.clientY });
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (!drag) return;
    const moved = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 8;
    if (!moved) {
      // Simple tap: dock pallet stays selected (highlighted) ready for a tap
      // on a place; a placed pallet returns to the dock.
      if (drag.fromSlot !== null) {
        setPallets(ps => ps.map(pl => (pl.id === drag.id ? { ...pl, slot: null } : pl)));
        setSelected(null);
        setMessage(L("Pallet back on the dock. Tap a pallet, then tap a place to load it.", "Palette revenue au quai. Touchez une palette, puis touchez une place pour la charger.", "رجعت المنصة إلى الرصيف. اضغط منصة ثم اضغط مكانًا لتحميلها."));
      } else {
        setSelected(drag.id);
        setMessage(L("Pallet selected — now tap an empty place in the trailer.", "Palette sélectionnée — touchez maintenant une place vide dans la remorque.", "تم اختيار المنصة — اضغط الآن مكانًا فارغًا في المقطورة."));
      }
    } else {
      const slot = slotFromPoint(e.clientX, e.clientY);
      if (slot !== null) place(drag.id, slot);
    }
    setDrag(null);
  };

  const addPallet = () => {
    if (pallets.length >= GAME_SLOTS) {
      setMessage(L("The trailer holds 33 EUR pallets maximum.", "La remorque contient 33 palettes EUR maximum.", "تحمل المقطورة 33 منصة EUR كحد أقصى."));
      return;
    }
    setPallets(ps => [...ps, { id: nextId.current++, slot: null }]);
  };
  const removePallet = () => {
    // Remove a dock pallet first, else the last placed one.
    const dock = [...pallets].reverse().find(p => p.slot === null);
    const target = dock ?? pallets[pallets.length - 1];
    if (target) setPallets(ps => ps.filter(p => p.id !== target.id));
  };
  const reset = () => {
    nextId.current = START + 1;
    setPallets(Array.from({ length: START }, (_, i) => ({ id: i + 1, slot: null })));
    setSelected(null); setDrag(null); setMessage(null);
  };

  const palletTile = (p: Pallet, inGrid: boolean) => (
    <button key={p.id} type="button"
      onPointerDown={e => onPointerDown(e, p)}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onClick={e => { if (e.detail === 0) { if (p.slot !== null) { setPallets(ps => ps.map(pl => (pl.id === p.id ? { ...pl, slot: null } : pl))); setSelected(null); } else setSelected(selected === p.id ? null : p.id); } }}
      aria-label={`${L("Pallet", "Palette", "منصة")} ${p.id}${selected === p.id ? ` — ${L("selected", "sélectionnée", "مختارة")}` : ""}${p.slot !== null ? ` — ${L("tap to remove", "toucher pour retirer", "اضغط للإزالة")}` : ""}`}
      aria-pressed={selected === p.id}
      className={`flex touch-none select-none items-center justify-center rounded-lg text-[11px] font-black shadow-sm transition ${
        inGrid ? "absolute inset-0.5" : "h-12 w-14 shrink-0"
      } ${selected === p.id ? "bg-[#f39c12] text-[#0f172a] ring-2 ring-[#9a6206]" : "bg-[#f4c06a] text-[#334155] ring-1 ring-[#a7b3c6]"} ${
        drag?.id === p.id ? "opacity-40" : ""}`}
      style={inGrid ? undefined : { backgroundImage: "repeating-linear-gradient(0deg, transparent, transparent 7px, rgba(74,56,32,0.25) 8px)" }}>
      {p.id}
    </button>
  );

  return (
    <div>
      <h2 className="flex items-center gap-2 text-2xl font-bold">
        <Forklift className="h-6 w-6 text-[#162c66] dark:text-[#f4c06a]" />
        {L("Truck loading game", "Jeu de chargement du camion", "لعبة تحميل الشاحنة")}
      </h2>
      <p className="mt-2 max-w-3xl text-[#4b5563] dark:text-[#cbd5e1]">
        {L("Drag the EUR pallets (1.2 × 0.8 m) into the 13.6 m trailer — 3 across, 11 rows, 33 maximum. On touch screens, drag with your finger, or tap a pallet then tap a spot.",
           "Glissez les palettes EUR (1,2 × 0,8 m) dans la remorque de 13,6 m — 3 en largeur, 11 rangées, 33 maximum. Sur écran tactile, glissez au doigt, ou touchez une palette puis une place.",
           "اسحب منصات EUR (1.2 × 0.8 م) إلى المقطورة 13.6 م — 3 في العرض و11 صفًا و33 كحد أقصى. على الشاشة اللمسية اسحب بإصبعك أو اضغط منصة ثم مكانًا.")}
      </p>

      <div className="mt-5 grid grid-cols-3 gap-3">
        {[
          { label: L("Pallets loaded", "Palettes chargées", "المنصات المحمّلة"), value: `${placed} / ${GAME_SLOTS}` },
          { label: L("Trailer filled", "Remorque remplie", "امتلاء المقطورة"), value: `${score.fillPct} %` },
          { label: L("Loading metres (LDM)", "Mètres linéaires (ML)", "المتر الطولي (LDM)"), value: `${score.ldm} / ${score.maxLdm} m` },
        ].map(c => (
          <div key={c.label} className="rounded-2xl bg-[#ffffff] p-4 text-center ring-1 ring-[#e2e8f0] dark:bg-[#1e293b] dark:ring-[#334155]">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#64748b] dark:text-[#cbd5e1]">{c.label}</p>
            <p className="mt-1 text-xl font-black text-[#162c66] dark:text-[#f8fafc] sm:text-2xl">{c.value}</p>
          </div>
        ))}
      </div>
      <div className="mt-3 h-3 overflow-hidden rounded-full bg-[#e2e8f0] dark:bg-[#334155]" aria-hidden>
        <div className="h-full rounded-full bg-[#1e3a8a] transition-all" style={{ width: `${score.fillPct}%` }} />
      </div>

      {/* Trailer */}
      <div className="mt-5 rounded-3xl bg-[#ffffff] p-4 ring-1 ring-[#e2e8f0] dark:bg-[#1e293b] dark:ring-[#334155] sm:p-5">
        <div className="flex items-center justify-between text-xs font-bold text-[#64748b] dark:text-[#cbd5e1]">
          <span>{L("Cab →", "Cabine →", "الكابينة ←")}</span>
          <span>13,6 m × 2,45 m</span>
          <span>{L("← Rear doors", "← Portes arrière", "الأبواب الخلفية →")}</span>
        </div>
        <div ref={gridRef} className="relative mt-2 grid gap-1 rounded-2xl bg-[#f1f5f9] p-1.5 ring-2 ring-[#162c66]/40 dark:bg-[#0f1117]"
          style={{ gridTemplateColumns: `repeat(${GAME_COLS}, minmax(0,1fr))` }}>
          {Array.from({ length: GAME_SLOTS }, (_, slot) => {
            const pallet = pallets.find(p => p.slot === slot);
            return (
              <div key={slot} className="relative aspect-[3/4] rounded-lg border border-dashed border-[#94a3b8] dark:border-[#334155]">
                {pallet ? palletTile(pallet, true) : (
                  <button type="button" className="absolute inset-0 rounded-lg"
                    aria-label={`${L("Empty spot", "Place vide", "مكان فارغ")} ${slot + 1}`}
                    onClick={() => { if (selected !== null) place(selected, slot); }} />
                )}
              </div>
            );
          })}
        </div>

      {won && (
        <p className="mt-4 flex items-center gap-2 rounded-2xl bg-[#64748b]/15 p-4 font-bold text-[#475569] ring-1 ring-[#64748b]/50 dark:text-[#bfdbfe]" role="status">
          <Trophy className="h-6 w-6" />
          {placed >= GAME_SLOTS
            ? L("Perfect load! The trailer is completely full: 33 pallets, 13.2 LDM.", "Chargement parfait ! La remorque est pleine : 33 palettes, 13,2 ML.", "تحميل مثالي! المقطورة ممتلئة تمامًا: 33 منصة و13.2 متر طولي.")
            : L(`All ${placed} pallets loaded — well done, driver! Add more pallets to fill the trailer further.`,
                `Les ${placed} palettes sont chargées — bravo, chauffeur ! Ajoutez des palettes pour remplir davantage la remorque.`,
                `تم تحميل المنصات الـ${placed} كلها — أحسنت أيها السائق! أضف منصات لملء المقطورة أكثر.`)}
        </p>
      )}
      {message && <p className="mt-4 rounded-2xl bg-[#f39c12]/10 p-3 text-sm font-semibold text-[#9a6206] ring-1 ring-[#f39c12]/40" role="status">{message}</p>}

        {/* Dock */}
        <h3 className="mt-5 text-sm font-bold text-[#4b5563] dark:text-[#cbd5e1]">
          {L("Dock — pallets waiting", "Quai — palettes en attente", "الرصيف — منصات تنتظر")} ({docked})
        </h3>
        <div className="mt-2 flex min-h-14 flex-wrap gap-2 rounded-2xl bg-[#f1f5f9] p-2 ring-1 ring-[#e2e8f0] dark:bg-[#0f1117] dark:ring-[#334155]">
          {pallets.filter(p => p.slot === null).map(p => palletTile(p, false))}
          {docked === 0 && <p className="self-center px-2 text-sm text-[#64748b]">{L("Dock empty.", "Quai vide.", "الرصيف فارغ.")}</p>}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={addPallet} className="inline-flex items-center gap-1.5 rounded-full bg-[#1e3a8a] px-4 py-2.5 font-bold text-white">
            <Plus className="h-4 w-4" />{L("Add a pallet", "Ajouter une palette", "أضف منصة")}
          </button>
          <button type="button" onClick={removePallet} disabled={!pallets.length}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#e6f0ff] px-4 py-2.5 font-bold text-[#0f172a] ring-1 ring-[#e2e8f0] disabled:opacity-50 dark:bg-[#0f1117] dark:text-[#f8fafc]">
            <Minus className="h-4 w-4" />{L("Remove a pallet", "Retirer une palette", "أزل منصة")}
          </button>
          <button type="button" onClick={reset}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#e6f0ff] px-4 py-2.5 font-bold text-[#0f172a] ring-1 ring-[#e2e8f0] dark:bg-[#0f1117] dark:text-[#f8fafc]">
            <RotateCcw className="h-4 w-4" />{L("Reset", "Recommencer", "إعادة")}
          </button>
        </div>
        <p className="mt-3 text-xs text-[#64748b] dark:text-[#cbd5e1]">
          {L("1 EUR pallet = 0.4 loading metres when loaded 3 across. A full 13.6 m trailer holds 33 EUR pallets = 13.2 LDM.",
             "1 palette EUR = 0,4 mètre linéaire chargée par 3 en largeur. Une remorque de 13,6 m pleine contient 33 palettes EUR = 13,2 ML.",
             "منصة EUR واحدة = 0.4 متر طولي عند تحميلها 3 في العرض. مقطورة 13.6 م ممتلئة تحمل 33 منصة EUR = 13.2 متر طولي.")}
        </p>
      </div>

      {/* Drag ghost */}
      {drag && (
        <div className="pointer-events-none fixed z-50 flex h-12 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-lg bg-[#f39c12] text-[11px] font-black text-[#0f172a] shadow-lg"
          style={{ left: drag.x, top: drag.y }} aria-hidden>
          {drag.id}
        </div>
      )}
    </div>
  );
}
