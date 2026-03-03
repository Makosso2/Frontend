import { Link, useNavigate } from 'react-router-dom';
import Logo from '../components/layout/logo.png';
import { useState } from 'react';
import api from '../api/client';
import { showNotification } from '../components/common/NotificationToast';

function Login({ onLogin }) {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!username || !password) {
      showNotification('Veuillez remplir tous les champs', 'warning');
      return;
    }

    try {
      // Backend: POST /api/login
      const response = await api.post('/api/login', {
        Nom_U: username,
        MotDePasse: password,
      });

      const authUser = response.data; // { id, nom, role }

      // Recuperer le profil complet pour avoir Entreprise_U, Prenom_U, etc.
      const userDetailsRes = await api.get(`/api/utilisateur/${authUser.id}`);
      const userDetails = userDetailsRes.data || {};

      const userData = {
        ...authUser,
        ...userDetails,
      };

      if (userData.role) {
        userData.role = userData.role.trim();
        userData.role = userData.role.charAt(0).toUpperCase() + userData.role.slice(1).toLowerCase();
      } else if (userData.Roles) {
        userData.role = userData.Roles.trim();
      }

      onLogin(userData);
      localStorage.setItem('user', JSON.stringify(userData));

      switch ((userData.role || '').toLowerCase()) {
        case 'client':
          navigate('/orders');
          break;
        case 'agent':
        case 'administrateur':
        case 'responsable':
          navigate('/dashboard');
          break;
        default:
          navigate('/');
      }
    } catch (err) {
      showNotification(err.response?.data?.message || 'Erreur de connexion au serveur', 'danger');
    }
  };

  return (
    <>
      <style>
        {`
          .login-page {
            min-height: 100vh;
            background: linear-gradient(to bottom, #6aa9ff, #ffffff);
            display: flex;
            justify-content: center;
            align-items: center;
            font-family: "Segoe UI", Arial, sans-serif;
          }
          .login-card {
            background: white;
            width: 900px;
            border-radius: 20px;
            display: flex;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.15);
            overflow: hidden;
          }
          .login-left {
            flex: 1;
            display: flex;
            justify-content: center;
            align-items: center;
          }
          .login-left img {
            width: 260px;
          }
          .login-right {
            flex: 1;
            padding: 40px;
          }
          .login-right h2 {
            margin-bottom: 25px;
          }
          .login-right label {
            display: block;
            margin-top: 15px;
            font-size: 14px;
          }
          .login-right input {
            width: 100%;
            padding: 10px;
            margin-top: 6px;
            border-radius: 8px;
            border: 1px solid #ddd;
          }
          .password-box {
            position: relative;
          }
          .forgot {
            display: block;
            text-align: right;
            margin: 10px 0;
            font-size: 12px;
            color: #4a7dff;
          }
          .login-right button {
            width: 100%;
            padding: 12px;
            background: #6aa9ff;
            border: none;
            border-radius: 8px;
            color: white;
            font-size: 16px;
            margin-top: 10px;
            cursor: pointer;
          }
          .login-right button:hover {
            background: #4a7dff;
          }
          .signup {
            margin-top: 20px;
            text-align: center;
            font-size: 13px;
          }
          .signup a {
            color: #4a7dff;
          }
          .back-home {
            margin-top: 10px;
            text-align: center;
            font-size: 13px;
          }
          .back-home a {
            color: #4a7dff;
            text-decoration: none;
          }
          .back-home a:hover {
            text-decoration: underline;
          }
        `}
      </style>

      <div className="login-page">
        <div className="login-card">
          <div className="login-left">
            <img src={Logo} alt="MRU Service" />
          </div>

          <div className="login-right">
            <h2>Se connecter</h2>

            <form onSubmit={handleSubmit}>
              <label>Identifiant</label>
              <input
                type="text"
                placeholder="Entrer votre identifiant"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />

              <label>Mot de passe</label>
              <input
                type="password"
                placeholder="Entrer votre mot de passe"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button type="submit">Se connecter</button>
            </form>
            <p className="back-home">
              <Link to="/">Retour a l'accueil</Link>
            </p>
          </div>
        </div>
      </div>
    </>
  );
}

export default Login;
