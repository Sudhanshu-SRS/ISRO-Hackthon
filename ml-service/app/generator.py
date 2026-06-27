import numpy as np
import pandas as pd
from app.physics import calculate_energy_balance, calculate_heat_index

def generate_urban_grid(size: int = 30, center_lat: float = 19.0760, center_lng: float = 72.8777) -> pd.DataFrame:
    """
    Generates a mock 2D spatial grid representing micro-districts in a city.
    Each grid cell contains:
      - lat, lng: Geographical coordinates
      - land_cover: 'Urban', 'Park', 'Water', 'BareSoil'
      - ndvi: Normalized Difference Vegetation Index
      - ndbi: Normalized Difference Built-Up Index
      - albedo: Surface reflectance
      - svf: Sky View Factor
      - pop_density: Population density (people/km^2)
      - air_temp: Air Temperature (deg C)
      - humidity: Relative Humidity (%)
      - wind_speed: Wind Speed (m/s)
      - physical_lst: Land Surface Temp calculated via physical equations
      - heat_index: NOAA Heat Index
    """
    np.random.seed(42)
    rows = []
    
    # 0.003 degrees is roughly 330 meters. A 30x30 grid represents approx 10km x 10km
    lat_step = 0.003
    lng_step = 0.003
    
    # Determine spatial centers
    cbd_x, cbd_y = size * 0.6, size * 0.6  # Central Business District center
    park1_x, park1_y = size * 0.3, size * 0.7
    park2_x, park2_y = size * 0.7, size * 0.2
    
    # Base meteorological constants
    base_air_temp = 32.5
    base_humidity = 68.0
    base_wind_speed = 2.2
    
    for x in range(size):
        for y in range(size):
            # Calculate coordinates centered around the city center
            lat = center_lat + (x - size / 2) * lat_step
            lng = center_lng + (y - size / 2) * lng_step
            
            # Determine distance to features
            dist_to_cbd = np.sqrt((x - cbd_x)**2 + (y - cbd_y)**2)
            dist_to_park1 = np.sqrt((x - park1_x)**2 + (y - park1_y)**2)
            dist_to_park2 = np.sqrt((x - park2_x)**2 + (y - park2_y)**2)
            
            # Coastal sea water check (e.g. left side representing coastline)
            is_water = y < (4 + 0.15 * x + np.sin(x/2.0) * 1.5)
            
            # Identify land cover types and initial features
            if is_water:
                land_cover = 'Water'
                ndvi = np.random.uniform(-0.15, -0.05)
                ndbi = np.random.uniform(-0.5, -0.3)
                albedo = np.random.uniform(0.05, 0.08)
                svf = 0.95
                pop_density = 0.0
                wind_speed = base_wind_speed + 1.5 # coastal breeze
                humidity = base_humidity + 5.0
            elif dist_to_park1 < 4.0 or dist_to_park2 < 3.0:
                land_cover = 'Park'
                ndvi = np.random.uniform(0.55, 0.80)
                ndbi = np.random.uniform(-0.25, -0.10)
                albedo = np.random.uniform(0.18, 0.23)
                svf = np.random.uniform(0.70, 0.90)
                pop_density = np.random.uniform(100, 800)
                wind_speed = base_wind_speed - 0.3 # canopy blocks wind slightly
                humidity = base_humidity + 2.0
            elif dist_to_cbd < 7.0:
                land_cover = 'Urban'
                # CBD is dense concrete, low vegetation, high built-up, low sky view factor (canyons)
                ndvi = np.random.uniform(0.02, 0.12)
                ndbi = np.random.uniform(0.50, 0.80)
                albedo = np.random.uniform(0.11, 0.16)
                svf = np.random.uniform(0.20, 0.45)
                pop_density = np.random.uniform(15000, 35000)
                wind_speed = base_wind_speed - 0.8 # building blocks
                humidity = base_humidity - 4.0
            else:
                # Suburb/residential/mixed use
                land_cover = 'Residential'
                ndvi = np.random.uniform(0.15, 0.35)
                ndbi = np.random.uniform(0.15, 0.45)
                albedo = np.random.uniform(0.13, 0.18)
                svf = np.random.uniform(0.50, 0.75)
                pop_density = np.random.uniform(5000, 15000)
                wind_speed = base_wind_speed
                humidity = base_humidity
            
            # Incorporate local microclimatic variance
            cell_air_temp = base_air_temp + (ndbi * 2.0) - (ndvi * 1.5) - (0.5 if land_cover == 'Water' else 0.0) + np.random.normal(0, 0.2)
            
            # Compute physical model
            eb = calculate_energy_balance(albedo, ndvi, wind_speed, cell_air_temp)
            physical_lst = eb["physical_lst"]
            
            # Heat index calculation
            # Use LST to represent the localized surface micro-temperature felt in that cell
            hi = calculate_heat_index(physical_lst, humidity)
            
            rows.append({
                "id": f"cell_{x}_{y}",
                "x": x,
                "y": y,
                "lat": float(lat),
                "lng": float(lng),
                "land_cover": land_cover,
                "ndvi": float(ndvi),
                "ndbi": float(ndbi),
                "albedo": float(albedo),
                "svf": float(svf),
                "pop_density": float(pop_density),
                "air_temp": float(cell_air_temp),
                "humidity": float(humidity),
                "wind_speed": float(wind_speed),
                "lst": float(physical_lst),
                "heat_index": float(hi),
                # Save fluxes for driver analysis
                "Rn": eb["Rn"],
                "H": eb["H"],
                "LE": eb["LE"],
                "ra": eb["ra"]
            })
            
    return pd.DataFrame(rows)

def get_gee_script() -> str:
    """
    Returns the real Earth Engine Javascript API script for exporting Landsat and Sentinel-2 data.
    """
    return """
// =========================================================================
// GOOGLE EARTH ENGINE (GEE) SCRIPT FOR LAND SURFACE TEMPERATURE (LST)
// & SPECTRAL INDICES (NDVI, NDBI) EXPORT
// =========================================================================

// 1. Define region of interest (ROI) - Mumbai center
var center = ee.Geometry.Point([72.8777, 19.0760]);
var roi = center.buffer(5000); // 10km buffer
Map.centerObject(roi, 13);

// 2. Sentinel-2 Surface Reflectance (Green Cover - NDVI, Built up - NDBI)
var s2 = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filterBounds(roi)
  .filterDate('2025-05-01', '2025-05-31') // Pre-monsoon dry season (peak heat)
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 10))
  .median()
  .clip(roi);

// Calculate NDVI: (B8 - B4) / (B8 + B4)
var ndvi = s2.normalizedDifference(['B8', 'B4']).rename('NDVI');

// Calculate NDBI: (B11 - B8) / (B11 + B8)
var ndbi = s2.normalizedDifference(['B11', 'B8']).rename('NDBI');

// Calculate Albedo (simplified formula)
var albedo = s2.select('B2').multiply(0.356)
  .add(s2.select('B4').multiply(0.130))
  .add(s2.select('B8').multiply(0.373))
  .add(s2.select('B11').multiply(0.085))
  .rename('Albedo');

// 3. Landsat 8 Land Surface Temperature (LST)
var landsat = ee.ImageCollection('LANDSAT/LC08/C02/T1_L2')
  .filterBounds(roi)
  .filterDate('2025-05-01', '2025-05-31')
  .filter(ee.Filter.lt('CLOUD_COVER', 10))
  .median()
  .clip(roi);

// Landsat thermal band B10 represents LST (kelvin to celsius)
var lst = landsat.select('ST_B10').multiply(0.00341802).subtract(273.15).rename('LST');

// 4. Combine and Export to Google Drive
var dataset = ndvi.addBands(ndbi).addBands(albedo).addBands(lst);

Export.image.toDrive({
  image: dataset,
  description: 'mumbai_urban_heat_features',
  scale: 30, // 30 meters resolution matching Landsat
  region: roi,
  fileFormat: 'GeoTIFF'
});

Map.addLayer(ndvi, {min: 0, max: 0.8, palette: ['blue', 'yellow', 'green']}, 'NDVI');
Map.addLayer(lst, {min: 25, max: 45, palette: ['blue', 'yellow', 'red']}, 'LST');
"""
