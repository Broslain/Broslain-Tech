import {
  BrowserRouter,
  Routes,
  Route,
  useLocation,
} from "react-router-dom";

// ======================================
// COMPOSANTS PUBLICS
// ======================================

import Header from "./components/Header";

// ======================================
// PAGES PUBLIQUES
// ======================================

import Home from "./pages/Home";
import Services from "./pages/Services";
import Produits from "./pages/Produits";
import Formations from "./pages/Formations";
import DetailFormation from "./pages/DetailFormation";
import Apropos from "./pages/Apropos";
import Blog from "./pages/Blog";
import Contact from "./pages/Contact";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Demo from "./pages/Demo";
import DeveloppementWeb from "./pages/DeveloppementWeb";
import DemanderDevis from "./pages/DemanderDevis";
import EspaceApprentissage from "./pages/EspaceApprentissage";
import MesFormations from "./pages/MesFormations";
import MesExercices from "./pages/MesExercices";
import MesCertificats from "./pages/MesCertificats";
import MesNotes from "./pages/apprenant/MesNotes";
import Parametres from "./pages/Parametres";

// ======================================
// PAGE EXAMEN APPRENANT
// ======================================

import PasserExamen from "./pages/apprenant/PasserExamen";
import HistoriqueExamens from "./pages/apprenant/HistoriqueExamens";

// ======================================
// PAGES ADMINISTRATION
// ======================================

import Dashboard from "./pages/admin/Dashboard";
import LoginAdmin from "./pages/admin/LoginAdmin";
import Messages from "./pages/admin/Messages";
import Devis from "./pages/admin/Devis";
import UsersPage from "./pages/admin/Users";
import Products from "./pages/admin/Products";
import ArticlesAdmin from "./pages/admin/Articles";
import Reports from "./pages/admin/Reports";
import Administrateurs from "./pages/admin/Administrateurs";
import Settings from "./pages/admin/Settings";
import Logout from "./pages/admin/Logout";

import AdminFormations from "./pages/admin/Formations";
import Chapitres from "./pages/admin/Chapitres";
import ExercicesAdmin from "./pages/admin/ExercicesAdmin";
import GestionCertificats from "./pages/admin/GestionCertificats";
import GestionPaiements from "./pages/admin/GestionPaiements";
import AdminSecurite from "./pages/admin/AdminSecurite";

import HistoriqueConnexions from "./pages/admin/HistoriqueConnexions";
import AlertesSecurite from "./pages/admin/AlertesSecurite";
import Notifications from "./pages/admin/Notifications";

import AdminProfil from "./pages/admin/AdminProfil";

// ======================================
// CSS
// ======================================

import "./App.css";

// ======================================
// PAGE 404
// ======================================

function NotFound() {
  return (
    <div style={{ textAlign: "center", padding: "80px 20px" }}>
      <h1>404</h1>
      <p>Cette page n'existe pas.</p>

      <a href="/">Retour à l'accueil</a>
    </div>
  );
}

// ======================================
// CONTENU PRINCIPAL
// ======================================

function AppContent() {
  const location = useLocation();

  const isAdmin = location.pathname.startsWith("/admin");

  return (
    <>
      {!isAdmin && <Header />}

      <Routes>

        {/* PAGES PUBLIQUES */}

        <Route path="/" element={<Home />} />

        <Route path="/services" element={<Services />} />

        <Route path="/produits" element={<Produits />} />

        <Route path="/formations" element={<Formations />} />

        <Route
          path="/formations/:id"
          element={<DetailFormation />}
        />

        <Route path="/apropos" element={<Apropos />} />

        <Route path="/blog" element={<Blog />} />

        <Route path="/contact" element={<Contact />} />

        <Route path="/connexion" element={<Login />} />

        <Route path="/login" element={<Login />} />

        <Route path="/inscription" element={<Register />} />

        <Route path="/demo" element={<Demo />} />

        <Route
          path="/developpement-web"
          element={<DeveloppementWeb />}
        />

        <Route
          path="/demander-devis"
          element={<DemanderDevis />}
        />

        {/* ESPACE APPRENTISSAGE */}

        <Route
          path="/espace-apprentissage/:id"
          element={<EspaceApprentissage />}
        />

        <Route
          path="/mes-formations"
          element={<MesFormations />}
        />

        <Route
          path="/mes-exercices"
          element={<MesExercices />}
        />
        <Route
          path="/mes-notes"
          element={<MesNotes />}
        />

        {/* PASSER UN EXAMEN */}

        <Route
          path="/passer-examen/:id"
          element={<PasserExamen />}
        />

        <Route
    path="/historique-examens"
    element={<HistoriqueExamens />}
/>

        {/* CERTIFICATS */}

        <Route
          path="/mes-certificats"
          element={<MesCertificats />}
        />

        <Route
  path="/parametres"
  element={<Parametres />}
/>

        {/* ADMINISTRATION */}

        <Route path="/admin" element={<Dashboard />} />

        <Route path="/admin/login" element={<LoginAdmin />} />

        <Route path="/admin/messages" element={<Messages />} />

        <Route path="/admin/devis" element={<Devis />} />

        <Route path="/admin/users" element={<UsersPage />} />

        <Route path="/admin/products" element={<Products />} />

        <Route
          path="/admin/formations"
          element={<AdminFormations />}
        />

        <Route
          path="/admin/chapitres"
          element={<Chapitres />}
        />

        <Route
    path="/admin/historique-connexions"
    element={<HistoriqueConnexions />}
/>

        <Route
          path="/admin/articles"
          element={<ArticlesAdmin />}
        />

        <Route
          path="/admin/reports"
          element={<Reports />}
        />

        <Route
          path="/admin/administrateurs"
          element={<Administrateurs />}
        />

        <Route
          path="/admin/exercices"
          element={<ExercicesAdmin />}
        />

        <Route
    path="/admin/profil"
    element={<AdminProfil />}
/>

        <Route path="/admin/settings" element={<Settings />} />

        <Route path="/admin/logout" element={<Logout />} />

        <Route
          path="/admin/certificats"
          element={<GestionCertificats />}
        />

        <Route
          path="/admin/paiements"
          element={<GestionPaiements />}
        />

        <Route
    path="/admin/alertes-securite"
    element={<AlertesSecurite />}
/>

        {/* SÉCURITÉ */}
<Route
    path="/admin/securite"
    element={<Settings initialTab="security" />}
/>
<Route
    path="/admin/securite"
    element={<AdminSecurite />}
/>

<Route
  path="/admin/notifications"
  element={<Notifications />}
/>

        {/* PAGE 404 */}

        <Route path="*" element={<NotFound />} />

      </Routes>
    </>
  );
}

// ======================================
// APPLICATION PRINCIPALE
// ======================================

function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}

export default App;