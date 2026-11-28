import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Plot from 'react-plotly.js';

function Forecast() {
  const [options, setOptions] = useState({ categories: [], regions: [] });
  const [dimension, setDimension] = useState('Category');
  const [selection, setSelection] = useState('');
  const [horizon, setHorizon] = useState(3);
  const [forecastData, setForecastData] = useState(null);
  const [error, setError] = useState('');

  // Load category/region options on mount
  useEffect(() => {
    axios.get('http://localhost:8000/api/forecast/options')
      .then(res => {
        setOptions(res.data);
        // Set default selection to the first category
        if (res.data.categories.length > 0) {
          setSelection(res.data.categories[0]);
        }
      })
      .catch(() => {
        setError('Failed to load options');
      });
  }, []);

  // Update selection when dimension changes
  const handleDimensionChange = (e) => {
    const dim = e.target.value;
    setDimension(dim);
    // Reset selection to first of the chosen dimension
    if (dim === 'Category' && options.categories.length > 0) {
      setSelection(options.categories[0]);
    } else if (dim === 'Region' && options.regions.length > 0) {
      setSelection(options.regions[0]);
    }
  };

  // When selection dropdown changes
  const handleSelectionChange = (e) => {
    setSelection(e.target.value);
  };

  // When horizon changes
  const handleHorizonChange = (e) => {
    setHorizon(e.target.value);
  };

  // Fetch forecast when user clicks the button
  const handleForecast = () => {
    setError('');
    // Construct query parameters
    axios.get(`http://localhost:8000/api/forecast?dimension=${dimension}&selection=${encodeURIComponent(selection)}&horizon=${horizon}`)
      .then(res => {
        setForecastData(res.data);
      })
      .catch(() => {
        setError('Failed to get forecast');
      });
  };

  // Prepare Plotly traces if we have data
  let actualTrace = {}, forecastTrace = {};
  if (forecastData) {
    const actual = forecastData.actual;
    const forecast = forecastData.forecast;
    actualTrace = {
      x: actual.map(item => item.date),
      y: actual.map(item => item.sales),
      type: 'scatter',
      mode: 'lines+markers',
      name: 'Actual',
      line: { color: '#2563eb' }  // blue line
    };
    forecastTrace = {
      x: forecast.map(item => item.date),
      y: forecast.map(item => item.sales),
      type: 'scatter',
      mode: 'lines+markers',
      name: 'Forecast',
      line: { dash: 'dash', color: '#dc2626' } // dashed red line
    };
  }

  return (
    <div style={{ padding: '20px' }}>
      <h2>Sales Forecast</h2>
      {error && <p style={{ color: 'red' }}>{error}</p>}

      <div style={{ marginBottom: '10px' }}>
        <label style={{ marginRight: '10px' }}>Dimension:</label>
        <select value={dimension} onChange={handleDimensionChange}>
          <option value="Category">Category</option>
          <option value="Region">Region</option>
        </select>
      </div>

      <div style={{ marginBottom: '10px' }}>
        <label style={{ marginRight: '10px' }}>Selection:</label>
        <select value={selection} onChange={handleSelectionChange}>
          {dimension === 'Category'
            ? options.categories.map(cat => <option key={cat} value={cat}>{cat}</option>)
            : options.regions.map(reg => <option key={reg} value={reg}>{reg}</option>)
          }
        </select>
      </div>

      <div style={{ marginBottom: '10px' }}>
        <label style={{ marginRight: '10px' }}>Horizon (months):</label>
        <select value={horizon} onChange={handleHorizonChange}>
          <option value="1">1</option>
          <option value="2">2</option>
          <option value="3">3</option>
        </select>
      </div>

      <button onClick={handleForecast}>Generate Forecast</button>

      {forecastData && (
        <div style={{ marginTop: '30px' }}>
          <div><strong>MAE:</strong> {forecastData.metrics.mae.toFixed(2)}</div>
          <div><strong>RMSE:</strong> {forecastData.metrics.rmse.toFixed(2)}</div>
          <Plot
            data={[actualTrace, forecastTrace]}
            layout={{
              title: 'Actual vs Forecast Sales',
              xaxis: { title: 'Date' },
              yaxis: { title: 'Sales' }
            }}
            style={{ width: '100%', height: '400px' }}
          />
        </div>
      )}
    </div>
  );
}

export default Forecast;
