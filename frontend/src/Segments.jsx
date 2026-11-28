// Segments.jsx
import React, { useEffect, useState } from "react";
import axios from "axios";
import Plot from "react-plotly.js";

const API = "http://localhost:8000/api";

function Segments() {
  const [segments, setSegments] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => {
    axios.get(`${API}/segments`)
      .then(res => setSegments(res.data))
      .catch(() => setError("Unable to load segments"));
  }, []);

  if (error) return <p>{error}</p>;
  if (segments.length === 0) return <p>Loading Segments...</p>;

  // Mapping cluster to labels and colors
  const clusterInfo = {
    0: { name: "High Volume, Stable Demand", color: "#f97316" },
    1: { name: "Low Volume, Low Volatility", color: "#636363" },
    2: { name: "Superstar / High Volatility", color: "#22c55e" },
    3: { name: "Moderate Volume, High Volatility", color: "#2563eb" }
  };

  // Scatter data per cluster for separate coloring
  const clusters = [0,1,2,3].map(cluster => {
    const xs = segments.filter(s => s.Cluster === cluster).map(s => s.PCA1);
    const ys = segments.filter(s => s.Cluster === cluster).map(s => s.PCA2);
    return {
      x: xs,
      y: ys,
      mode: "markers+text",
      text: segments.filter(s => s.Cluster === cluster).map(s => s["Sub-Category"]),
      textposition: "top center",
      name: clusterInfo[cluster]?.name || `Cluster ${cluster}`,
      marker: { size: 12, color: clusterInfo[cluster]?.color || "#888" }
    };
  });

  return (
    <div>
      <h1>🧩 Product Demand Segments</h1>
      <Plot
        data={clusters}
        layout={{
          title: "Product Segments (PCA)",
          xaxis: { title: "PCA 1" },
          yaxis: { title: "PCA 2" },
          showlegend: true,
          autosize: true
        }}
        useResizeHandler={true}
        style={{ width: "100%", height: "500px" }}
      />
      <h3>Segment Details</h3>
      <table className="segment-table">
        <thead>
          <tr>
            <th>Sub-Category</th>
            <th>Cluster</th>
            <th>Strategy</th>
          </tr>
        </thead>
        <tbody>
          {segments.map((s, idx) => {
            const info = clusterInfo[s.Cluster] || {};
            return (
              <tr key={idx}>
                <td>{s["Sub-Category"]}</td>
                <td>{info.name || s.Cluster}</td>
                <td>{/* We could hard-code or infer strategy text here */}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default Segments;
