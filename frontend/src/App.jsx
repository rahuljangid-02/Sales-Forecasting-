import { useEffect, useState } from 'react';
import { BrowserRouter, NavLink, Routes, Route, Navigate } from 'react-router-dom';
import Plot from 'react-plotly.js';
import './App.css';

const API = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '');
const COLORS = ['#60a5fa', '#2dd4bf', '#a78bfa', '#fbbf24', '#fb7185'];
const usd = (value) => Number(value).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
const number = (value) => Number(value).toLocaleString('en-US');
const pct = (value) => `${Number(value).toFixed(1)}%`;

async function request(path, signal) {
  const response = await fetch(`${API}/api${path}`, { signal });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(typeof body.detail === 'string' ? body.detail : `API request failed (${response.status})`);
  }
  return response.json();
}

function useApi(paths) {
  const key = JSON.stringify(paths);
  const [state, setState] = useState({ data: null, error: '', loading: true });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setState({ data: null, error: '', loading: true });
    Promise.all(JSON.parse(key).map(path => request(path, controller.signal)))
      .then(data => { if (!controller.signal.aborted) setState({ data, error: '', loading: false }); })
      .catch(error => { if (!controller.signal.aborted) setState({ data: null, error: error.message, loading: false }); });
    return () => controller.abort();
  }, [key, attempt]);
  return { ...state, retry: () => setAttempt(n => n + 1) };
}

function Status({ query }) {
  if (query.loading) return <div className="dq-status" role="status"><span className="dq-spinner" />Loading dashboard data…</div>;
  if (query.error) return <div className="dq-status" role="alert"><strong>Unable to load data</strong><p>{query.error}</p><p>Check that FastAPI is running at {API}.</p><button className="dq-button" onClick={query.retry}>Try again</button></div>;
  return null;
}

function PageHeader({ eyebrow, title, subtitle, children }) {
  return <header className="dq-page-header"><div><div className="dq-eyebrow">{eyebrow}</div><h1>{title}</h1><p>{subtitle}</p></div>{children}</header>;
}

function KPI({ label, value, note }) {
  return <article className="dq-kpi"><span>{label}</span><strong>{value}</strong><small>{note}</small></article>;
}

function Panel({ title, subtitle, action, children }) {
  return <section className="dq-panel"><div className="dq-panel-head"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</div>{children}</section>;
}

function Graph({ data, layout = {}, height = 320 }) {
  const axis = { gridcolor: '#25344b', zerolinecolor: '#334155', automargin: true, tickfont: { color: '#a8b5c8' } };
  const { xaxis = {}, yaxis = {}, ...rest } = layout;
  return <Plot data={data} layout={{
    autosize: true, height, paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
    font: { family: 'Inter, system-ui, sans-serif', color: '#dbe5f3', size: 12 },
    margin: { l: 66, r: 22, t: 20, b: 55 }, colorway: COLORS,
    hoverlabel: { bgcolor: '#15243a', font: { color: '#fff' } },
    legend: { orientation: 'h', y: -0.23 },
    ...rest, xaxis: { ...axis, ...xaxis }, yaxis: { ...axis, ...yaxis }
  }} config={{ responsive: true, displaylogo: false, scrollZoom: false, modeBarButtonsToRemove: ['lasso2d', 'select2d'] }} useResizeHandler style={{ width: '100%', height }} />;
}

function exportCsv(filename, rows, columns) {
  const quote = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const csv = [columns.map(c => quote(c.label)).join(','), ...rows.map(row => columns.map(c => quote(row[c.key])).join(','))].join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  const link = document.createElement('a');
  link.href = url; link.download = filename; document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Overview() {
  const query = useApi(['/summary', '/monthly-sales', '/yearly-sales', '/category-sales', '/region-sales']);
  const [year, setYear] = useState('all');
  if (query.loading || query.error || !query.data) return <Status query={query} />;
  const [summary, monthly, yearly, categories, regions] = query.data;
  const visible = monthly.filter(row => year === 'all' || String(row.Date).slice(0, 4) === year);
  const years = yearly.map(row => String(row.Year));
  const latest = yearly[yearly.length - 1];
  const firstYear = years[0], lastYear = years[years.length - 1];
  return <>
    <PageHeader eyebrow="ANALYTICS / OVERVIEW" title="Sales Overview" subtitle="Explore historical revenue and business performance."><span className="dq-tag">{firstYear}–{lastYear} · Historical data</span></PageHeader>
    <div className="dq-kpis">
      <KPI label="Total revenue" value={usd(summary.total_sales)} note="All historical sales" />
      <KPI label="Average sale" value={usd(summary.average_sales)} note="Per transaction record" />
      <KPI label="Sales records" value={number(summary.total_records)} note="Dataset rows, not unique orders" />
      <KPI label={`${latest?.Year ?? ''} revenue`} value={latest ? usd(latest.Sales) : '—'} note="Latest year in dataset" />
    </div>
    <Panel title="Monthly revenue trend" subtitle="Select a year, hover over a month or zoom into the chart." action={<label className="dq-inline-field">Trend year<select value={year} onChange={e => setYear(e.target.value)}><option value="all">All years</option>{years.map(y => <option key={y}>{y}</option>)}</select></label>}>
      <Graph height={360} data={[{ x: visible.map(r => r.Date), y: visible.map(r => r.Sales), type: 'scatter', mode: 'lines+markers', name: 'Revenue', line: { color: COLORS[0], width: 3 }, marker: { size: 5 }, fill: 'tozeroy', fillcolor: 'rgba(96,165,250,.12)', hovertemplate: '%{x}<br>$%{y:,.2f}<extra></extra>' }]} layout={{ xaxis: { type: 'date', title: { text: 'Month' } }, yaxis: { tickprefix: '$' }, hovermode: 'x unified' }} />
    </Panel>
    <div className="dq-grid">
      <Panel title="Total sales by year" subtitle="Annual revenue · all years"><Graph data={[{ x: years, y: yearly.map(r => r.Sales), type: 'bar', marker: { color: years.map((_, i) => i === years.length - 1 ? '#60a5fa' : '#375b91') }, hovertemplate: '%{x}<br>$%{y:,.2f}<extra></extra>' }]} layout={{ xaxis: { type: 'category' }, yaxis: { tickprefix: '$' } }} /></Panel>
      <Panel title="Sales by category" subtitle="Revenue share · all years"><Graph data={[{ labels: categories.map(r => r.Category), values: categories.map(r => r.Sales), type: 'pie', hole: .62, textinfo: 'percent', hovertemplate: '%{label}<br>$%{value:,.2f}<extra></extra>' }]} layout={{ margin: { l: 16, r: 16, t: 16, b: 58 }, legend: { orientation: 'h', y: -.12 } }} /></Panel>
    </div>
    <Panel title="Regional performance" subtitle="Total revenue by region · all years"><Graph data={[{ x: regions.map(r => r.Sales), y: regions.map(r => r.Region), type: 'bar', orientation: 'h', marker: { color: '#2dd4bf' }, hovertemplate: '%{y}<br>$%{x:,.2f}<extra></extra>' }]} layout={{ xaxis: { tickprefix: '$' } }} height={300} /></Panel>
  </>;
}

function ForecastExplorer() {
  const options = useApi(['/forecast/options']);
  const [dimension, setDimension] = useState('Category');
  const [selection, setSelection] = useState('');
  const [horizon, setHorizon] = useState(3);
  const [submitted, setSubmitted] = useState(null);
  const available = options.data ? options.data[0][dimension === 'Category' ? 'categories' : 'regions'] : [];
  const effective = available.includes(selection) ? selection : (available.includes('Technology') ? 'Technology' : available[0] || '');
  return <>
    <PageHeader eyebrow="INTELLIGENCE / FORECAST" title="Forecast Explorer" subtitle="Generate monthly sales predictions using your existing XGBoost model." />
    {options.loading || options.error ? <Status query={options} /> : <Panel title="Forecast configuration" subtitle="Choose a segment and the number of future months."><form className="dq-filter-grid" onSubmit={e => { e.preventDefault(); setSubmitted({ dimension, selection: effective, horizon, run: (submitted?.run || 0) + 1 }); }}>
      <label>Group by<select value={dimension} onChange={e => { setDimension(e.target.value); setSelection(''); }}><option>Category</option><option>Region</option></select></label>
      <label>{dimension}<select value={effective} onChange={e => setSelection(e.target.value)}>{available.map(item => <option key={item}>{item}</option>)}</select></label>
      <label>Forecast horizon<select value={horizon} onChange={e => setHorizon(Number(e.target.value))}>{[1,2,3].map(n => <option key={n} value={n}>{n} {n === 1 ? 'month' : 'months'}</option>)}</select></label>
      <button className="dq-button" disabled={!effective} type="submit">Generate forecast</button>
    </form></Panel>}
    {submitted ? <ForecastResult key={submitted.run} params={submitted} /> : <div className="dq-status">Select your forecast configuration and click Generate forecast.</div>}
  </>;
}

function ForecastResult({ params }) {
  const queryString = new URLSearchParams({ dimension: params.dimension, selection: params.selection, horizon: String(params.horizon) });
  const query = useApi([`/forecast?${queryString}`]);
  if (query.loading || query.error || !query.data) return <Status query={query} />;
  const result = query.data[0];
  const actual = result.actual, predicted = result.forecast;
  const last = actual[actual.length - 1];
  const connected = last ? [last, ...predicted] : predicted;
  return <>
    <div className="dq-kpis dq-kpis-three">
      <KPI label="Forecast model" value={result.model} note={result.selection} />
      <KPI label="Mean absolute error" value={usd(result.metrics.mae)} note="Historical evaluation MAE" />
      <KPI label="Root mean squared error" value={usd(result.metrics.rmse)} note="Historical evaluation RMSE" />
    </div>
    <Panel title={`Sales forecast · ${result.selection}`} subtitle="Dashed line represents predictions beyond the historical dataset."><Graph height={420} data={[
      { x: actual.map(r => r.date), y: actual.map(r => r.sales), mode: 'lines', type: 'scatter', name: 'Historical sales', line: { color: COLORS[0], width: 2.5 } },
      { x: connected.map(r => r.date), y: connected.map(r => r.sales), mode: 'lines+markers', type: 'scatter', name: 'Forecast', line: { color: COLORS[1], width: 3, dash: 'dash' }, marker: { size: 7 } }
    ]} layout={{ xaxis: { type: 'date' }, yaxis: { tickprefix: '$' }, hovermode: 'x unified', margin: { l: 65, r: 20, t: 15, b: 90 } }} /></Panel>
    <Panel title="Predicted monthly revenue" action={<button className="dq-secondary" onClick={() => exportCsv('forecast.csv', predicted, [{key:'date',label:'Month'},{key:'sales',label:'Predicted sales'}])}>Export CSV</button>}><div className="dq-table-wrap"><table><thead><tr><th>Month</th><th>Predicted sales</th></tr></thead><tbody>{predicted.map(r => <tr key={r.date}><td>{r.date}</td><td>{usd(r.sales)}</td></tr>)}</tbody></table></div></Panel>
  </>;
}

function AnomalyReport() {
  const query = useApi(['/anomalies']);
  const [search, setSearch] = useState('');
  const [order, setOrder] = useState('date');
  if (query.loading || query.error || !query.data) return <Status query={query} />;
  // Supports the existing array response and an optional full-series response.
  const payload = query.data[0];
  const full = !Array.isArray(payload);
  const weekly = full ? payload.weekly : [];
  const anomalies = full ? weekly.filter(r => r.isolation_forest || r.z_score_anomaly) : payload;
  const rows = anomalies.filter(r => String(r.Date).includes(search)).sort((a,b) => order === 'sales' ? b.Sales - a.Sales : String(a.Date).localeCompare(String(b.Date)));
  const highest = anomalies.length ? Math.max(...anomalies.map(r => r.Sales)) : null;
  const method = r => full ? [r.isolation_forest && 'Isolation Forest', r.z_score_anomaly && 'Z-score'].filter(Boolean).join(' + ') : 'Z-score';
  const markers = (points, name, color, symbol) => ({ x: points.map(r => r.Date), y: points.map(r => r.Sales), type: 'scatter', mode: 'markers', name, marker: { color, size: 11, symbol }, hovertemplate: '%{x}<br>$%{y:,.2f}<extra>%{fullData.name}</extra>' });
  const traces = full ? [
    { x: weekly.map(r => r.Date), y: weekly.map(r => r.Sales), type: 'scatter', mode: 'lines', name: 'Weekly sales', line: { color: COLORS[0], width: 2 } },
    markers(weekly.filter(r => r.isolation_forest), 'Isolation Forest', '#fb7185', 'x'),
    markers(weekly.filter(r => r.z_score_anomaly), 'Z-score', '#2dd4bf', 'diamond')
  ] : [markers(anomalies, 'Flagged weeks', '#fb7185', 'x')];
  return <>
    <PageHeader eyebrow="INTELLIGENCE / MONITORING" title="Anomaly Report" subtitle={full ? 'Investigate unusual sales weeks detected by Isolation Forest and rolling Z-score.' : 'Investigate unusual sales weeks identified by the backend’s rolling Z-score method.'} />
    <div className="dq-kpis dq-kpis-three"><KPI label="Flagged weeks" value={number(anomalies.length)} note={full ? `Of ${weekly.length} historical weeks` : 'Returned by the anomaly API'} /><KPI label="Highest flagged revenue" value={highest === null ? '—' : usd(highest)} note="Across detected weeks" /><KPI label="Detection methods" value={full ? '2 methods' : 'Z-score'} note={full ? 'Isolation Forest + rolling Z-score' : '8-week rolling window · |Z| > 2'} /></div>
    <Panel title="Detected weekly anomalies" subtitle={full ? 'Use the legend to toggle the detection methods.' : 'Only flagged weeks are displayed, not the complete historical weekly series.'}>
      {(full ? weekly.length : anomalies.length) ? <Graph height={380} data={traces} layout={{ xaxis: { type: 'date' }, yaxis: { tickprefix: '$' }, margin: { l: 65, r: 20, t: 15, b: 90 } }} /> : <div className="dq-empty">No anomalies returned.</div>}
    </Panel>
    <Panel title="Flagged records" subtitle={`${rows.length} matching records`} action={<button className="dq-secondary" onClick={() => exportCsv('anomalies.csv', rows.map(r => ({...r, method: method(r)})), [{key:'Date',label:'Week ending'},{key:'Sales',label:'Sales'},{key:'method',label:'Detection method'}])}>Export CSV</button>}>
      <div className="dq-toolbar"><label>Search date<input placeholder="e.g. 2018-11" value={search} onChange={e => setSearch(e.target.value)} /></label><label>Sort by<select value={order} onChange={e => setOrder(e.target.value)}><option value="date">Date</option><option value="sales">Highest sales</option></select></label></div>
      <div className="dq-table-wrap"><table><thead><tr><th>Week ending</th><th>Sales revenue</th><th>Detection method</th></tr></thead><tbody>{rows.map(r => <tr key={r.Date}><td>{r.Date}</td><td>{usd(r.Sales)}</td><td><span className="dq-alert">{method(r)}</span></td></tr>)}{!rows.length && <tr><td colSpan={3}>No matching records</td></tr>}</tbody></table></div>
    </Panel>
  </>;
}

function DemandSegments() {
  const query = useApi(['/segments']);
  const [cluster, setCluster] = useState('all');
  const [search, setSearch] = useState('');
  if (query.loading || query.error || !query.data) return <Status query={query} />;
  const segments = query.data[0].segments;
  const clusters = [...new Set(segments.map(r => r.cluster))].sort((a,b) => a-b);
  const filtered = segments.filter(r => (cluster === 'all' || String(r.cluster) === cluster) && r.sub_category.toLowerCase().includes(search.toLowerCase()));
  const traces = clusters.filter(c => cluster === 'all' || String(c) === cluster).map((c) => {
    const pts = filtered.filter(r => r.cluster === c);
    return { x: pts.map(r => r.x), y: pts.map(r => r.y), text: pts.map(r => r.sub_category), customdata: pts.map(r => r.total_sales), type: 'scatter', mode: 'markers+text', textposition: 'top center', name: `Cluster ${c + 1}`, marker: { size: 13, color: COLORS[clusters.indexOf(c) % COLORS.length], line: { color: '#0b1120', width: 1 } }, hovertemplate: '%{text}<br>Revenue: $%{customdata:,.2f}<extra></extra>' };
  });
  return <>
    <PageHeader eyebrow="INTELLIGENCE / SEGMENTATION" title="Product Demand Segments" subtitle="Explore K-Means groups and the PCA representation of product subcategories." />
    <div className="dq-kpis dq-kpis-three"><KPI label="Product subcategories" value={number(segments.length)} note="All product groups" /><KPI label="Demand clusters" value={clusters.length} note="K-Means groups" /><KPI label="Matching subcategories" value={filtered.length} note="Current filters" /></div>
    <Panel title="Product segmentation map" subtitle="Select a cluster or search for a subcategory. Hover for revenue details.">
      <div className="dq-toolbar"><label>Cluster<select value={cluster} onChange={e => setCluster(e.target.value)}><option value="all">All clusters</option>{clusters.map(c => <option value={c} key={c}>Cluster {c + 1}</option>)}</select></label><label>Search products<input value={search} onChange={e => setSearch(e.target.value)} placeholder="e.g. Chairs" /></label></div>
      {filtered.length ? <Graph height={470} data={traces} layout={{ xaxis: { title: {text:'Principal component 1'} }, yaxis: { title: {text:'Principal component 2'} }, margin: { l: 65, r: 45, t: 35, b: 100 } }} /> : <div className="dq-empty">No matching products.</div>}
    </Panel>
    <Panel title="Product metrics" subtitle="Cluster numbers are identifiers, not rankings." action={<button className="dq-secondary" onClick={() => exportCsv('product-segments.csv', filtered.map(r => ({...r, cluster: r.cluster + 1})), [{key:'sub_category',label:'Subcategory'},{key:'cluster',label:'Cluster'},{key:'total_sales',label:'Total revenue'},{key:'growth',label:'Growth %'},{key:'volatility',label:'Volatility'},{key:'avg_sales',label:'Average sale'}])}>Export CSV</button>}>
      <div className="dq-table-wrap"><table><thead><tr><th>Subcategory</th><th>Cluster</th><th>Total revenue</th><th>Growth</th><th>Volatility</th><th>Average sale</th></tr></thead><tbody>{[...filtered].sort((a,b) => b.total_sales-a.total_sales).map(r => <tr key={r.sub_category}><td>{r.sub_category}</td><td><span className="dq-cluster" style={{color: COLORS[clusters.indexOf(r.cluster) % COLORS.length]}}>Cluster {r.cluster + 1}</span></td><td>{usd(r.total_sales)}</td><td className={r.growth >= 0 ? 'dq-positive' : 'dq-negative'}>{pct(r.growth)}</td><td>{usd(r.volatility)}</td><td>{usd(r.avg_sales)}</td></tr>)}{!filtered.length && <tr><td colSpan={6}>No matching products</td></tr>}</tbody></table></div>
    </Panel>
  </>;
}

const navigation = [
  { to: '/', icon: '▦', label: 'Sales Overview' },
  { to: '/forecast', icon: '↗', label: 'Forecast Explorer' },
  { to: '/anomalies', icon: '∿', label: 'Anomaly Report' },
  { to: '/segments', icon: '◈', label: 'Demand Segments' }
];

export default function App() {
  return <BrowserRouter><div className="dq-shell">
    <aside className="dq-sidebar"><div className="dq-brand"><div className="dq-brand-mark">▥</div><div><strong>DemandIQ</strong><small>SALES INTELLIGENCE</small></div></div>
      <div className="dq-nav-title">WORKSPACE</div><nav aria-label="Dashboard navigation">{navigation.map(item => <NavLink end={item.to === '/'} key={item.to} to={item.to} className={({isActive}) => `dq-nav-link${isActive ? ' active' : ''}`}><span aria-hidden="true">{item.icon}</span>{item.label}</NavLink>)}</nav>
      <div className="dq-sidebar-footer"><div>SALES FORECASTING SYSTEM</div><small>React · FastAPI · Machine Learning</small></div>
    </aside>
    <main className="dq-main"><div className="dq-topbar"><span>Analytics workspace</span><span className="dq-tag">Superstore dataset</span></div><div className="dq-content"><Routes><Route path="/" element={<Overview />} /><Route path="/forecast" element={<ForecastExplorer />} /><Route path="/anomalies" element={<AnomalyReport />} /><Route path="/segments" element={<DemandSegments />} /><Route path="*" element={<Navigate to="/" replace />} /></Routes><footer className="dq-footer">DemandIQ · Sales Forecasting &amp; Demand Intelligence System</footer></div></main>
  </div></BrowserRouter>;
}
