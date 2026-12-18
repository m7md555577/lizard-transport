import { useState } from "react";
import { GraduationCap, Info, MapPin, Send, CheckCircle, AlertCircle, Loader2 } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { t } from "@/lib/translations";

// Free form-delivery endpoint (FormSubmit). Messages land in the project
// inbox below; the first submission triggers an activation email that the
// inbox owner must confirm once before delivery starts.
const FORM_ENDPOINT = "https://formsubmit.co/ajax/m7mdlord39@gmail.com";

export default function Contact() {
  const { lang } = useApp();
  const tx = t[lang].contact;

  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "", honey: "" });
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.honey) { setStatus("sent"); return; } // honeypot: silently drop bots
    setStatus("sending");
    try {
      const res = await fetch(FORM_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          subject: form.subject,
          message: form.message,
          _subject: `[Lazard Transport] ${form.subject}`,
          _template: "table",
          _captcha: "false",
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data && String(data.success) === "true") {
        setStatus("sent");
      } else {
        setStatus("error");
      }
    } catch {
      setStatus("error");
    }
  };
  const set = (field: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm(prev => ({ ...prev, [field]: e.target.value }));

  const inputClass = "w-full px-4 py-3 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-900 dark:text-white bg-white dark:bg-slate-700 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]/40 dark:focus:ring-blue-500/40 transition";

  return (
    <div className="max-w-5xl mx-auto px-4 py-12">
      <div className="mb-10">
        <h1 className="text-2xl font-bold text-[#1e3a8a] dark:text-blue-300">{tx.title}</h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1">{tx.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Info */}
        <div className="space-y-6">
          <div className="bg-[#1e3a8a] dark:bg-slate-800 text-white rounded-2xl p-6 border dark:border-slate-700 transition-colors">
            <img src="/logo.png" alt="Logo" className="w-16 h-16 object-contain rounded-full mb-4" />
            <h2 className="font-bold text-lg">Lazard Transport</h2>
            <p className="text-blue-200 dark:text-blue-400 text-sm mt-1">{lang === "ar" ? "مشروع مدرسي · ثانوية سيمون لازار · 2025-2026" : lang === "en" ? "School project · Lycée Simon Lazard · 2025-2026" : "Projet scolaire · Lycée Simon Lazard · 2025-2026"}</p>
            <p className="text-slate-300 text-sm mt-3 leading-relaxed">{t[lang].footer.desc}</p>
          </div>
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-6 space-y-4 transition-colors">
            {[
              { icon: <MapPin className="w-4 h-4 text-[#1e3a8a] dark:text-blue-400" />, label: tx.schoolLabel, val: "Lycée Simon Lazard\nSarreguemines, France" },
              { icon: <GraduationCap className="w-4 h-4 text-[#1e3a8a] dark:text-blue-400" />, label: lang === "ar" ? "المشروع" : lang === "en" ? "Project" : "Projet",
                val: lang === "ar" ? "مشروع مدرسي — بكالوريا مهنية في النقل، 2025-2026" : lang === "en" ? "School project — Bac Pro Transport, 2025-2026" : "Projet scolaire — Bac Pro Transport, 2025-2026" },
              { icon: <Info className="w-4 h-4 text-[#1e3a8a] dark:text-blue-400" />, label: lang === "ar" ? "ملاحظة" : lang === "en" ? "Please note" : "À noter",
                val: lang === "ar" ? "ليست شركة نقل: لا رقم هاتف تجاري. رسائل النموذج تصل إلى بريد المشروع المدرسي فقط." : lang === "en" ? "Not a transport company: no business phone number. Form messages go to the school project inbox only." : "Ce n'est pas une entreprise de transport : aucun numéro commercial. Les messages du formulaire arrivent uniquement dans la boîte du projet scolaire." },
            ].map(({ icon, label, val }) => (
              <div key={label} className="flex items-start gap-3">
                <div className="w-9 h-9 bg-blue-50 dark:bg-slate-700 rounded-lg flex items-center justify-center flex-shrink-0">{icon}</div>
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">{label}</p>
                  <p className="text-sm text-slate-700 dark:text-slate-200 mt-0.5 whitespace-pre-line">{val}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Form */}
        <div className="md:col-span-2 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-6 md:p-8 transition-colors">
          {status === "sent" ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 gap-4">
              <CheckCircle className="w-14 h-14 text-green-500" />
              <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100">{tx.sentTitle}</h3>
              <p className="text-slate-500 dark:text-slate-400 max-w-sm">{tx.sentDesc}</p>
              <button onClick={() => { setStatus("idle"); setForm({ name: "", email: "", subject: "", message: "", honey: "" }); }}
                className="mt-2 px-5 py-2.5 bg-[#1e3a8a] dark:bg-blue-700 text-white text-sm font-semibold rounded-xl hover:bg-[#24449e] dark:hover:bg-blue-600 transition">
                {tx.sentAgain}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <h2 className="text-base font-semibold text-slate-700 dark:text-slate-200 mb-5">{tx.formTitle}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">{tx.nameLabel}</label>
                  <input type="text" value={form.name} onChange={set("name")} required placeholder={tx.namePh} className={inputClass} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">{tx.emailInputLabel}</label>
                  <input type="email" value={form.email} onChange={set("email")} required placeholder={tx.emailPh} className={inputClass} />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">{tx.subjectLabel}</label>
                <select value={form.subject} onChange={set("subject")} required className={inputClass}>
                  <option value="">{tx.subjectDefault}</option>
                  {tx.subjects.map(s => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">{tx.messageLabel}</label>
                <textarea value={form.message} onChange={set("message")} required rows={5}
                  placeholder={tx.messagePh} className={`${inputClass} resize-none`} />
              </div>
              {/* Honeypot anti-spam field, hidden from real visitors */}
              <input type="text" name="_honey" value={form.honey} onChange={set("honey")}
                tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
              {status === "error" && (
                <p role="alert" className="flex items-start gap-2 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
                  <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" /> {tx.errorDesc}
                </p>
              )}
              <button type="submit" disabled={status === "sending"}
                className="w-full bg-[#1e3a8a] hover:bg-[#24449e] dark:bg-blue-700 dark:hover:bg-blue-600 disabled:opacity-60 text-white font-semibold py-3.5 rounded-xl transition flex items-center justify-center gap-2 text-sm">
                {status === "sending"
                  ? <><Loader2 className="w-4 h-4 animate-spin" /> {tx.sendingBtn}</>
                  : <><Send className="w-4 h-4" /> {tx.sendBtn}</>}
              </button>
              <p className="text-xs text-center text-slate-400 dark:text-slate-500">{tx.disclaimer}</p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
