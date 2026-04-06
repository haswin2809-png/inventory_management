/* ===================================================
   FILE: charts.js
   PURPOSE: All Chart.js chart rendering
            Called from dashboard.html and reports.html
   REQUIRES: Chart.js loaded in HTML
   =================================================== */

// Global chart instances — stored so we can destroy/recreate them
const chartInstances = {};

// ─────────────────────────────────────────────────────────
// HELPER: Create or update a chart (prevents duplicate canvas error)
// ─────────────────────────────────────────────────────────
function makeChart(id, config) {
  if (chartInstances[id]) {
    chartInstances[id].destroy(); // Destroy old chart first
  }
  const canvas = document.getElementById(id);
  if (!canvas) return; // Canvas doesn't exist on this page
  const ctx = canvas.getContext('2d');
  chartInstances[id] = new Chart(ctx, config);
  return chartInstances[id];
}

// ─────────────────────────────────────────────────────────
// THEME COLORS (matches style.css variables)
// ─────────────────────────────────────────────────────────
const C = {
  primary:  '#4f46e5',
  accent:   '#06b6d4',
  success:  '#10b981',
  warning:  '#f59e0b',
  danger:   '#ef4444',
  purple:   '#a855f7',
  text:     '#94a3b8',
  border:   '#334155',
  bg:       'rgba(30,41,59,0.8)',
};

// Chart.js global defaults
Chart.defaults.color            = C.text;
Chart.defaults.borderColor      = C.border;
Chart.defaults.plugins.legend.labels.color = C.text;

// ─────────────────────────────────────────────────────────
// 1. SALES TREND LINE CHART
//    Shows monthly sales values over time
// ─────────────────────────────────────────────────────────
function renderSalesTrendChart(products) {
  // Generate sample monthly data from products
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const data   = months.map((_, i) => {
    // Simulate monthly sales using product sell prices
    return products.reduce((sum, p) => {
      const sell  = Number(p.sellPrice || 0);
      const stock = Number(p.currentStock ?? p.initialStock ?? 0);
      return sum + sell * stock * (0.05 + Math.random() * 0.1); // simulate % sold per month
    }, 0);
  }).map(v => parseFloat(v.toFixed(2)));

  // Calculate moving average for trend line
  const trendLine = movingAverage(data, 3);

  makeChart('chart-sales-trend', {
    type: 'line',
    data: {
      labels: months,
      datasets: [
        {
          label: 'Sales (₹)',
          data: data,
          borderColor: C.primary,
          backgroundColor: 'rgba(79,70,229,0.1)',
          fill: true,
          tension: 0.4,
          pointRadius: 4,
          pointHoverRadius: 6,
        },
        {
          label: '3-Month Moving Avg',
          data: trendLine,
          borderColor: C.accent,
          borderDash: [6, 3],
          fill: false,
          tension: 0.4,
          pointRadius: 2,
        }
      ]
    },
    options: {
      responsive: true,
      plugins: { legend: { position: 'top' } },
      scales: {
        y: {
          beginAtZero: true,
          ticks: { callback: v => '₹' + v.toFixed(0) }
        }
      }
    }
  });
}

// ─────────────────────────────────────────────────────────
// 2. PROFIT BAR CHART (by Category)
// ─────────────────────────────────────────────────────────
function renderProfitBarChart(products) {
  // Group products by category and calculate total profit per category
  const catMap = {};
  products.forEach(p => {
    const cat    = p.category || 'Uncategorized';
    const profit = (Number(p.sellPrice || 0) - Number(p.buyPrice || 0)) * Number(p.currentStock ?? p.initialStock ?? 0);
    catMap[cat]  = (catMap[cat] || 0) + profit;
  });
  const labels = Object.keys(catMap);
  const data   = Object.values(catMap).map(v => parseFloat(v.toFixed(2)));

  makeChart('chart-profit-bar', {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Profit (₹)',
        data,
        backgroundColor: [C.primary, C.accent, C.success, C.warning, C.danger, C.purple],
        borderRadius: 6,
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: {
        y: {
          beginAtZero: true,
          ticks: { callback: v => '₹' + v }
        }
      }
    }
  });
}

// ─────────────────────────────────────────────────────────
// 3. STOCK DISTRIBUTION PIE CHART
// ─────────────────────────────────────────────────────────
function renderStockPieChart(products) {
  // Group by category — show how stock is distributed
  const catMap = {};
  products.forEach(p => {
    const cat   = p.category || 'Uncategorized';
    const stock = Number(p.currentStock ?? p.initialStock ?? 0);
    catMap[cat] = (catMap[cat] || 0) + stock;
  });

  makeChart('chart-stock-pie', {
    type: 'doughnut',
    data: {
      labels: Object.keys(catMap),
      datasets: [{
        data: Object.values(catMap),
        backgroundColor: [C.primary, C.accent, C.success, C.warning, C.danger, C.purple, '#ec4899'],
        borderWidth: 2,
        borderColor: '#1e293b',
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { position: 'bottom' },
        tooltip: {
          callbacks: {
            label: ctx => ` ${ctx.label}: ${ctx.parsed} units (${((ctx.parsed / ctx.dataset.data.reduce((a,b)=>a+b,0))*100).toFixed(1)}%)`
          }
        }
      }
    }
  });
}

// ─────────────────────────────────────────────────────────
// 4. INCOMING vs OUTGOING CHART
// ─────────────────────────────────────────────────────────
function renderInOutChart(incoming, outgoing) {
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  // Aggregate by month
  function aggByMonth(records) {
    const agg = Array(12).fill(0);
    records.forEach(r => {
      const d = r.date ? new Date(r.date) : null;
      if (d) agg[d.getMonth()] += Number(r.quantity || 0);
    });
    return agg;
  }
  const inData  = aggByMonth(incoming);
  const outData = aggByMonth(outgoing);

  makeChart('chart-in-out', {
    type: 'bar',
    data: {
      labels: months,
      datasets: [
        { label: 'Incoming', data: inData,  backgroundColor: 'rgba(16,185,129,0.7)', borderRadius: 4 },
        { label: 'Outgoing', data: outData, backgroundColor: 'rgba(239,68,68,0.7)',  borderRadius: 4 }
      ]
    },
    options: {
      responsive: true,
      plugins: { legend: { position: 'top' } },
      scales: { y: { beginAtZero: true } }
    }
  });
}

// ─────────────────────────────────────────────────────────
// 5. TOP PRODUCTS BAR CHART (by Sales Value)
// ─────────────────────────────────────────────────────────
function renderTopProductsChart(products) {
  const sorted = [...products]
    .map(p => ({
      name:     (p.name || p.productName || 'Product').substring(0, 12),
      salesVal: Number(p.sellPrice || 0) * Number(p.currentStock ?? p.initialStock ?? 0)
    }))
    .sort((a, b) => b.salesVal - a.salesVal)
    .slice(0, 8); // Top 8

  makeChart('chart-top-products', {
    type: 'bar',
    data: {
      labels: sorted.map(p => p.name),
      datasets: [{
        label: 'Sales Value (₹)',
        data: sorted.map(p => p.salesVal.toFixed(2)),
        backgroundColor: 'rgba(79,70,229,0.7)',
        borderRadius: 4,
      }]
    },
    options: {
      indexAxis: 'y', // Horizontal bar
      responsive: true,
      plugins: { legend: { display: false } },
      scales: { x: { beginAtZero: true, ticks: { callback: v => '₹' + v } } }
    }
  });
}

// ─────────────────────────────────────────────────────────
// 6. MONTHLY REVENUE CHART
// ─────────────────────────────────────────────────────────
function renderMonthlyRevenueChart(products) {
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  // Simulated monthly revenue based on product values
  const totalBase = products.reduce((s, p) =>
    s + Number(p.sellPrice || 0) * Number(p.currentStock ?? p.initialStock ?? 0), 0);

  const revenue = months.map((_, i) => {
    const factor = [0.06,0.07,0.08,0.09,0.10,0.09,0.08,0.07,0.08,0.09,0.10,0.09][i];
    return parseFloat((totalBase * factor).toFixed(2));
  });

  makeChart('chart-monthly-revenue', {
    type: 'line',
    data: {
      labels: months,
      datasets: [{
        label: 'Revenue (₹)',
        data: revenue,
        borderColor: C.success,
        backgroundColor: 'rgba(16,185,129,0.1)',
        fill: true,
        tension: 0.4,
        pointBackgroundColor: C.success,
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: { y: { beginAtZero: true, ticks: { callback: v => '₹' + v } } }
    }
  });
}

// ─────────────────────────────────────────────────────────
// 7. SALES FORECAST CHART (with Moving Avg + Exp Smoothing)
// ─────────────────────────────────────────────────────────
function renderForecastChart(products) {
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec','Jan*','Feb*','Mar*'];
  const histLen = 12;

  const totalBase = products.reduce((s, p) =>
    s + Number(p.sellPrice || 0) * Number(p.currentStock ?? p.initialStock ?? 0), 0);

  const actual = Array.from({ length: histLen }, (_, i) => {
    const f = [0.06,0.07,0.08,0.09,0.10,0.09,0.08,0.07,0.08,0.09,0.10,0.09][i];
    return parseFloat((totalBase * f).toFixed(2));
  });

  // Forecast next 3 months using exponential smoothing
  const smoothed = exponentialSmoothing(actual, 0.4);
  const last     = smoothed[smoothed.length - 1];
  const forecast = [last * 1.02, last * 1.04, last * 1.05].map(v => parseFloat(v.toFixed(2)));

  const allActual  = [...actual, null, null, null];
  const allForecast = [...Array(histLen).fill(null), ...forecast];

  makeChart('chart-forecast', {
    type: 'line',
    data: {
      labels: months,
      datasets: [
        {
          label: 'Actual Sales',
          data: allActual,
          borderColor: C.primary,
          backgroundColor: 'rgba(79,70,229,0.1)',
          fill: true,
          tension: 0.4,
        },
        {
          label: 'Forecast',
          data: allForecast,
          borderColor: C.warning,
          borderDash: [6, 3],
          backgroundColor: 'rgba(245,158,11,0.1)',
          fill: true,
          tension: 0.4,
        }
      ]
    },
    options: {
      responsive: true,
      plugins: { legend: { position: 'top' } },
      scales: { y: { beginAtZero: true, ticks: { callback: v => '₹' + v } } }
    }
  });
}

// ─────────────────────────────────────────────────────────
// MASTER FUNCTION — Call all charts at once
// ─────────────────────────────────────────────────────────
function renderAllCharts(products, incoming = [], outgoing = []) {
  if (!products || products.length === 0) return;
  renderSalesTrendChart(products);
  renderProfitBarChart(products);
  renderStockPieChart(products);
  renderInOutChart(incoming, outgoing);
  renderTopProductsChart(products);
  renderMonthlyRevenueChart(products);
  renderForecastChart(products);
}