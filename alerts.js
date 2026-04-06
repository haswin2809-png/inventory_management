/* ===================================================
   FILE: alerts.js
   PURPOSE: Smart Alerts System
            Checks inventory conditions and shows alerts
   CALLED FROM: dashboard.html
   =================================================== */

/**
 * Main function — checks all alert conditions
 * and updates the alerts panel in the dashboard
 * @param {Array} products - List of product objects from Firebase
 */
function checkAlerts(products) {
  const alerts  = [];
  const badge   = document.getElementById('alert-badge');
  const listEl  = document.getElementById('alerts-list');

  if (!listEl) return;

  products.forEach(p => {
    const name     = p.name || p.productName || 'Unknown Product';
    const stock    = Number(p.currentStock ?? p.initialStock ?? 0);
    const minStock = Number(p.minStock    || 0);
    const reorder  = Number(p.reorderLevel || 0);
    const buy      = Number(p.buyPrice   || 0);
    const sell     = Number(p.sellPrice  || 0);
    const profit   = sell - buy;

    // ── ALERT 1: Out of Stock ──
    if (stock === 0) {
      alerts.push({
        type: 'danger',
        icon: '🚫',
        title: 'Out of Stock',
        msg: `<strong>${name}</strong> has 0 units. Reorder immediately!`
      });
    }

    // ── ALERT 2: Low Stock (below minimum) ──
    else if (stock > 0 && stock <= minStock) {
      alerts.push({
        type: 'warning',
        icon: '⚠️',
        title: 'Low Stock Alert',
        msg: `<strong>${name}</strong> is at ${stock} units (min: ${minStock}). Consider restocking.`
      });
    }

    // ── ALERT 3: Reorder Level Reached ──
    else if (stock <= reorder && reorder > 0) {
      alerts.push({
        type: 'warning',
        icon: '🔄',
        title: 'Reorder Point Reached',
        msg: `<strong>${name}</strong> reached reorder level (${reorder} units). Place a purchase order.`
      });
    }

    // ── ALERT 4: Loss Warning (selling at loss) ──
    if (profit < 0) {
      alerts.push({
        type: 'danger',
        icon: '📉',
        title: 'Loss Warning',
        msg: `<strong>${name}</strong> is being sold at a LOSS! Buy ₹${buy}, Sell ₹${sell} (Loss: ₹${Math.abs(profit)}/unit)`
      });
    }

    // ── ALERT 5: Overstock (stock very high — holding cost risk) ──
    const HIGH_THRESHOLD = 1000; // Adjust based on business
    if (stock > HIGH_THRESHOLD) {
      alerts.push({
        type: 'info',
        icon: '📦',
        title: 'Overstock Warning',
        msg: `<strong>${name}</strong> has ${stock} units. High holding cost risk — consider a sale promotion.`
      });
    }

    // ── ALERT 6: High Profit Opportunity ──
    const marginPct = buy > 0 ? ((profit / buy) * 100) : 0;
    if (marginPct > 50 && stock > 0) {
      alerts.push({
        type: 'success',
        icon: '💰',
        title: 'Profit Opportunity',
        msg: `<strong>${name}</strong> has a ${marginPct.toFixed(0)}% profit margin! Push sales for max revenue.`
      });
    }
  });

  // ── Update badge count ──
  if (badge) {
    if (alerts.length > 0) {
      badge.textContent = alerts.length;
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }

  // ── Render alerts into the panel ──
  if (alerts.length === 0) {
    listEl.innerHTML = '<div class="alert alert-success">✅ All inventory levels are healthy! No alerts at this time.</div>';
    return;
  }

  listEl.innerHTML = alerts.map(a => `
    <div class="alert alert-${a.type}">
      <span style="font-size:1.1rem;">${a.icon}</span>
      <div>
        <strong>${a.title}</strong><br />
        <span style="font-size:0.85rem;">${a.msg}</span>
      </div>
    </div>
  `).join('');

  // ── Also show toast for critical alerts (out of stock) ──
  const criticals = alerts.filter(a => a.type === 'danger');
  if (criticals.length > 0) {
    showToast(`🚨 ${criticals.length} critical alert(s)! Check the alerts panel.`, 'danger');
  }
}