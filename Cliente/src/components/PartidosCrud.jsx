import { useState, useEffect } from 'react';
import Swal from 'sweetalert2';
import api from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';

export default function PartidosCrud() {
  const { usuario } = useAuth();
  const [partidos, setPartidos] = useState([]);
  const [form, setForm] = useState({
    edicion_id: '1', modalidad_id: '1', fase_id: '3', arbitro_id: '1',
    ganadores_texto: '', perdedores_texto: '', marcador: '', fecha: ''
  });

  const cargarPartidos = async () => {
    const { data } = await api.get('/grand-slam/partidos');
    setPartidos(data.partidos || []);
  };

  useEffect(() => {
    cargarPartidos();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      edicion_id: Number(form.edicion_id),
      modalidad_id: Number(form.modalidad_id),
      fase_id: Number(form.fase_id),
      arbitro_id: Number(form.arbitro_id),
      ganadores_ids: form.ganadores_texto.split(',').map(s => Number(s.trim())).filter(Boolean),
      perdedores_ids: form.perdedores_texto.split(',').map(s => Number(s.trim())).filter(Boolean),
      marcador: form.marcador,
      fecha: form.fecha
    };

    try {
      await api.post('/grand-slam/partidos', payload);
      Swal.fire('Registrado', 'Encuentro guardado en el historial del Grand Slam', 'success');
      setForm({ ...form, ganadores_texto: '', perdedores_texto: '', marcador: '' });
      cargarPartidos();
    } catch (err) {
      Swal.fire('Validación de Partido', err.response?.data?.mensaje || 'Verifica los datos ingresados', 'error');
    }
  };

  const handleEliminar = async (id) => {
    await api.delete(`/grand-slam/partidos/${id}`);
    cargarPartidos();
  };

  return (
    <div>
      <div className="card">
        <h3 style={{ marginBottom: '0.85rem' }}>Registrar Encuentro (Individual o Dobles)</h3>
        <form onSubmit={handleSubmit} className="grid-form three-cols">
          <div className="form-group">
            <label>ID Edición Torneo</label>
            <input required value={form.edicion_id} onChange={(e) => setForm({ ...form, edicion_id: e.target.value })} />
          </div>
          <div className="form-group">
            <label>Modalidad</label>
            <select value={form.modalidad_id} onChange={(e) => setForm({ ...form, modalidad_id: e.target.value })}>
              <option value="1">1 - Individual masculino</option>
              <option value="2">2 - Individual femenino</option>
              <option value="3">3 - Dobles masculino</option>
              <option value="4">4 - Dobles femenino</option>
              <option value="5">5 - Dobles mixtos</option>
            </select>
          </div>
          <div className="form-group">
            <label>ID Fase (ej. Cuartos / Final)</label>
            <input required value={form.fase_id} onChange={(e) => setForm({ ...form, fase_id: e.target.value })} />
          </div>
          <div className="form-group">
            <label>ID Árbitro</label>
            <input required value={form.arbitro_id} onChange={(e) => setForm({ ...form, arbitro_id: e.target.value })} />
          </div>
          <div className="form-group">
            <label>ID(s) Ganadores (ej. 1 o 1, 2 en dobles)</label>
            <input required placeholder="1 o 1, 2" value={form.ganadores_texto} onChange={(e) => setForm({ ...form, ganadores_texto: e.target.value })} />
          </div>
          <div className="form-group">
            <label>ID(s) Perdedores (ej. 3 o 3, 4 en dobles)</label>
            <input required placeholder="3 o 3, 4" value={form.perdedores_texto} onChange={(e) => setForm({ ...form, perdedores_texto: e.target.value })} />
          </div>
          <div className="form-group">
            <label>Marcador</label>
            <input required placeholder="6-3 4-6 7-5 6-0" value={form.marcador} onChange={(e) => setForm({ ...form, marcador: e.target.value })} />
          </div>
          <div className="form-group">
            <label>Fecha</label>
            <input type="date" required value={form.fecha} onChange={(e) => setForm({ ...form, fecha: e.target.value })} />
          </div>
          <div className="form-group" style={{ justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary">Guardar Partido</button>
          </div>
        </form>
      </div>

      <div className="card table-responsive">
        <h3 style={{ marginBottom: '0.75rem' }}>Historial de Partidos</h3>
        <table>
          <thead>
            <tr>
              <th>Torneo / Año</th>
              <th>Modalidad</th>
              <th>Fase</th>
              <th>Ganadores</th>
              <th>Perdedores</th>
              <th>Marcador</th>
              <th>Árbitro</th>
              {usuario?.rol === 'administrador' && <th>Acción</th>}
            </tr>
          </thead>
          <tbody>
            {partidos.map((p) => (
              <tr key={p.id}>
                <td>{p.torneo} ({p.anio})</td>
                <td>{p.modalidad}</td>
                <td>{p.fase}</td>
                <td><strong>{p.ganadores}</strong></td>
                <td>{p.perdedores}</td>
                <td>{p.marcador}</td>
                <td>{p.arbitro}</td>
                {usuario?.rol === 'administrador' && (
                  <td>
                    <button className="btn btn-danger" onClick={() => handleEliminar(p.id)}>Eliminar</button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
