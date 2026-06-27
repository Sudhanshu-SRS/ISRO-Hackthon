import numpy as np

def calculate_energy_balance(albedo: float, ndvi: float, wind_speed: float, air_temp: float, incoming_solar: float = 800.0) -> dict:
    """
    Computes a simplified physical surface energy balance:
    Rn = H + LE + G
    where:
      Rn = Net Radiation
      H = Sensible Heat Flux
      LE = Latent Heat Flux (evapotranspiration)
      G = Ground Heat Flux
    
    Returns estimated physical LST and heat fluxes.
    """
    # 1. Net Radiation: Rn = (1 - albedo) * S_down - Longwave radiation loss
    # S_down (Incoming Solar) defaults to 800 W/m^2 (midday sun)
    # Longwave loss increases with temperature. Let's approximate it.
    longwave_loss = 100.0 + 5.0 * (air_temp - 20.0)  # simple linear approximation
    rn = max(50.0, (1.0 - albedo) * incoming_solar - longwave_loss)

    # 2. Latent Heat Flux (LE): driven by vegetation index (NDVI)
    # Water/heavy vegetation transpires heavily, absorbing energy as latent heat.
    # ndvi is bounded between -1.0 and 1.0. Typically, positive NDVI creates high transpiration.
    ndvi_clamped = max(0.0, min(0.8, ndvi))
    le_fraction = 0.1 + 0.65 * ndvi_clamped  # 10% to 62% of Rn converted to latent heat
    le = rn * le_fraction

    # 3. Ground Heat Flux (G): approximately 10% of Net Radiation in urban areas
    g = rn * 0.10

    # 4. Sensible Heat Flux (H): residual energy that warms the air/surface
    h = max(0.0, rn - le - g)

    # 5. Aerodynamic Resistance (ra): how easily heat escapes the surface
    # Higher wind speed decreases ra (more convection).
    # In dense urban settings (represented by lower SVF - Sky View Factor), heat gets trapped, increasing ra.
    wind_term = max(0.5, wind_speed)
    ra = 150.0 / (wind_term * (0.3 + 0.7 * ndvi_clamped))  # resistance in s/m

    # 6. Physical temperature difference (Ts - Ta):
    # H = rho * Cp * (Ts - Ta) / ra  => Ts = Ta + (H * ra) / (rho * Cp)
    rho = 1.2  # density of air, kg/m^3
    cp = 1005.0  # specific heat capacity, J/(kg K)
    
    delta_t = (h * ra) / (rho * cp)
    # Clamp extreme physics calculations to keep values physically realistic
    delta_t = max(0.0, min(25.0, delta_t))
    
    physical_lst = air_temp + delta_t

    return {
        "Rn": float(rn),
        "H": float(h),
        "LE": float(le),
        "G": float(g),
        "ra": float(ra),
        "physical_lst": float(physical_lst)
    }

def calculate_heat_index(temp_c: float, humidity_pct: float) -> float:
    """
    Calculates the NOAA Heat Index (in Celsius).
    Combines air temperature and relative humidity.
    """
    # Convert Celsius to Fahrenheit
    T = (temp_c * 9.0/5.0) + 32.0
    RH = humidity_pct

    # Simple formula for temperatures below 80 deg F
    if T < 80.0:
        hi_f = 0.5 * (T + 61.0 + ((T - 68.0) * 1.2) + (RH * 0.094))
    else:
        # Full regression equation
        hi_f = (
            -42.379
            + 2.04901523 * T
            + 10.14333127 * RH
            - 0.22475541 * T * RH
            - 6.83783e-3 * T * T
            - 5.481717e-2 * RH * RH
            + 1.22874e-3 * T * T * RH
            + 8.5282e-4 * T * RH * RH
            - 1.99e-6 * T * T * RH * RH
        )
        # Adjustments
        if RH < 13.0 and 80.0 <= T <= 112.0:
            adjustment = ((13.0 - RH) / 4.0) * np.sqrt((17.0 - abs(T - 95.0)) / 17.0)
            hi_f -= adjustment
        elif RH > 85.0 and 80.0 <= T <= 87.0:
            adjustment = ((RH - 85.0) / 10.0) * ((87.0 - T) / 5.0)
            hi_f += adjustment

    # Convert back to Celsius
    hi_c = (hi_f - 32.0) * 5.0/9.0
    return float(hi_c)
