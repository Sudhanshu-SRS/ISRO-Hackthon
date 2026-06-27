import React, { useEffect, useRef, useState } from 'react';
import { Shield, Sparkles, Trash2, CheckCircle2, Info, Eye, Layers } from 'lucide-react';

export default function MapComponent({ 
  gridData, 
  onSimulate, 
  onSaveScenario,
  simulationResult,
  clearSimulation,
  isLoggedIn
}) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const gridLayerGroupRef = useRef(null);
  
  const [activeLayer, setActiveLayer] = useState('lst'); // 'lst', 'heat_index', 'ndvi', 'albedo', 'delta'
  const [activeBrush, setActiveBrush] = useState(null); // 'greening', 'cool_roof', 'green_roof', 'water_body'
  const [modifications, setModifications] = useState({}); // cell_id -> brush_type
  
  const [selectedCell, setSelectedCell] = useState(null);
  const [scenarioName, setScenarioName] = useState('');
  const [scenarioDesc, setScenarioDesc] = useState('');
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Initialize Map
  useEffect(() => {
    if (!mapRef.current && mapContainerRef.current) {
      // Create map instance centered at Mumbai
      const map = L.map(mapContainerRef.current, {
        center: [19.0760, 72.8777],
        zoom: 13,
        zoomControl: false
      });

      // Add zoom control to top-right
      L.control.zoom({ position: 'topright' }).addTo(map);

      // Add a dark mode tile layer (CartoDB Dark Matter)
      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
        subdomains: 'abcd',
        maxZoom: 20
      }).addTo(map);

      // Layer group for our grid rectangles
      const gridGroup = L.layerGroup().addTo(map);
      gridLayerGroupRef.current = gridGroup;
      
      mapRef.current = map;
    }

    return () => {
      // Clean up map on dismount
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Recalculate colors when layers, modifications, or simulation updates
  useEffect(() => {
    if (!mapRef.current || !gridLayerGroupRef.current || gridData.length === 0) return;

    // Clear existing cells
    gridLayerGroupRef.current.clearLayers();

    // Bounds details
    const latStep = 0.003;
    const lngStep = 0.003;

    gridData.forEach((cell) => {
      // Check if this cell is modified in the current drawing list
      const pendingMod = modifications[cell.id];
      // Check if we have active simulation updates
      let simUpdate = null;
      if (simulationResult && simulationResult.grid_updates) {
        simUpdate = simulationResult.grid_updates.find(u => u.id === cell.id);
      }

      // Determine which values to show based on layer selection
      let valueToShow = cell[activeLayer];
      let cellColor = '#94a3b8';
      
      if (activeLayer === 'lst') {
        const temp = simUpdate ? simUpdate.lst_new : cell.lst;
        valueToShow = temp;
        // LST color scale (28 - 45 C)
        if (temp < 30) cellColor = '#06b6d4'; // Cool cyan
        else if (temp < 33) cellColor = '#10b981'; // Green
        else if (temp < 36) cellColor = '#eab308'; // Yellow
        else if (temp < 39) cellColor = '#f97316'; // Orange
        else cellColor = '#ef4444'; // Red hot
      } 
      else if (activeLayer === 'heat_index') {
        const hi = simUpdate ? simUpdate.heat_index_new : cell.heat_index;
        valueToShow = hi;
        // Heat Index scale
        if (hi < 31) cellColor = '#10b981'; // Safe green
        else if (hi < 36) cellColor = '#eab308'; // Extreme Caution yellow
        else if (hi < 41) cellColor = '#f97316'; // Danger orange
        else cellColor = '#ef4444'; // Extreme danger red
      }
      else if (activeLayer === 'ndvi') {
        let ndvi = cell.ndvi;
        if (pendingMod === 'greening') ndvi = Math.min(0.8, ndvi + 0.35);
        else if (pendingMod === 'green_roof') ndvi = Math.min(0.65, ndvi + 0.25);
        else if (pendingMod === 'water_body') ndvi = -0.10;
        valueToShow = ndvi;
        
        if (ndvi < 0) cellColor = '#3b82f6'; // Water
        else if (ndvi < 0.1) cellColor = '#475569'; // Concrete
        else if (ndvi < 0.3) cellColor = '#a7f3d0'; // Light grass
        else if (ndvi < 0.5) cellColor = '#34d399'; // Medium veg
        else cellColor = '#059669'; // Dense forest
      }
      else if (activeLayer === 'albedo') {
        let alb = cell.albedo;
        if (pendingMod === 'cool_roof') alb = 0.55;
        else if (pendingMod === 'green_roof') alb = Math.min(0.25, alb + 0.08);
        else if (pendingMod === 'greening') alb = Math.min(0.22, alb + 0.05);
        else if (pendingMod === 'water_body') alb = 0.06;
        valueToShow = alb;

        if (alb < 0.08) cellColor = '#0f172a'; // Deep water
        else if (alb < 0.15) cellColor = '#475569'; // Dark concrete
        else if (alb < 0.25) cellColor = '#94a3b8'; // Soil/light concrete
        else if (alb < 0.40) cellColor = '#cbd5e1'; // Semi-reflective
        else cellColor = '#22d3ee'; // Ultra cool-roof cyan
      }
      else if (activeLayer === 'delta') {
        const delta = simUpdate ? simUpdate.temp_diff : 0;
        valueToShow = delta;
        
        if (delta >= 0) cellColor = 'rgba(255, 255, 255, 0.03)';
        else if (delta > -1.0) cellColor = '#bbf7d0'; // slight cooling
        else if (delta > -2.5) cellColor = '#86efac'; // good cooling
        else cellColor = '#22c55e'; // maximum cooling
      }

      // Draw bounding box
      const halfLat = latStep / 2;
      const halfLng = lngStep / 2;
      const bounds = [
        [cell.lat - halfLat, cell.lng - halfLng],
        [cell.lat + halfLat, cell.lng + halfLng]
      ];

      // Outline configuration
      let borderStyle = {
        color: 'rgba(255,255,255,0.12)',
        weight: 0.5
      };

      if (pendingMod) {
        // Glowing outline for modifications in progress
        let modColor = '#6366f1'; // default
        if (pendingMod === 'greening') modColor = '#10b981';
        if (pendingMod === 'cool_roof') modColor = '#06b6d4';
        if (pendingMod === 'water_body') modColor = '#3b82f6';
        if (pendingMod === 'green_roof') modColor = '#8b5cf6';
        
        borderStyle = {
          color: modColor,
          weight: 2.0,
          dashArray: '4, 4'
        };
      }

      const rect = L.rectangle(bounds, {
        fillColor: cellColor,
        fillOpacity: activeLayer === 'delta' && valueToShow === 0 ? 0.05 : 0.70,
        ...borderStyle
      });

      // Interactive Events
      rect.on('click', () => {
        if (activeBrush) {
          // Apply brush modification
          setModifications(prev => {
            const next = { ...prev };
            if (activeBrush === 'clear') {
              delete next[cell.id];
            } else {
              next[cell.id] = activeBrush;
            }
            return next;
          });
        }
        setSelectedCell({
          ...cell,
          pendingMod: pendingMod,
          simUpdate: simUpdate
        });
      });

      // Hover styles
      rect.on('mouseover', function () {
        this.setStyle({
          fillOpacity: 0.9,
          weight: 1.5,
          color: '#ffffff'
        });
      });

      rect.on('mouseout', function () {
        this.setStyle({
          fillOpacity: activeLayer === 'delta' && valueToShow === 0 ? 0.05 : 0.70,
          ...borderStyle
        });
      });

      rect.addTo(gridLayerGroupRef.current);
    });

  }, [gridData, activeLayer, modifications, activeBrush, simulationResult]);

  const handleBrushSelect = (brushType) => {
    setActiveBrush(prev => prev === brushType ? null : brushType);
  };

  const executeSimulation = () => {
    const modArray = Object.keys(modifications).map(id => ({
      cell_id: id,
      type: modifications[id]
    }));
    
    if (modArray.length === 0) {
      alert("Please select an intervention brush and click on the map to modify cells first.");
      return;
    }
    
    onSimulate(modArray);
    // Switch view to Delta to instantly see temperature drop
    setActiveLayer('delta');
  };

  const resetMap = () => {
    setModifications({});
    setSelectedCell(null);
    clearSimulation();
    setActiveLayer('lst');
    setActiveBrush(null);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!scenarioName.trim()) return;

    const modArray = Object.keys(modifications).map(id => ({
      cell_id: id,
      type: modifications[id]
    }));

    const success = await onSaveScenario({
      name: scenarioName,
      description: scenarioDesc,
      modifications: modArray,
      summary: simulationResult.summary
    });

    if (success) {
      setSaveSuccess(true);
      setTimeout(() => {
        setSaveSuccess(false);
        setScenarioName('');
        setScenarioDesc('');
      }, 3000);
    }
  };

  // Helper labels
  const getLayerLabel = (key) => {
    switch (key) {
      case 'lst': return 'Land Surface Temp (LST)';
      case 'heat_index': return 'NOAA Heat Index';
      case 'ndvi': return 'NDVI (Vegetation)';
      case 'albedo': return 'Albedo (Reflectivity)';
      case 'delta': return 'Temperature Change (ΔT)';
      default: return '';
    }
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: '20px', height: 'calc(100vh - 120px)' }}>
      
      {/* Control Panel Sidebar */}
      <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', overflowY: 'auto', maxHeight: '100%' }}>
        <div className="glass-header">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Layers size={18} style={{ color: 'var(--primary)' }} />
            Map Controller
          </h3>
          <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Select layers and design cooling interventions
          </p>
        </div>

        <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '20px', flex: 1 }}>
          
          {/* Layer Selector */}
          <div>
            <h4 style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Visualization Layer
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {['lst', 'heat_index', 'ndvi', 'albedo', 'delta'].map((layer) => (
                <button
                  key={layer}
                  onClick={() => setActiveLayer(layer)}
                  className={`btn ${activeLayer === layer ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ justifyContent: 'flex-start', width: '100%', fontSize: '13px', padding: '8px 12px' }}
                  disabled={layer === 'delta' && !simulationResult}
                >
                  <Eye size={14} />
                  {getLayerLabel(layer)}
                </button>
              ))}
            </div>
          </div>

          {/* Intervention Brushes */}
          <div>
            <h4 style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Intervention Brush
            </h4>
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '10px' }}>
              Select a brush below, then click cells on the map to place cooling structures:
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
              <button
                onClick={() => handleBrushSelect('greening')}
                className="btn"
                style={{
                  fontSize: '12px',
                  padding: '8px',
                  backgroundColor: activeBrush === 'greening' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(255,255,255,0.02)',
                  borderColor: activeBrush === 'greening' ? 'var(--secondary)' : 'var(--border-color)',
                  color: activeBrush === 'greening' ? 'var(--secondary)' : 'var(--text-primary)'
                }}
              >
                🌳 Tree Canopy
              </button>
              <button
                onClick={() => handleBrushSelect('cool_roof')}
                className="btn"
                style={{
                  fontSize: '12px',
                  padding: '8px',
                  backgroundColor: activeBrush === 'cool_roof' ? 'rgba(6, 182, 212, 0.2)' : 'rgba(255,255,255,0.02)',
                  borderColor: activeBrush === 'cool_roof' ? 'var(--primary)' : 'var(--border-color)',
                  color: activeBrush === 'cool_roof' ? 'var(--primary)' : 'var(--text-primary)'
                }}
              >
                🏠 Cool Roof
              </button>
              <button
                onClick={() => handleBrushSelect('green_roof')}
                className="btn"
                style={{
                  fontSize: '12px',
                  padding: '8px',
                  backgroundColor: activeBrush === 'green_roof' ? 'rgba(139, 92, 246, 0.2)' : 'rgba(255,255,255,0.02)',
                  borderColor: activeBrush === 'green_roof' ? '#8b5cf6' : 'var(--border-color)',
                  color: activeBrush === 'green_roof' ? '#a78bfa' : 'var(--text-primary)'
                }}
              >
                🌱 Green Roof
              </button>
              <button
                onClick={() => handleBrushSelect('water_body')}
                className="btn"
                style={{
                  fontSize: '12px',
                  padding: '8px',
                  backgroundColor: activeBrush === 'water_body' ? 'rgba(59, 130, 246, 0.2)' : 'rgba(255,255,255,0.02)',
                  borderColor: activeBrush === 'water_body' ? '#3b82f6' : 'var(--border-color)',
                  color: activeBrush === 'water_body' ? '#60a5fa' : 'var(--text-primary)'
                }}
              >
                💧 Water Body
              </button>
            </div>
            
            {activeBrush && (
              <button
                onClick={() => handleBrushSelect('clear')}
                className="btn btn-secondary"
                style={{ width: '100%', marginTop: '6px', fontSize: '12px', padding: '6px' }}
              >
                <Trash2 size={12} />
                Eraser Tool
              </button>
            )}
          </div>

          {/* Simulation Commands */}
          <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {Object.keys(modifications).length > 0 && (
              <div style={{ padding: '8px 12px', backgroundColor: 'rgba(99, 102, 241, 0.08)', border: '1px solid rgba(99, 102, 241, 0.2)', borderRadius: '6px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                📍 <strong>{Object.keys(modifications).length}</strong> cells modified (pending)
              </div>
            )}
            
            <button
              onClick={executeSimulation}
              className="btn btn-accent"
              style={{ width: '100%' }}
              disabled={Object.keys(modifications).length === 0}
            >
              <Sparkles size={16} />
              Run AI Simulation
            </button>

            <button
              onClick={resetMap}
              className="btn btn-secondary"
              style={{ width: '100%' }}
            >
              Reset Configuration
            </button>
          </div>

        </div>
      </div>

      {/* Main Map Viewer & Selected Details Grid */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', height: '100%' }}>
        
        {/* Map Canvas wrapper */}
        <div style={{ flex: 1, position: 'relative', minHeight: '350px' }}>
          <div ref={mapContainerRef} style={{ height: '100%', width: '100%', borderRadius: '12px', border: '1px solid var(--border-color)' }} />
          
          {/* Float Map Legend */}
          <div className="glass-panel" style={{ position: 'absolute', bottom: '20px', left: '20px', zIndex: 1000, padding: '10px 14px', pointerEvents: 'none' }}>
            <h5 style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '6px', textTransform: 'uppercase' }}>
              Scale Color Legend
            </h5>
            
            {activeLayer === 'lst' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: '12px', height: '12px', background: '#ef4444', borderRadius: '2px' }} /> Extreme Heat (&gt; 39°C)</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: '12px', height: '12px', background: '#f97316', borderRadius: '2px' }} /> High Heat (36°C - 39°C)</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: '12px', height: '12px', background: '#eab308', borderRadius: '2px' }} /> Moderate Heat (33°C - 36°C)</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: '12px', height: '12px', background: '#10b981', borderRadius: '2px' }} /> Temperate (30°C - 33°C)</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: '12px', height: '12px', background: '#06b6d4', borderRadius: '2px' }} /> Cool Area (&lt; 30°C)</div>
              </div>
            )}

            {activeLayer === 'heat_index' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: '12px', height: '12px', background: '#ef4444', borderRadius: '2px' }} /> Extreme Danger (&gt; 41°C)</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: '12px', height: '12px', background: '#f97316', borderRadius: '2px' }} /> Heat Danger (36°C - 41°C)</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: '12px', height: '12px', background: '#eab308', borderRadius: '2px' }} /> Extreme Caution (31°C - 36°C)</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: '12px', height: '12px', background: '#10b981', borderRadius: '2px' }} /> Safe ( &lt; 31°C)</div>
              </div>
            )}

            {activeLayer === 'ndvi' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: '12px', height: '12px', background: '#059669', borderRadius: '2px' }} /> Dense Canopy (&gt; 0.5)</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: '12px', height: '12px', background: '#34d399', borderRadius: '2px' }} /> Medium Vegetation (0.3 - 0.5)</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: '12px', height: '12px', background: '#a7f3d0', borderRadius: '2px' }} /> Low Vegetation (0.1 - 0.3)</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: '12px', height: '12px', background: '#475569', borderRadius: '2px' }} /> Impervious Concrete (0.0 - 0.1)</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: '12px', height: '12px', background: '#3b82f6', borderRadius: '2px' }} /> Water Bodies (&lt; 0.0)</div>
              </div>
            )}

            {activeLayer === 'albedo' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: '12px', height: '12px', background: '#22d3ee', borderRadius: '2px' }} /> Highly Reflective (&gt; 0.40)</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: '12px', height: '12px', background: '#cbd5e1', borderRadius: '2px' }} /> Light Materials (0.25 - 0.40)</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: '12px', height: '12px', background: '#94a3b8', borderRadius: '2px' }} /> Standard Surface (0.15 - 0.25)</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: '12px', height: '12px', background: '#475569', borderRadius: '2px' }} /> Asphalt/Absorptive (&lt; 0.15)</div>
              </div>
            )}

            {activeLayer === 'delta' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: '12px', height: '12px', background: '#22c55e', borderRadius: '2px' }} /> High Cooling (&lt; -2.5°C)</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: '12px', height: '12px', background: '#86efac', borderRadius: '2px' }} /> Mod Cooling (-1.0°C to -2.5°C)</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: '12px', height: '12px', background: '#bbf7d0', borderRadius: '2px' }} /> Light Cooling (0.0°C to -1.0°C)</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: '12px', height: '12px', background: 'rgba(255, 255, 255, 0.05)', border: '1px solid rgba(255,255,255,0.1)' }} /> No Change (0.0°C)</div>
              </div>
            )}

          </div>
        </div>

        {/* Selected Cell Info & Save Scenario block */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
          
          {/* Selected Cell GIS details */}
          <div className="glass-panel" style={{ padding: '16px 20px' }}>
            <h4 style={{ display: 'flex', alignItems: 'center', gap: '6px', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px', marginBottom: '12px' }}>
              <Info size={16} style={{ color: 'var(--primary)' }} />
              Grid Cell Inspector
            </h4>
            
            {selectedCell ? (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '13px' }}>
                <div>
                  <div style={{ color: 'var(--text-muted)' }}>Cell Coordinates</div>
                  <div style={{ fontWeight: '500' }}>({selectedCell.x}, {selectedCell.y})</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Lat: {selectedCell.lat.toFixed(4)}, Lng: {selectedCell.lng.toFixed(4)}</div>
                </div>
                <div>
                  <div style={{ color: 'var(--text-muted)' }}>Land Cover</div>
                  <div style={{ fontWeight: '500' }}>
                    {selectedCell.land_cover}
                    {selectedCell.pendingMod && ` ➔ ${selectedCell.pendingMod}`}
                  </div>
                </div>
                <div>
                  <div style={{ color: 'var(--text-muted)' }}>Baseline LST</div>
                  <div style={{ fontWeight: '500', color: 'var(--danger)' }}>{selectedCell.lst.toFixed(1)}°C</div>
                </div>
                <div>
                  <div style={{ color: 'var(--text-muted)' }}>Simulated LST</div>
                  <div style={{ fontWeight: '500', color: selectedCell.simUpdate ? 'var(--secondary)' : 'var(--text-secondary)' }}>
                    {selectedCell.simUpdate ? `${selectedCell.simUpdate.lst_new.toFixed(1)}°C` : 'N/A'}
                  </div>
                </div>
                <div>
                  <div style={{ color: 'var(--text-muted)' }}>NDVI / Albedo</div>
                  <div style={{ fontWeight: '500' }}>{selectedCell.ndvi.toFixed(2)} / {selectedCell.albedo.toFixed(2)}</div>
                </div>
                <div>
                  <div style={{ color: 'var(--text-muted)' }}>Pop. Density</div>
                  <div style={{ fontWeight: '500' }}>{selectedCell.pop_density.toLocaleString()} /km²</div>
                </div>
              </div>
            ) : (
              <div style={{ height: '100px', display: 'flex', alignItems: 'center', justifyItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                Click a grid square to inspect microclimate features.
              </div>
            )}
          </div>

          {/* Scenario Saving */}
          <div className="glass-panel" style={{ padding: '16px 20px' }}>
            <h4 style={{ display: 'flex', alignItems: 'center', gap: '6px', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px', marginBottom: '12px' }}>
              <Shield size={16} style={{ color: 'var(--secondary)' }} />
              Save Mitigation Scenario
            </h4>

            {simulationResult ? (
              isLoggedIn ? (
                <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: '10px' }}>
                    <input 
                      type="text" 
                      placeholder="Scenario Name..." 
                      value={scenarioName}
                      onChange={(e) => setScenarioName(e.target.value)}
                      className="form-input"
                      required
                      style={{ fontSize: '12px', padding: '6px 10px' }}
                    />
                    <input 
                      type="text" 
                      placeholder="Description/notes..." 
                      value={scenarioDesc}
                      onChange={(e) => setScenarioDesc(e.target.value)}
                      className="form-input"
                      style={{ fontSize: '12px', padding: '6px 10px' }}
                    />
                  </div>
                  <button 
                    type="submit" 
                    className="btn btn-accent" 
                    style={{ fontSize: '12px', padding: '6px', width: '100%' }}
                  >
                    Save to Dashboard History
                  </button>
                  {saveSuccess && (
                    <div style={{ fontSize: '11px', color: 'var(--secondary)', display: 'flex', alignItems: 'center', gap: '4px', justifyContent: 'center' }}>
                      <CheckCircle2 size={12} /> Scenario saved successfully!
                    </div>
                  )}
                </form>
              ) : (
                <div style={{ color: 'var(--text-secondary)', fontSize: '12px', textAlign: 'center', padding: '15px' }}>
                  ⚠️ Login to save this scenario to your history database.
                </div>
              )
            ) : (
              <div style={{ color: 'var(--text-muted)', fontSize: '13px', textAlign: 'center', padding: '25px' }}>
                Run an AI simulation first to save your scenario.
              </div>
            )}
          </div>

        </div>

      </div>

    </div>
  );
}
