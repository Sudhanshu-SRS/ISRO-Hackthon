import React from 'react';
import { Calendar, Trash2, MapPin, RefreshCw, Award, HeartHandshake } from 'lucide-react';

export default function HistoryComponent({ 
  scenarios, 
  onDeleteScenario, 
  onLoadScenario, 
  isLoggedIn 
}) {
  
  if (!isLoggedIn) {
    return (
      <div className="glass-panel" style={{ padding: '40px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '16px', height: '400px', textAlign: 'center' }}>
        <MapPin size={48} style={{ color: 'var(--text-muted)' }} />
        <div>
          <h3 style={{ fontSize: '18px', marginBottom: '8px' }}>User Authentication Required</h3>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)', maxWidth: '400px', margin: '0 auto' }}>
            Please log in or register via the authentication forms in the top-right header to view your saved scenario history and analytics database.
          </p>
        </div>
      </div>
    );
  }

  if (scenarios.length === 0) {
    return (
      <div className="glass-panel" style={{ padding: '40px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '16px', height: '400px', textAlign: 'center' }}>
        <HeartHandshake size={48} style={{ color: 'var(--primary)' }} />
        <div>
          <h3 style={{ fontSize: '18px', marginBottom: '8px' }}>No Saved Scenarios</h3>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)', maxWidth: '400px', margin: '0 auto' }}>
            Design your cooling strategy on the map, run the AI simulation, name it, and save it. It will appear here as a permanent historical log!
          </p>
        </div>
      </div>
    );
  }

  // Find the best scenario (highest average LST drop)
  const bestScenario = [...scenarios].sort((a, b) => a.summary.avg_lst_reduction - b.summary.avg_lst_reduction)[0]; // Since reduction is negative, smaller number is larger drop

  const formatDate = (dateString) => {
    const options = { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
    return new Date(dateString).toLocaleDateString(undefined, options);
  };

  const getInterventionLabel = (type) => {
    switch (type) {
      case 'greening': return '🌳 Tree Canopy';
      case 'cool_roof': return '🏠 Cool Roof';
      case 'green_roof': return '🌱 Green Roof';
      case 'water_body': return '💧 Water Body';
      default: return type;
    }
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: '20px', height: 'calc(100vh - 120px)', overflow: 'hidden' }}>
      
      {/* Scenario List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', overflowY: 'auto', paddingRight: '6px' }}>
        <h3 style={{ fontSize: '18px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          📂 Saved Mitigation Scenarios ({scenarios.length})
        </h3>
        
        {scenarios.map((scen) => (
          <div key={scen._id} className="glass-panel" style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h4 style={{ color: 'var(--primary)', fontSize: '16px', fontWeight: 'bold' }}>{scen.name}</h4>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  <Calendar size={12} />
                  {formatDate(scen.createdAt)}
                </div>
              </div>
              
              <div style={{ display: 'flex', gap: '8px' }}>
                <button 
                  onClick={() => onLoadScenario(scen)}
                  className="btn btn-secondary"
                  style={{ padding: '6px 12px', fontSize: '12px' }}
                  title="Reload this configuration onto the active map"
                >
                  <RefreshCw size={12} />
                  Restore
                </button>
                <button 
                  onClick={() => onDeleteScenario(scen._id)}
                  className="btn btn-danger"
                  style={{ padding: '6px', borderRadius: '6px' }}
                  title="Delete scenario"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>

            {scen.description && (
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                &ldquo;{scen.description}&rdquo;
              </p>
            )}

            {/* Metrics cards grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px', marginTop: '4px' }}>
              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '8px', borderRadius: '6px', textAlign: 'center' }}>
                <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>Average Cooling</div>
                <div style={{ fontSize: '14px', fontWeight: 'bold', color: 'var(--secondary)' }}>
                  {scen.summary.avg_lst_reduction.toFixed(2)}°C
                </div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '8px', borderRadius: '6px', textAlign: 'center' }}>
                <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>Max Cooling Point</div>
                <div style={{ fontSize: '14px', fontWeight: 'bold', color: 'var(--secondary)' }}>
                  {scen.summary.max_lst_reduction.toFixed(1)}°C
                </div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '8px', borderRadius: '6px', textAlign: 'center' }}>
                <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>HI Mitigation</div>
                <div style={{ fontSize: '14px', fontWeight: 'bold', color: 'var(--warning)' }}>
                  {scen.summary.avg_heat_index_reduction.toFixed(2)}°C
                </div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '8px', borderRadius: '6px', textAlign: 'center' }}>
                <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>Cells Altered</div>
                <div style={{ fontSize: '14px', fontWeight: 'bold', color: 'var(--primary)' }}>
                  {scen.summary.total_cells_modified} cells
                </div>
              </div>
            </div>

            {/* Modifications list snapshot */}
            <div style={{ fontSize: '11px', display: 'flex', flexWrap: 'wrap', gap: '6px', borderTop: '1px dashed var(--border-color)', paddingTop: '8px' }}>
              <span style={{ color: 'var(--text-muted)' }}>Applied Brushes:</span>
              {scen.modifications.slice(0, 8).map((mod, i) => (
                <span key={i} style={{ background: 'rgba(255,255,255,0.05)', padding: '2px 6px', borderRadius: '4px' }}>
                  {getInterventionLabel(mod.type)} (cell {mod.cell_id.replace('cell_','')})
                </span>
              ))}
              {scen.modifications.length > 8 && (
                <span style={{ color: 'var(--text-muted)' }}>+ {scen.modifications.length - 8} more</span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Analytics Sidebar */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        
        {/* Award/Best Strategy Card */}
        {bestScenario && (
          <div className="glass-panel" style={{ padding: '20px', backgroundImage: 'radial-gradient(at 0% 0%, rgba(16, 185, 129, 0.15) 0px, transparent 60%)' }}>
            <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--secondary)', marginBottom: '12px' }}>
              <Award size={18} />
              Most Efficient Strategy
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ fontSize: '15px', fontWeight: 'bold' }}>{bestScenario.name}</div>
              <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                This strategy achieved the highest overall temperature reduction for the city.
              </p>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border-color)', paddingTop: '10px', marginTop: '4px', fontSize: '13px' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Avg Temp drop:</span>
                <span style={{ fontWeight: 'bold', color: 'var(--secondary)' }}>{bestScenario.summary.avg_lst_reduction.toFixed(3)}°C</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Area Modified:</span>
                <span>{(bestScenario.summary.total_cells_modified * 0.11).toFixed(2)} km²</span>
              </div>
            </div>
          </div>
        )}

        {/* Informational Guidance */}
        <div className="glass-panel" style={{ padding: '20px', flex: 1, display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <h4 style={{ color: 'var(--primary)' }}>Planning Insights</h4>
          <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: '1.5' }}>
            Comparing different simulation history results provides critical insights for urban planners:
          </p>
          <ul style={{ fontSize: '12px', color: 'var(--text-secondary)', paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <li><strong>Cool Roofs</strong> yield immediate, localized relief in high-density commercial centers (CBD) where land for parks is unavailable.</li>
            <li><strong>Green Canopy corridors</strong> provide the highest continuous environmental cooling due to evapotranspiration dynamics.</li>
            <li><strong>Water Bodies</strong> are highly effective but must be spatially placed where wind vectors can push the cooled marine air inland.</li>
          </ul>
        </div>

      </div>

    </div>
  );
}
