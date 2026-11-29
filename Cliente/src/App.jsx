// src/App.jsx
import { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import AuthMultimodal from './components/AuthMultimodal';
import Navbar from './components/Navbar';
import JugadoresCrud from './components/JugadoresCrud';
import PartidosCrud from './components/PartidosCrud';
import ReportesPanel from './components/ReportesPanel';

function MainContent() {
  const { usuario } = useAuth();
  const [seccion, setSeccion] = useState('partidos');

  if (!usuario) {
    return <AuthMultimodal />;
  }

  return (
    <>
      <Navbar seccion={seccion} setSeccion={setSeccion} />
      <main className="app-container">
        {seccion === 'partidos' && <PartidosCrud />}
        {seccion === 'jugadores' && <JugadoresCrud />}
        {seccion === 'reportes' && <ReportesPanel />}
      </main>
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MainContent />
    </AuthProvider>
  );
}
