import { NavLink } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import './Sidebar.css';

export function Sidebar({ items, activeItem, onItemClick }) {
  const { user, logout, isEtudiant, isTuteur } = useAuth();

  const getInitials = (name) => {
    return name?.charAt(0).toUpperCase() || '?';
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <span className="logo-text">Smart Tutor</span>
        <span className="logo-subtitle">Live</span>
      </div>

      <nav className="sidebar-nav">
        {items.map((item) => (
          <NavLink
            key={item.id}
            to={item.path || `#${item.id}`}
            className={`sidebar-item ${activeItem === item.id ? 'active' : ''}`}
            onClick={() => onItemClick?.(item.id)}
          >
            <span className="sidebar-icon">{item.icon}</span>
            <span className="sidebar-label">{item.label}</span>
            {item.badge > 0 && (
              <span className="sidebar-badge">{item.badge}</span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="user-info">
          <div className="user-avatar">
            {getInitials(user?.prenom)}
          </div>
          <div className="user-details">
            <span className="user-name">{user?.prenom} {user?.nom}</span>
            <span className="user-role">
              {isEtudiant ? 'Étudiant' : isTuteur ? 'Tuteur' : 'Admin'}
            </span>
          </div>
        </div>
        <button className="logout-btn" onClick={logout}>
          Déconnexion
        </button>
      </div>
    </aside>
  );
}
