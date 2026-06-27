import React, { useState } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  ScatterChart, Scatter, ZAxis
} from 'recharts';
import { BarChart3, TrendingDown, Thermometer, Code2, ClipboardCheck, Zap } from 'lucide-react';

export default function AnalyticsComponent({ driverData, gridData }) {
  const [activeTab, setActiveTab] = useState('drivers'); // 'drivers', 'correlations', 'energy_flux', 'gee'
  const [copied, setCopied] = useState(false);

  if (!driverData || gridData.length === 0) {
    return (
      <div style={{ height: '400px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)' }}>
        Loading model analytics data...
      </div>
    );
  }

  // 1. Prepare Feature Importances data
  const featureLabels = {
    ndvi: 'Vegetation (NDVI)',
    ndbi: 'Built-up Index (NDBI)',
    albedo: 'Reflectivity (Albedo)',
    svf: 'Sky View Factor (SVF)',
    pop_density: 'Population Density',
    air_temp: 'Air Temperature',
    humidity: 'Air Humidity',
    wind_speed: 'Wind Speed',
    physical_lst: 'Energy Balance LST'
  };

  const importanceData = driverData.importances.map(item => ({
    name: featureLabels[item.feature] || item.feature,
    'LST Driver Strength': parseFloat((item.lst_importance * 100).toFixed(1)),
    'Heat Index Driver Strength': parseFloat((item.hi_importance * 100).toFixed(1))
  })).sort((a, b) => b['LST Driver Strength'] - a['LST Driver Strength']);

  // 2. Prepare Correlation Data (LST vs NDVI)
  // Sample 80 cells to keep the scatter plot readable
  const sampleSize = Math.min(gridData.length, 120);
  const sampleCells = [...gridData]
    .sort(() => 0.5 - Math.random())
    .slice(0, sampleSize)
    .map(cell => ({
      ndvi: parseFloat(cell.ndvi.toFixed(3)),
      lst: parseFloat(cell.lst.toFixed(1)),
      land_cover: cell.land_cover,
      pop: cell.pop_density
    }));

  // 3. Prepare Energy Fluxes comparison
  // Get averages of fluxes for Urban vs Park
  const urbanCells = gridData.filter(c => c.land_cover === 'Urban');
  const parkCells = gridData.filter(c => c.land_cover === 'Park');
  
  const getAverage = (arr, key) => arr.length > 0 ? arr.reduce((acc, curr) => acc + curr[key], 0) / arr.length : 0;

  const fluxComparison = [
    {
      name: 'Net Radiation (Rn)',
      'Urban Concrete': parseFloat(getAverage(urbanCells, 'Rn').toFixed(1)),
      'Green Park': parseFloat(getAverage(parkCells, 'Rn').toFixed(1)),
    },
    {
      name: 'Sensible Heat (H) - Warms Air',
      'Urban Concrete': parseFloat(getAverage(urbanCells, 'H').toFixed(1)),
      'Green Park': parseFloat(getAverage(parkCells, 'H').toFixed(1)),
    },
    {
      name: 'Latent Heat (LE) - Cools Air',
      'Urban Concrete': parseFloat(getAverage(urbanCells, 'LE').toFixed(1)),
      'Green Park': parseFloat(getAverage(parkCells, 'LE').toFixed(1)),
    },
    {
      name: 'Ground Flux (G)',
      'Urban Concrete': parseFloat(getAverage(urbanCells, 'G').toFixed(1)),
      'Green Park': parseFloat(getAverage(parkCells, 'G').toFixed(1)),
    }
  ];

  const handleCopyGEE = () => {
    navigator.clipboard.writeText(driverData.gee_script);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div style={{ display: 'grid', gridTemplateRows: 'auto 1fr', gap: '20px', height: 'calc(100vh - 120px)' }}>
      
      {/* Navigation tabs */}
      <div className="glass-panel" style={{ padding: '8px 16px', display: 'flex', gap: '10px' }}>
        <button 
          onClick={() => setActiveTab('drivers')} 
          className={`btn ${activeTab === 'drivers' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ fontSize: '13px', padding: '8px 16px' }}
        >
          <BarChart3 size={16} />
          AIML Feature Importances
        </button>
        <button 
          onClick={() => setActiveTab('correlations')} 
          className={`btn ${activeTab === 'correlations' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ fontSize: '13px', padding: '8px 16px' }}
        >
          <TrendingDown size={16} />
          LST vs NDVI Correlation
        </button>
        <button 
          onClick={() => setActiveTab('energy_flux')} 
          className={`btn ${activeTab === 'energy_flux' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ fontSize: '13px', padding: '8px 16px' }}
        >
          <Zap size={16} />
          Surface Energy Balance
        </button>
        <button 
          onClick={() => setActiveTab('gee')} 
          className={`btn ${activeTab === 'gee' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ fontSize: '13px', padding: '8px 16px' }}
        >
          <Code2 size={16} />
          GEE Script Exporter
        </button>
      </div>

      {/* Main Charts Viewport */}
      <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', minHeight: '300px', overflowY: 'auto' }}>
        
        {/* Tab 1: Feature Importances */}
        {activeTab === 'drivers' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', height: '100%' }}>
            <div>
              <h3 style={{ fontSize: '18px', color: 'var(--text-primary)' }}>Quantitative Driver Strength</h3>
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                Calculated from random forest regression. Shows how much impact each physical parameter has on predicted Land Surface Temperature (LST) and the overall Heat Index.
              </p>
            </div>
            
            <div style={{ flex: 1, minHeight: '320px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={importanceData}
                  margin={{ top: 20, right: 30, left: 10, bottom: 40 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis 
                    dataKey="name" 
                    stroke="var(--text-secondary)" 
                    tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                    angle={-25}
                    textAnchor="end"
                  />
                  <YAxis 
                    stroke="var(--text-secondary)" 
                    tick={{ fill: 'var(--text-secondary)', fontSize: 12 }}
                    unit="%"
                  />
                  <Tooltip
                    contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '8px' }}
                    labelStyle={{ color: 'var(--text-primary)', fontWeight: 'bold' }}
                  />
                  <Legend verticalAlign="top" height={36}/>
                  <Bar dataKey="LST Driver Strength" fill="var(--danger)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Heat Index Driver Strength" fill="var(--warning)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', padding: '12px', background: 'rgba(255,255,255,0.02)', borderRadius: '8px', fontSize: '12px' }}>
              <div>
                <strong>🔥 Top Heating Drivers:</strong> Concrete structures (NDBI) and sky obstruction (SVF) heavily increase solar retention. High densities increase thermal absorption, which accelerates the urban heat island effect.
              </div>
              <div>
                <strong>❄️ Cooling Mitigators:</strong> Vegetation indexes (NDVI) and material albedos (reflectivity) show powerful negative coefficients, indicating they are key mechanisms for temperature mitigation.
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: LST vs NDVI Correlation */}
        {activeTab === 'correlations' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', height: '100%' }}>
            <div>
              <h3 style={{ fontSize: '18px', color: 'var(--text-primary)' }}>Land Surface Temperature (LST) vs. Vegetation (NDVI)</h3>
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                Real-time scatter plot of urban cells showing the direct inverse relationship between green vegetation and surface temperatures.
              </p>
            </div>

            <div style={{ flex: 1, minHeight: '320px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart
                  margin={{ top: 20, right: 30, bottom: 20, left: 10 }}
                >
                  <CartesianGrid stroke="rgba(255,255,255,0.05)" />
                  <XAxis 
                    type="number" 
                    dataKey="ndvi" 
                    name="NDVI" 
                    stroke="var(--text-secondary)"
                    tick={{ fill: 'var(--text-secondary)' }}
                    domain={[-0.1, 0.8]}
                    label={{ value: 'NDVI (Vegetation Density)', position: 'bottom', fill: 'var(--text-secondary)', style: {fontSize: 13} }}
                  />
                  <YAxis 
                    type="number" 
                    dataKey="lst" 
                    name="LST" 
                    stroke="var(--text-secondary)"
                    tick={{ fill: 'var(--text-secondary)' }}
                    domain={[26, 46]}
                    label={{ value: 'LST (°C)', angle: -90, position: 'insideLeft', fill: 'var(--text-secondary)', style: {fontSize: 13} }}
                  />
                  <ZAxis type="category" dataKey="land_cover" name="Type" />
                  <Tooltip 
                    cursor={{ strokeDasharray: '3 3' }}
                    contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '8px', fontSize: '12px' }}
                  />
                  <Scatter name="Urban Cells" data={sampleCells.filter(c => c.land_cover === 'Urban')} fill="var(--danger)" shape="circle" />
                  <Scatter name="Residences" data={sampleCells.filter(c => c.land_cover === 'Residential')} fill="var(--warning)" shape="circle" />
                  <Scatter name="Parks" data={sampleCells.filter(c => c.land_cover === 'Park')} fill="var(--secondary)" shape="circle" />
                  <Scatter name="Water" data={sampleCells.filter(c => c.land_cover === 'Water')} fill="var(--primary)" shape="circle" />
                  <Legend verticalAlign="top" height={36} />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
            
            <div style={{ padding: '12px', background: 'rgba(16, 185, 129, 0.05)', border: '1px solid rgba(16, 185, 129, 0.2)', borderRadius: '8px', fontSize: '13px', color: 'var(--text-primary)' }}>
              📉 <strong>Physical Analysis:</strong> Notice the distinct slope. As NDVI climbs past 0.4, temperatures drop below 32°C. In contrast, concrete urban cells with NDVI under 0.1 regularly record temperatures in excess of 38°C. This proves that urban green canopy is the most reliable temperature regulator.
            </div>
          </div>
        )}

        {/* Tab 3: Energy Fluxes */}
        {activeTab === 'energy_flux' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', height: '100%' }}>
            <div>
              <h3 style={{ fontSize: '18px', color: 'var(--text-primary)' }}>Surface Energy Balance Dynamics</h3>
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                Physical thermodynamics model: comparison of heat distributions ($W/m^2$) between concrete and vegetated canopy under identical solar radiation.
              </p>
            </div>

            <div style={{ flex: 1, minHeight: '320px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={fluxComparison}
                  margin={{ top: 20, right: 30, left: 10, bottom: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="name" stroke="var(--text-secondary)" tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} />
                  <YAxis stroke="var(--text-secondary)" tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} unit=" W" />
                  <Tooltip
                    contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '8px' }}
                  />
                  <Legend verticalAlign="top" height={36} />
                  <Bar dataKey="Urban Concrete" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Green Park" fill="var(--secondary)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div style={{ padding: '12px', background: 'rgba(255, 255, 255, 0.02)', borderRadius: '8px', fontSize: '13px' }}>
              🌡️ <strong>Thermodynamics Principle:</strong> Urban concrete converts the bulk of its Net Radiation ($R_n$) into <strong>Sensible Heat ($H$)</strong>, which directly heats up the surface and air. Green Parks convert Net Radiation into <strong>Latent Heat ($LE$)</strong> via evapotranspiration, absorbing heat energy to vaporize water rather than raising surface temperatures.
            </div>
          </div>
        )}

        {/* Tab 4: GEE Export Script */}
        {activeTab === 'gee' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', height: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ fontSize: '18px', color: 'var(--text-primary)' }}>Google Earth Engine Data Fetcher</h3>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                  Run this Javascript API script in the GEE Code Editor to export real NDVI, NDBI, and Land Surface Temperature (LST) GeoTIFFs from Landsat 8 and Sentinel-2 satellites.
                </p>
              </div>
              <button 
                onClick={handleCopyGEE} 
                className={`btn ${copied ? 'btn-accent' : 'btn-secondary'}`}
                style={{ fontSize: '12px', padding: '6px 12px' }}
              >
                <ClipboardCheck size={14} />
                {copied ? 'Copied!' : 'Copy Script'}
              </button>
            </div>

            <div style={{ flex: 1, background: '#020617', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '14px', position: 'relative', overflowY: 'auto', maxHeight: '350px' }}>
              <pre style={{ margin: 0, color: '#38bdf8', fontSize: '11px', fontFamily: 'monospace', whiteSpace: 'pre-wrap', textAlign: 'left' }}>
                <code>{driverData.gee_script}</code>
              </pre>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
