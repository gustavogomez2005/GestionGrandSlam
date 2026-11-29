// src/components/Navbar.jsx
import { useAuth } from '../context/AuthContext';

export default function Navbar({ seccion, setSeccion }) {
  const { usuario, cerrarSesion } = useAuth();

  return (
    <header className="navbar">
      <div className="navbar-brand">
        <span>🎾 Grand Slam Manager</span>
        <span className={`badge ${usuario?.rol === 'administrador' ? 'admin' : ''}`}>
          {usuario?.rol}
        </span>
      </div>

      <nav className="nav-links">
        <button className={`nav-btn ${seccion === 'partidos' ? 'active' : ''}`} onClick={() => setSeccion('partidos')}>
          Partidos
        </button>
        <button className={`nav-btn ${seccion === 'jugadores' ? 'active' : ''}`} onClick={() => setSeccion('jugadores')}>
          Jugadores
        </button>
        <button className={`nav-btn ${seccion === 'reportes' ? 'active' : ''}`} onClick={() => setSeccion('reportes')}>
          Reportes (1-4)
        </button>
        <button className="nav-btn logout" onClick={cerrarSesion}>
          Cerrar Sesión
        </button>
      </nav>
    </header>
  );
}
