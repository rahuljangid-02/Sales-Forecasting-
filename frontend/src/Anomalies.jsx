// Anomalies.jsx
import React, { useEffect, useState } from "react";
import axios from "axios";
import Plot from "react-plotly.js";

const API = "http://localhost:8000/api";

function Anomalies() {
  const [data, setData] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => {
    axios.get(`${API}/anomalies`)
      .then(res => setData(res.data))
      .catch(() => setError("Unable to load anomalies"));
  }, []);

  if (error) return <p>{error}</p>;
  if (data.length === 0) return <p>Loading Anomaly Report...</p>;

  // Prepare arrays for plotting
  const dates = data.map(item => item.date);
  const sales = data.map(item => item.sales);
  const ifIndices = data.map((item, i) => item.anomaly_if ? i : null).filter(i => i !== null);
  const zIndices = data.map((item, i) => item.anomaly_z ? i : null).filter(i => i !== null);

  const traceSales = {
    x: dates,
    y: sales,
    mode: "lines",
    name: "Weekly Sales",
    line: { color: "#94a3b8" }
  };
  const traceIF = {
    x: ifIndices.map(i => dates[i]),
    y: ifIndices.map(i => sales[i]),
    mode: "markers",
    name: "IsolationForest Anomaly",
    marker: { symbol: "x", color: "#ef4444", size: 10 }
  };
  const traceZ = {
    x: zIndices.map(i => dates[i]),
    y: zIndices.map(i => sales[i]),
    mode: "markers",
    name: "Rolling Z-score Anomaly",
    marker: { symbol: "diamond", color: "#22c55e", size: 10 }
  };

  return (
    <div>
      <h1>⚠️ Sales Anomaly Report</h1>
      <Plot
        data={[traceSales, traceIF, traceZ]}
        layout={{
          title: "Weekly Sales with Anomalies",
          xaxis: { title: "Date" },
          yaxis: { title: "Sales ($)" },
          autosize: true
        }}
        useResizeHandler={true}
        style={{ width: "100%", height: "500px" }}
      />
      {/* Optionally, you could also list anomalies in a table or data grid here */}
    </div>
  );
}

export default Anomalies;
