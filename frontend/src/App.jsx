import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/common/Layout';
import DashboardPage from './pages/DashboardPage';
import UsuariosPage from './pages/UsuariosPage';
import InsumosPage from './pages/InsumosPage';
import PrestamosPage from './pages/PrestamosPage';
import TipologiasPage from './pages/TipologiasPage';
import UbicacionesPage from './pages/UbicacionesPage';
import AreasPage from './pages/AreasPage';
import TotemPage from './pages/TotemPage';
import TotemConfigPage from './pages/TotemConfigPage';

function App() {
  return (
    <Routes>
      {/* Rutas del Tótem Táctil (fullscreen kiosko, sin sidebar del panel admin) */}
      <Route path="/totem" element={<TotemPage />} />
      <Route path="/totem/item/:code" element={<TotemPage />} />
      <Route path="/autoservicio" element={<TotemPage />} />
      <Route path="/autoservicio/item/:code" element={<TotemPage />} />

      {/* Rutas del Panel Administrativo */}
      <Route
        path="*"
        element={
          <Layout>
            <Routes>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/usuarios" element={<UsuariosPage />} />
              <Route path="/insumos" element={<InsumosPage />} />
              <Route path="/tipologias" element={<TipologiasPage />} />
              <Route path="/prestamos" element={<PrestamosPage />} />
              <Route path="/ubicaciones" element={<UbicacionesPage />} />
              <Route path="/areas" element={<AreasPage />} />
              <Route path="/totem-config" element={<TotemConfigPage />} />
            </Routes>
          </Layout>
        }
      />
    </Routes>
  );
}

export default App;
