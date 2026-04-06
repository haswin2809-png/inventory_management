/* ===================================================
   FILE: whatif.js
   PURPOSE: All What-If Analysis logic
            Goal Seek, Scenario Manager, Sensitivity Table
   REQUIRES: charts.js, db.js
   =================================================== */

let localScenarios = []; // In-memory scenario list

// ─────────────────────────────────────────────────────────
// 1. GOAL SEEK
//    Calculates required sell price to achieve target profit
//    Formula: SellPrice = (TargetProfit / Units) + BuyPrice
//    (Same logic as Excel's Goal Seek)
// ─────────────────────────────────────────────────────────
function runGoalSeek() {
  const buy          = Number(document.getElementById('gs-buy').value          || 0);
  const targetProfit = Number(document.getElementById('gs-target-profit').value || 0);
  const units        = Number(document.getElementById('gs-units').value         || 1);

  if (units <= 0) { showToast('Units must be > 0', 'warning'); return; }

  // Goal Seek Formula:
  // TotalProfit = (SellPrice - BuyPrice) × Units
  // SellPrice = (TargetProfit / Units) + BuyPrice
  const profitPerUnit = targetProfit / units;
  const sellPrice     = profitPerUnit + buy;
  const margin        = buy > 0 ? ((profitPerUnit / buy) * 100).toFixed(1) : 0;
  const revenue       = sellPrice * units;

  document.getElementById('gs-sell-price').textContent  = `₹${sellPrice.toFixed(2)}`;
  document.getElementById('gs-profit-unit').textContent = `₹${profitPerUnit.toFixed(2)}`;
  document.getElementById('gs-margin').textContent      = `${margin}%`;
  document.getElementById('gs-revenue').textContent     = `₹${revenue.toFixed(2)}`;

  // Chart: show revenue, cost, profit breakdown
  const canvas = document.getElementById('chart-goal-seek');
  if (!canvas) return;

  if (chartInstances['chart-goal-seek']) chartInstances['chart-goal-seek'].destroy();
  const ctx = canvas.getContext('2d');
  chartInstances['chart-goal-seek'] = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: ['Total Cost', 'Target Profit', 'Total Revenue'],
      datasets: [{
        label: '₹ Value',
        data: [
          parseFloat((buy * units).toFixed(2)),
          parseFloat(targetProfit.toFixed(2)),
          parseFloat(revenue.toFixed(2))
        ],
        backgroundColor: ['rgba(239,68,68,0.7)', 'rgba(16,185,129,0.7)', 'rgba(79,70,229,0.7)'],
        borderRadius: 6,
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
// 2. SCENARIO MANAGER
// ─────────────────────────────────────────────────────────

/**
 * Opens the scenario form (it's always visible — just scroll)
 */
function addScenario() {
  document.getElementById('sc-name').focus();
  document.getElementById('sc-name').value = '';
  document.getElementById('sc-sales-change').value  = '10';
  document.getElementById('sc-buy-change').value    = '0';
  document.getElementById('sc-demand-change').value = '5';
}

/**
 * Runs a scenario simulation and adds it to the table
 * Base values are fetched from products in Firebase
 */
async function runScenario() {
  const name        = document.getElementById('sc-name').value.trim() || 'Scenario ' + (localScenarios.length + 1);
  const salesChange  = Number(document.getElementById('sc-sales-change').value  || 0);
  const buyChange    = Number(document.getElementById('sc-buy-change').value    || 0);
  const demandChange = Number(document.getElementById('sc-demand-change').value || 0);

  // Get current products to use as base
  const products = await getProducts();

  // Calculate baseline
  let baseRevenue = 0, baseCost = 0;
  products.forEach(p => {
    const stock = Number(p.currentStock ?? p.initialStock ?? 0);
    baseRevenue += Number(p.sellPrice || 0) * stock;
    baseCost    += Number(p.buyPrice  || 0) * stock;
  });
  const baseProfit = baseRevenue - baseCost;

  // Apply scenario changes (percentage adjustments)
  // Formula: NewValue = BaseValue × (1 + ChangePercent/100)
  const adjRevenue = baseRevenue * (1 + salesChange  / 100) * (1 + demandChange / 100);
  const adjCost    = baseCost    * (1 + buyChange    / 100);
  const adjProfit  = adjRevenue  - adjCost;
  const impact     = adjProfit - baseProfit;

  const scenario = {
    name,
    salesChange,
    buyChange,
    demandChange,
    baseRevenue:  baseRevenue.toFixed(2),
    baseProfit:   baseProfit.toFixed(2),
    adjRevenue:   adjRevenue.toFixed(2),
    adjProfit:    adjProfit.toFixed(2),
    impact:       impact.toFixed(2),
    createdAt:    new Date().toLocaleDateString('en-IN'),
  };

  localScenarios.push(scenario);
  renderScenariosTable();
  renderScenarioChart();

  // Save to Firebase
  try {
    await saveScenario({ name, salesChange, buyChange, demandChange, adjRevenue: scenario.adjRevenue, adjProfit: scenario.adjProfit });
    showToast('✅ Scenario saved!', 'success');
  } catch (e) {
    showToast('⚠️ Scenario saved locally only (DB error)', 'warning');
  }
}

function renderScenariosTable() {
  const tbody = document.getElementById('scenarios-tbody');
  if (!localScenarios.length) {
    tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted">No scenarios yet.</td></tr>';
    return;
  }
  tbody.innerHTML = localScenarios.map((s, i) => {
    const impact = Number(s.impact);
    const impactBadge = impact >= 0
      ? `<span class="badge badge-success">+₹${impact.toFixed(0)}</span>`
      : `<span class="badge badge-danger">-₹${Math.abs(impact).toFixed(0)}</span>`;
    return `<tr>
      <td><strong>${s.name}</strong></td>
      <td>${s.salesChange > 0 ? '+' : ''}${s.salesChange}%</td>
      <td>${s.buyChange   > 0 ? '+' : ''}${s.buyChange}%</td>
      <td>${s.demandChange > 0 ? '+' : ''}${s.demandChange}%</td>
      <td>₹${Number(s.adjRevenue).toLocaleString()}</td>
      <td class="${Number(s.adjProfit) >= 0 ? 'text-success' : 'text-danger'}">₹${Number(s.adjProfit).toLocaleString()}</td>
      <td>${impactBadge}</td>
      <td><button class="btn btn-sm btn-danger" onclick="removeScenario(${i})">🗑️</button></td>
    </tr>`;
  }).join('');
}

function removeScenario(index) {
  localScenarios.splice(index, 1);
  renderScenariosTable();
  renderScenarioChart();
}

function renderScenarioChart() {
  if (!localScenarios.length) return;
  const canvas = document.getElementById('chart-scenarios');
  if (!canvas) return;

  if (chartInstances['chart-scenarios']) chartInstances['chart-scenarios'].destroy();
  const ctx = canvas.getContext('2d');
  chartInstances['chart-scenarios'] = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: localScenarios.map(s => s.name),
      datasets: [
        {
          label: 'Projected Revenue (₹)',
          data: localScenarios.map(s => Number(s.adjRevenue)),
          backgroundColor: 'rgba(79,70,229,0.7)',
          borderRadius: 4,
        },
        {
          label: 'Projected Profit (₹)',
          data: localScenarios.map(s => Number(s.adjProfit)),
          backgroundColor: 'rgba(16,185,129,0.7)',
          borderRadius: 4,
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
// 3. SENSITIVITY ANALYSIS — DATA TABLE
//    Shows how profit changes across sell price & unit combinations
// ─────────────────────────────────────────────────────────
function renderSensitivityTable() {
  const buyPrice = Number(document.getElementById('sens-buy').value  || 100);
  const baseUnits = Number(document.getElementById('sens-units').value || 100);

  // Sell prices: from 80% to 150% of buy price in 10% steps
  const sellMultipliers  = [0.8, 0.9, 1.0, 1.1, 1.2, 1.3, 1.4, 1.5];
  // Unit multipliers: from 50% to 150%
  const unitMultipliers  = [0.5, 0.75, 1.0, 1.25, 1.5];

  let html = `
    <table>
      <thead>
        <tr>
          <th style="background:var(--primary);color:white;">Sell/Buy →<br>Units ↓</th>
          ${sellMultipliers.map(m => `<th>${(m*100).toFixed(0)}% = ₹${(buyPrice*m).toFixed(0)}</th>`).join('')}
        </tr>
      </thead>
      <tbody>
  `;

  unitMultipliers.forEach(um => {
    const units = Math.round(baseUnits * um);
    html += `<tr><th style="background:var(--bg3);">${units} units</th>`;
    sellMultipliers.forEach(sm => {
      const sell   = buyPrice * sm;
      const profit = (sell - buyPrice) * units;
      const isPos  = profit >= 0;
      const intense = Math.min(Math.abs(profit) / (buyPrice * baseUnits * 0.5), 1);
      const bg = isPos
        ? `rgba(16,185,129,${0.1 + intense * 0.4})`
        : `rgba(239,68,68,${0.1 + intense * 0.4})`;
      html += `<td style="background:${bg};text-align:center;font-family:var(--mono);font-size:0.8rem;">
        ${isPos ? '+' : ''}₹${profit.toFixed(0)}
      </td>`;
    });
    html += '</tr>';
  });

  html += '</tbody></table>';
  const wrapper = document.getElementById('sensitivity-table-wrapper');
  if (wrapper) wrapper.innerHTML = html;
}

// ─────────────────────────────────────────────────────────
// 4. LOAD SAVED SCENARIOS FROM FIREBASE
// ─────────────────────────────────────────────────────────
async function loadSavedScenarios() {
  const tbody = document.getElementById('saved-scenarios-tbody');
  if (!tbody) return;
  try {
    const scenarios = await getScenarios();
    if (!scenarios.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">No saved scenarios yet.</td></tr>';
      return;
    }
    tbody.innerHTML = scenarios.map(s => `<tr>
      <td><strong>${s.name}</strong></td>
      <td>${s.salesChange || 0}%</td>
      <td>${s.buyChange   || 0}%</td>
      <td>${s.demandChange || 0}%</td>
      <td class="text-muted text-sm">${s.createdAt?.toDate ? s.createdAt.toDate().toLocaleDateString('en-IN') : '—'}</td>
    </tr>`).join('');
  } catch (e) {
    tbody.innerHTML = '<tr><td colspan="5" class="text-center text-danger">Error loading scenarios.</td></tr>';
  }
}

// ─────────────────────────────────────────────────────────
// 5. EXPORT SCENARIOS TO EXCEL
// ─────────────────────────────────────────────────────────
function exportScenariosToExcel() {
  if (!localScenarios.length) {
    showToast('⚠️ No scenarios to export. Run some scenarios first.', 'warning');
    return;
  }
  const data = localScenarios.map(s => ({
    'Scenario Name':       s.name,
    'Sales Change (%)':    s.salesChange,
    'Buy Price Change (%)': s.buyChange,
    'Demand Change (%)':   s.demandChange,
    'Projected Revenue (₹)': s.adjRevenue,
    'Projected Profit (₹)':  s.adjProfit,
    'Impact vs Baseline (₹)': s.impact,
    'Date':                s.createdAt,
  }));
  const ws  = XLSX.utils.json_to_sheet(data);
  const wb  = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Scenario Manager');
  XLSX.writeFile(wb, 'InvenTrack_Scenarios.xlsx');
  showToast('✅ Scenarios exported to Excel!', 'success');
}