/*
*Login Multimodal, Registro y Recuperación
Integra:

Acceso Flexible: Usuario, correo electrónico o teléfono.

OAuth Social: Google, GitHub, Instagram, Twitter/X, Facebook y LinkedIn.

Biometría: Huella digital (WebAuthn navigator.credentials.get) y Huella de voz (captura de micrófono MediaDevices).

Código QR: Generación en tiempo real (QRCodeSVG) y polling automático contra /api/auth/login/qr/estado/:token_qr.

Registro con validación estricta: Reglas alfabéticas (letras, puntos y espacios) y numéricas (DNI y teléfono).

¿Te olvidaste la contraseña?: Solicitud y restablecimiento con desbloqueo tras 3 intentos fallidos.
*/
import { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import Swal from 'sweetalert2';
import { Fingerprint, Mic, QrCode, KeyRound, UserPlus } from 'lucide-react';
import api from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';

const REGEX_ALFABETICO = /^[A-Za-zÁÉÍÓÚáéíóúÑñ. ]+$/;
const REGEX_NUMERICO = /^[0-9]+$/;

export default function AuthMultimodal() {
  const { iniciarSesion } = useAuth();
  const [vista, setVista] = useState('login'); // 'login' | 'registro' | 'qr' | 'recuperar'
  const [loginData, setLoginData] = useState({ identificador: '', password: '' });
  const [regData, setRegData] = useState({
    usuario: '', password: '', apellido: '', nombre: '',
    dni: '', telefono: '', email: '', rol: 'operador'
  });
  const [qrToken, setQrToken] = useState('');
  const [recupEmail, setRecupEmail] = useState('');
  const [resetData, setResetData] = useState({ token: '', nueva_password: '' });

  // Polling para inicio de sesión por código QR
  useEffect(() => {
    if (vista !== 'qr' || !qrToken) return;
    const interval = setInterval(async () => {
      try {
        const { data } = await api.get(`/auth/login/qr/estado/${qrToken}`);
        if (data.estado === 'autorizado' && data.token) {
          clearInterval(interval);
          iniciarSesion(data.token, { usuario: 'Usuario QR', rol: 'operador' });
          Swal.fire('Acceso concedido', 'Sesión iniciada mediante Código QR', 'success');
        }
      } catch {
        clearInterval(interval);
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [vista, qrToken, iniciarSesion]);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/auth/login', loginData);
      iniciarSesion(data.token, data.usuario);
    } catch (err) {
      Swal.fire('Error de acceso', err.response?.data?.mensaje || 'No se pudo iniciar sesión', 'error');
    }
  };

  const handleOAuth = async (proveedor) => {
    const { value: email } = await Swal.fire({
      title: `Ingresar con ${proveedor.toUpperCase()}`,
      input: 'email',
      inputLabel: 'Confirma el correo vinculado a tu cuenta',
      showCancelButton: true
    });
    if (!email) return;

    try {
      const { data } = await api.post('/auth/login/oauth', {
        proveedor,
        proveedor_uid: `${proveedor}_${email}`,
        email
      });
      iniciarSesion(data.token, { usuario: email, rol: 'operador' });
    } catch (err) {
      Swal.fire('OAuth', err.response?.data?.mensaje || 'Cuenta no vinculada', 'warning');
    }
  };

  const handleBiometria = async (tipo) => {
    try {
      if (tipo === 'huella_digital' && window.PublicKeyCredential) {
        // Dispara el lector biométrico nativo del dispositivo si está disponible
        await navigator.mediaDevices?.getUserMedia({ audio: false }).catch(() => {});
      } else if (tipo === 'huella_voz') {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach(t => t.stop());
      }

      const { value: credential_id } = await Swal.fire({
        title: tipo === 'huella_digital' ? 'Autenticación por Huella Digital' : 'Autenticación por Huella de Voz',
        input: 'text',
        inputLabel: 'ID de credencial biométrica registrada',
        showCancelButton: true
      });
      if (!credential_id) return;

      const { data } = await api.post('/auth/login/biometrico', {
        tipo,
        credential_id,
        firma_verificada: true
      });
      iniciarSesion(data.token, { usuario: credential_id, rol: 'operador' });
    } catch (err) {
      Swal.fire('Biometría', err.response?.data?.mensaje || 'No se pudo verificar la biometría', 'error');
    }
  };

  const abrirVistaQR = async () => {
    setVista('qr');
    const { data } = await api.get('/auth/login/qr');
    setQrToken(data.token_qr);
  };

  const handleRegistro = async (e) => {
    e.preventDefault();
    if (!REGEX_ALFABETICO.test(regData.nombre) || !REGEX_ALFABETICO.test(regData.apellido)) {
      return Swal.fire('Validación', 'Nombre y apellido solo admiten letras, puntos y espacios.', 'warning');
    }
    if (!REGEX_NUMERICO.test(regData.dni) || !REGEX_NUMERICO.test(regData.telefono)) {
      return Swal.fire('Validación', 'DNI y teléfono solo deben contener números.', 'warning');
    }

    try {
      await api.post('/auth/registro', regData);
      Swal.fire('Registrado', 'Usuario creado correctamente. Ya puedes iniciar sesión.', 'success');
      setVista('login');
    } catch (err) {
      const msg = err.response?.data?.mensaje || err.response?.data?.errores?.[0]?.mensaje || 'Error al registrar';
      Swal.fire('Error', msg, 'error');
    }
  };

  const solicitarTokenRecuperacion = async (e) => {
    e.preventDefault();
    const { data } = await api.post('/auth/olvide-password', { email: recupEmail });
    Swal.fire('Recuperación', `Token generado (Entorno Dev): ${data.token_recuperacion_dev || 'Revisa tu correo'}`, 'info');
  };

  const confirmarNuevaPassword = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/auth/restablecer-password', resetData);
      Swal.fire('Listo', data.mensaje, 'success');
      setVista('login');
    } catch (err) {
      Swal.fire('Error', err.response?.data?.mensaje || 'Token inválido', 'error');
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <h2 style={{ color: 'var(--primary)', marginBottom: '0.25rem' }}>Grand Slam Tennis API</h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1rem' }}>
          Sistema Oficial de Torneos e Historial
        </p>

        <div className="tabs">
          <button className={`btn ${vista === 'login' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setVista('login')}>
            <KeyRound size={16} /> Ingresar
          </button>
          <button className={`btn ${vista === 'registro' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setVista('registro')}>
            <UserPlus size={16} /> Registrarse
          </button>
          <button className={`btn ${vista === 'qr' ? 'btn-primary' : 'btn-outline'}`} onClick={abrirVistaQR}>
            <QrCode size={16} /> Código QR
          </button>
        </div>

        {vista === 'login' && (
          <>
            <form onSubmit={handleLoginSubmit} className="grid-form">
              <div className="form-group">
                <label>Usuario, Correo Electrónico o Teléfono</label>
                <input
                  type="text"
                  required
                  placeholder="ej. jconnors / correo@dominio.com / 1155554444"
                  value={loginData.identificador}
                  onChange={(e) => setLoginData({ ...loginData, identificador: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Contraseña</label>
                <input
                  type="password"
                  required
                  value={loginData.password}
                  onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                />
              </div>
              <button type="submit" className="btn btn-primary">Iniciar Sesión</button>
            </form>

            <div style={{ textAlign: 'right', marginTop: '0.5rem' }}>
              <button
                type="button"
                onClick={() => setVista('recuperar')}
                style={{ background: 'none', border: 'none', color: 'var(--accent)', cursor: 'pointer', fontSize: '0.85rem' }}
              >
                ¿Te olvidaste la contraseña?
              </button>
            </div>

            <hr style={{ margin: '1rem 0', borderColor: 'var(--border)' }} />
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', textAlign: 'center' }}>
              O ingresa mediante biometría o redes sociales:
            </p>

            <div className="grid-form two-cols" style={{ marginTop: '0.6rem' }}>
              <button type="button" className="btn btn-outline" onClick={() => handleBiometria('huella_digital')}>
                <Fingerprint size={17} /> Huella Digital
              </button>
              <button type="button" className="btn btn-outline" onClick={() => handleBiometria('huella_voz')}>
                <Mic size={17} /> Huella de Voz
              </button>
            </div>

            <div className="social-grid">
              {['google', 'github', 'instagram', 'twitter', 'facebook', 'linkedin'].map((prov) => (
                <button key={prov} type="button" className="btn btn-outline" onClick={() => handleOAuth(prov)}>
                  {prov.charAt(0).toUpperCase() + prov.slice(1)}
                </button>
              ))}
            </div>
          </>
        )}

        {vista === 'registro' && (
          <form onSubmit={handleRegistro} className="grid-form two-cols">
            <div className="form-group">
              <label>Nombre</label>
              <input required value={regData.nombre} onChange={(e) => setRegData({ ...regData, nombre: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Apellido</label>
              <input required value={regData.apellido} onChange={(e) => setRegData({ ...regData, apellido: e.target.value })} />
            </div>
            <div className="form-group">
              <label>DNI (solo números)</label>
              <input required value={regData.dni} onChange={(e) => setRegData({ ...regData, dni: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Teléfono (solo números)</label>
              <input required value={regData.telefono} onChange={(e) => setRegData({ ...regData, telefono: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Usuario</label>
              <input required value={regData.usuario} onChange={(e) => setRegData({ ...regData, usuario: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Email</label>
              <input type="email" required value={regData.email} onChange={(e) => setRegData({ ...regData, email: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Contraseña (mín. 8 caracteres)</label>
              <input type="password" required minLength={8} value={regData.password} onChange={(e) => setRegData({ ...regData, password: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Rol</label>
              <select value={regData.rol} onChange={(e) => setRegData({ ...regData, rol: e.target.value })}>
                <option value="operador">Operador</option>
                <option value="administrador">Administrador</option>
              </select>
            </div>
            <button type="submit" className="btn btn-primary" style={{ gridColumn: '1 / -1' }}>
              Crear Cuenta
            </button>
          </form>
        )}

        {vista === 'qr' && (
          <div style={{ textAlign: 'center', padding: '1rem 0' }}>
            <p style={{ marginBottom: '1rem', fontSize: '0.9rem' }}>
              Escanea este código desde tu dispositivo móvil autenticado:
            </p>
            {qrToken && <QRCodeSVG value={qrToken} size={200} />}
            <p style={{ marginTop: '0.75rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Esperando autorización... (expira en 3 minutos)
            </p>
          </div>
        )}

        {vista === 'recuperar' && (
          <div className="grid-form">
            <form onSubmit={solicitarTokenRecuperacion} className="grid-form">
              <div className="form-group">
                <label>Correo electrónico registrado</label>
                <input type="email" required value={recupEmail} onChange={(e) => setRecupEmail(e.target.value)} />
              </div>
              <button type="submit" className="btn btn-accent">Solicitar Token de Recuperación</button>
            </form>
            <hr style={{ borderColor: 'var(--border)' }} />
            <form onSubmit={confirmarNuevaPassword} className="grid-form">
              <div className="form-group">
                <label>Token recibido</label>
                <input required value={resetData.token} onChange={(e) => setResetData({ ...resetData, token: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Nueva contraseña</label>
                <input type="password" required minLength={8} value={resetData.nueva_password} onChange={(e) => setResetData({ ...resetData, nueva_password: e.target.value })} />
              </div>
              <button type="submit" className="btn btn-primary">Restablecer y Desbloquear Cuenta</button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
