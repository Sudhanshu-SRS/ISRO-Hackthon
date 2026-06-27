import os
import joblib
import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_squared_error, r2_score

from app.generator import generate_urban_grid
from app.physics import calculate_energy_balance, calculate_heat_index

MODEL_DIR = os.path.dirname(os.path.abspath(__file__))
LST_MODEL_PATH = os.path.join(MODEL_DIR, "model_lst.joblib")
HI_MODEL_PATH = os.path.join(MODEL_DIR, "model_hi.joblib")

class UrbanHeatModel:
    def __init__(self):
        self.model_lst = None
        self.model_hi = None
        self.feature_names = ['ndvi', 'ndbi', 'albedo', 'svf', 'pop_density', 'air_temp', 'humidity', 'wind_speed', 'physical_lst']
        self.is_trained = False
        self.load_models()

    def load_models(self):
        """Loads models if they exist on disk."""
        if os.path.exists(LST_MODEL_PATH) and os.path.exists(HI_MODEL_PATH):
            try:
                self.model_lst = joblib.load(LST_MODEL_PATH)
                self.model_hi = joblib.load(HI_MODEL_PATH)
                self.is_trained = True
                print("Models loaded successfully from disk.")
            except Exception as e:
                print(f"Error loading models: {e}. Models will be retrained.")
                self.is_trained = False

    def train(self) -> dict:
        """
        Generates data, fits the Random Forest models, evaluates, 
        saves models, and returns validation metrics.
        """
        # 1. Generate urban grid
        df = generate_urban_grid(size=35) # Use 35x35 for training
        
        # 2. Setup features and targets
        # Compute physical_lst to make sure it exists
        physical_lsts = []
        for idx, row in df.iterrows():
            eb = calculate_energy_balance(row['albedo'], row['ndvi'], row['wind_speed'], row['air_temp'])
            physical_lsts.append(eb['physical_lst'])
        df['physical_lst'] = physical_lsts
        
        X = df[self.feature_names]
        y_lst = df['lst']
        y_hi = df['heat_index']

        # Train/Test Split
        X_train, X_test, y_train_lst, y_test_lst = train_test_split(X, y_lst, test_size=0.2, random_state=42)
        _, _, y_train_hi, y_test_hi = train_test_split(X, y_hi, test_size=0.2, random_state=42)

        # 3. Train LST Model
        self.model_lst = RandomForestRegressor(n_estimators=100, random_state=42)
        self.model_lst.fit(X_train, y_train_lst)
        
        # Evaluate LST Model
        preds_lst = self.model_lst.predict(X_test)
        mse_lst = mean_squared_error(y_test_lst, preds_lst)
        r2_lst = r2_score(y_test_lst, preds_lst)

        # 4. Train Heat Index Model
        self.model_hi = RandomForestRegressor(n_estimators=100, random_state=42)
        self.model_hi.fit(X_train, y_train_hi)
        
        # Evaluate Heat Index Model
        preds_hi = self.model_hi.predict(X_test)
        mse_hi = mean_squared_error(y_test_hi, preds_hi)
        r2_hi = r2_score(y_test_hi, preds_hi)

        # Save to disk
        os.makedirs(MODEL_DIR, exist_ok=True)
        joblib.dump(self.model_lst, LST_MODEL_PATH)
        joblib.dump(self.model_hi, HI_MODEL_PATH)
        self.is_trained = True

        # Calculate feature importance
        importances_lst = self.model_lst.feature_importances_
        importances_hi = self.model_hi.feature_importances_
        
        feature_importance = {}
        for name, imp_lst, imp_hi in zip(self.feature_names, importances_lst, importances_hi):
            feature_importance[name] = {
                "lst_importance": float(imp_lst),
                "hi_importance": float(imp_hi)
            }

        return {
            "lst_metrics": {"mse": float(mse_lst), "r2": float(r2_lst)},
            "hi_metrics": {"mse": float(mse_hi), "r2": float(r2_hi)},
            "feature_importance": feature_importance
        }

    def predict_cell(self, features: dict) -> dict:
        """
        Predicts LST and HI for a single cell represented by its features.
        Calculates physics components on the fly before running the ML model.
        """
        if not self.is_trained:
            # Auto-train if not trained
            self.train()
            
        # Calculate physical energy balance LST
        eb = calculate_energy_balance(
            features['albedo'], 
            features['ndvi'], 
            features['wind_speed'], 
            features['air_temp']
        )
        
        # Build features array in exact order
        X_df = pd.DataFrame([{
            'ndvi': features['ndvi'],
            'ndbi': features['ndbi'],
            'albedo': features['albedo'],
            'svf': features['svf'],
            'pop_density': features['pop_density'],
            'air_temp': features['air_temp'],
            'humidity': features['humidity'],
            'wind_speed': features['wind_speed'],
            'physical_lst': eb['physical_lst']
        }])
        
        predicted_lst = self.model_lst.predict(X_df)[0]
        predicted_hi = self.model_hi.predict(X_df)[0]
        
        return {
            "predicted_lst": float(predicted_lst),
            "predicted_hi": float(predicted_hi),
            "energy_balance": eb
        }

    def get_feature_importances(self) -> dict:
        """Returns the pre-trained feature importances."""
        if not self.is_trained:
            self.train()
        importances_lst = self.model_lst.feature_importances_
        importances_hi = self.model_hi.feature_importances_
        
        return [
            {
                "feature": name,
                "lst_importance": float(imp_lst),
                "hi_importance": float(imp_hi)
            }
            for name, imp_lst, imp_hi in zip(self.feature_names, importances_lst, importances_hi)
        ]
