/* ===================================================
   FILE: export.js
   PURPOSE: All export functions — Excel (12 sheets + Dashboard Charts),
            CSV, PDF. Charts embedded as real PNG images via ExcelJS.
   =================================================== */

// ─────────────────────────────────────────────────────────
// HELPER: Capture a Chart.js canvas → high-res base64 PNG
// Draws on dark background so charts look correct in Excel
// ─────────────────────────────────────────────────────────
function captureChart(canvasId) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return null;
  try {
    const SCALE  = 3;                              // 3× resolution for crisp Excel images
    const W      = (canvas.offsetWidth  || canvas.width  || 900);
    const H      = (canvas.offsetHeight || canvas.height || 400);
    const off    = document.createElement('canvas');
    off.width    = W * SCALE;
    off.height   = H * SCALE;
    const ctx    = off.getContext('2d');
    ctx.scale(SCALE, SCALE);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(canvas, 0, 0, W, H);
    const base64 = off.toDataURL('image/png').split(',')[1];
    return { base64, origW: W, origH: H };
  } catch (e) {
    console.warn('captureChart failed for', canvasId, e);
    return null;
  }
}

// ─────────────────────────────────────────────────────────
// HELPER: ExcelJS row/col to EMU (English Metric Units)
// ExcelJS addImage uses col/row offsets in fractions
// One column ≈ 96px → we compute anchor from pixel size
// ─────────────────────────────────────────────────────────
function pxToEmu(px) { return Math.round(px * 9525); }   // 1px = 9525 EMU

// ─────────────────────────────────────────────────────────
// STYLE HELPERS for ExcelJS
// ─────────────────────────────────────────────────────────
const XS = {
  hdr:  (argb = 'FF4F46E5') => ({
    font:      { bold: true, color: { argb: 'FFFFFFFF' }, size: 10, name: 'Calibri' },
    fill:      { type: 'pattern', pattern: 'solid', fgColor: { argb } },
    alignment: { horizontal: 'center', vertical: 'middle' },
    border:    { bottom: { style: 'thin', color: { argb: 'FF334155' } } }
  }),
  row: (even) => ({
    font:      { color: { argb: 'FFE2E8F0' }, size: 9, name: 'Calibri' },
    fill:      { type: 'pattern', pattern: 'solid', fgColor: { argb: even ? 'FF1E293B' : 'FF273549' } },
    alignment: { vertical: 'middle' }
  }),
  title: () => ({
    font:      { bold: true, color: { argb: 'FFFFFFFF' }, size: 16, name: 'Calibri' },
    fill:      { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4F46E5' } },
    alignment: { horizontal: 'center', vertical: 'middle' }
  }),
  sub: () => ({
    font:      { italic: true, color: { argb: 'FF94A3B8' }, size: 9, name: 'Calibri' },
    fill:      { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } },
    alignment: { horizontal: 'center', vertical: 'middle' }
  }),
  sectionHdr: (argb = 'FF334155') => ({
    font:      { bold: true, color: { argb: 'FFFFFFFF' }, size: 10, name: 'Calibri' },
    fill:      { type: 'pattern', pattern: 'solid', fgColor: { argb } },
    alignment: { horizontal: 'left', vertical: 'middle' }
  }),
  apply(cell, style) {
    if (style.font)      cell.font      = style.font;
    if (style.fill)      cell.fill      = style.fill;
    if (style.alignment) cell.alignment = style.alignment;
    if (style.border)    cell.border    = style.border;
    if (style.numFmt)    cell.numFmt    = style.numFmt;
  }
};

function applySheetTitle(ws, text, cols) {
  ws.mergeCells(1, 1, 1, cols);
  const c = ws.getCell(1, 1);
  c.value = text;
  XS.apply(c, XS.title());
  ws.getRow(1).height = 36;
  ws.mergeCells(2, 1, 2, cols);
  const c2 = ws.getCell(2, 1);
  c2.value = 'Generated: ' + new Date().toLocaleString('en-IN') + '  |  InvenTrack Inventory Management';
  XS.apply(c2, XS.sub());
  ws.getRow(2).height = 18;
  ws.getRow(3).height = 8;
}

function applyHeaderRow(ws, row, headers, argb) {
  headers.forEach((h, i) => {
    const cell = row.getCell(i + 1);
    cell.value = h;
    XS.apply(cell, XS.hdr(argb));
  });
  row.height = 22;
}

// ─────────────────────────────────────────────────────────
// MAIN: EXPORT FULL 12-SHEET EXCEL  (SheetJS for data sheets)
// + SEPARATE Dashboard Charts Excel  (ExcelJS for images)
// Called from "Full Excel (12 sheets)" button
// ─────────────────────────────────────────────────────────
async function exportToExcel() {
  showToast('⏳ Building 12-sheet Excel workbook...', 'info');

  const products = await getProducts();
  const incoming = await getIncomingStock();
  const outgoing = await getOutgoingStock();
  const kpi      = calculateKPIs(products);
  const totalIn  = incoming.reduce((s, r) => s + Number(r.quantity || 0), 0);
  const totalOut = outgoing.reduce((s, r) => s + Number(r.quantity || 0), 0);
  const wb       = XLSX.utils.book_new();

  // ── Sheet 1: Dashboard Summary ──────────────────────────
  const profitMargin = Number(kpi.totalPurchaseVal) > 0
    ? ((Number(kpi.totalProfit) / Number(kpi.totalPurchaseVal)) * 100).toFixed(1) : 0;
  const roi = profitMargin;
  const catMap = {};
  products.forEach(p => {
    const c = p.category || 'Other', b = Number(p.buyPrice || 0), s = Number(p.sellPrice || 0),
          st = Number(p.currentStock || p.initialStock || 0);
    if (!catMap[c]) catMap[c] = { count:0, stock:0, buyVal:0, sellVal:0, profit:0 };
    catMap[c].count++; catMap[c].stock += st; catMap[c].buyVal += b*st;
    catMap[c].sellVal += s*st; catMap[c].profit += (s-b)*st;
  });
  const topCat = Object.entries(catMap).sort((a, b) => b[1].profit - a[1].profit)[0];

  const summary = [
    ['InvenTrack — Full Inventory & Sales Report', '', ''],
    ['Generated', new Date().toLocaleString('en-IN'), ''],
    ['', '', ''],
    ['═══ INVENTORY KPIs ═══', 'Value', 'Unit'],
    ['Total Products',         kpi.totalProducts,               'items'],
    ['Total Stock Units',      Number(kpi.totalStock),           'units'],
    ['Total Incoming',         totalIn,                          'units'],
    ['Total Outgoing',         totalOut,                         'units'],
    ['Net Stock Movement',     totalIn - totalOut,               'units'],
    ['', '', ''],
    ['═══ FINANCIALS ═══', '', ''],
    ['Total Sales Value (MRP)', Number(kpi.totalSalesVal),       '₹'],
    ['Total Purchase Cost',     Number(kpi.totalPurchaseVal),    '₹'],
    ['Total Profit',            Number(kpi.totalProfit),         '₹'],
    ['Profit Margin %',         profitMargin + '%',              ''],
    ['ROI',                     roi + '%',                       ''],
    ['Holding Cost (2%)',        +(Number(kpi.totalPurchaseVal)*0.02).toFixed(2), '₹'],
    ['', '', ''],
    ['═══ ALERTS ═══', '', ''],
    ['Low Stock Items',         kpi.lowStock,                    'items'],
    ['Out of Stock Items',      kpi.outOfStock,                  'items'],
    ['Top Category (Profit)',   topCat ? topCat[0] : '—',        ''],
  ];
  const ws1 = XLSX.utils.aoa_to_sheet(summary);
  ws1['!cols'] = [{ wch: 30 }, { wch: 20 }, { wch: 10 }];
  XLSX.utils.book_append_sheet(wb, ws1, '1. Dashboard Summary');

  // ── Sheet 2: Product Details ─────────────────────────────
  const prodRows = products.map((p, i) => {
    const b = Number(p.buyPrice || 0), s = Number(p.sellPrice || 0),
          st = Number(p.currentStock || p.initialStock || 0);
    return {
      'No': i+1, 'Product ID': p.productId||'', 'Name': p.name||'',
      'Category': p.category||'', 'Supplier': p.supplier||'',
      'Buy Price': b, 'Sell Price': s, 'Profit/Unit': +(s-b).toFixed(2),
      'Margin%': b>0 ? (((s-b)/b)*100).toFixed(1)+'%' : '0%',
      'Stock': st, 'Min Stock': Number(p.minStock||0), 'Reorder Level': Number(p.reorderLevel||0),
      'Sales Value': +(s*st).toFixed(2), 'Purchase Value': +(b*st).toFixed(2),
      'Date Added': p.date||'',
      'Status': st===0 ? 'Out of Stock' : st<=Number(p.minStock||0) ? 'Low Stock' : 'In Stock'
    };
  });
  const ws2 = XLSX.utils.json_to_sheet(prodRows);
  ws2['!cols'] = Array(16).fill({ wch: 15 });
  ws2['!cols'][2] = { wch: 26 }; ws2['!cols'][4] = { wch: 20 };
  XLSX.utils.book_append_sheet(wb, ws2, '2. Product Details');

  // ── Sheet 3: Profit Analysis ─────────────────────────────
  const profitRows = products.map(p => {
    const b = Number(p.buyPrice||0), s = Number(p.sellPrice||0),
          st = Number(p.currentStock||p.initialStock||0);
    return {
      'Product': p.name||'', 'Category': p.category||'',
      'Buy Price': b, 'Sell Price': s, 'Profit/Unit': +(s-b).toFixed(2),
      'Margin%': b>0 ? (((s-b)/b)*100).toFixed(1)+'%' : '0%',
      'Turnover Ratio': b>0 ? (s/b).toFixed(2) : '—',
      'Stock': st, 'Total Revenue': +(s*st).toFixed(2),
      'Total Cost': +(b*st).toFixed(2), 'Total Profit': +((s-b)*st).toFixed(2),
      'Status': s>=b ? 'Profit' : 'Loss'
    };
  });
  const ws3 = XLSX.utils.json_to_sheet(profitRows);
  XLSX.utils.book_append_sheet(wb, ws3, '3. Profit Analysis');

  // ── Sheet 4: Stock Analysis ───────────────────────────────
  const stockRows = products.map(p => {
    const s = Number(p.currentStock||p.initialStock||0), m = Number(p.minStock||0),
          r = Number(p.reorderLevel||0);
    return {
      'Product': p.name||'', 'Category': p.category||'', 'Supplier': p.supplier||'',
      'Current Stock': s, 'Min Stock': m, 'Reorder Level': r, 'Stock Gap': s-m,
      'Reorder Needed': s<=r ? 'YES' : 'No',
      'Holding Cost (₹)': +(Number(p.buyPrice||0)*s*0.02).toFixed(2),
      'Holding Value (₹)': +(Number(p.buyPrice||0)*s).toFixed(2),
      'Status': s===0 ? 'OUT OF STOCK' : s<=m ? 'LOW STOCK' : 'OK'
    };
  });
  const ws4 = XLSX.utils.json_to_sheet(stockRows);
  XLSX.utils.book_append_sheet(wb, ws4, '4. Stock Analysis');

  // ── Sheet 5: Category Pivot ───────────────────────────────
  const catRows = Object.entries(catMap).map(([c, d]) => ({
    'Category': c, 'Products': d.count, 'Total Stock': d.stock,
    'Buy Value': +d.buyVal.toFixed(2), 'Sales Value': +d.sellVal.toFixed(2),
    'Profit': +d.profit.toFixed(2),
    'Margin%': d.buyVal>0 ? ((d.profit/d.buyVal)*100).toFixed(1)+'%' : '0%'
  }));
  const ws5 = XLSX.utils.json_to_sheet(catRows);
  XLSX.utils.book_append_sheet(wb, ws5, '5. Category Pivot');

  // ── Sheet 6: Incoming Stock ───────────────────────────────
  const ws6 = XLSX.utils.json_to_sheet(incoming.length ? incoming.map((r,i) => ({
    'No': i+1, 'Date': r.date||'', 'Product': r.productName||r.productDocId||'',
    'Qty': Number(r.quantity||0), 'Supplier': r.supplier||''
  })) : [{ 'No data': 'No incoming records' }]);
  XLSX.utils.book_append_sheet(wb, ws6, '6. Incoming Stock');

  // ── Sheet 7: Outgoing Stock ───────────────────────────────
  const ws7 = XLSX.utils.json_to_sheet(outgoing.length ? outgoing.map((r,i) => ({
    'No': i+1, 'Date': r.date||'', 'Product': r.productName||r.productDocId||'',
    'Qty': Number(r.quantity||0), 'Customer': r.customer||''
  })) : [{ 'No data': 'No outgoing records' }]);
  XLSX.utils.book_append_sheet(wb, ws7, '7. Outgoing Stock');

  // ── Sheet 8: Monthly Sales ────────────────────────────────
  const ms = (typeof G_monthly !== 'undefined' && G_monthly && G_monthly.length > 0)
    ? G_monthly : (DEFAULT_MONTHLY_SALES || []);
  const revenues = ms.map(m => Number(m.revenue || 0));
  const ma3 = movingAverage(revenues, 3);
  const exp  = exponentialSmoothing(revenues, 0.3);
  const msRows = ms.map((m, i) => ({
    'Month': m.month, 'Revenue': m.revenue, 'Purchases': m.purchases,
    'Profit': m.profit, 'Units': m.units,
    '3-Month MA': ma3[i] || '', 'Exp Smoothing': exp[i] || '',
    'Growth%': i>0 ? ((m.revenue/ms[i-1].revenue-1)*100).toFixed(1)+'%' : '—'
  }));
  const ws8 = XLSX.utils.json_to_sheet(msRows);
  ws8['!cols'] = [{ wch:10 },{ wch:13 },{ wch:13 },{ wch:12 },{ wch:8 },{ wch:12 },{ wch:14 },{ wch:10 }];
  XLSX.utils.book_append_sheet(wb, ws8, '8. Monthly Sales');

  // ── Sheet 9: 6-Month Forecast ─────────────────────────────
  const fcast6 = linearForecast(revenues, 6);
  const fRows  = ['Jan-2026','Feb-2026','Mar-2026','Apr-2026','May-2026','Jun-2026'].map((m, i) => ({
    'Month': m, 'Forecast Revenue': fcast6[i],
    'Forecast Profit': +(fcast6[i]*0.32).toFixed(2),
    'Growth vs Last': i===0
      ? ((fcast6[0]/revenues[revenues.length-1]-1)*100).toFixed(1)+'%'
      : ((fcast6[i]/fcast6[i-1]-1)*100).toFixed(1)+'%'
  }));
  const ws9 = XLSX.utils.json_to_sheet(fRows);
  XLSX.utils.book_append_sheet(wb, ws9, '9. 6-Month Forecast');

  // ── Sheet 10: Budget Analysis ─────────────────────────────
  const bgt = await getBudget() || { totalBudget:2500000, spentBudget:1680000, categoryBudgets:{} };
  const budRows = [
    ['Budget Summary', ''], ['Total Budget', Number(bgt.totalBudget||0)],
    ['Spent', Number(bgt.spentBudget||0)],
    ['Remaining', Number(bgt.totalBudget||0)-Number(bgt.spentBudget||0)],
    ['Utilization', ((Number(bgt.spentBudget||0)/Number(bgt.totalBudget||1))*100).toFixed(1)+'%'],
    [''], ['Category', 'Budget (₹)', 'Spent (₹)', 'Remaining (₹)'],
    ...Object.entries(bgt.categoryBudgets||{}).map(([c, b]) => {
      const sp = products.filter(p => p.category===c)
        .reduce((s,p) => s+Number(p.buyPrice||0)*Number(p.currentStock||p.initialStock||0), 0);
      return [c, b, +sp.toFixed(0), +(b-sp).toFixed(0)];
    })
  ];
  const ws10 = XLSX.utils.aoa_to_sheet(budRows);
  ws10['!cols'] = [{ wch:22 },{ wch:16 },{ wch:16 },{ wch:16 }];
  XLSX.utils.book_append_sheet(wb, ws10, '10. Budget Analysis');

  // ── Sheet 11: Product Velocity ────────────────────────────
  const velRows = [...products].sort((a, b) =>
    Number(b.sellPrice||0)*Number(b.currentStock||b.initialStock||0) -
    Number(a.sellPrice||0)*Number(a.currentStock||a.initialStock||0)
  ).map((p, i, arr) => {
    const b = Number(p.buyPrice||0), s = Number(p.sellPrice||0),
          st = Number(p.currentStock||p.initialStock||0), total = arr.length;
    return {
      'Product': p.name||'', 'Category': p.category||'', 'Stock': st,
      'Sales Value': +(s*st).toFixed(2),
      'Margin%': b>0 ? (((s-b)/b)*100).toFixed(1)+'%' : '0%',
      'Turnover': b>0 ? (s/b).toFixed(2) : '—',
      'Velocity': i < total*0.25 ? 'Fast Moving' : i < total*0.75 ? 'Slow Moving' : 'Dead Stock'
    };
  });
  const ws11 = XLSX.utils.json_to_sheet(velRows);
  XLSX.utils.book_append_sheet(wb, ws11, '11. Product Velocity');

  // ── Sheet 12: Formula Reference ───────────────────────────
  const formulas = [
    ['InvenTrack — Excel Formula Reference', ''],
    [''],
    ['Formula', 'Definition / Excel Equivalent'],
    ['Profit/Unit',     '= Sell Price − Buy Price'],
    ['Total Profit',    '= Profit/Unit × Stock Units'],
    ['Profit Margin %', '= (Profit ÷ Buy Price) × 100'],
    ['Turnover Ratio',  '= Sell Price ÷ Buy Price'],
    ['ROI',             '= Total Profit ÷ Total Purchase Value × 100'],
    ['Moving Avg (3M)', '= AVERAGE(Bn, Bn-1, Bn-2)'],
    ['Exp Smoothing',   '= α × Actual + (1-α) × Previous Forecast'],
    ['Linear Forecast', '= Intercept + Slope × Period  (uses LINEST)'],
    ['Goal Seek Sell',  '= (Target Profit ÷ Units) + Buy Price'],
    ['Scenario Revenue','= Base Revenue × (1 + Sales Change%)'],
    ['Holding Cost',    '= Buy Price × Stock × 2%'],
    ['Sales Value',     '= Sell Price × Current Stock'],
  ];
  const ws12 = XLSX.utils.aoa_to_sheet(formulas);
  ws12['!cols'] = [{ wch:26 }, { wch:50 }];
  XLSX.utils.book_append_sheet(wb, ws12, '12. Formula Reference');

  XLSX.writeFile(wb, 'InvenTrack_Full_Report.xlsx');
  showToast('✅ 12-sheet Excel downloaded! Use "Charts Excel" button for charts with images.', 'success');
}

// ─────────────────────────────────────────────────────────
// EXPORT DASHBOARD CHARTS AS EXCEL  (ExcelJS — true image embed)
// Creates a properly formatted Excel with:
//   Sheet 1 — Dashboard Summary KPIs (styled cards)
//   Sheet 2 — Dashboard Charts (each chart perfectly fitted)
//   Sheet 3 — Product Details
//   ... + 5 more data sheets
// ─────────────────────────────────────────────────────────
async function exportDashboardChartsExcel() {
  showToast('⏳ Capturing charts & building Excel... please wait.', 'info');

  if (typeof ExcelJS === 'undefined') {
    showToast('❌ ExcelJS not loaded. Refresh and try again.', 'danger'); return;
  }

  // ── 1. Capture all chart canvases ─────────────────────────
  const CHART_LIST = [
    ['chart-trend',        '📈  Monthly Sales Trend & Forecast'],
    ['chart-mini-forecast','🔮  3-Month Revenue Forecast'],
    ['chart-profit-donut', '💰  Profit vs Purchase Cost'],
    ['chart-cat-profit',   '📊  Profit by Category'],
    ['chart-stock-pie',    '🥧  Stock Distribution by Category'],
    ['chart-inout',        '↕️  Incoming vs Outgoing by Month'],
    ['chart-top8',         '🏆  Top 8 Products by Sales Value'],
    ['chart-revcost',      '💵  Revenue vs Cost vs Profit'],
  ];

  const captured = [];
  for (const [id, title] of CHART_LIST) {
    const img = captureChart(id);
    if (img) captured.push({ id, title, img });
  }

  if (!captured.length) {
    showToast('⚠️ No charts found — open Dashboard and wait for charts to load first!', 'warning');
    return;
  }

  showToast(`📸 Captured ${captured.length} charts. Building Excel...`, 'info');

  // ── 2. Gather data ─────────────────────────────────────────
  const products = typeof G_products !== 'undefined' && G_products.length ? G_products : await getProducts();
  const incoming = typeof G_incoming !== 'undefined' ? G_incoming : await getIncomingStock();
  const outgoing = typeof G_outgoing !== 'undefined' ? G_outgoing : await getOutgoingStock();
  const budget   = typeof G_budget   !== 'undefined' && G_budget  ? G_budget  : await getBudget();
  const monthly  = typeof G_monthly  !== 'undefined' && G_monthly.length ? G_monthly : DEFAULT_MONTHLY_SALES;
  const kpi      = calculateKPIs(products);
  const totalIn  = incoming.reduce((s, r) => s + Number(r.quantity||0), 0);
  const totalOut = outgoing.reduce((s, r) => s + Number(r.quantity||0), 0);

  const catMap = {};
  products.forEach(p => {
    const c = p.category||'Other', b = Number(p.buyPrice||0),
          s = Number(p.sellPrice||0), st = Number(p.currentStock||p.initialStock||0);
    if (!catMap[c]) catMap[c] = { count:0, stock:0, buyVal:0, sellVal:0, profit:0 };
    catMap[c].count++; catMap[c].stock+=st; catMap[c].buyVal+=b*st;
    catMap[c].sellVal+=s*st; catMap[c].profit+=(s-b)*st;
  });
  const topCat  = Object.entries(catMap).sort((a,b) => b[1].profit-a[1].profit)[0];
  const profPct = Number(kpi.totalPurchaseVal)>0
    ? ((Number(kpi.totalProfit)/Number(kpi.totalPurchaseVal))*100).toFixed(1) : 0;

  // ── 3. Build workbook ──────────────────────────────────────
  const workbook = new ExcelJS.Workbook();
  workbook.creator  = 'InvenTrack';
  workbook.created  = new Date();
  workbook.modified = new Date();

  // ═══════════════════════════════════════════════════════════
  // SHEET A: Dashboard Summary (KPIs)
  // ═══════════════════════════════════════════════════════════
  const sumWs = workbook.addWorksheet('Dashboard Summary', {
    views:      [{ showGridLines: false }],
    properties: { tabColor: { argb: 'FF4F46E5' } }
  });
  sumWs.columns = [
    { width: 3 }, { width: 36 }, { width: 26 }, { width: 3 }
  ];

  // Title
  sumWs.getRow(1).height = 10;
  sumWs.mergeCells('A2:D2');
  const sumTitle = sumWs.getCell('A2');
  sumTitle.value = '  📊  InvenTrack — Dashboard Summary';
  XS.apply(sumTitle, XS.title());
  sumWs.getRow(2).height = 40;
  sumWs.mergeCells('A3:D3');
  const sumSub = sumWs.getCell('A3');
  sumSub.value = 'Generated: ' + new Date().toLocaleString('en-IN') + '  |  Inventory Management System';
  XS.apply(sumSub, XS.sub());
  sumWs.getRow(3).height = 18;
  sumWs.getRow(4).height = 6;

  // KPI rows
  const kpiData = [
    ['═══  INVENTORY OVERVIEW', null, 'FF334155', true],
    ['Total Products',           kpi.totalProducts + ' items',            'FF1E293B', false],
    ['Total Stock Units',         Number(kpi.totalStock).toLocaleString() + ' units', 'FF273549', false],
    ['Total Incoming Units',      totalIn.toLocaleString() + ' units',     'FF1E293B', false],
    ['Total Outgoing Units',      totalOut.toLocaleString() + ' units',    'FF273549', false],
    ['Net Stock Movement',        (totalIn-totalOut) + ' units',           'FF1E293B', false],
    ['═══  FINANCIAL OVERVIEW', null, 'FF334155', true],
    ['Total Sales Value (MRP)',   '₹' + Number(kpi.totalSalesVal).toLocaleString(),   'FF1E293B', false],
    ['Total Purchase Cost',       '₹' + Number(kpi.totalPurchaseVal).toLocaleString(),'FF273549', false],
    ['Total Profit',              '₹' + Number(kpi.totalProfit).toLocaleString(),     'FF1E293B', false],
    ['Profit Margin',             profPct + '%',                            'FF273549', false],
    ['ROI',                       profPct + '%',                            'FF1E293B', false],
    ['Holding Cost (2%)',          '₹' + (Number(kpi.totalPurchaseVal)*0.02).toFixed(0), 'FF273549', false],
    ['═══  ALERTS', null, 'FF334155', true],
    ['Low Stock Items',           kpi.lowStock + ' items',                 'FF1E293B', false],
    ['Out of Stock Items',        kpi.outOfStock + ' items',               'FF273549', false],
    ['Top Category (by Profit)',  topCat ? topCat[0] : '—',                'FF1E293B', false],
  ];

  let rowNum = 5;
  for (const [label, value, bgArgb, isSection] of kpiData) {
    sumWs.getRow(rowNum).height = isSection ? 28 : 22;
    sumWs.mergeCells(rowNum, 1, rowNum, 2);
    sumWs.mergeCells(rowNum, 3, rowNum, 4);
    const labelCell = sumWs.getCell(rowNum, 1);
    const valCell   = sumWs.getCell(rowNum, 3);

    if (isSection) {
      labelCell.value = label;
      XS.apply(labelCell, XS.sectionHdr('FF334155'));
      valCell.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:'FF334155' } };
    } else {
      labelCell.value = label;
      labelCell.font  = { bold:true, size:9, color:{ argb:'FFE2E8F0' }, name:'Calibri' };
      labelCell.fill  = { type:'pattern', pattern:'solid', fgColor:{ argb:bgArgb } };
      labelCell.alignment = { vertical:'middle', horizontal:'left' };
      valCell.value   = value;
      valCell.font    = { size:9, color:{ argb:'FF94A3B8' }, name:'Calibri' };
      valCell.fill    = { type:'pattern', pattern:'solid', fgColor:{ argb:bgArgb } };
      valCell.alignment = { vertical:'middle', horizontal:'right' };
    }
    rowNum++;
  }

  // ═══════════════════════════════════════════════════════════
  // SHEET B: Dashboard Charts — Each chart perfectly fitted
  // Layout: full-width, one chart per section, 2 per row
  // ═══════════════════════════════════════════════════════════
  const CHART_SHEET_COLS = 20;    // total columns used for layout
  const COL_WIDTH_PX     = 60;    // ExcelJS column width ≈ px (rough)
  const SHEET_WIDTH_PX   = CHART_SHEET_COLS * COL_WIDTH_PX;  // ~1200px total
  const CHART_W_PX       = SHEET_WIDTH_PX / 2 - 10;           // ~590px each chart
  const CHART_H_PX       = 280;   // chart height in pixels
  const LABEL_ROWS       = 2;     // rows for chart title label
  const CHART_ROWS_COUNT = 18;    // rows per chart (each row ~15.75px = ~283px)
  const GAP_ROWS         = 1;     // gap between chart rows

  const chartWs = workbook.addWorksheet('Dashboard Charts', {
    views:      [{ showGridLines: false, zoomScale: 85 }],
    properties: { tabColor: { argb: 'FF06B6D4' } }
  });

  // Set column widths
  for (let c = 1; c <= CHART_SHEET_COLS; c++) {
    chartWs.getColumn(c).width = CHART_SHEET_COLS === 20 ? 9.4 : 9;
  }

  // Title banner
  chartWs.getRow(1).height = 42;
  chartWs.getRow(2).height = 20;
  chartWs.getRow(3).height = 8;
  chartWs.mergeCells(1, 1, 1, CHART_SHEET_COLS);
  const ctTitle = chartWs.getCell(1, 1);
  ctTitle.value = '  📊   InvenTrack — Dashboard Charts';
  XS.apply(ctTitle, XS.title());

  chartWs.mergeCells(2, 1, 2, CHART_SHEET_COLS);
  const ctSub = chartWs.getCell(2, 1);
  ctSub.value = 'Generated: ' + new Date().toLocaleString('en-IN') + '  |  ' + captured.length + ' charts captured from dashboard';
  XS.apply(ctSub, XS.sub());

  // Dark background for entire chart area
  const TOTAL_CHART_ROWS = 4 + Math.ceil(captured.length / 2) * (LABEL_ROWS + CHART_ROWS_COUNT + GAP_ROWS) + 4;
  for (let r = 1; r <= TOTAL_CHART_ROWS; r++) {
    for (let c = 1; c <= CHART_SHEET_COLS; c++) {
      const cell = chartWs.getCell(r, c);
      if (!cell.fill || cell.fill.type === 'none') {
        cell.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:'FF1E293B' } };
      }
    }
  }

  // Place each chart image
  let currentRow = 4; // 1-based row to start placing charts

  for (let i = 0; i < captured.length; i++) {
    const { title, img } = captured[i];
    const col     = i % 2;             // 0=left, 1=right
    const isNewRow = col === 0;

    if (isNewRow && i > 0) {
      currentRow += CHART_ROWS_COUNT + LABEL_ROWS + GAP_ROWS;
    }

    // Column anchors (0-based for ExcelJS)
    const colStart = col === 0 ? 0 : CHART_SHEET_COLS / 2;
    const colEnd   = col === 0 ? CHART_SHEET_COLS / 2 : CHART_SHEET_COLS;

    // Label row
    const labelRowIdx = currentRow;
    chartWs.getRow(labelRowIdx).height     = 20;
    chartWs.getRow(labelRowIdx + 1).height = 14;

    const labelStart = col === 0 ? 1 : (CHART_SHEET_COLS / 2 + 1);
    const labelEnd   = col === 0 ? CHART_SHEET_COLS / 2 : CHART_SHEET_COLS;
    chartWs.mergeCells(labelRowIdx, labelStart, labelRowIdx, labelEnd);
    const lCell = chartWs.getCell(labelRowIdx, labelStart);
    lCell.value     = '  ' + (i+1) + '.  ' + title;
    lCell.font      = { bold:true, size:10, color:{ argb:'FFFFFFFF' }, name:'Calibri' };
    lCell.fill      = { type:'pattern', pattern:'solid', fgColor:{ argb: col===0 ? 'FF4F46E5' : 'FF0E7490' } };
    lCell.alignment = { vertical:'middle', horizontal:'left' };

    // Set chart image rows height
    for (let r = labelRowIdx + 1; r <= labelRowIdx + CHART_ROWS_COUNT; r++) {
      chartWs.getRow(r).height = 15.75;
    }

    // Add the chart image — use exact pixel measurements
    const imageId = workbook.addImage({ base64: img.base64, extension: 'png' });

    // tl/br in ExcelJS: col/row are 0-based column/row indices
    // nativeSize = false means we specify exact size
    chartWs.addImage(imageId, {
      tl: { col: colStart,   row: labelRowIdx },         // top-left (0-based)
      br: { col: colEnd,     row: labelRowIdx + CHART_ROWS_COUNT + LABEL_ROWS },
      editAs: 'oneCell',
    });
  }

  // ═══════════════════════════════════════════════════════════
  // SHEET C: Products (styled)
  // ═══════════════════════════════════════════════════════════
  const prodWs = workbook.addWorksheet('Products', {
    views:      [{ showGridLines: false, state: 'frozen', ySplit: 4 }],
    properties: { tabColor: { argb: 'FF10B981' } }
  });
  prodWs.columns = [
    { width:5 },{ width:13 },{ width:26 },{ width:15 },{ width:20 },
    { width:13 },{ width:13 },{ width:13 },{ width:10 },{ width:8 },
    { width:10 },{ width:12 },{ width:14 },{ width:15 }
  ];
  applySheetTitle(prodWs, '  📦  InvenTrack — Product Catalogue', 14);
  prodWs.getRow(4).height = 22;
  applyHeaderRow(prodWs, prodWs.getRow(4),
    ['#','Product ID','Name','Category','Supplier','Buy ₹','Sell ₹','Profit/Unit','Margin%','Stock','Min Stk','Reorder','Sales Val','Status'],
    'FF065F46');

  products.forEach((p, i) => {
    const b = Number(p.buyPrice||0), s = Number(p.sellPrice||0),
          st = Number(p.currentStock||p.initialStock||0);
    const profit = s-b, margin = b>0 ? (((s-b)/b)*100).toFixed(1) : 0;
    const status = st===0 ? '🚫 Out of Stock' : st<=Number(p.minStock||0) ? '⚠️ Low Stock' : '✅ In Stock';
    const rowStyle = XS.row(i%2===0);
    const row = prodWs.addRow([
      i+1, p.productId||'', p.name||'', p.category||'', p.supplier||'',
      b, s, profit, margin+'%', st, Number(p.minStock||0), Number(p.reorderLevel||0),
      +(s*st).toFixed(2), status
    ]);
    row.height = 19;
    row.eachCell((cell, colNum) => {
      XS.apply(cell, rowStyle);
      if ([6,7,8,13].includes(colNum)) {
        cell.numFmt = '#,##0.00';
        cell.alignment = { vertical:'middle', horizontal:'right' };
      } else if ([1,10,11,12].includes(colNum)) {
        cell.alignment = { vertical:'middle', horizontal:'center' };
      } else {
        cell.alignment = { vertical:'middle', horizontal:'left' };
      }
    });
    // Color status cell
    const stCell = row.getCell(14);
    if (st===0)                         stCell.font = { bold:true, color:{ argb:'FFEF4444' }, size:9, name:'Calibri' };
    else if (st<=Number(p.minStock||0)) stCell.font = { bold:true, color:{ argb:'FFF59E0B' }, size:9, name:'Calibri' };
    else                                stCell.font = { bold:true, color:{ argb:'FF10B981' }, size:9, name:'Calibri' };
  });

  // ═══════════════════════════════════════════════════════════
  // SHEET D: Monthly Sales (styled)
  // ═══════════════════════════════════════════════════════════
  const msWs = workbook.addWorksheet('Monthly Sales', {
    views:      [{ showGridLines: false }],
    properties: { tabColor: { argb: 'FF4F46E5' } }
  });
  msWs.columns = [{ width:11 },{ width:15 },{ width:15 },{ width:13 },{ width:10 },{ width:13 },{ width:15 },{ width:12 }];
  applySheetTitle(msWs, '  📅  Monthly Sales Performance — FY 2025', 8);
  msWs.getRow(4).height = 22;
  applyHeaderRow(msWs, msWs.getRow(4),
    ['Month','Revenue (₹)','Purchases (₹)','Profit (₹)','Units','3-Month MA','Exp Smoothing','Growth %'],
    'FF4F46E5');
  const msData = monthly.length ? monthly : DEFAULT_MONTHLY_SALES;
  const revs   = msData.map(m => Number(m.revenue||0));
  const ma3x   = movingAverage(revs, 3);
  const expx   = exponentialSmoothing(revs, 0.3);
  msData.forEach((m, i) => {
    const rowStyle = XS.row(i%2===0);
    const growth   = i>0 ? ((m.revenue/msData[i-1].revenue-1)*100).toFixed(1)+'%' : '—';
    const row = msWs.addRow([m.month, m.revenue, m.purchases, m.profit, m.units, ma3x[i]||'', expx[i]||'', growth]);
    row.height = 19;
    row.eachCell((cell, colNum) => {
      XS.apply(cell, rowStyle);
      if (colNum>=2 && colNum<=7) { cell.numFmt = '#,##0'; cell.alignment = { vertical:'middle', horizontal:'right' }; }
      else cell.alignment = { vertical:'middle', horizontal:'center' };
    });
    // Color profit
    const pCell = row.getCell(4);
    pCell.font = { size:9, name:'Calibri', color:{ argb: Number(m.profit)>=0 ? 'FF10B981':'FFEF4444' } };
  });

  // ═══════════════════════════════════════════════════════════
  // SHEET E: Category Pivot (styled)
  // ═══════════════════════════════════════════════════════════
  const catWs = workbook.addWorksheet('Category Analysis', {
    views:      [{ showGridLines: false }],
    properties: { tabColor: { argb: 'FFF59E0B' } }
  });
  catWs.columns = [{ width:20 },{ width:10 },{ width:13 },{ width:18 },{ width:18 },{ width:15 },{ width:12 }];
  applySheetTitle(catWs, '  📊  Category Pivot Summary', 7);
  catWs.getRow(4).height = 22;
  applyHeaderRow(catWs, catWs.getRow(4),
    ['Category','Products','Total Stock','Buy Value (₹)','Sales Value (₹)','Profit (₹)','Margin %'],
    'FF78350F');
  Object.entries(catMap).sort((a,b) => b[1].profit-a[1].profit).forEach(([cat, d], i) => {
    const margin = d.buyVal>0 ? ((d.profit/d.buyVal)*100).toFixed(1)+'%' : '0%';
    const rowStyle = XS.row(i%2===0);
    const row = catWs.addRow([cat, d.count, d.stock, +d.buyVal.toFixed(2), +d.sellVal.toFixed(2), +d.profit.toFixed(2), margin]);
    row.height = 19;
    row.eachCell((cell, colNum) => {
      XS.apply(cell, rowStyle);
      if ([4,5,6].includes(colNum)) { cell.numFmt = '#,##0.00'; cell.alignment = { vertical:'middle', horizontal:'right' }; }
      else cell.alignment = { vertical:'middle', horizontal:'center' };
    });
    const profCell = row.getCell(6);
    profCell.font = { size:9, name:'Calibri', color:{ argb: d.profit>=0 ? 'FF10B981':'FFEF4444' } };
  });

  // ═══════════════════════════════════════════════════════════
  // SHEET F: Alerts (styled)
  // ═══════════════════════════════════════════════════════════
  const alertWs = workbook.addWorksheet('Smart Alerts', {
    views:      [{ showGridLines: false }],
    properties: { tabColor: { argb: 'FFEF4444' } }
  });
  alertWs.columns = [{ width:5 },{ width:26 },{ width:15 },{ width:12 },{ width:12 },{ width:9 },{ width:20 },{ width:35 }];
  applySheetTitle(alertWs, '  🚨  Smart Inventory Alerts', 8);
  alertWs.getRow(4).height = 22;
  applyHeaderRow(alertWs, alertWs.getRow(4),
    ['#','Product','Category','Buy ₹','Sell ₹','Stock','Alert Type','Recommendation'], 'FF991B1B');

  let alertNum = 0;
  products.forEach(p => {
    const b = Number(p.buyPrice||0), s = Number(p.sellPrice||0),
          st = Number(p.currentStock||p.initialStock||0);
    const profit = s-b, margin = b>0 ? (profit/b)*100 : 0;
    const alerts = [];
    if (st===0)    alerts.push(['🚫 Out of Stock', 'FFEF4444', 'Reorder immediately!']);
    else if (st<=Number(p.minStock||0)) alerts.push(['⚠️ Low Stock', 'FFF59E0B', 'Consider restocking soon.']);
    if (profit<0)  alerts.push(['📉 Loss Warning', 'FFEF4444', `Selling at loss — ₹${Math.abs(profit)}/unit`]);
    if (margin>50 && st>0) alerts.push(['💰 High Margin', 'FF10B981', `${margin.toFixed(0)}% margin — push sales!`]);
    if (st>300)    alerts.push(['📦 Overstock',    'FF06B6D4', 'Consider a sale promotion.']);

    for (const [alertType, alertColor, rec] of alerts) {
      alertNum++;
      const rowStyle = XS.row(alertNum%2===0);
      const row = alertWs.addRow([alertNum, p.name||'', p.category||'', b, s, st, alertType, rec]);
      row.height = 19;
      row.eachCell((cell, colNum) => {
        XS.apply(cell, rowStyle);
        cell.alignment = { vertical:'middle', horizontal: [1,4,5,6].includes(colNum) ? 'center':'left' };
        if ([4,5].includes(colNum)) cell.numFmt = '#,##0.00';
      });
      row.getCell(7).font = { bold:true, size:9, name:'Calibri', color:{ argb: alertColor } };
    }
  });

  if (alertNum === 0) {
    alertWs.mergeCells(5, 1, 5, 8);
    const okCell = alertWs.getCell(5, 1);
    okCell.value = '  ✅  All inventory levels are healthy! No alerts at this time.';
    okCell.font  = { bold:true, size:10, color:{ argb:'FF10B981' }, name:'Calibri' };
    okCell.fill  = { type:'pattern', pattern:'solid', fgColor:{ argb:'FF064E3B' } };
    okCell.alignment = { vertical:'middle', horizontal:'left' };
    alertWs.getRow(5).height = 28;
  }

  // ═══════════════════════════════════════════════════════════
  // WRITE FILE
  // ═══════════════════════════════════════════════════════════
  showToast('⏳ Writing Excel file with embedded charts...', 'info');
  const buffer = await workbook.xlsx.writeBuffer();
  const blob   = new Blob([buffer], { type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url    = URL.createObjectURL(blob);
  const a      = document.createElement('a');
  a.href     = url;
  a.download = 'InvenTrack_Dashboard_Charts.xlsx';
  a.click();
  URL.revokeObjectURL(url);
  showToast(`✅ Excel downloaded with ${captured.length} embedded charts! (6 data sheets included)`, 'success');
}

// ─────────────────────────────────────────────────────────
// EXPORT CHARTS AS PNG FILES (standalone)
// ─────────────────────────────────────────────────────────
function exportChartsAsPNG() {
  const CHART_LIST = [
    ['chart-trend',           '01_Monthly_Sales_Trend_Forecast'],
    ['chart-mini-forecast',   '02_3Month_Forecast'],
    ['chart-profit-donut',    '03_Profit_vs_Cost'],
    ['chart-cat-profit',      '04_Profit_by_Category'],
    ['chart-stock-pie',       '05_Stock_Distribution'],
    ['chart-inout',           '06_Incoming_vs_Outgoing'],
    ['chart-top8',            '07_Top8_Products'],
    ['chart-revcost',         '08_Revenue_Cost_Profit'],
    ['chart-sales-trend',     '09_Sales_Trend_MA'],
    ['chart-profit-bar',      '10_Profit_Category_Bar'],
    ['chart-in-out',          '11_InOut_Reports'],
    ['chart-top-products',    '12_Top_Products_Reports'],
    ['chart-monthly-revenue', '13_Monthly_Revenue'],
    ['chart-forecast',        '14_Forecast_Report'],
    ['chart-goal-seek',       '15_Goal_Seek'],
    ['chart-scenarios',       '16_Scenarios'],
  ];
  const found = [];
  CHART_LIST.forEach(([id, fname]) => {
    const img = captureChart(id);
    if (img) found.push({ fname, img });
  });
  if (!found.length) { showToast('⚠️ No charts found on this page.', 'warning'); return; }
  showToast(`📊 Downloading ${found.length} chart images...`, 'info');
  found.forEach(({ fname, img }, i) => {
    setTimeout(() => {
      const a = document.createElement('a');
      a.href     = 'data:image/png;base64,' + img.base64;
      a.download = `InvenTrack_${fname}.png`;
      a.click();
    }, i * 300);
  });
  setTimeout(() => showToast(`✅ ${found.length} charts exported as PNG!`, 'success'), found.length*300+500);
}

// ─────────────────────────────────────────────────────────
// CSV EXPORT
// ─────────────────────────────────────────────────────────
async function exportToCSV() {
  const products = await getProducts();
  if (!products.length) { showToast('⚠️ No products to export.', 'warning'); return; }
  const headers = ['Product ID','Name','Category','Supplier','Buy Price','Sell Price',
    'Profit/Unit','Margin%','Stock','Min Stock','Reorder Level','Sales Value','Status'];
  const rows = products.map(p => {
    const b=Number(p.buyPrice||0),s=Number(p.sellPrice||0),st=Number(p.currentStock||p.initialStock||0);
    const status = st===0?'Out of Stock':st<=Number(p.minStock||0)?'Low Stock':'In Stock';
    return [p.productId||'', `"${p.name||''}"`, `"${p.category||''}"`, `"${p.supplier||''}"`,
      b.toFixed(2), s.toFixed(2), (s-b).toFixed(2),
      b>0?(((s-b)/b)*100).toFixed(1)+'%':'0%', st, p.minStock||0, p.reorderLevel||0,
      (s*st).toFixed(2), status].join(',');
  });
  const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type:'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'InvenTrack_Products.csv'; a.click();
  showToast('✅ CSV downloaded!', 'success');
}

// ─────────────────────────────────────────────────────────
// PDF EXPORT (with charts captured from canvas)
// ─────────────────────────────────────────────────────────
async function exportToPDF() {
  showToast('⏳ Generating PDF with charts...', 'info');
  const products = await getProducts();
  const kpi      = calculateKPIs(products);
  const { jsPDF } = window.jspdf;
  if (!jsPDF) { showToast('❌ jsPDF not loaded', 'danger'); return; }
  const doc = new jsPDF('p', 'mm', 'a4');
  const pw  = doc.internal.pageSize.getWidth();

  // Page 1: Header + KPIs
  doc.setFillColor(79, 70, 229); doc.rect(0, 0, pw, 32, 'F');
  doc.setTextColor(255,255,255); doc.setFontSize(18); doc.setFont('helvetica','bold');
  doc.text('InvenTrack — Inventory Management Report', 14, 16);
  doc.setFontSize(9); doc.setFont('helvetica','normal');
  doc.text('Generated: ' + new Date().toLocaleString('en-IN'), 14, 26);

  doc.setTextColor(30,41,59); doc.setFontSize(12); doc.setFont('helvetica','bold');
  doc.text('Dashboard KPIs', 14, 44);
  doc.setFontSize(9); doc.setFont('helvetica','normal');

  const profitMargin = Number(kpi.totalPurchaseVal)>0
    ? ((Number(kpi.totalProfit)/Number(kpi.totalPurchaseVal))*100).toFixed(1) : 0;
  const kpiLines = [
    ['Total Products',      kpi.totalProducts + ' items'],
    ['Total Stock Units',   kpi.totalStock + ' units'],
    ['Total Sales Value',   '₹' + Number(kpi.totalSalesVal).toLocaleString()],
    ['Total Purchase Value','₹' + Number(kpi.totalPurchaseVal).toLocaleString()],
    ['Total Profit',        '₹' + Number(kpi.totalProfit).toLocaleString()],
    ['Profit Margin',       profitMargin + '%'],
    ['ROI',                 profitMargin + '%'],
    ['Low Stock',           kpi.lowStock + ' items'],
    ['Out of Stock',        kpi.outOfStock + ' items'],
    ['Holding Cost (2%)',   '₹' + (Number(kpi.totalPurchaseVal)*0.02).toFixed(0)],
  ];
  let y = 52;
  kpiLines.forEach(([l, v]) => {
    doc.setTextColor(100,116,139); doc.text(l+':', 14, y);
    doc.setTextColor(15,23,42); doc.setFont('helvetica','bold'); doc.text(v, 90, y);
    doc.setFont('helvetica','normal'); y += 7;
  });

  // Products Table
  y += 8;
  doc.setFontSize(12); doc.setFont('helvetica','bold'); doc.setTextColor(30,41,59);
  doc.text('Product List (Top 25)', 14, y); y += 8;
  doc.setFillColor(79,70,229); doc.rect(14, y, pw-28, 8, 'F');
  doc.setTextColor(255,255,255); doc.setFontSize(8);
  ['Product Name','Category','Buy','Sell','Stock','Margin','Status'].forEach((h, i) => {
    doc.text(h, [16,66,100,116,134,148,162][i], y+5.5);
  });
  y += 8;
  products.slice(0,25).forEach((p, i) => {
    const st=Number(p.currentStock||p.initialStock||0), b=Number(p.buyPrice||0), s=Number(p.sellPrice||0);
    const margin=b>0?(((s-b)/b)*100).toFixed(0)+'%':'0%';
    const status=st===0?'Out':st<=Number(p.minStock||0)?'Low':'OK';
    if (i%2===0) { doc.setFillColor(242,244,255); doc.rect(14,y-1,pw-28,7,'F'); }
    doc.setTextColor(15,23,42);
    doc.text((p.name||'').substring(0,18),16,y+4.5);
    doc.text((p.category||'').substring(0,12),66,y+4.5);
    doc.text(String(b.toFixed(0)),100,y+4.5);
    doc.text(String(s.toFixed(0)),116,y+4.5);
    doc.text(String(st),134,y+4.5);
    doc.text(margin,148,y+4.5);
    const [r,g,bl]=status==='OK'?[16,185,129]:status==='Low'?[200,150,11]:[239,68,68];
    doc.setTextColor(r,g,bl); doc.text(status,162,y+4.5);
    y += 7;
    if (y > 270) { doc.addPage(); y = 20; }
  });

  // Pages 2+: Charts
  const PDF_CHARTS = [
    ['chart-trend',        'Chart 1: Monthly Sales Trend & Forecast'],
    ['chart-cat-profit',   'Chart 2: Profit by Category'],
    ['chart-stock-pie',    'Chart 3: Stock Distribution by Category'],
    ['chart-inout',        'Chart 4: Incoming vs Outgoing Stock'],
    ['chart-top8',         'Chart 5: Top 8 Products by Sales Value'],
    ['chart-revcost',      'Chart 6: Revenue vs Cost vs Profit'],
    ['chart-profit-donut', 'Chart 7: Profit vs Purchase Cost'],
    ['chart-mini-forecast','Chart 8: 3-Month Revenue Forecast'],
  ];
  PDF_CHARTS.forEach(([canvasId, title]) => {
    const img = captureChart(canvasId);
    if (!img) return;
    doc.addPage();
    doc.setFillColor(30,41,59); doc.rect(0,0,pw,14,'F');
    doc.setTextColor(255,255,255); doc.setFontSize(11); doc.setFont('helvetica','bold');
    doc.text(title, 14, 9);
    const maxW = pw-28, maxH = 150, ar = img.origW/img.origH;
    let imgW = maxW, imgH = imgW/ar;
    if (imgH>maxH) { imgH=maxH; imgW=imgH*ar; }
    const xOffset = 14 + (maxW-imgW)/2;
    doc.addImage('data:image/png;base64,'+img.base64, 'PNG', xOffset, 20, imgW, imgH);
    doc.setTextColor(148,163,184); doc.setFontSize(8); doc.setFont('helvetica','normal');
    doc.text('InvenTrack — '+new Date().toLocaleDateString('en-IN'), 14, 285);
  });
  doc.save('InvenTrack_Report.pdf');
  showToast('✅ PDF with charts downloaded!', 'success');
}

// ─────────────────────────────────────────────────────────
// NAMED EXPORTS (called from sidebar/buttons)
// ─────────────────────────────────────────────────────────
async function exportProductsExcel() {
  const wb   = XLSX.utils.book_new();
  const rows = (await getProducts()).map((p,i) => {
    const b=Number(p.buyPrice||0),s=Number(p.sellPrice||0),st=Number(p.currentStock||p.initialStock||0);
    return {'No':i+1,'Product ID':p.productId||'','Name':p.name||'','Category':p.category||'',
      'Supplier':p.supplier||'','Buy Price':b,'Sell Price':s,'Profit/Unit':+(s-b).toFixed(2),
      'Margin%':b>0?(((s-b)/b)*100).toFixed(1)+'%':'0%','Stock':st,
      'Min Stock':Number(p.minStock||0),'Reorder':Number(p.reorderLevel||0),
      'Sales Value':+(s*st).toFixed(2),'Purchase Value':+(b*st).toFixed(2),
      'Status':st===0?'Out of Stock':st<=Number(p.minStock||0)?'Low Stock':'In Stock'};
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Products');
  XLSX.writeFile(wb, 'InvenTrack_Products.xlsx');
  showToast('✅ Products Excel downloaded!', 'success');
}

async function exportForecastExcel() {
  const ms      = G_monthly.length ? G_monthly : DEFAULT_MONTHLY_SALES;
  const revenues= ms.map(m => Number(m.revenue||0));
  const fcast6  = linearForecast(revenues, 6);
  const ma3x    = movingAverage(revenues, 3);
  const expx    = exponentialSmoothing(revenues, 0.3);
  const wb      = XLSX.utils.book_new();
  const hist    = ms.map((m,i) => ({
    Month:m.month, Revenue:m.revenue, Purchases:m.purchases, Profit:m.profit, Units:m.units,
    '3MA':ma3x[i]||'', 'Exp Smooth':expx[i]||'',
    'Growth%':i>0?((m.revenue/ms[i-1].revenue-1)*100).toFixed(1)+'%':'—'
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(hist), 'Historical Sales');
  const fRows = ['Jan-2026','Feb-2026','Mar-2026','Apr-2026','May-2026','Jun-2026'].map((m,i)=>({
    Month:m, 'Forecast Revenue':fcast6[i], 'Forecast Profit':+(fcast6[i]*0.32).toFixed(0),
    'vs Last Month':i===0?((fcast6[0]/revenues[revenues.length-1]-1)*100).toFixed(1)+'%':((fcast6[i]/fcast6[i-1]-1)*100).toFixed(1)+'%'
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(fRows), '6-Month Forecast');
  XLSX.writeFile(wb, 'InvenTrack_Forecast.xlsx');
  showToast('✅ Forecast Excel downloaded!', 'success');
}

async function exportBudgetExcel() {
  const b    = G_budget || DEFAULT_BUDGET;
  const prods= await getProducts();
  const rows = [
    ['InvenTrack Budget Analysis'],['Generated',new Date().toLocaleString('en-IN')],[''],
    ['Metric','Value'],['Total Budget','₹'+Number(b.totalBudget||0).toLocaleString()],
    ['Spent','₹'+Number(b.spentBudget||0).toLocaleString()],
    ['Remaining','₹'+(Number(b.totalBudget||0)-Number(b.spentBudget||0)).toLocaleString()],
    ['Utilization',((Number(b.spentBudget||0)/Number(b.totalBudget||1))*100).toFixed(1)+'%'],[''],
    ['Category','Budget','Spent','Remaining'],
    ...Object.entries(b.categoryBudgets||{}).map(([c,bgt]) => {
      const sp = prods.filter(p=>p.category===c)
        .reduce((s,p)=>s+Number(p.buyPrice||0)*Number(p.currentStock||p.initialStock||0),0);
      return [c, bgt, +sp.toFixed(0), +(bgt-sp).toFixed(0)];
    })
  ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch:22 },{ wch:16 },{ wch:16 },{ wch:16 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Budget Analysis');
  XLSX.writeFile(wb, 'InvenTrack_Budget.xlsx');
  showToast('✅ Budget Excel downloaded!', 'success');
}

async function exportCategoryExcel() {
  const catM = {};
  (await getProducts()).forEach(p => {
    const c=p.category||'Other',b=Number(p.buyPrice||0),s=Number(p.sellPrice||0),st=Number(p.currentStock||p.initialStock||0);
    if(!catM[c]) catM[c]={count:0,stock:0,buyVal:0,sellVal:0,profit:0};
    catM[c].count++;catM[c].stock+=st;catM[c].buyVal+=b*st;catM[c].sellVal+=s*st;catM[c].profit+=(s-b)*st;
  });
  const rows = Object.entries(catM).map(([c,d]) => ({
    Category:c, Products:d.count,'Total Stock':d.stock,'Buy Value':+d.buyVal.toFixed(2),
    'Sales Value':+d.sellVal.toFixed(2),'Profit':+d.profit.toFixed(2),
    'Margin%':d.buyVal>0?((d.profit/d.buyVal)*100).toFixed(1)+'%':'0%'
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Category Analysis');
  XLSX.writeFile(wb, 'InvenTrack_Category.xlsx');
  showToast('✅ Category Excel downloaded!', 'success');
}

async function exportProfitExcel() {
  const rows = (await getProducts()).map(p => {
    const b=Number(p.buyPrice||0),s=Number(p.sellPrice||0),st=Number(p.currentStock||p.initialStock||0);
    return {Product:p.name||'',Category:p.category||'','Buy Price':b,'Sell Price':s,
      'Profit/Unit':+(s-b).toFixed(2),'Margin%':b>0?(((s-b)/b)*100).toFixed(1)+'%':'0%',
      Stock:st,'Total Revenue':+(s*st).toFixed(2),'Total Cost':+(b*st).toFixed(2),
      'Total Profit':+((s-b)*st).toFixed(2),'Turnover':b>0?(s/b).toFixed(2):'—',
      Status:s>=b?'Profit':'Loss'};
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Profit Analysis');
  XLSX.writeFile(wb, 'InvenTrack_Profit.xlsx');
  showToast('✅ Profit Excel downloaded!', 'success');
}

async function exportStockExcel() {
  const rows = (await getProducts()).map(p => {
    const s=Number(p.currentStock||p.initialStock||0),m=Number(p.minStock||0),r=Number(p.reorderLevel||0);
    return {Product:p.name||'',Category:p.category||'',Supplier:p.supplier||'',
      'Current Stock':s,'Min Stock':m,'Reorder Level':r,'Stock Gap':s-m,
      'Reorder Needed':s<=r?'YES':'No','Holding Cost':+(Number(p.buyPrice||0)*s*0.02).toFixed(2),
      'Holding Value':+(Number(p.buyPrice||0)*s).toFixed(2),
      Status:s===0?'OUT OF STOCK':s<=m?'LOW STOCK':'OK'};
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Stock Analysis');
  XLSX.writeFile(wb, 'InvenTrack_Stock.xlsx');
  showToast('✅ Stock Excel downloaded!', 'success');
}

// What-If scenarios export (called from what-if.html)
function exportScenariosToExcel() {
  if (!localScenarios || !localScenarios.length) {
    showToast('⚠️ No scenarios to export. Run some scenarios first.', 'warning'); return;
  }
  const data = localScenarios.map(s => ({
    'Scenario Name': s.name, 'Sales Change (%)': s.salesChange,
    'Buy Price Change (%)': s.buyChange, 'Demand Change (%)': s.demandChange,
    'Projected Revenue (₹)': s.adjRevenue, 'Projected Profit (₹)': s.adjProfit,
    'Impact vs Baseline (₹)': s.impact, 'Date': s.createdAt,
  }));
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Scenario Manager');
  XLSX.writeFile(wb, 'InvenTrack_Scenarios.xlsx');
  showToast('✅ Scenarios exported to Excel!', 'success');
}