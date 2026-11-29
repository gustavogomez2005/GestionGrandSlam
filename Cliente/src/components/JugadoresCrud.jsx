import { useState, useEffect } from 'react';
import Swal from 'sweetalert2';
import api from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';

export default function JugadoresCrud() {
  const { usuario } = useAuth();
  const [jugadores, setJugadores] = useState([]);
  const [form, setForm] = useState({
    id: null, nombre: '', apellido: '', sexo: 'M', fecha_nacimiento: '', nacionalidadesTexto: ''
  });

  const cargarJugadores = async () => {
    const { data } = await api.get('/grand-slam/jugadores');
    setJugadores(data.jugadores || []);
  };

  useEffect(() => {
    cargarJugadores();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nacionalidades = form.nacionalidadesTexto
      .split(',')
      .map(s => s.trim())
      .filter(Boolean)
      .map(Number);

    const payload = {
      nombre: form.nombre,
      apellido: form.apellido,
      sexo: form.sexo,
      fecha_nacimiento: form.fecha_nacimiento || null,
      nacionalidades
    };

    try {
      if (form.id) {
        await api.put(`/grand-slam/jugadores/${form.id}`, payload);
        Swal.fire('Actualizado', 'Datos del jugador actualizados', 'success');
      } else {
        await api.post('/grand-slam/jugadores', payload);
        Swal.fire('Registrado', 'Jugador incorporado al Grand Slam', 'success');
      }
      setForm({ id: null, nombre: '', apellido: '', sexo: 'M', fecha_nacimiento: '', nacionalidadesTexto: '' });
      cargarJugadores();
    } catch (err) {
      Swal.fire('Error', err.response?.data?.errores?.[0]?.mensaje || err.response?.data?.mensaje || 'Error al guardar', 'error');
    }
  };

  const handleEliminar = async (id) => {
    const res = await Swal.fire({ title: '¿Eliminar jugador?', icon: 'warning', showCancelButton: true });
    if (!res.isConfirmed) return;
    try {
      await api.delete(`/grand-slam/jugadores/${id}`);
      cargarJugadores();
    } catch (err) {
      Swal.fire('Restricción', err.response?.data?.mensaje || 'No se pudo eliminar', 'error');
    }
  };

  return (
    <div>
      <div className="card">
        <h3 style={{ marginBottom: '0.85rem' }}>{form.id ? 'Editar Jugador' : 'Registrar Nuevo Jugador'}</h3>
        <form onSubmit={handleSubmit} className="grid-form three-cols">
          <div className="form-group">
            <label>Nombre</label>
            <input required value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
          </div>
          <div className="form-group">
            <label>Apellido</label>
            <input required value={form.apellido} onChange={(e) => setForm({ ...form, apellido: e.target.value })} />
          </div>
          <div className="form-group">
            <label>Sexo</label>
            <select value={form.sexo} onChange={(e) => setForm({ ...form, sexo: e.target.value })}>
              <option value="M">Masculino (M)</option>
              <option value="F">Femenino (F)</option>
            </select>
          </div>
          <div className="form-group">
            <label>Fecha de Nacimiento</label>
            <input type="date" value={form.fecha_nacimiento} onChange={(e) => setForm({ ...form, fecha_nacimiento: e.target.value })} />
          </div>
          <div className="form-group">
            <label>IDs de Países (ej. 1, 4 — vacío si es apátrida)</label>
            <input
              placeholder="Vacío = Apátrida"
              value={form.nacionalidadesTexto}
              onChange={(e) => setForm({ ...form, nacionalidadesTexto: e.target.value })}
            />
          </div>
          <div className="form-group" style={{ justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary">
              {form.id ? 'Guardar Cambios' : 'Registrar Jugador'}
            </button>
          </div>
        </form>
      </div>

      <div className="card table-responsive">
        <h3 style={{ marginBottom: '0.75rem' }}>Padrón de Jugadores</h3>
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Jugador</th>
              <th>Sexo</th>
              <th>Nacionalidades</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {jugadores.map((j) => (
              <tr key={j.id}>
                <td>{j.id}</td>
                <td><strong>{j.apellido}</strong>, {j.nombre}</td>
                <td>{j.sexo}</td>
                <td><span className="badge">{j.nacionalidades}</span></td>
                <td style={{ display: 'flex', gap: '0.4rem' }}>
                  <button
                    className="btn btn-outline"
                    style={{ padding: '0.35rem 0.65rem', fontSize: '0.82rem' }}
                    onClick={() => setForm({
                      id: j.id, nombre: j.nombre, apellido: j.apellido,
                      sexo: j.sexo, fecha_nacimiento: j.fecha_nacimiento?.slice(0, 10) || '',
                      nacionalidadesTexto: ''
                    })}
                  >
                    Editar
                  </button>
                  {usuario?.rol === 'administrador' && (
                    <button className="btn btn-danger" onClick={() => handleEliminar(j.id)}>
                      Eliminar
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
