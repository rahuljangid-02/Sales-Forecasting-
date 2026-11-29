# DemandIQ — Sales Forecasting & Demand Intelligence System

A full-stack retail analytics project that transforms historical sales records into interactive visualizations, revenue forecasts, anomaly reports and product demand segments. The original Streamlit application has been migrated to a React frontend backed by a Python FastAPI REST API.


## 🚀 Live Deployment

- [Live Application](https://demandiq-7gnz.onrender.com)
- [Backend API](https://demandiq-api-hsxh.onrender.com)
- [Swagger API Documentation](https://demandiq-api-hsxh.onrender.com/docs)

The application is deployed on Render using React
for the frontend and FastAPI for the backend.

Note: The initial request may take longer due to
Render's free-tier cold start.

## Features

| Module | Capabilities |
| --- | --- |
| Sales Overview | Revenue KPIs, monthly sales trend with year selection, annual sales, category share and regional performance |
| Forecast Explorer | XGBoost revenue forecasts by category or region for 1–3 future months, historical evaluation MAE/RMSE, interactive charts and CSV export |
| Anomaly Report | Review flagged sales weeks, search and sort records, visualize anomalies and export results |
| Product Demand Segments | K-Means product subcategory grouping, PCA visualization, cluster and product filters, revenue/growth/volatility metrics and CSV export |

The original analysis also explores SARIMA and Prophet as forecasting baselines. The React forecast endpoint uses XGBoost. The anomaly interface supports rolling Z-score results and a full weekly series with Isolation Forest flags when supplied by the backend.


## 📸 Dashboard Screenshots

### 1. Sales Overview

Interactive sales analytics dashboard featuring key performance
indicators, historical sales trends, category-wise revenue
and regional sales distribution.

![Sales Overview](screenshots/sales-overview.png)

---

### 2. Forecast Explorer

Machine learning-powered sales forecasting using XGBoost,
with configurable categories, regions, forecast horizons
and model evaluation metrics.

![Forecast Explorer](screenshots/forecast-explorer.png)

---

### 3. Anomaly Report

Identifies unusual sales patterns and significant deviations
in historical weekly sales using statistical anomaly detection.

![Anomaly Report](screenshots/anomaly-report.png)

---

### 4. Product Demand Segments

Product demand segmentation using K-Means clustering
and PCA-based visualization to identify distinct product
performance groups.

![Demand Segments](screenshots/demand-segments.png)

## Technology stack

- **Frontend:** React, Vite, React Router, Plotly.js, CSS
- **Backend:** Python, FastAPI, Uvicorn, REST API
- **Data science:** Pandas, NumPy, scikit-learn, XGBoost; statsmodels and Prophet for exploratory model comparisons
- **Development:** Jupyter Notebook, Git, GitHub
- **Deployment target:** Vercel (frontend) and Render (backend)

## Architecture

```mermaid
flowchart LR
    U[User] --> R[React dashboard]
    R <-->|HTTPS / JSON| F[FastAPI]
    F --> A[Sales analytics]
    F --> M[XGBoost forecasting]
    F --> O[Anomaly detection]
    F --> K[K-Means and PCA]
    A --> D[(Superstore CSV)]
    M --> D
    O --> D
    K --> D
```

## Dataset

The [Superstore Sales dataset](https://www.kaggle.com/datasets/rohitsahoo/sales-forecasting) provides 9,800 sales records covering 2015–2018. The principal fields include order date, category, subcategory, region and sales revenue.

The [Video Game Sales dataset](https://www.kaggle.com/datasets/gregorut/videogamesales) is used for a separate data-integration exercise in the original analysis, not as an input to the retail forecast.

## Repository structure

```text
Sales-Forecasting-/
├── backend/
│   ├── __init__.py
│   ├── main.py
│   ├── requirements.txt
│   └── services/
│       ├── __init__.py
│       ├── data_loader.py
│       ├── data_service.py
│       ├── forecasting.py
│       └── ...
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   └── main.jsx
│   ├── package.json
│   ├── package-lock.json
│   └── vercel.json
├── train.csv
├── vgsales.csv
├── analysis.ipynb
├── app.py                 # Original Streamlit implementation
├── requirements.txt       # Original project dependencies
├── .gitignore
└── README.md
```

## Run locally

Prerequisites: Python 3.11, Node.js 24 (or a compatible version supported by the installed Vite release), npm and Git.

```bash
git clone https://github.com/rahuljangid-02/Sales-Forecasting-.git
cd Sales-Forecasting-
```

### Backend (Windows PowerShell)

From the repository root:

```powershell
python -m venv backend/venv
.\backend\venv\Scripts\python.exe -m pip install -r backend/requirements.txt
.\backend\venv\Scripts\python.exe -m uvicorn backend.main:app --reload
```

On Linux/macOS, use `backend/venv/bin/python` in place of the Windows executable path. Run all backend commands from the repository root so the `backend.services` package imports and root-level dataset path remain valid.

- API: http://localhost:8000
- Swagger UI: http://localhost:8000/docs

### Frontend

In a second terminal, from the repository root:

```bash
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173. The frontend defaults to `http://localhost:8000`; override this with `VITE_API_URL` in `frontend/.env.local` if necessary. Use a base URL without `/api`.

## REST API

The dashboard expects these routes. The running Swagger documentation is the source of truth for request and response schemas.

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/health` | Service health check |
| GET | `/api/summary` | Historical revenue KPIs |
| GET | `/api/monthly-sales` | Monthly revenue |
| GET | `/api/yearly-sales` | Annual revenue |
| GET | `/api/category-sales` | Revenue by category |
| GET | `/api/region-sales` | Revenue by region |
| GET | `/api/forecast/options` | Available forecast filters |
| GET | `/api/forecast` | XGBoost forecast by category or region |
| GET | `/api/anomalies` | Detected sales anomalies |
| GET | `/api/segments` | Product demand segmentation |

Example:

```text
GET /api/forecast?dimension=Category&selection=Technology&horizon=3
```

## Deployment

**Backend — Render web service:** use the repository root, Python 3.11, build command `pip install -r backend/requirements.txt`, start command `python -m uvicorn backend.main:app --host 0.0.0.0 --port $PORT`, and health check `/api/health`. Configure the production frontend origin in `FRONTEND_ORIGINS` after adding environment-driven CORS configuration.

**Frontend — Vercel:** set the root directory to `frontend`, framework to Vite, build command to `npm run build`, output directory to `dist`, and `VITE_API_URL` to the hosted backend's HTTPS base URL. Use a SPA rewrite in `frontend/vercel.json` for direct navigation to dashboard routes.

## Model scope and limitations

- Sales forecasts predict revenue, not unit quantities or profit.
- The historical dataset covers four years; monthly model training and evaluation have limited samples.
- Future forecasts are estimates, not guaranteed outcomes. Forecasts start after the last historical month, rather than the current calendar date.
- Anomalies require business interpretation; an unusual sales week is not necessarily an error.
- Cluster identifiers represent groups, not rankings.
- The dashboard is a demonstration system using historical CSV data, not a live inventory or transactional platform.

## Future work

- Standardized rolling-origin model evaluation and forecast uncertainty intervals
- Full anomaly-method integration and validation against the original notebook
- Automated data ingestion and scheduled retraining
- Inventory planning using unit demand, lead times and stock information

## Acknowledgements

Dataset providers on Kaggle and the open-source Python, React and Plotly communities.
