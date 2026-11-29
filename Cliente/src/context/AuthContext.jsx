import { createContext, useContext, useState } from 'react';
import api from '../api/axiosClient';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [usuario, setUsuario] = useState(() => {
    const saved = localStorage.getItem('gs_user');
    return saved ? JSON.parse(saved) : null;
  });

  const iniciarSesion = (token, userData) => {
    localStorage.setItem('gs_token', token);
    localStorage.setItem('gs_user', JSON.stringify(userData));
    setUsuario(userData);
  };

  const cerrarSesion = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Continuar limpieza local incluso si el token ya expiró
    } finally {
      localStorage.removeItem('gs_token');
      localStorage.removeItem('gs_user');
      setUsuario(null);
    }
  };

  return (
    <AuthContext.Provider value={{ usuario, iniciarSesion, cerrarSesion }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
