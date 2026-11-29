import { useState } from 'react';
import api from '../api/axiosClient';

export default function ReportesPanel() {
  const [torneo, setTorneo] = useState('Roland Garros');
  const [anio, setAnio] = useState('1979');
  const [jugadorId, setJugadorId] = useState('1');

  const [partidosRep, setPartidosRep] = useState([]);
  const [arbitrosRep, setArbitrosRep] = useState([]);
  const [gananciasRep, setGananciasRep] = useState(null);
  const [entrenadoresRep, setEntrenadoresRep] = useState([]);

  const consultarTorneoAnio = async () => {
    const [resP, resA] = await Promise.all([
      api.get('/reportes/partidos', { params: { torneo, anio } }),
      api.get('/reportes/arbitros', { params: { torneo, anio } })
    ]);
    setPartidosRep(resP.data.partidos || []);
    setArbitrosRep(resA.data.arbitros || []);
  };

  const consultarJugador = async () => {
    const [resG, resE] = await Promise.all([
      api.get(`/reportes/jugadores/${jugadorId}/ganancias`, { params: { torneo } }),
      api.get(`/reportes/jugadores/${jugadorId}/entrenadores`, { params: { torneo } })
    ]);
    setGananciasRep(resG.data.resultado);
    setEntrenadoresRep(resE.data.entrenamientos || []);
  };

  return (
    <div className="grid-form">
      {/* Reportes 1 y 2 */}
      <div className="card">
        <h3 style={{ marginBottom: '0.75rem' }}>Reportes 1 y 2: Partidos y Árbitros por Torneo y Año</h3>
        <div className="grid-form three-cols">
          <div className="form-group">
            <label>Torneo</label>
            <select value={torneo} onChange={(e) => setTorneo(e.target.value)}>
              <option>Roland Garros</option>
              <option>Wimbledon</option>
              <option>US Open</option>
              <option>Australian Open</option>
            </select>
          </div>
          <div className="form-group">
            <label>Año</label>
            <input value={anio} onChange={(e) => setAnio(e.target.value)} />
          </div>
          <div className="form-group" style={{ justifyContent: 'flex-end' }}>
            <button className="btn btn-primary" onClick={consultarTorneoAnio}>Generar Reportes 1 y 2</button>
          </div>
        </div>

        {arbitrosRep.length > 0 && (
          <p style={{ marginTop: '1rem' }}>
            <strong>Árbitros participantes:</strong> {arbitrosRep.map(a => `${a.nombre} ${a.apellido}`).join(', ')}
          </p>
        )}

        {partidosRep.length > 0 && (
          <div className="table-responsive" style={{ marginTop: '0.85rem' }}>
            <table>
              <thead>
                <tr>
                  <th>Sede</th>
                  <th>Modalidad</th>
                  <th>Fase</th>
                  <th>Ganadores</th>
                  <th>Perdedores</th>
                  <th>Marcador</th>
                  <th>Árbitro</th>
                </tr>
              </thead>
              <tbody>
                {partidosRep.map((p) => (
                  <tr key={p.partido_id}>
                    <td>{p.sede}</td>
                    <td>{p.modalidad}</td>
                    <td>{p.fase}</td>
                    <td>{p.ganadores}</td>
                    <td>{p.perdedores}</td>
                    <td>{p.marcador}</td>
                    <td>{p.arbitro}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Reportes 3 y 4 */}
      <div className="card">
        <h3 style={{ marginBottom: '0.75rem' }}>Reportes 3 y 4: Premios Acumulados y Entrenadores de un Jugador</h3>
        <div className="grid-form three-cols">
          <div className="form-group">
            <label>ID del Jugador</label>
            <input value={jugadorId} onChange={(e) => setJugadorId(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Filtrar por Torneo (opcional)</label>
            <input placeholder="Ej. Wimbledon (vacío = todo Grand Slam)" value={torneo} onChange={(e) => setTorneo(e.target.value)} />
          </div>
          <div className="form-group" style={{ justifyContent: 'flex-end' }}>
            <button className="btn btn-accent" onClick={consultarJugador}>Generar Reportes 3 y 4</button>
          </div>
        </div>

        {gananciasRep && (
          <div style={{ marginTop: '1rem', padding: '0.85rem', background: '#f8fafc', borderRadius: '6px' }}>
            <strong>Jugador:</strong> {gananciasRep.jugador} —{' '}
            <strong>Total Premios:</strong> USD ${Number(gananciasRep.total_premios_usd).toLocaleString()}
          </div>
        )}

        {entrenadoresRep.length > 0 && (
          <div className="table-responsive" style={{ marginTop: '0.85rem' }}>
            <table>
              <thead>
                <tr>
                  <th>Entrenador</th>
                  <th>Torneo</th>
                  <th>Año</th>
                  <th>Desde</th>
                  <th>Hasta</th>
                </tr>
              </thead>
              <tbody>
                {entrenadoresRep.map((e, idx) => (
                  <tr key={idx}>
                    <td>{e.entrenador}</td>
                    <td>{e.torneo}</td>
                    <td>{e.anio}</td>
                    <td>{e.fecha_inicio?.slice(0, 10)}</td>
                    <td>{e.fecha_fin?.slice(0, 10)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
