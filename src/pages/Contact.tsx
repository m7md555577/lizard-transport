import { useState } from "react";
import { Info, Send, CheckCircle, AlertCircle, Loader2, Clock, ShieldCheck } from "lucide-react";
import { Link } from "wouter";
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
  const [errors, setErrors] = useState<Partial<Record<"name" | "email" | "subject" | "message", string>>>({});
  const L = (en: string, fr: string, ar: string) => (lang === "ar" ? ar : lang === "en" ? en : fr);
  const validateField = (field: string, value: string): string => {
    if (field === "name" && !value.trim()) return L("Please enter your name.", "Veuillez saisir votre nom.", "يرجى إدخال الاسم.");
    if (field === "email" && !value.trim()) return L("Please enter your email address.", "Veuillez saisir votre adresse email.", "يرجى إدخال البريد الإلكتروني.");
    if (field === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()))
      return L("This email address does not look valid (example: nom@exemple.fr).", "Cette adresse email ne semble pas valide (exemple : nom@exemple.fr).", "يبدو أن هذا البريد غير صالح (مثال: nom@exemple.fr).");
    if (field === "subject" && !value) return L("Please choose a subject.", "Veuillez choisir un sujet.", "يرجى اختيار موضوع.");
    if (field === "message" && !value.trim()) return L("Please write your message.", "Veuillez écrire votre message.", "يرجى كتابة رسالتك.");
    return "";
  };
  const validateAll = () => {
    const next: typeof errors = {};
    (["name", "email", "subject", "message"] as const).forEach(f => {
      const msg = validateField(f, form[f]);
      if (msg) next[f] = msg;
    });
    setErrors(next);
    return next;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateAll();
    const first = (["name", "email", "subject", "message"] as const).find(f => errs[f]);
    if (first) {
      const el = document.getElementById(`contact-${first}`);
      el?.focus({ preventScroll: true });
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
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
  const set = (field: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm(prev => ({ ...prev, [field]: e.target.value }));
    if (errors[field as keyof typeof errors]) {
      setErrors(prev => ({ ...prev, [field]: validateField(field, e.target.value) || undefined }));
    }
  };
  const blur = (field: string) => (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setErrors(prev => ({ ...prev, [field]: validateField(field, e.target.value) || undefined }));
  const fieldError = (field: keyof typeof errors) => errors[field] ? (
    <p id={`contact-${field}-error`} role="alert" className="mt-1.5 text-sm font-medium text-[#9a6206] dark:text-[#f9d9a0]">{errors[field]}</p>
  ) : null;
  const req = <span aria-hidden="true" className="text-[#b45309] dark:text-[#f4c06a]"> *</span>;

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
            <p className="text-slate-300 text-sm mt-3 leading-relaxed">{t[lang].footer.desc}</p>
          </div>
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-6 space-y-4 transition-colors">
            {[
              { icon: <Info className="w-4 h-4 text-[#1e3a8a] dark:text-blue-400" />, label: lang === "ar" ? "ملاحظة" : lang === "en" ? "Please note" : "À noter",
                val: lang === "ar" ? "ليست شركة نقل: لا رقم هاتف تجاري، والرسائل تصل بالبريد فقط." : lang === "en" ? "Not a transport company: no business phone number, messages arrive by email only." : "Pas une entreprise de transport : aucun numéro commercial, les messages arrivent par email uniquement." },
              { icon: <Clock className="w-4 h-4 text-[#1e3a8a] dark:text-blue-400" />, label: L("Response time", "Délai de réponse", "مهلة الرد"),
                val: L("Reply within a few days, usually faster during the school week.", "Réponse sous quelques jours, en général plus vite pendant la semaine de cours.", "الرد خلال أيام قليلة، وعادة أسرع خلال أسبوع الدراسة.") },
              { icon: <ShieldCheck className="w-4 h-4 text-[#1e3a8a] dark:text-blue-400" />, label: L("Privacy", "Confidentialité", "الخصوصية"),
                val: L("Your email is used only to reply to your message. No newsletter, no sharing.", "Votre email sert uniquement à répondre à votre message. Aucune newsletter, aucun partage.", "يُستخدم بريدك فقط للرد على رسالتك. لا نشرة ولا مشاركة.") },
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
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-6 transition-colors">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">{L("Quick links", "Liens rapides", "روابط سريعة")}</p>
            <ul className="mt-3 space-y-2 text-sm font-semibold">
              <li><Link href="/blog" className="text-[#1e3a8a] hover:underline dark:text-[#f4c06a]">Blog</Link></li>
              <li><Link href="/logistique?section=definitions#logistique-definitions" className="text-[#1e3a8a] hover:underline dark:text-[#f4c06a]">{L("Glossary", "Glossaire", "المعجم")}</Link></li>
              <li><Link href="/transport?section=incoterms#transport-incoterms" className="text-[#1e3a8a] hover:underline dark:text-[#f4c06a]">Incoterms 2020</Link></li>
              <li><Link href="/transport?section=trajet#transport-trajet" className="text-[#1e3a8a] hover:underline dark:text-[#f4c06a]">{L("Plan a trip", "Planifier un trajet", "خطّط لرحلة")}</Link></li>
            </ul>
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">{L("In a hurry? Ask billemax, the assistant at the bottom right.", "Pressé ? Demandez à billemax, l'assistant en bas à droite.", "مستعجل؟ اسأل billemax، المساعد أسفل اليمين.")}</p>
          </div>
        </div>

        {/* Form */}
        <div className="md:col-span-2 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-6 md:p-8 transition-colors">
          {status === "sent" ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 gap-4">
              <CheckCircle className="w-14 h-14 text-[#1e3a8a] dark:text-[#f4c06a]" />
              <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100">{tx.sentTitle}</h3>
              <p className="text-slate-500 dark:text-slate-400 max-w-sm">{tx.sentDesc}</p>
              <button onClick={() => { setStatus("idle"); setForm({ name: "", email: "", subject: "", message: "", honey: "" }); }}
                className="mt-2 px-5 py-2.5 bg-[#1e3a8a] dark:bg-blue-700 text-white text-sm font-semibold rounded-xl hover:bg-[#24449e] dark:hover:bg-blue-600 transition">
                {tx.sentAgain}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">{L("* Required field", "* Champ obligatoire", "* حقل مطلوب")}</p>
              <h2 className="text-base font-semibold text-slate-700 dark:text-slate-200 mb-5">{tx.formTitle}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="contact-name" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">{tx.nameLabel}{req}</label>
                  <input id="contact-name" type="text" value={form.name} onChange={set("name")} onBlur={blur("name")} required aria-required="true" aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? "contact-name-error" : undefined} placeholder={tx.namePh} className={`${inputClass} scroll-mt-32`} />{fieldError("name")}
                </div>
                <div>
                  <label htmlFor="contact-email" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">{tx.emailInputLabel}{req}</label>
                  <input id="contact-email" type="email" value={form.email} onChange={set("email")} onBlur={blur("email")} required aria-required="true" aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "contact-email-error" : undefined} placeholder={tx.emailPh} className={`${inputClass} scroll-mt-32`} />{fieldError("email")}
                </div>
              </div>
              <div>
                <label htmlFor="contact-subject" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">{tx.subjectLabel}{req}</label>
                <select id="contact-subject" value={form.subject} onChange={set("subject")} onBlur={blur("subject")} required aria-required="true" aria-invalid={Boolean(errors.subject)} aria-describedby={errors.subject ? "contact-subject-error" : undefined} className={`${inputClass} scroll-mt-32`}>
                  <option value="">{tx.subjectDefault}</option>
                  {tx.subjects.map(s => <option key={s}>{s}</option>)}
                </select>{fieldError("subject")}
              </div>
              <div>
                <label htmlFor="contact-message" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">{tx.messageLabel}{req}</label>
                <textarea id="contact-message" value={form.message} onChange={set("message")} onBlur={blur("message")} required aria-required="true" aria-invalid={Boolean(errors.message)} aria-describedby={errors.message ? "contact-message-error" : undefined} rows={5}
                  placeholder={tx.messagePh} className={`${inputClass} resize-none scroll-mt-32`} />{fieldError("message")}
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
              <p className="text-xs text-center text-slate-400 dark:text-slate-500">{tx.disclaimer} {L("Reply within a few days. Your email is used only to reply.", "Réponse sous quelques jours. Votre email sert uniquement à répondre.", "الرد خلال أيام قليلة. بريدك يُستخدم فقط للرد.")}</p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
