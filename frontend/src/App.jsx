import React, { useState, useEffect } from 'react';
import { 
  Thermometer, Leaf, Eye, BarChart3, History, LogIn, LogOut, 
  UserPlus, User, ShieldAlert, Sparkles, Map, ChevronRight, Globe
} from 'lucide-react';
import MapComponent from './components/MapComponent';
import AnalyticsComponent from './components/AnalyticsComponent';
import HistoryComponent from './components/HistoryComponent';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export default function App() {
  // Navigation
  const [activeView, setActiveView] = useState('dashboard'); // 'dashboard', 'map', 'analytics', 'history'
  
  // Data State
  const [gridData, setGridData] = useState([]);
  const [driverData, setDriverData] = useState(null);
  const [simulationResult, setSimulationResult] = useState(null);
  const [scenarios, setScenarios] = useState([]);
  
  // Loading & Error States
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Authentication State
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [username, setUsername] = useState(localStorage.getItem('username') || '');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authType, setAuthType] = useState('login'); // 'login' or 'register'
  const [authUsername, setAuthUsername] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');

  // Fetch initial base grid and driver analytics
  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        setLoading(true);
        // Fetch grid data
        const gridRes = await fetch(`${API_BASE}/api/ml/grid`);
        if (!gridRes.ok) throw new Error("Failed to retrieve city grid data");
        const gridJson = await gridRes.json();
        setGridData(gridJson);

        // Fetch driver importances & GEE script
        const driverRes = await fetch(`${API_BASE}/api/ml/drivers`);
        if (!driverRes.ok) throw new Error("Failed to retrieve model drivers");
        const driverJson = await driverRes.json();
        setDriverData(driverJson);
        
        setError(null);
      } catch (err) {
        console.error("Initialization error:", err);
        setError("Unable to contact backend services. Please ensure both Node.js gateway and FastAPI microservices are running.");
      } finally {
        setLoading(false);
      }
    };

    fetchInitialData();
  }, []);

  // Fetch user scenarios when token changes
  useEffect(() => {
    if (token) {
      fetchScenarios();
    } else {
      setScenarios([]);
    }
  }, [token]);

  const fetchScenarios = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/scenarios`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const json = await res.json();
        setScenarios(json);
      }
    } catch (err) {
      console.error("Error fetching scenarios:", err);
    }
  };

  // Auth Operations
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    
    const endpoint = authType === 'login' ? 'login' : 'register';
    try {
      const res = await fetch(`${API_BASE}/api/auth/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: authUsername, password: authPassword })
      });
      const data = await res.json();
      
      if (!res.ok) {
        setAuthError(data.message || 'Authentication failed');
        return;
      }

      localStorage.setItem('token', data.token);
      localStorage.setItem('username', data.username);
      setToken(data.token);
      setUsername(data.username);
      setAuthModalOpen(false);
      setAuthUsername('');
      setAuthPassword('');
    } catch (err) {
      setAuthError('Connection connection error to gateway.');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    setToken('');
    setUsername('');
    setScenarios([]);
  };

  // Simulation Operations
  const handleSimulate = async (modifications) => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/api/ml/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ modifications })
      });
      if (!res.ok) throw new Error("Simulation endpoint failed");
      const data = await res.json();
      setSimulationResult(data);
    } catch (err) {
      alert("Error running simulation: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  // Scenario History Operations
  const handleSaveScenario = async (scenarioPayload) => {
    try {
      const res = await fetch(`${API_BASE}/api/scenarios`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(scenarioPayload)
      });
      
      if (res.ok) {
        fetchScenarios();
        return true;
      }
      return false;
    } catch (err) {
      console.error("Error saving scenario:", err);
      return false;
    }
  };

  const handleDeleteScenario = async (scenId) => {
    try {
      const res = await fetch(`${API_BASE}/api/scenarios/${scenId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        fetchScenarios();
      }
    } catch (err) {
      console.error("Error deleting scenario:", err);
    }
  };

  const handleLoadScenario = (scen) => {
    // Reconstruct simulation state from history record
    const updates = scen.modifications.map(m => {
      // Find cells and return update structures
      return {
        id: m.cell_id,
        // Mock simulated diff for simple display on map
        lst_new: scen.summary.city_avg_lst_old + scen.summary.avg_lst_reduction, 
        temp_diff: scen.summary.avg_lst_reduction
      };
    });

    setSimulationResult({
      summary: scen.summary,
      // Create minimal grid updates to highlight
      grid_updates: scen.modifications.map(m => {
        // find base cell LST
        const baseCell = gridData.find(c => c.id === m.cell_id);
        const cellDiff = m.type === 'greening' ? -2.2 : m.type === 'cool_roof' ? -1.8 : m.type === 'water_body' ? -3.5 : -1.2;
        return {
          id: m.cell_id,
          lst_new: baseCell ? baseCell.lst + cellDiff : 32.0,
          heat_index_new: baseCell ? baseCell.heat_index + cellDiff * 1.2 : 35.0,
          temp_diff: cellDiff,
          hi_diff: cellDiff * 1.2
        };
      })
    });
    setActiveView('map');
  };

  // Calculations for Dashboard Stats Cards
  const getDashboardStats = () => {
    if (gridData.length === 0) return { avgLst: 0, maxLst: 0, greenPct: 0, dangerCount: 0 };
    
    const lsts = gridData.map(c => c.lst);
    const avgLst = lsts.reduce((a, b) => a + b, 0) / lsts.length;
    const maxLst = Math.max(...lsts);
    
    // Count cells with high LST (> 37°C) representing extreme hotspots
    const dangerCount = gridData.filter(c => c.lst > 36.5).length;
    
    // Green cover percentage (cells with NDVI > 0.4)
    const greenCount = gridData.filter(c => c.ndvi > 0.4).length;
    const greenPct = (greenCount / gridData.length) * 100;

    return {
      avgLst: avgLst.toFixed(1),
      maxLst: maxLst.toFixed(1),
      greenPct: greenPct.toFixed(1),
      dangerCount
    };
  };

  const stats = getDashboardStats();

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      
      {/* Top Navigation Header */}
      <header className="glass-panel" style={{ margin: '16px', marginBottom: '8px', padding: '12px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderRadius: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }} onClick={() => setActiveView('dashboard')}>
          <div style={{ background: 'var(--primary-glow)', border: '1px solid var(--primary)', padding: '6px', borderRadius: '8px', display: 'flex', cursor: 'pointer' }}>
            <Globe style={{ color: 'var(--primary)' }} size={22} className="hotspot-pulse" />
          </div>
          <div>
            <h1 style={{ fontSize: '18px', fontWeight: '800', background: 'linear-gradient(90deg, #fff, #94a3b8)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', cursor: 'pointer' }}>
              UrbShield AI
            </h1>
            <div style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
              Urban Heat Mitigation Engine
            </div>
          </div>
        </div>

        {/* View Navigation Links */}
        <nav style={{ display: 'flex', gap: '6px' }}>
          <button 
            onClick={() => setActiveView('dashboard')} 
            className={`btn ${activeView === 'dashboard' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '8px 14px', fontSize: '13px' }}
          >
            Dashboard
          </button>
          <button 
            onClick={() => setActiveView('map')} 
            className={`btn ${activeView === 'map' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '8px 14px', fontSize: '13px' }}
          >
            <Map size={14} />
            Map Designer
          </button>
          <button 
            onClick={() => setActiveView('analytics')} 
            className={`btn ${activeView === 'analytics' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '8px 14px', fontSize: '13px' }}
          >
            <BarChart3 size={14} />
            AI Analytics
          </button>
          <button 
            onClick={() => setActiveView('history')} 
            className={`btn ${activeView === 'history' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '8px 14px', fontSize: '13px' }}
          >
            <History size={14} />
            Mitigation Logs
          </button>
        </nav>

        {/* Authentication Options */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {token ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', background: 'rgba(255,255,255,0.03)', padding: '6px 12px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                <User size={14} style={{ color: 'var(--primary)' }} />
                <span>{username}</span>
              </div>
              <button onClick={handleLogout} className="btn btn-danger" style={{ padding: '6px 12px', fontSize: '12px' }}>
                <LogOut size={13} />
                Logout
              </button>
            </div>
          ) : (
            <button onClick={() => { setAuthType('login'); setAuthModalOpen(true); }} className="btn btn-primary" style={{ padding: '6px 12px', fontSize: '12px' }}>
              <LogIn size={13} />
              Login Portal
            </button>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <main style={{ flex: 1, padding: '16px', paddingTop: '0px' }}>
        {error && (
          <div className="glass-panel" style={{ padding: '16px', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.25)', color: '#f87171', borderRadius: '8px', marginBottom: '16px', display: 'flex', gap: '10px', alignItems: 'center' }}>
            <ShieldAlert size={20} />
            <div>
              <strong>Service Alert: </strong> {error}
            </div>
          </div>
        )}

        {loading && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '400px', gap: '12px' }}>
            <div style={{ width: '40px', height: '40px', border: '3px solid rgba(255,255,255,0.05)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
            <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Processing simulation & neural models...</div>
            <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
          </div>
        )}

        {!loading && (
          <>
            {/* View 1: Dashboard Overview */}
            {activeView === 'dashboard' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                
                {/* Stats Cards grid */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '20px' }}>
                  
                  <div className="glass-panel" style={{ padding: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Avg City Temperature</div>
                      <div style={{ fontSize: '28px', fontWeight: '800', marginTop: '6px', color: 'var(--text-primary)' }}>{stats.avgLst}°C</div>
                    </div>
                    <div style={{ background: 'var(--primary-glow)', padding: '12px', borderRadius: '10px' }}>
                      <Thermometer size={24} style={{ color: 'var(--primary)' }} />
                    </div>
                  </div>

                  <div className="glass-panel" style={{ padding: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Peak Heat Hotspot</div>
                      <div style={{ fontSize: '28px', fontWeight: '800', marginTop: '6px', color: 'var(--danger)' }}>{stats.maxLst}°C</div>
                    </div>
                    <div style={{ background: 'rgba(239, 68, 68, 0.1)', padding: '12px', borderRadius: '10px' }}>
                      <Thermometer size={24} style={{ color: 'var(--danger)' }} />
                    </div>
                  </div>

                  <div className="glass-panel" style={{ padding: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Active Canopy Cover</div>
                      <div style={{ fontSize: '28px', fontWeight: '800', marginTop: '6px', color: 'var(--secondary)' }}>{stats.greenPct}%</div>
                    </div>
                    <div style={{ background: 'var(--secondary-glow)', padding: '12px', borderRadius: '10px' }}>
                      <Leaf size={24} style={{ color: 'var(--secondary)' }} />
                    </div>
                  </div>

                  <div className="glass-panel" style={{ padding: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Extreme Risk Sectors</div>
                      <div style={{ fontSize: '28px', fontWeight: '800', marginTop: '6px', color: stats.dangerCount > 0 ? 'var(--warning)' : 'var(--secondary)' }}>
                        {stats.dangerCount} <span style={{ fontSize: '13px', fontWeight: 'normal', color: 'var(--text-muted)' }}>/ 900</span>
                      </div>
                    </div>
                    <div style={{ background: 'rgba(245, 158, 11, 0.1)', padding: '12px', borderRadius: '10px' }}>
                      <ShieldAlert size={24} style={{ color: 'var(--warning)' }} />
                    </div>
                  </div>

                </div>

                {/* Main Dashboard Panel */}
                <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: '20px' }}>
                  
                  {/* Informational Intro */}
                  <div className="glass-panel" style={{ padding: '30px', display: 'flex', flexDirection: 'column', gap: '16px', backgroundImage: 'radial-gradient(at 0% 100%, rgba(6, 182, 212, 0.08) 0px, transparent 50%)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Sparkles size={20} style={{ color: 'var(--primary)' }} />
                      <h2 style={{ fontSize: '22px' }}>AI-Driven Urban Heat Stress Analysis</h2>
                    </div>
                    
                    <p style={{ fontSize: '14.5px', color: 'var(--text-secondary)', lineHeight: '1.6' }}>
                      Rapid urbanization replaces natural vegetative canopy with absorptive concrete and asphalt surfaces, producing <strong>Urban Heat Islands (UHI)</strong>. Temperatures in built-up districts regularly exceed surrounding countryside zones by up to 10°C, increasing energy demands, causing dangerous air quality anomalies, and inducing critical heat stress risks.
                    </p>

                    <p style={{ fontSize: '14.5px', color: 'var(--text-secondary)', lineHeight: '1.6' }}>
                      <strong>UrbShield AI</strong> bridges physical thermodynamics and machine learning to map heat risk. By combining physical energy balance equations (Sensible & Latent heat fluxes) with a Random Forest model trained on simulated Landsat/Sentinel metadata, this platform allows urban engineers to simulate cooling interventions in real-time.
                    </p>

                    <div style={{ display: 'flex', gap: '12px', marginTop: '10px' }}>
                      <button onClick={() => setActiveView('map')} className="btn btn-primary">
                        Design Cool Zones
                        <ChevronRight size={16} />
                      </button>
                      <button onClick={() => setActiveView('analytics')} className="btn btn-secondary">
                        Investigate Drivers
                      </button>
                    </div>
                  </div>

                  {/* Quick-Mitigation Reference */}
                  <div className="glass-panel" style={{ padding: '30px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    <h3 style={{ fontSize: '18px', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
                      Cooling Intervention Matrix
                    </h3>
                    
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '13px' }}>
                      <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                        <div style={{ fontSize: '18px' }}>🌳</div>
                        <div>
                          <strong>Tree Canopy:</strong> Increases NDVI by 0.35. High evapotranspiration offsets incoming solar energy by converting sensible heat into latent energy. Expected cooling: <span style={{ color: 'var(--secondary)' }}>-2.2°C to -3.8°C</span>.
                        </div>
                      </div>
                      
                      <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                        <div style={{ fontSize: '18px' }}>🏠</div>
                        <div>
                          <strong>Cool Roofs:</strong> Raises surface albedo to 0.55. Reflects incoming shortwave solar radiation, preventing structural concrete warming. Expected cooling: <span style={{ color: 'var(--primary)' }}>-1.5°C to -2.5°C</span>.
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                        <div style={{ fontSize: '18px' }}>🌱</div>
                        <div>
                          <strong>Green Roofs:</strong> Combines building insulation and vegetative cooling. Increases NDVI and slightly increases albedo. Expected cooling: <span style={{ color: 'var(--secondary)' }}>-1.2°C to -2.0°C</span>.
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                        <div style={{ fontSize: '18px' }}>💧</div>
                        <div>
                          <strong>Water Bodies:</strong> Extreme absorption of sensible heat, heavy latent cooling breeze. Expected localized cooling: <span style={{ color: 'var(--primary)' }}>-3.0°C to -4.5°C</span>.
                        </div>
                      </div>
                    </div>
                  </div>

                </div>

              </div>
            )}

            {/* View 2: Interactive GIS Map */}
            {activeView === 'map' && (
              <MapComponent 
                gridData={gridData}
                onSimulate={handleSimulate}
                onSaveScenario={handleSaveScenario}
                simulationResult={simulationResult}
                clearSimulation={() => setSimulationResult(null)}
                isLoggedIn={!!token}
              />
            )}

            {/* View 3: Recharts Driver Analytics */}
            {activeView === 'analytics' && (
              <AnalyticsComponent 
                driverData={driverData}
                gridData={gridData}
              />
            )}

            {/* View 4: Saved Scenarios History */}
            {activeView === 'history' && (
              <HistoryComponent 
                scenarios={scenarios}
                onDeleteScenario={handleDeleteScenario}
                onLoadScenario={handleLoadScenario}
                isLoggedIn={!!token}
              />
            )}
          </>
        )}
      </main>

      {/* Footer */}
      <footer style={{ padding: '16px', fontSize: '11px', color: 'var(--text-muted)', textAlign: 'center', borderTop: '1px solid var(--border-color)', marginTop: 'auto' }}>
        UrbShield AI Platform &copy; 2026. Backed by Physics-Informed Random Forest Regressors. Porting Landsat 8 and Sentinel-2 sensor matrices.
      </footer>

      {/* Authentication Modal Popover */}
      {authModalOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000, backdropFilter: 'blur(4px)' }}>
          <div className="glass-panel" style={{ width: '380px', padding: '24px', position: 'relative' }}>
            <h3 style={{ fontSize: '20px', marginBottom: '14px' }}>
              {authType === 'login' ? 'Access Portal Login' : 'Create Urban Planning Account'}
            </h3>
            
            <form onSubmit={handleAuthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="form-group">
                <label className="form-label">Username</label>
                <input 
                  type="text" 
                  value={authUsername}
                  onChange={(e) => setAuthUsername(e.target.value)}
                  className="form-input"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Password</label>
                <input 
                  type="password" 
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  className="form-input"
                  required
                />
              </div>

              {authError && (
                <div style={{ color: '#f87171', fontSize: '12px', margin: '4px 0' }}>
                  ❌ {authError}
                </div>
              )}

              <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '8px' }}>
                {authType === 'login' ? 'Log In' : 'Register Account'}
              </button>
            </form>

            <div style={{ marginTop: '16px', fontSize: '12.5px', color: 'var(--text-secondary)', textAlign: 'center' }}>
              {authType === 'login' ? (
                <>
                  New to UrbShield?{' '}
                  <button 
                    onClick={() => { setAuthType('register'); setAuthError(''); }} 
                    style={{ background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer', textDecoration: 'underline' }}
                  >
                    Register here
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button 
                    onClick={() => { setAuthType('login'); setAuthError(''); }} 
                    style={{ background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer', textDecoration: 'underline' }}
                  >
                    Log in
                  </button>
                </>
              )}
            </div>

            <button 
              onClick={() => { setAuthModalOpen(false); setAuthError(''); }} 
              className="btn btn-secondary" 
              style={{ width: '100%', marginTop: '10px' }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
