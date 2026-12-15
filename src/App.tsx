import { Switch, Route, Redirect, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppProvider } from "@/context/AppContext";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Chatbot from "@/components/Chatbot";
import SchoolNotice from "@/components/SchoolNotice";
import CookieNotice from "@/components/CookieNotice";
import Home from "@/pages/Home";
import Transport from "@/pages/Transport";
import Logistique from "@/pages/Logistique";
import Contact from "@/pages/Contact";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient();

function Router() {
  return (
    <Switch>
      {/* The four entries of the site: Accueil | Transport | Logistique | Contact */}
      <Route path="/" component={Home} />
      <Route path="/transport" component={Transport} />
      <Route path="/logistique" component={Logistique} />
      <Route path="/contact" component={Contact} />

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
            <Navbar />
            <SchoolNotice />
            <main className="flex-1">
              <Router />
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
