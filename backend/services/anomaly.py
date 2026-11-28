# backend/services/anomaly.py
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from .data_loader import load_data

def get_weekly_anomalies():
    df = load_data().copy()
    # Aggregate sales by week (Monday as the week boundary)
    weekly = df.set_index("Order Date")["Sales"] \
               .resample("W-MON").sum().reset_index().rename(columns={"Order Date": "date", "Sales": "sales"})

    # Isolation Forest (mark outliers with 1, normal with 0)
    iso = IsolationForest(contamination=0.05, random_state=42)
    weekly["anomaly_if"] = iso.fit_predict(weekly[["sales"]])
    # IsolationForest.predict yields -1 for outliers, 1 for normal
    weekly["anomaly_if"] = (weekly["anomaly_if"] == -1).astype(int)

    # Compute rolling statistics (8-week window, excluding current point)
    weekly["rolling_mean"] = weekly["sales"].shift(1).rolling(window=8, min_periods=1).mean()
    weekly["rolling_std"] = weekly["sales"].shift(1).rolling(window=8, min_periods=1).std().fillna(0)
    # Z-score
    weekly["z_score"] = (weekly["sales"] - weekly["rolling_mean"]) / weekly["rolling_std"].replace(0, np.nan)
    weekly["anomaly_z"] = (weekly["z_score"].abs() > 2).astype(int)

    # Return needed fields; drop NaNs in rolling (first week has NaN std)
    weekly = weekly.dropna(subset=["rolling_std"])
    return weekly.to_dict(orient="records")
