import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import './AuthPage.css';

export function AuthPage() {
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    prenom: '',
    nom: '',
    email: '',
    mot_de_passe: '',
    confirmPass: '',
    role: 'etudiant',
    niveau_etude: 'Bac+1',
    filiere: '',
    etablissement: '',
    specialites: '',
    biographie: '',
  });

  const { login, register } = useAuth();
  const { success, error } = useToast();
  const navigate = useNavigate();

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (isLogin) {
        const result = await login(formData.email, formData.mot_de_passe);
        if (result.success) {
          success('Connexion réussie !');
          navigate('/dashboard');
        } else {
          error(result.error);
        }
      } else {
        // Validation inscription
        if (formData.mot_de_passe !== formData.confirmPass) {
          error('Les mots de passe ne correspondent pas');
          setLoading(false);
          return;
        }

        if (formData.role === 'etudiant' && !formData.filiere) {
          error('La filière est obligatoire');
          setLoading(false);
          return;
        }

        if (formData.role === 'tuteur' && (!formData.specialites || !formData.biographie)) {
          error('Spécialités et biographie sont obligatoires');
          setLoading(false);
          return;
        }

        const dataToSend = {
          prenom: formData.prenom,
          nom: formData.nom,
          email: formData.email,
          mot_de_passe: formData.mot_de_passe,
          role: formData.role,
        };

        if (formData.role === 'etudiant') {
          dataToSend.niveau_etude = formData.niveau_etude;
          dataToSend.filiere = formData.filiere;
          dataToSend.etablissement = formData.etablissement;
        } else if (formData.role === 'tuteur') {
          dataToSend.specialites = formData.specialites;
          dataToSend.biographie = formData.biographie;
        }

        const result = await register(dataToSend);
        if (result.success) {
          success(result.data.message);
          if (formData.role === 'etudiant') {
            // Auto-login pour les étudiants
            const loginResult = await login(formData.email, formData.mot_de_passe);
            if (loginResult.success) {
              navigate('/dashboard');
            }
          } else {
            // Tuteur: retourner à la connexion
            setIsLogin(true);
          }
        } else {
          error(result.error);
        }
      }
    } catch (err) {
      error(err.message || 'Une erreur est survenue');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-logo">
          <h1>Smart Tutor Live</h1>
          <p>Plateforme collaborative de tutorat</p>
        </div>

        <div className="auth-tabs">
          <button
            className={isLogin ? 'active' : ''}
            onClick={() => setIsLogin(true)}
          >
            Connexion
          </button>
          <button
            className={!isLogin ? 'active' : ''}
            onClick={() => setIsLogin(false)}
          >
            Inscription
          </button>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          {!isLogin && (
            <>
              <div className="role-selector">
                <label>Je suis :</label>
                <div className="role-options">
                  <button
                    type="button"
                    className={formData.role === 'etudiant' ? 'active' : ''}
                    onClick={() => setFormData(prev => ({ ...prev, role: 'etudiant' }))}
                  >
                    <span>🎓</span>
                    <span>Étudiant</span>
                  </button>
                  <button
                    type="button"
                    className={formData.role === 'tuteur' ? 'active' : ''}
                    onClick={() => setFormData(prev => ({ ...prev, role: 'tuteur' }))}
                  >
                    <span>👨‍🏫</span>
                    <span>Tuteur</span>
                  </button>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Prénom *</label>
                  <input
                    name="prenom"
                    value={formData.prenom}
                    onChange={handleChange}
                    placeholder="Jean"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Nom *</label>
                  <input
                    name="nom"
                    value={formData.nom}
                    onChange={handleChange}
                    placeholder="Dupont"
                    required
                  />
                </div>
              </div>
            </>
          )}

          <div className="form-group">
            <label>Email *</label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="votre@email.com"
              required
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Mot de passe *</label>
              <input
                type="password"
                name="mot_de_passe"
                value={formData.mot_de_passe}
                onChange={handleChange}
                placeholder="••••••••"
                required
                minLength={6}
              />
            </div>
            {!isLogin && (
              <div className="form-group">
                <label>Confirmer *</label>
                <input
                  type="password"
                  name="confirmPass"
                  value={formData.confirmPass}
                  onChange={handleChange}
                  placeholder="••••••••"
                  required
                />
              </div>
            )}
          </div>

          {!isLogin && formData.role === 'etudiant' && (
            <div className="etudiant-fields">
              <h4>📚 Informations étudiant</h4>
              <div className="form-group">
                <label>Niveau d'étude *</label>
                <select
                  name="niveau_etude"
                  value={formData.niveau_etude}
                  onChange={handleChange}
                >
                  {['Bac+1', 'Bac+2', 'Bac+3', 'Bac+4', 'Bac+5'].map(n => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Filière *</label>
                <input
                  name="filiere"
                  value={formData.filiere}
                  onChange={handleChange}
                  placeholder="Informatique, Médecine..."
                  required
                />
              </div>
              <div className="form-group">
                <label>Établissement</label>
                <input
                  name="etablissement"
                  value={formData.etablissement}
                  onChange={handleChange}
                  placeholder="Optionnel"
                />
              </div>
            </div>
          )}

          {!isLogin && formData.role === 'tuteur' && (
            <div className="tuteur-fields">
              <h4>👨‍🏫 Informations tuteur</h4>
              <div className="form-group">
                <label>Spécialité(s) *</label>
                <input
                  name="specialites"
                  value={formData.specialites}
                  onChange={handleChange}
                  placeholder="Maths, Physique, Java (séparées par des virgules)"
                  required
                />
              </div>
              <div className="form-group">
                <label>Biographie *</label>
                <textarea
                  name="biographie"
                  value={formData.biographie}
                  onChange={handleChange}
                  placeholder="Parlez de votre expérience et de votre pédagogie..."
                  rows={3}
                  required
                />
              </div>
              <div className="notice">
                ⏳ Votre compte sera examiné par un administrateur avant activation.
              </div>
            </div>
          )}

          <button
            type="submit"
            className="submit-btn"
            disabled={loading}
          >
            {loading ? 'Chargement...' : isLogin ? 'Se connecter →' : 'Créer mon compte →'}
          </button>
        </form>
      </div>
    </div>
  );
}
