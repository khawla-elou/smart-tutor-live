import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { EtudiantDashboard } from './EtudiantDashboard';
import { TuteurDashboard } from './TuteurDashboard';
import { AdminDashboard } from './AdminDashboard';

export function Dashboard() {
  const { user, isEtudiant, isTuteur, isAdmin, loading } = useAuth();

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner"></div>
        <p>Chargement...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Redirection selon le rôle
  if (isAdmin) {
    return <AdminDashboard />;
  }

  if (isTuteur) {
    return <TuteurDashboard />;
  }

  if (isEtudiant) {
    return <EtudiantDashboard />;
  }

  // Fallback
  return <Navigate to="/login" replace />;
}
