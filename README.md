# UrbShield AI: Urban Heat Mitigation & Cooling Strategy Optimizer

UrbShield AI is an advanced, physics-informed geospatial AI/ML system designed to map urban heat stress hotspots, analyze local climate drivers, and run real-time cooling simulations. The platform enables urban developers and climate planners to design heat mitigation initiatives (tree canopies, cool roofs, green roofs, and water bodies) and evaluate their cooling outcomes before deployment.

---

## 🏗️ System Architecture

UrbShield AI uses a modern, containerized, multi-tier microservice architecture:

```mermaid
graph TD
    A[React Client - Vite] -- "HTTP requests (Port 3000)" --> B[Express Gateway & Proxy - Port 5000]
    B -- "Mongoose Schema / JSON Fallback" --> C[(Database - MongoDB / File-DB)]
    B -- "Internal Gateway Requests" --> D[FastAPI ML Service - Port 8000]
    D -- "Physics-Informed Regressor" --> E[Random Forest Model]
    D -- "Local Grid Generator" --> F[30x30 Urban Spatial Grid]
```

1. **Frontend Dashboard (React + Vite)**: A premium midnight glassmorphic UI displaying Leaflet interactive maps, Recharts analytics, and simulation controls. Served on port `3000`.
2. **Backend API Gateway (Express.js)**: Handles user registration, JWT authentication, and saves scenario histories. Acts as an API proxy router forwarding geospatial calculations to the ML service. Served on port `5000`.
3. **Geospatial ML Service (FastAPI + Python)**: Computes thermodynamic energy balances, evaluates random forest regression models, parses driver importances, and handles cooling simulations. Served on port `8000`.
4. **Database (MongoDB / Local JSON DB)**: Stores users and scenario history. If MongoDB is not connected, the server automatically routes requests to a local JSON file db (`backend/data/db.json`) for seamless local development.

---

## 🔬 Core Science & ML Engine

### 1. Physics-Informed Energy Balance
Urban temperatures are governed by the surface energy balance conservation law:
$$R_n = H + LE + G$$
where:
- $R_n$ is Net Solar Radiation, computed as $(1 - \text{Albedo}) \times S^\downarrow - L^\uparrow$ (reflectivity-dependent absorption).
- $LE$ is Latent Heat Flux, representing cooling through vegetative transpiration (driven by NDVI).
- $H$ is Sensible Heat Flux, representing convective heating warming the local air.
- $G$ is Ground Heat Flux, representing heat absorbed by urban concrete.

UrbShield AI calculates these thermodynamic variables and estimates a physics-based Land Surface Temperature (LST) using aerodynamic resistance and wind speeds:
$$T_{\text{LST}} = T_{\text{air}} + \frac{H \cdot r_a}{\rho \cdot C_p}$$

### 2. Hybrid Physics-ML Regression
A **Random Forest Regressor** is trained on the spatial city grid. By feeding the physics-based LST and fluxes into the ML model along with empirical features (NDVI, NDBI, SVF, population density), the system achieves highly accurate predictions of microclimate variations.

### 3. NOAA Heat Index
Perceived temperature stress is calculated using the standard NOAA Heat Index, combining temperature and relative humidity:
$$\text{HI} = f(T_{\text{LST}}, \text{Humidity})$$

---

## 🚀 How to Run the App

### Option A: Run via Docker Compose (Recommended)
Make sure you have Docker installed. Spin up all services with one command:
```bash
docker-compose up --build
```
Once initialized, visit:
- **Frontend Dashboard**: [http://localhost:3000](http://localhost:3000)
- **Express Backend API**: [http://localhost:5000/health](http://localhost:5000/health)
- **FastAPI ML Docs**: [http://localhost:8000/docs](http://localhost:8000/docs)

---

### Option B: Run Locally Without Docker

#### Step 1: Start the Python ML Service
1. Navigate to the `ml-service` directory:
   ```bash
   cd ml-service
   ```
2. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Start the FastAPI server using Uvicorn:
   ```bash
   uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
   ```

#### Step 2: Start the Express Backend Gateway
1. Navigate to the `backend` directory:
   ```bash
   cd ../backend
   ```
2. Install Node dependencies:
   ```bash
   npm install
   ```
3. Start the server (will automatically fallback to JSON-db if MongoDB is not running locally):
   ```bash
   npm start
   ```

#### Step 3: Start the React Frontend Client
1. Navigate to the `frontend` directory:
   ```bash
   cd ../frontend
   ```
2. Install Node dependencies:
   ```bash
   npm install
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
4. Open your browser and navigate to: [http://localhost:3000](http://localhost:3000)

---

## 🗺️ Cooling Interventions Reference Table

| Code Brush | Mitigation Intervention | Underlying Feature Delta | Expected Local Cooling |
| :--- | :--- | :--- | :--- |
| **🌳 Tree Canopy** | Urban Forestry | $\text{NDVI} \uparrow 0.35, \text{NDBI} \downarrow 0.25$ | **-2.2°C to -3.8°C** |
| **🏠 Cool Roof** | High Albedo Coating | $\text{Albedo} = 0.55$ | **-1.5°C to -2.5°C** |
| **🌱 Green Roof** | Vegetated Insulation | $\text{NDVI} \uparrow 0.25, \text{NDBI} \downarrow 0.15$ | **-1.2°C to -2.0°C** |
| **💧 Water Body** | Artificial Wetlands / Lakes | $\text{Land Cover} \rightarrow \text{Water}$ | **-3.0°C to -4.5°C** |
