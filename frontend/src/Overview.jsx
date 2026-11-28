// Overview.jsx
import React, { useEffect, useState } from "react";
import axios from "axios";
import Plot from "react-plotly.js";

const API = "http://localhost:8000/api";

function Overview() {
  const [summary, setSummary] = useState(null);
  const [monthly, setMonthly] = useState([]);
  const [yearly, setYearly] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      axios.get(`${API}/summary`),
      axios.get(`${API}/monthly-sales`),
      axios.get(`${API}/yearly-sales`)
    ]).then(([sumRes, monRes, yearRes]) => {
      setSummary(sumRes.data);
      setMonthly(monRes.data);
      setYearly(yearRes.data);
    }).catch(() => {
      setError("Unable to load data");
    });
  }, []);

  if (error) return <p>{error}</p>;
  if (!summary) return <p>Loading Overview...</p>;

  return (
    <div>
      <h1>📊 Sales Overview</h1>
      <div className="cards">
        <div className="card">
          <h3>Total Sales</h3>
          <h2>${summary.total_sales.toLocaleString()}</h2>
        </div>
        <div className="card">
          <h3>Average Sales</h3>
          <h2>${summary.average_sales.toFixed(2)}</h2>
        </div>
        <div className="card">
          <h3>Total Records</h3>
          <h2>{summary.total_records}</h2>
        </div>
      </div>

      <div className="chart">
        <h3>Monthly Sales Trend</h3>
        <Plot
          data={[
            {
              x: monthly.map(item => item.Date),
              y: monthly.map(item => item.Sales),
              type: "scatter",
              mode: "lines+markers",
              line: { color: "#38bdf8" },
            }
          ]}
          layout={{
            title: "",
            autosize: true,
            xaxis: { title: "Month" },
            yaxis: { title: "Sales ($)" }
          }}
          useResizeHandler={true}
          style={{ width: "100%", height: "400px" }}
        />
      </div>

      <div className="chart" style={{ marginTop: "40px" }}>
        <h3>Total Sales by Year</h3>
        <Plot
          data={[
            {
              x: yearly.map(item => item.Year),
              y: yearly.map(item => item.Sales),
              type: "bar",
              marker: { color: "#38bdf8" }
            }
          ]}
          layout={{
            title: "",
            autosize: true,
            xaxis: { title: "Year" },
            yaxis: { title: "Sales ($)" }
          }}
          useResizeHandler={true}
          style={{ width: "100%", height: "400px" }}
        />
      </div>
    </div>
  );
}

export default Overview;
