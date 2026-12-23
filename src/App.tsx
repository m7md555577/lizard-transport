import { lazy, Suspense, useEffect } from "react";
import { Switch, Route, Redirect, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppProvider } from "@/context/AppContext";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Chatbot from "@/components/Chatbot";
import SchoolNotice from "@/components/SchoolNotice";
import { useRouteSeo } from "@/lib/seo";
import CookieNotice from "@/components/CookieNotice";
import Home from "@/pages/Home";
import NotFound from "@/pages/not-found";

// Secondary pages load on demand so the homepage opens with a lighter bundle.
const Transport = lazy(() => import("@/pages/Transport"));
const Logistique = lazy(() => import("@/pages/Logistique"));
const Contact = lazy(() => import("@/pages/Contact"));
const BlogList = lazy(() => import("@/pages/Blog").then(m => ({ default: m.BlogList })));
const BlogArticlePage = lazy(() => import("@/pages/Blog").then(m => ({ default: m.BlogArticlePage })));
const Outils = lazy(() => import("@/pages/Outils"));

const queryClient = new QueryClient();

// A new page starts at the top (the SPA otherwise keeps the scroll
// position of the previous page). Anchor links keep their target.
function ScrollToTop() {
  const [location] = useLocation();
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (!hash) { window.scrollTo({ top: 0 }); return; }
    // Deep link to a tool section: retry while the lazy page renders,
    // scroll-margin on the section clears the fixed header.
    const timers = [60, 300, 700, 1200].map(ms => window.setTimeout(() => {
      document.getElementById(hash)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, ms));
    return () => timers.forEach(clearTimeout);
  }, [location]);
  return null;
}

function Router() {
  useRouteSeo();
  return (
    <Switch>
      {/* The four entries of the site: Accueil | Transport | Logistique | Contact */}
      <Route path="/" component={Home} />
      <Route path="/transport" component={Transport} />
      <Route path="/logistique" component={Logistique} />
      <Route path="/contact" component={Contact} />
      {/* Old /pro links land on the section each module merged into. */}
      <Route path="/pro">{() => {
        const m = new URLSearchParams(window.location.search).get("module");
        const target: Record<string, string> = {
          suivi: "/transport?section=suivi",
          tournees: "/transport?section=chauffeur",
          flotte: "/transport?section=chauffeur",
          rentabilite: "/transport?section=prix",
          documents: "/logistique?section=documents#logistique-documents",
        };
        return <Redirect to={(m && target[m]) || "/transport"} />;
      }}</Route>
      {/* Blog: discreet, reached from the footer link, not the top navigation. */}
      <Route path="/blog" component={BlogList} />
      <Route path="/blog/:slug" component={BlogArticlePage} />
      {/* Indexable tool landing pages (searchable tools, real routes). */}
      <Route path="/outils/:slug" component={Outils} />

      {/* Old addresses keep working and land on the right section. */}
      <Route path="/calculator"><Redirect to="/transport?section=trajet" /></Route>
      <Route path="/distance"><Redirect to="/transport?section=distance" /></Route>
      <Route path="/driver"><Redirect to="/transport?section=chauffeur" /></Route>
      <Route path="/tracking"><Redirect to="/transport?section=suivi" /></Route>
      <Route path="/calculer"><Redirect to="/transport?section=trajet" /></Route>
      <Route path="/tools"><Redirect to="/logistique?section=outils" /></Route>
      <Route path="/incoterms"><Redirect to="/transport?section=incoterms#transport-incoterms" /></Route>
      <Route path="/documents"><Redirect to="/logistique?section=documents" /></Route>
      <Route path="/apprendre"><Redirect to="/logistique?section=definitions" /></Route>
      <Route path="/logistics"><Redirect to="/logistique" /></Route>

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <div className="flex min-h-screen flex-col bg-[#ffffff] text-[#0f172a] transition-colors duration-200 dark:bg-[#0f1117] dark:text-[#f8fafc]">
            <a href="#contenu" className="skip-link">Aller au contenu</a>
            <Navbar />
            <ScrollToTop />
            <SchoolNotice />
            <main id="contenu" tabIndex={-1} className="flex-1 scroll-mt-24 pb-16 outline-none sm:pb-0">
              <Suspense fallback={<div className="min-h-[50vh]" aria-busy="true" />}>
                <Router />
              </Suspense>
            </main>
            <Footer />
            <Chatbot />
            <CookieNotice />
          </div>
        </WouterRouter>
      </AppProvider>
    </QueryClientProvider>
  );
}

export default App;
