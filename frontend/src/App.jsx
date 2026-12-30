import {
  BrowserRouter,
  Routes,
  Route,
  useLocation,
  Navigate,
} from "react-router-dom";

import { lazy, Suspense } from "react";

// ======================================
// COMPOSANTS PUBLICS
// ======================================

import Header from "./components/Header";

// ======================================
// PROTECTION DES ROUTES
// ======================================

import AdminRoute from "./components/admin/AdminRoute";
import UserRoute from "./components/UserRoute";

// ======================================
// PAGES PUBLIQUES
// ======================================

const Home = lazy(() => import("./pages/Home"));
const Services = lazy(() => import("./pages/Services"));
const Produits = lazy(() => import("./pages/Produits"));
const Formations = lazy(() => import("./pages/Formations"));
const DetailFormation = lazy(() => import("./pages/DetailFormation"));
const Apropos = lazy(() => import("./pages/Apropos"));
const Blog = lazy(() => import("./pages/Blog"));
const Contact = lazy(() => import("./pages/Contact"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const Demo = lazy(() => import("./pages/Demo"));
const DeveloppementWeb = lazy(() => import("./pages/DeveloppementWeb"));
const DemanderDevis = lazy(() => import("./pages/DemanderDevis"));

// ======================================
// DÉCONNEXION APPRENANT
// ======================================

const LogoutUser = lazy(() => import("./pages/LogoutUser"));

// ======================================
// ESPACE APPRENTISSAGE
// ======================================

const EspaceApprentissage = lazy(
  () => import("./pages/EspaceApprentissage")
);

const MesFormations = lazy(
  () => import("./pages/MesFormations")
);

const MesExercices = lazy(
  () => import("./pages/MesExercices")
);

const MesCertificats = lazy(
  () => import("./pages/MesCertificats")
);

const MesNotes = lazy(
  () => import("./pages/apprenant/MesNotes")
);

const Parametres = lazy(
  () => import("./pages/Parametres")
);

// ======================================
// EXAMENS
// ======================================

const PasserExamen = lazy(
  () => import("./pages/apprenant/PasserExamen")
);

const HistoriqueExamens = lazy(
  () => import("./pages/apprenant/HistoriqueExamens")
);

// ======================================
// ADMINISTRATION
// ======================================

const Dashboard = lazy(
  () => import("./pages/admin/Dashboard")
);

const LoginAdmin = lazy(
  () => import("./pages/admin/LoginAdmin")
);

const Messages = lazy(
  () => import("./pages/admin/Messages")
);

const Devis = lazy(
  () => import("./pages/admin/Devis")
);

const UsersPage = lazy(
  () => import("./pages/admin/Users")
);

const Products = lazy(
  () => import("./pages/admin/Products")
);

const ArticlesAdmin = lazy(
  () => import("./pages/admin/Articles")
);

const Reports = lazy(
  () => import("./pages/admin/Reports")
);

const Administrateurs = lazy(
  () => import("./pages/admin/Administrateurs")
);

const Settings = lazy(
  () => import("./pages/admin/Settings")
);

const Logout = lazy(
  () => import("./pages/admin/Logout")
);

const AdminFormations = lazy(
  () => import("./pages/admin/Formations")
);

const Chapitres = lazy(
  () => import("./pages/admin/Chapitres")
);

const ExercicesAdmin = lazy(
  () => import("./pages/admin/ExercicesAdmin")
);

const GestionCertificats = lazy(
  () => import("./pages/admin/GestionCertificats")
);

const GestionPaiements = lazy(
  () => import("./pages/admin/GestionPaiements")
);

const AdminSecurite = lazy(
  () => import("./pages/admin/AdminSecurite")
);

const HistoriqueConnexions = lazy(
  () => import("./pages/admin/HistoriqueConnexions")
);

const AlertesSecurite = lazy(
  () => import("./pages/admin/AlertesSecurite")
);

const Notifications = lazy(
  () => import("./pages/admin/Notifications")
);

const AdminProfil = lazy(
  () => import("./pages/admin/AdminProfil")
);

// ======================================
// CSS
// ======================================

import "./App.css";

// ======================================
// PAGE DE CHARGEMENT
// ======================================

function PageLoading() {
  return (
    <div className="app-loading">
      <div className="app-loading-spinner"></div>
      <p>Chargement de Broslain Tech...</p>
    </div>
  );
}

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

      <Suspense fallback={<PageLoading />}>
        <Routes>

          {/* ==================================
              PAGES PUBLIQUES
          ================================== */}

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

          {/* ==================================
              CONNEXION ET INSCRIPTION
          ================================== */}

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

          {/* ==================================
              DÉCONNEXION APPRENANT
              SESSION APPRENANT UNIQUEMENT
          ================================== */}

          <Route
            path="/deconnexion"
            element={<LogoutUser />}
          />

          {/* ==================================
              ESPACE APPRENANT PROTÉGÉ
          ================================== */}

          <Route element={<UserRoute />}>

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

            {/* EXAMENS */}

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

            {/* PARAMÈTRES */}

            <Route
              path="/parametres"
              element={<Parametres />}
            />

          </Route>

          {/* ==================================
              CONNEXION ADMINISTRATEUR
              ROUTE PUBLIQUE
          ================================== */}

          <Route
            path="/admin/login"
            element={<LoginAdmin />}
          />

          {/* ==================================
              ESPACE ADMINISTRATEUR PROTÉGÉ
          ================================== */}

          <Route element={<AdminRoute />}>

            {/* TABLEAU DE BORD */}

            <Route
              path="/admin"
              element={<Dashboard />}
            />

            {/* MESSAGES ET DEVIS */}

            <Route
              path="/admin/messages"
              element={<Messages />}
            />

            <Route
              path="/admin/devis"
              element={<Devis />}
            />

            {/* UTILISATEURS */}

            <Route
              path="/admin/users"
              element={<UsersPage />}
            />

            <Route
              path="/admin/administrateurs"
              element={<Administrateurs />}
            />

            {/* PRODUITS */}

            <Route
              path="/admin/products"
              element={<Products />}
            />

            {/* FORMATIONS */}

            <Route
              path="/admin/formations"
              element={<AdminFormations />}
            />

            <Route
              path="/admin/chapitres"
              element={<Chapitres />}
            />

            <Route
              path="/admin/exercices"
              element={<ExercicesAdmin />}
            />

            {/* CERTIFICATS ET PAIEMENTS */}

            <Route
              path="/admin/certificats"
              element={<GestionCertificats />}
            />

            <Route
              path="/admin/paiements"
              element={<GestionPaiements />}
            />

            {/* CONTENU */}

            <Route
              path="/admin/articles"
              element={<ArticlesAdmin />}
            />

            {/* RAPPORTS */}

            <Route
              path="/admin/reports"
              element={<Reports />}
            />

            {/* PROFIL */}

            <Route
              path="/admin/profil"
              element={<AdminProfil />}
            />

            {/* PARAMÈTRES */}

            <Route
              path="/admin/settings"
              element={<Settings />}
            />

            <Route
              path="/admin/securite-parametres"
              element={<Settings initialTab="security" />}
            />

            {/* SÉCURITÉ */}

            <Route
              path="/admin/securite"
              element={<AdminSecurite />}
            />

            <Route
              path="/admin/alertes-securite"
              element={<AlertesSecurite />}
            />

            <Route
              path="/admin/historique-connexions"
              element={<HistoriqueConnexions />}
            />

            {/* NOTIFICATIONS */}

            <Route
              path="/admin/notifications"
              element={<Notifications />}
            />

            {/* DÉCONNEXION ADMIN */}

            <Route
              path="/admin/logout"
              element={<Logout />}
            />

          </Route>

          {/* ==================================
              REDIRECTIONS
          ================================== */}

          <Route
            path="/admin/dashboard"
            element={<Navigate to="/admin" replace />}
          />

          {/* ==================================
              PAGE 404
          ================================== */}

          <Route path="*" element={<NotFound />} />

        </Routes>
      </Suspense>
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