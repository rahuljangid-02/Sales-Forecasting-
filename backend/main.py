# backend/main.py
import os   

from fastapi import FastAPI, Query, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from typing import Literal

from backend.services.data_loader import load_data
from backend.services.forecasting import get_monthly_series, evaluate_and_forecast
import pandas as pd
from sklearn.preprocessing import StandardScaler
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA

app = FastAPI(
    title="Sales Forecasting & Demand Intelligence API",
    description="Backend API for sales analytics and forecasting",
    version="1.0.0"
)

# ==============================
# CORS CONFIGURATION
# ==============================

allowed_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "https://demandiq-7gnz.onrender.com"
]

production_origins = os.getenv("FRONTEND_ORIGINS", "")

allowed_origins.extend(
    origin.strip().rstrip("/")
    for origin in production_origins.split(",")
    if origin.strip()
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"]
)



@app.get("/")
def home():
    return {"message": "Sales Forecasting API is running"}

@app.get("/api/health")
def health():
    return {"status": "success"}

@app.get("/api/summary")
def sales_summary():
    df = load_data()
    total = float(df["Sales"].sum())
    avg = float(df["Sales"].mean())
    records = len(df)
    return {"total_sales": total, "average_sales": avg, "total_records": records}

@app.get("/api/monthly-sales")
def monthly_sales():
    df = load_data()
    monthly = (
        df.set_index("Order Date")["Sales"]
        .resample("MS")
        .sum()
        .reset_index()
    )
    monthly.rename(columns={"Order Date": "Date"}, inplace=True)
    monthly["Date"] = monthly["Date"].dt.strftime("%Y-%m")
    monthly["Sales"] = monthly["Sales"].astype(float)
    return monthly.to_dict(orient="records")

@app.get("/api/category-sales")
def category_sales():
    df = load_data()
    cat_df = df.groupby("Category")["Sales"].sum().reset_index()
    cat_df["Sales"] = cat_df["Sales"].astype(float)
    return cat_df.to_dict(orient="records")

@app.get("/api/region-sales")
def region_sales():
    df = load_data()
    reg_df = df.groupby("Region")["Sales"].sum().reset_index()
    reg_df["Sales"] = reg_df["Sales"].astype(float)
    return reg_df.to_dict(orient="records")

@app.get("/api/yearly-sales")
def yearly_sales():
    df = load_data()
    year_df = df.groupby("Year")["Sales"].sum().reset_index()
    year_df["Sales"] = year_df["Sales"].astype(float)
    return year_df.to_dict(orient="records")

@app.get("/api/forecast/options")
def forecast_options():
    df = load_data()
    return {
        "categories": sorted(df["Category"].dropna().unique().tolist()),
        "regions": sorted(df["Region"].dropna().unique().tolist())
    }

@app.get("/api/forecast")
def generate_forecast(
    dimension: Literal["Category", "Region"] = "Category",
    selection: str = "Technology",
    horizon: int = Query(3, ge=1, le=3)
):
    df = load_data()
    if dimension == "Category":
        if selection not in df["Category"].unique():
            raise HTTPException(status_code=400, detail="Invalid category")
        series = get_monthly_series(df, category=selection)
    else:
        if selection not in df["Region"].unique():
            raise HTTPException(status_code=400, detail="Invalid region")
        series = get_monthly_series(df, region=selection)
    try:
        forecast, mae, rmse, _, _ = evaluate_and_forecast(series, horizon)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

    return {
        "dimension": dimension,
        "selection": selection,
        "horizon": horizon,
        "model": "XGBoost",
        "actual": [
            {"date": date.strftime("%Y-%m-%d"), "sales": float(value)}
            for date, value in series.items()
        ],
        "forecast": [
            {"date": date.strftime("%Y-%m-%d"), "sales": float(value)}
            for date, value in forecast.items()
        ],
        "metrics": {"mae": float(mae), "rmse": float(rmse)}
    }

@app.get("/api/anomalies")
def anomalies():
    df = load_data()
    weekly = df.set_index("Order Date")["Sales"].resample("W-MON").sum().reset_index()
    weekly["z_score"] = (weekly["Sales"] - weekly["Sales"].rolling(8).mean()) / weekly["Sales"].rolling(8).std()
    weekly = weekly.dropna(subset=["z_score"])
    anom_df = weekly[weekly["z_score"].abs() > 2]
    anom_df["Date"] = anom_df["Order Date"].dt.strftime("%Y-%m-%d")
    anom_df["Sales"] = anom_df["Sales"].astype(float)
    return anom_df[["Date", "Sales"]].to_dict(orient="records")

@app.get("/api/segments")
def demand_segments():
    df = load_data()
    sub = df.groupby("Sub-Category").agg(
        total_sales=("Sales", "sum"),
        volatility=("Sales", "std"),
        avg_sales=("Sales", "mean")
    ).reset_index()
    sales_2015 = df[df.Year == 2015].groupby("Sub-Category")["Sales"].sum()
    sales_2018 = df[df.Year == 2018].groupby("Sub-Category")["Sales"].sum()
    growth = (sales_2018.reindex(sub["Sub-Category"], fill_value=0).values /
              sales_2015.reindex(sub["Sub-Category"], fill_value=0).values - 1) * 100
    sub["growth"] = growth
    sub.fillna(0, inplace=True)
    features = ["total_sales", "growth", "volatility", "avg_sales"]
    X = StandardScaler().fit_transform(sub[features])
    kmeans = KMeans(n_clusters=4, random_state=42).fit(X)
    sub["cluster"] = kmeans.labels_
    coords = PCA(n_components=2).fit_transform(X)
    sub["x"] = coords[:, 0]
    sub["y"] = coords[:, 1]
    segments = []
    for _, row in sub.iterrows():
        segments.append({
            "sub_category": row["Sub-Category"],
            "cluster": int(row["cluster"]),
            "total_sales": float(row["total_sales"]),
            "growth": float(row["growth"]),
            "volatility": float(row["volatility"]),
            "avg_sales": float(row["avg_sales"]),
            "x": float(row["x"]),
            "y": float(row["y"])
        })
    return {"segments": segments}
