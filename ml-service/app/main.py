from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict, Any
import numpy as np
import pandas as pd

from app.generator import generate_urban_grid, get_gee_script
from app.model import UrbanHeatModel
from app.physics import calculate_energy_balance, calculate_heat_index

app = FastAPI(title="Urban Heat Mitigation AI/ML Service")

# Enable CORS for frontend and backend API calls
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize and train model on startup
model = UrbanHeatModel()
try:
    print("Training ML model...")
    train_results = model.train()
    print("ML Model trained successfully!")
    print(f"LST Model R2: {train_results['lst_metrics']['r2']:.4f}")
    print(f"HI Model R2: {train_results['hi_metrics']['r2']:.4f}")
except Exception as e:
    print(f"Error training model on startup: {e}")

# Cache the base grid in memory
BASE_GRID_DF = generate_urban_grid(size=30)

class Modification(BaseModel):
    cell_id: str
    type: str # 'greening', 'cool_roof', 'water_body', 'green_roof'

class SimulationRequest(BaseModel):
    modifications: List[Modification]

@app.get("/health")
def health():
    return {
        "status": "healthy",
        "model_trained": model.is_trained,
        "grid_cells": len(BASE_GRID_DF)
    }

@app.get("/grid")
def get_grid():
    """Returns the baseline urban grid."""
    return BASE_GRID_DF.to_dict(orient="records")

@app.get("/drivers")
def get_drivers():
    """Returns feature importances and the GEE export script."""
    importances = model.get_feature_importances()
    gee_script = get_gee_script()
    return {
        "importances": importances,
        "gee_script": gee_script
    }

@app.post("/simulate")
def simulate(req: SimulationRequest):
    """
    Simulates cooling interventions.
    Applies changes to the base grid, predicts new temperatures,
    and returns comparison metrics.
    """
    if not model.is_trained:
        raise HTTPException(status_code=500, detail="ML model is not trained.")
        
    # Copy base grid to apply modifications
    sim_df = BASE_GRID_DF.copy()
    
    modified_ids = {mod.cell_id: mod.type for mod in req.modifications}
    
    # Store indices of modified cells for reporting
    affected_rows = []
    
    for idx, row in sim_df.iterrows():
        cell_id = row['id']
        if cell_id in modified_ids:
            mod_type = modified_ids[cell_id]
            affected_rows.append(idx)
            
            # Apply intervention rules to features
            if mod_type == 'greening':
                # Increase vegetation, reduce building density, increase albedo slightly
                sim_df.at[idx, 'ndvi'] = min(0.8, row['ndvi'] + 0.35)
                sim_df.at[idx, 'ndbi'] = max(-0.2, row['ndbi'] - 0.25)
                sim_df.at[idx, 'albedo'] = min(0.22, row['albedo'] + 0.05)
                sim_df.at[idx, 'land_cover'] = 'Park'
            elif mod_type == 'cool_roof':
                # Significantly boost roof albedo (high-reflectivity coatings)
                sim_df.at[idx, 'albedo'] = 0.55
                sim_df.at[idx, 'ndbi'] = max(-0.1, row['ndbi'] - 0.05)
            elif mod_type == 'green_roof':
                # Blend of urban and vegetation
                sim_df.at[idx, 'ndvi'] = min(0.65, row['ndvi'] + 0.25)
                sim_df.at[idx, 'ndbi'] = max(-0.1, row['ndbi'] - 0.15)
                sim_df.at[idx, 'albedo'] = min(0.25, row['albedo'] + 0.08)
            elif mod_type == 'water_body':
                # Replace with water body
                sim_df.at[idx, 'ndvi'] = -0.10
                sim_df.at[idx, 'ndbi'] = -0.35
                sim_df.at[idx, 'albedo'] = 0.06
                sim_df.at[idx, 'svf'] = 0.95
                sim_df.at[idx, 'land_cover'] = 'Water'
                sim_df.at[idx, 'pop_density'] = 0.0
                sim_df.at[idx, 'wind_speed'] = row['wind_speed'] + 1.0  # open water increases breeze

    # Run predictions on the whole grid to account for overall grid temperature changes
    predictions_lst = []
    predictions_hi = []
    energy_fluxes = []
    
    for idx, row in sim_df.iterrows():
        # Predict using model helper (which re-calculates the physics term on the fly)
        pred_dict = model.predict_cell(row.to_dict())
        predictions_lst.append(pred_dict["predicted_lst"])
        predictions_hi.append(pred_dict["predicted_hi"])
        energy_fluxes.append(pred_dict["energy_balance"])

    # Update grid values
    sim_df['lst_new'] = predictions_lst
    sim_df['heat_index_new'] = predictions_hi
    
    # Calculate difference
    sim_df['temp_diff'] = sim_df['lst_new'] - sim_df['lst']
    sim_df['hi_diff'] = sim_df['heat_index_new'] - sim_df['heat_index']
    
    # Generate response
    # We return the modified cells in detail, plus the aggregate statistics
    modified_cells_data = []
    for idx in affected_rows:
        row = sim_df.loc[idx]
        orig_row = BASE_GRID_DF.loc[idx]
        
        modified_cells_data.append({
            "id": row['id'],
            "x": int(row['x']),
            "y": int(row['y']),
            "lat": float(row['lat']),
            "lng": float(row['lng']),
            "land_cover_old": orig_row['land_cover'],
            "land_cover_new": row['land_cover'],
            "ndvi_old": float(orig_row['ndvi']),
            "ndvi_new": float(row['ndvi']),
            "albedo_old": float(orig_row['albedo']),
            "albedo_new": float(row['albedo']),
            "lst_old": float(orig_row['lst']),
            "lst_new": float(row['lst_new']),
            "lst_diff": float(row['temp_diff']),
            "hi_old": float(orig_row['heat_index']),
            "hi_new": float(row['heat_index_new']),
            "hi_diff": float(row['hi_diff']),
            "fluxes": energy_fluxes[idx]
        })
        
    # Aggregate calculations
    total_modified = len(affected_rows)
    if total_modified > 0:
        avg_lst_drop = float(np.mean([c["lst_diff"] for c in modified_cells_data]))
        max_lst_drop = float(np.min([c["lst_diff"] for c in modified_cells_data]))
        avg_hi_drop = float(np.mean([c["hi_diff"] for c in modified_cells_data]))
        max_hi_drop = float(np.min([c["hi_diff"] for c in modified_cells_data]))
    else:
        avg_lst_drop = 0.0
        max_lst_drop = 0.0
        avg_hi_drop = 0.0
        max_hi_drop = 0.0

    return {
        "modified_cells": modified_cells_data,
        "summary": {
            "total_cells_modified": total_modified,
            "avg_lst_reduction": avg_lst_drop,
            "max_lst_reduction": max_lst_drop,
            "avg_heat_index_reduction": avg_hi_drop,
            "max_heat_index_reduction": max_hi_drop,
            "city_avg_lst_old": float(BASE_GRID_DF['lst'].mean()),
            "city_avg_lst_new": float(sim_df['lst_new'].mean()),
            "city_avg_hi_old": float(BASE_GRID_DF['heat_index'].mean()),
            "city_avg_hi_new": float(sim_df['heat_index_new'].mean())
        },
        # We can also send the full compressed new grid values so the map can render them
        "grid_updates": sim_df[['id', 'lst_new', 'heat_index_new', 'temp_diff', 'hi_diff']].to_dict(orient="records")
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
