/* ===================================================
   FILE: inventory.js
   PURPOSE: All inventory CRUD operations for inventory.html
            Add product, incoming/outgoing stock, edit, delete
   REQUIRES: db.js, auth.js
   =================================================== */

let allProductsData  = [];
let allIncomingData  = [];
let allOutgoingData  = [];

// ─────────────────────────────────────────────────────────
// LOAD EVERYTHING on page boot
// ─────────────────────────────────────────────────────────
async function loadInventoryPage() {
  // Real-time listener for products
  listenToProducts(products => {
    allProductsData = products;
    renderProductsTable(products);
    populateProductDropdowns(products);
    populateCategoryDatalist(products);
  });

  // Load transaction logs
  const incoming = await getIncomingStock();
  const outgoing = await getOutgoingStock();
  allIncomingData = incoming;
  allOutgoingData = outgoing;
  renderIncomingLog(incoming);
  renderOutgoingLog(outgoing);
}

// ─────────────────────────────────────────────────────────
// RENDER PRODUCTS TABLE
// ─────────────────────────────────────────────────────────
function renderProductsTable(products) {
  const tbody = document.getElementById('products-tbody');
  if (!products.length) {
    tbody.innerHTML = `
      <tr><td colspan="11" class="text-center" style="padding:40px;">
        <p style="font-size:2rem;margin-bottom:8px;">📭</p>
        <p>No products yet. <strong>Add your first product!</strong></p>
      </td></tr>`;
    return;
  }
  tbody.innerHTML = products.map(p => {
    const stock    = Number(p.currentStock ?? p.initialStock ?? 0);
    const minStock = Number(p.minStock || 0);
    let status = '<span class="badge badge-success">In Stock</span>';
    if (stock === 0)            status = '<span class="badge badge-danger">Out</span>';
    else if (stock <= minStock) status = '<span class="badge badge-warning">Low</span>';

    return `<tr>
      <td class="font-mono text-sm">${p.productId || '—'}</td>
      <td><strong>${p.name || p.productName || '—'}</strong></td>
      <td>${p.category || '—'}</td>
      <td>${p.supplier || '—'}</td>
      <td>₹${Number(p.buyPrice  || 0).toFixed(2)}</td>
      <td>₹${Number(p.sellPrice || 0).toFixed(2)}</td>
      <td><strong>${stock}</strong></td>
      <td>${p.minStock    || 0}</td>
      <td>${p.reorderLevel || 0}</td>
      <td>${status}</td>
      <td>
        <button class="btn btn-sm btn-outline" onclick="openEdit('${p.id}')">✏️</button>
        <button class="btn btn-sm btn-danger"  onclick="confirmDelete('${p.id}', '${p.name || p.productName}')">🗑️</button>
      </td>
    </tr>`;
  }).join('');
}

// ─────────────────────────────────────────────────────────
// POPULATE PRODUCT DROPDOWNS (Incoming/Outgoing modals)
// ─────────────────────────────────────────────────────────
function populateProductDropdowns(products) {
  const options = products.map(p =>
    `<option value="${p.id}" data-name="${p.name || p.productName}">${p.productId || p.id} — ${p.name || p.productName}</option>`
  ).join('');
  ['in-product', 'out-product'].forEach(id => {
    const sel = document.getElementById(id);
    if (sel) sel.innerHTML = '<option value="">-- Select Product --</option>' + options;
  });
}

function populateCategoryDatalist(products) {
  const cats = [...new Set(products.map(p => p.category).filter(Boolean))];
  const dl   = document.getElementById('cat-suggestions');
  const catFilter = document.getElementById('cat-filter');
  if (dl) dl.innerHTML = cats.map(c => `<option value="${c}">`).join('');
  if (catFilter) {
    catFilter.innerHTML = '<option value="">All Categories</option>' +
      cats.map(c => `<option value="${c}">${c}</option>`).join('');
  }
}

// ─────────────────────────────────────────────────────────
// ADD PRODUCT FORM SUBMIT
// ─────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  const addForm = document.getElementById('add-product-form');
  if (addForm) {
    addForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('save-product-btn');
      btn.textContent = '⏳ Saving...';
      btn.disabled = true;

      const productData = {
        productId:    document.getElementById('p-id').value.trim(),
        name:         document.getElementById('p-name').value.trim(),
        category:     document.getElementById('p-category').value.trim(),
        supplier:     document.getElementById('p-supplier').value.trim(),
        buyPrice:     Number(document.getElementById('p-buy').value),
        sellPrice:    Number(document.getElementById('p-sell').value),
        initialStock: Number(document.getElementById('p-stock').value),
        currentStock: Number(document.getElementById('p-stock').value), // starts equal to initial
        minStock:     Number(document.getElementById('p-min-stock').value || 0),
        reorderLevel: Number(document.getElementById('p-reorder').value  || 0),
        date:         document.getElementById('p-date').value,
      };

      try {
        await addProduct(productData);
        showToast('✅ Product added successfully!', 'success');
        addForm.reset();
        closeModal('add-product-modal');
      } catch (err) {
        showToast('❌ Error adding product: ' + err.message, 'danger');
      }
      btn.textContent = '💾 Save Product';
      btn.disabled = false;
    });
  }

  // ── Incoming Stock Form ──
  const inForm = document.getElementById('incoming-form');
  if (inForm) {
    inForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const productDocId = document.getElementById('in-product').value;
      if (!productDocId) { showToast('❌ Please select a product', 'danger'); return; }

      const data = {
        productDocId,
        productName: document.getElementById('in-product').selectedOptions[0].dataset.name || '',
        quantity:    Number(document.getElementById('in-qty').value),
        date:        document.getElementById('in-date').value,
        supplier:    document.getElementById('in-supplier').value.trim(),
      };

      // Optimistic UI: close immediately
      inForm.reset();
      closeModal('incoming-modal');
      showToast('⏳ Recording incoming stock...', 'info');
      try {
        await addIncomingStock(data);
        showToast('✅ Incoming stock recorded! Stock updated.', 'success');
        // Refresh log in background
        getIncomingStock().then(inc => renderIncomingLog(inc));
      } catch (err) {
        showToast('❌ Error: ' + err.message, 'danger');
      }
    });
  }

  // ── Outgoing Stock Form ──
  const outForm = document.getElementById('outgoing-form');
  if (outForm) {
    outForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const productDocId = document.getElementById('out-product').value;
      if (!productDocId) { showToast('❌ Please select a product', 'danger'); return; }

      const product  = allProductsData.find(p => p.id === productDocId);
      const qty      = Number(document.getElementById('out-qty').value);
      const curStock = Number(product?.currentStock ?? product?.initialStock ?? 0);

      if (qty > curStock) {
        showToast(`❌ Cannot outgo ${qty} units. Only ${curStock} in stock!`, 'danger');
        return;
      }

      const data = {
        productDocId,
        productName: document.getElementById('out-product').selectedOptions[0].dataset.name || '',
        quantity:    qty,
        date:        document.getElementById('out-date').value,
        customer:    document.getElementById('out-customer').value.trim(),
      };

      // Optimistic UI: close immediately
      outForm.reset();
      closeModal('outgoing-modal');
      showToast('⏳ Recording outgoing stock...', 'info');
      try {
        await addOutgoingStock(data);
        showToast('✅ Outgoing stock recorded! Stock updated.', 'success');
        // Refresh log in background
        getOutgoingStock().then(out => renderOutgoingLog(out));
      } catch (err) {
        showToast('❌ Error: ' + err.message, 'danger');
      }
    });
  }

  // ── Edit Product Form ──
  const editForm = document.getElementById('edit-product-form');
  if (editForm) {
    editForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const docId = document.getElementById('edit-doc-id').value;
      const data  = {
        name:         document.getElementById('edit-name').value.trim(),
        category:     document.getElementById('edit-category').value.trim(),
        buyPrice:     Number(document.getElementById('edit-buy').value),
        sellPrice:    Number(document.getElementById('edit-sell').value),
        minStock:     Number(document.getElementById('edit-min').value || 0),
        reorderLevel: Number(document.getElementById('edit-reorder').value || 0),
      };
      // Optimistic UI: close immediately
      closeModal('edit-product-modal');
      showToast('⏳ Updating product...', 'info');
      try {
        await updateProduct(docId, data);
        showToast('✅ Product updated!', 'success');
      } catch (err) {
        showToast('❌ Update failed: ' + err.message, 'danger');
      }
    });
  }
});

// ─────────────────────────────────────────────────────────
// OPEN EDIT MODAL
// ─────────────────────────────────────────────────────────
function openEdit(docId) {
  const p = allProductsData.find(p => p.id === docId);
  if (!p) return;
  document.getElementById('edit-doc-id').value   = docId;
  document.getElementById('edit-name').value     = p.name || p.productName || '';
  document.getElementById('edit-category').value = p.category || '';
  document.getElementById('edit-buy').value      = p.buyPrice  || 0;
  document.getElementById('edit-sell').value     = p.sellPrice || 0;
  document.getElementById('edit-min').value      = p.minStock    || 0;
  document.getElementById('edit-reorder').value  = p.reorderLevel || 0;
  openModal('edit-product-modal');
}

// ─────────────────────────────────────────────────────────
// DELETE PRODUCT (with confirmation)
// ─────────────────────────────────────────────────────────
function confirmDelete(docId, name) {
  if (confirm(`Are you sure you want to delete "${name}"? This cannot be undone.`)) {
    deleteProduct(docId)
      .then(() => showToast('🗑️ Product deleted', 'warning'))
      .catch(err => showToast('❌ Delete failed: ' + err.message, 'danger'));
  }
}

// ─────────────────────────────────────────────────────────
// SEARCH PRODUCTS
// ─────────────────────────────────────────────────────────
function searchProducts(query) {
  if (!query) { renderProductsTable(allProductsData); return; }
  const q = query.toLowerCase();
  const f = allProductsData.filter(p =>
    (p.name || p.productName || '').toLowerCase().includes(q) ||
    (p.productId || '').toLowerCase().includes(q) ||
    (p.category  || '').toLowerCase().includes(q) ||
    (p.supplier  || '').toLowerCase().includes(q)
  );
  renderProductsTable(f);
}

function applyFilter() {
  const cat = document.getElementById('cat-filter').value;
  const filtered = cat ? allProductsData.filter(p => p.category === cat) : allProductsData;
  renderProductsTable(filtered);
}

// ─────────────────────────────────────────────────────────
// RENDER TRANSACTION LOGS
// ─────────────────────────────────────────────────────────
function renderIncomingLog(records) {
  const tbody = document.getElementById('incoming-tbody');
  if (!tbody) return;
  if (!records.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted">No incoming records yet.</td></tr>';
    return;
  }
  tbody.innerHTML = records.map(r => `<tr>
    <td>${r.date || '—'}</td>
    <td>${r.productName || r.productDocId || '—'}</td>
    <td><span class="badge badge-success">+${r.quantity}</span></td>
    <td>${r.supplier || '—'}</td>
  </tr>`).join('');
}

function renderOutgoingLog(records) {
  const tbody = document.getElementById('outgoing-tbody');
  if (!tbody) return;
  if (!records.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted">No outgoing records yet.</td></tr>';
    return;
  }
  tbody.innerHTML = records.map(r => `<tr>
    <td>${r.date || '—'}</td>
    <td>${r.productName || r.productDocId || '—'}</td>
    <td><span class="badge badge-danger">-${r.quantity}</span></td>
    <td>${r.customer || '—'}</td>
  </tr>`).join('');
}