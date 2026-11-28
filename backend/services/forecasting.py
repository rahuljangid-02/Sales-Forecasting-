"""Monthly XGBoost sales forecasting service for the FastAPI backend.

Adapted from the project's original Streamlit forecasting workflow.
This module has no Streamlit dependency.
"""

import numpy as np
import pandas as pd
from sklearn.metrics import mean_absolute_error, mean_squared_error
from xgboost import XGBRegressor


FEATURE_COLS = [
    "lag_1", "lag_2", "lag_3", "rolling_mean_3",
    "Month", "Quarter", "SeasonCode",
]

# Fixed codes match alphabetical season ordering in the original app.
SEASON_CODES = {1: 3, 2: 3, 3: 1, 4: 1, 5: 1, 6: 2,
                7: 2, 8: 2, 9: 0, 10: 0, 11: 0, 12: 3}


def get_monthly_series(df, category=None, region=None):
    """Return monthly sales totals over the dataset's full date range."""
    required = {"Order Date", "Sales"}
    if category:
        required.add("Category")
    if region:
        required.add("Region")
    missing = required.difference(df.columns)
    if missing:
        raise ValueError(f"Missing columns: {', '.join(sorted(missing))}")

    data = df.copy()
    if not pd.api.types.is_datetime64_any_dtype(data["Order Date"]):
        data["Order Date"] = pd.to_datetime(
            data["Order Date"], dayfirst=True, errors="raise"
        )
    data["Sales"] = pd.to_numeric(data["Sales"], errors="raise")
    data = data.dropna(subset=["Order Date"])
    if data.empty:
        raise ValueError("No valid order dates in the dataset.")

    months = pd.date_range(
        data["Order Date"].min().to_period("M").start_time,
        data["Order Date"].max().to_period("M").start_time,
        freq="MS",
    )
    if category:
        data = data.loc[data["Category"] == category]
    if region:
        data = data.loc[data["Region"] == region]
    if data.empty:
        raise ValueError("No sales match the selected category or region.")

    monthly = data.groupby(pd.Grouper(key="Order Date", freq="MS"))["Sales"].sum()
    return monthly.reindex(months, fill_value=0).astype(float).rename("Sales")


def build_features(series):
    """Create calendar and past-sales features without target leakage."""
    features = pd.DataFrame({"Date": series.index, "Sales": series.to_numpy()})
    features["Month"] = features["Date"].dt.month
    features["Quarter"] = features["Date"].dt.quarter
    features["SeasonCode"] = features["Month"].map(SEASON_CODES)
    for lag in (1, 2, 3):
        features[f"lag_{lag}"] = features["Sales"].shift(lag)
    features["rolling_mean_3"] = features["Sales"].shift(1).rolling(3).mean()
    return features.dropna().reset_index(drop=True)


def _new_model():
    return XGBRegressor(
        objective="reg:squarederror", n_estimators=200, max_depth=3,
        learning_rate=0.05, random_state=42, n_jobs=1,
    )


def evaluate_and_forecast(series, horizon):
    """Return forecast, MAE, RMSE, test actuals and test predictions.

    Evaluate one-month-ahead predictions on the last three observed months
    using known preceding sales, as in the original dashboard. Refit on all
    observations, then forecast recursively for the requested future months.
    """
    if not isinstance(horizon, (int, np.integer)) or horizon < 1:
        raise ValueError("Forecast horizon must be a positive integer.")
    series = series.copy().astype(float)
    series.index = pd.DatetimeIndex(series.index)
    series = series.sort_index()
    if len(series) < 7 or not np.isfinite(series.to_numpy()).all():
        raise ValueError("Forecasting requires at least 7 valid monthly sales values.")
    expected = pd.date_range(series.index[0], periods=len(series), freq="MS")
    if not series.index.equals(expected):
        raise ValueError("Sales history must have a continuous month-start index.")

    features = build_features(series)
    train, test = features.iloc[:-3], features.iloc[-3:]
    evaluation_model = _new_model()
    evaluation_model.fit(train[FEATURE_COLS], train["Sales"])
    test_predictions = evaluation_model.predict(test[FEATURE_COLS])
    mae = float(mean_absolute_error(test["Sales"], test_predictions))
    rmse = float(np.sqrt(mean_squared_error(test["Sales"], test_predictions)))

    model = _new_model()
    model.fit(features[FEATURE_COLS], features["Sales"])
    future_dates = pd.date_range(
        series.index[-1] + pd.offsets.MonthBegin(1), periods=horizon, freq="MS"
    )
    history = series.tolist()
    predictions = []
    for date in future_dates:
        recent = history[-3:]
        row = pd.DataFrame([[
            recent[-1], recent[-2], recent[-3], float(np.mean(recent)),
            date.month, date.quarter, SEASON_CODES[date.month],
        ]], columns=FEATURE_COLS)
        prediction = float(model.predict(row)[0])
        predictions.append(prediction)
        history.append(prediction)

    forecast = pd.Series(predictions, index=future_dates, name="Sales")
    test_dates = pd.DatetimeIndex(test["Date"])
    test_actual = pd.Series(test["Sales"].to_numpy(), index=test_dates, name="Sales")
    test_pred = pd.Series(test_predictions, index=test_dates, name="Sales")
    return forecast, mae, rmse, test_actual, test_pred
