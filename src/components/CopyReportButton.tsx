import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";

// Shared "Copier le rapport" button (Phase 3, item 20): copies a plain-text
// summary of a calculator result so it can be pasted into homework, an
// email or a quote. Used by the pallet/LDM, CO₂ and cost tools.
export default function CopyReportButton({
  report,
  label,
  copiedLabel,
  className = "",
}: {
  report: string;
  label: string;
  copiedLabel: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const copy = async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(report);
      ok = true;
    } catch {
      // Clipboard API unavailable (old browser / permissions): fall back to
      // a temporary textarea + execCommand so the button still works.
      try {
        const ta = document.createElement("textarea");
        ta.value = report;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch { ok = false; }
    }
    if (ok) {
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      aria-live="polite"
      className={`inline-flex items-center gap-2 rounded-full bg-[#f39c12] px-5 py-2.5 text-sm font-bold text-[#0f172a] transition hover:bg-[#f4c06a] ${className}`}
    >
      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      {copied ? copiedLabel : label}
    </button>
  );
}
