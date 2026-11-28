# backend/services/segmentation.py
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA
from .data_loader import load_data

def get_demand_segments():
    df = load_data()
    # Compute features per sub-category
    group = df.groupby("Sub-Category")
    total_sales = group["Sales"].sum()
    n_orders = group.size()
    # Yearly sales for growth rate
    sales_year = df.groupby(["Sub-Category", "Year"])["Sales"].sum().unstack(fill_value=0)
    # Compute growth from 2015 to 2018 if available
    if 2015 in sales_year.columns and 2018 in sales_year.columns:
        growth_rate = ((sales_year[2018] - sales_year[2015]) / sales_year[2015]).replace([np.inf, -np.inf], 0).fillna(0)
    else:
        growth_rate = pd.Series(0, index=sales_year.index)
    # Volatility: std dev of monthly sales per sub-category
    monthly = df.set_index("Order Date").groupby("Sub-Category")["Sales"] \
               .resample("MS").sum().groupby("Sub-Category").std()
    # Average order value
    avg_order = total_sales / n_orders

    features = pd.DataFrame({
        "TotalSales": total_sales,
        "Growth": growth_rate,
        "Volatility": monthly,
        "AvgOrderValue": avg_order
    }).fillna(0)

    # Standardize and cluster
    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(features)
    kmeans = KMeans(n_clusters=4, random_state=42)
    features["Cluster"] = kmeans.fit_predict(X_scaled)
    # PCA for 2D plotting
    pca = PCA(n_components=2, random_state=42)
    comps = pca.fit_transform(X_scaled)
    features["PCA1"] = comps[:, 0]
    features["PCA2"] = comps[:, 1]

    # Reset index to include Sub-Category as column
    features = features.reset_index().rename(columns={"index": "Sub-Category"})
    return features.to_dict(orient="records")
