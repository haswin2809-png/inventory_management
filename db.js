/* db.js — Firebase + Default Seed Data + All DB operations */

const firebaseConfig = {
  apiKey: "AIzaSyDiXuIJQ3egGsiE3u6FkTP5vS_OPxcEL4s",
  authDomain: "inventtrack-af484.firebaseapp.com",
  databaseURL: "https://inventtrack-af484-default-rtdb.firebaseio.com",
  projectId: "inventtrack-af484",
  storageBucket: "inventtrack-af484.firebasestorage.app",
  messagingSenderId: "850174983269",
  appId: "1:850174983269:web:b2f13225080140c5091a8c"
};

if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);

const auth = firebase.auth();
const db   = firebase.firestore();

// Enable offline persistence to speed up repeated loads
db.enablePersistence({ synchronizeTabs: true }).catch(() => {});

const COLLECTIONS = {
  PRODUCTS:'products', INCOMING:'incoming_stock', OUTGOING:'outgoing_stock',
  USERS:'users', SCENARIOS:'scenarios', BUDGET:'budget', MONTHLY_SALES:'monthly_sales'
};

// ── Default seed products ──
const DEFAULT_PRODUCTS = [
  { productId:'PRD-001', name:'Samsung 65" QLED TV',         category:'Electronics',    supplier:'Samsung India',     buyPrice:45000,  sellPrice:62000,  initialStock:25,  currentStock:25,  minStock:5,   reorderLevel:8,   date:'2025-01-05' },
  { productId:'PRD-002', name:'Apple iPhone 15 Pro',         category:'Electronics',    supplier:'Apple Authorized',  buyPrice:98000,  sellPrice:129000, initialStock:40,  currentStock:40,  minStock:10,  reorderLevel:15,  date:'2025-01-08' },
  { productId:'PRD-003', name:'Sony WH-1000XM5 Headphones',  category:'Electronics',    supplier:'Sony India',        buyPrice:18000,  sellPrice:26000,  initialStock:60,  currentStock:60,  minStock:10,  reorderLevel:15,  date:'2025-01-10' },
  { productId:'PRD-004', name:'Nike Air Max 2024',           category:'Footwear',       supplier:'Nike Wholesale',    buyPrice:4500,   sellPrice:7999,   initialStock:120, currentStock:120, minStock:20,  reorderLevel:30,  date:'2025-01-12' },
  { productId:'PRD-005', name:'Adidas Ultraboost 23',        category:'Footwear',       supplier:'Adidas India',      buyPrice:5500,   sellPrice:8999,   initialStock:90,  currentStock:90,  minStock:15,  reorderLevel:25,  date:'2025-01-15' },
  { productId:'PRD-006', name:"Levi's 501 Slim Jeans",       category:'Clothing',       supplier:"Levi's Dist.",      buyPrice:1800,   sellPrice:3499,   initialStock:200, currentStock:200, minStock:30,  reorderLevel:50,  date:'2025-01-18' },
  { productId:'PRD-007', name:'Allen Solly Formal Shirt',    category:'Clothing',       supplier:'Madura Fashion',    buyPrice:900,    sellPrice:1999,   initialStock:150, currentStock:150, minStock:25,  reorderLevel:40,  date:'2025-01-20' },
  { productId:'PRD-008', name:'Prestige Induction Cooktop',  category:'Kitchen',        supplier:'Prestige Home',     buyPrice:2200,   sellPrice:3800,   initialStock:45,  currentStock:45,  minStock:8,   reorderLevel:12,  date:'2025-02-01' },
  { productId:'PRD-009', name:'Philips Air Fryer HD9252',    category:'Kitchen',        supplier:'Philips India',     buyPrice:5500,   sellPrice:8500,   initialStock:35,  currentStock:35,  minStock:6,   reorderLevel:10,  date:'2025-02-05' },
  { productId:'PRD-010', name:'Godrej Refrigerator 350L',    category:'Appliances',     supplier:'Godrej Appliances', buyPrice:28000,  sellPrice:38000,  initialStock:18,  currentStock:18,  minStock:3,   reorderLevel:5,   date:'2025-02-08' },
  { productId:'PRD-011', name:'Whirlpool Washing Machine',   category:'Appliances',     supplier:'Whirlpool India',   buyPrice:22000,  sellPrice:31000,  initialStock:22,  currentStock:22,  minStock:4,   reorderLevel:6,   date:'2025-02-10' },
  { productId:'PRD-012', name:'HP Laptop 15s Core i5',       category:'Computers',      supplier:'HP India',          buyPrice:42000,  sellPrice:58000,  initialStock:30,  currentStock:30,  minStock:5,   reorderLevel:8,   date:'2025-02-15' },
  { productId:'PRD-013', name:'Dell Monitor 27" IPS',        category:'Computers',      supplier:'Dell India',        buyPrice:16000,  sellPrice:22000,  initialStock:28,  currentStock:28,  minStock:5,   reorderLevel:8,   date:'2025-02-18' },
  { productId:'PRD-014', name:'Logitech MX Master 3',        category:'Accessories',    supplier:'Logitech India',    buyPrice:5800,   sellPrice:8999,   initialStock:55,  currentStock:55,  minStock:10,  reorderLevel:15,  date:'2025-03-01' },
  { productId:'PRD-015', name:'Boat Rockerz 450 BT',         category:'Accessories',    supplier:'Boat Lifestyle',    buyPrice:1200,   sellPrice:2299,   initialStock:180, currentStock:180, minStock:30,  reorderLevel:50,  date:'2025-03-05' },
  { productId:'PRD-016', name:'Colgate Max Fresh Pack 6',    category:'Personal Care',  supplier:'Colgate Palmolive', buyPrice:220,    sellPrice:420,    initialStock:500, currentStock:500, minStock:80,  reorderLevel:120, date:'2025-03-08' },
  { productId:'PRD-017', name:'Dove Shampoo 650ml',          category:'Personal Care',  supplier:'HUL India',         buyPrice:280,    sellPrice:499,    initialStock:350, currentStock:350, minStock:60,  reorderLevel:90,  date:'2025-03-10' },
  { productId:'PRD-018', name:'Tata Tea Premium 1kg',        category:'Food & Beverage',supplier:'Tata Consumer',     buyPrice:320,    sellPrice:550,    initialStock:400, currentStock:400, minStock:60,  reorderLevel:100, date:'2025-03-12' },
  { productId:'PRD-019', name:'Nescafe Classic 200g',        category:'Food & Beverage',supplier:'Nestle India',      buyPrice:380,    sellPrice:650,    initialStock:300, currentStock:300, minStock:50,  reorderLevel:80,  date:'2025-03-15' },
  { productId:'PRD-020', name:'Cavendish Harvey Candy Tin',  category:'Food & Beverage',supplier:'Candy Imports',     buyPrice:450,    sellPrice:799,    initialStock:250, currentStock:250, minStock:40,  reorderLevel:70,  date:'2025-03-18' },
];

// ── Monthly sales seed data ──
const DEFAULT_MONTHLY_SALES = [
  { month:'Jan-2025', revenue:285000, purchases:195000, profit:90000,  units:320 },
  { month:'Feb-2025', revenue:312000, purchases:215000, profit:97000,  units:355 },
  { month:'Mar-2025', revenue:298000, purchases:202000, profit:96000,  units:338 },
  { month:'Apr-2025', revenue:334000, purchases:228000, profit:106000, units:372 },
  { month:'May-2025', revenue:356000, purchases:241000, profit:115000, units:398 },
  { month:'Jun-2025', revenue:389000, purchases:262000, profit:127000, units:425 },
  { month:'Jul-2025', revenue:412000, purchases:278000, profit:134000, units:448 },
  { month:'Aug-2025', revenue:395000, purchases:269000, profit:126000, units:432 },
  { month:'Sep-2025', revenue:428000, purchases:291000, profit:137000, units:462 },
  { month:'Oct-2025', revenue:445000, purchases:302000, profit:143000, units:479 },
  { month:'Nov-2025', revenue:502000, purchases:338000, profit:164000, units:538 },
  { month:'Dec-2025', revenue:578000, purchases:385000, profit:193000, units:615 },
];

const DEFAULT_BUDGET = {
  totalBudget: 2500000,
  spentBudget: 1680000,
  budgetYear: 2025,
  categoryBudgets: {
    'Electronics':500000,'Footwear':150000,'Clothing':120000,'Kitchen':80000,
    'Appliances':300000,'Computers':350000,'Accessories':100000,
    'Personal Care':60000,'Food & Beverage':40000
  }
};

// ── Incoming stock seed data ──
const DEFAULT_INCOMING = [
  { productDocId:'', productName:'Samsung 65" QLED TV',     quantity:25, date:'2025-01-05', supplier:'Samsung India' },
  { productDocId:'', productName:'Apple iPhone 15 Pro',     quantity:40, date:'2025-01-08', supplier:'Apple Authorized' },
  { productDocId:'', productName:'Sony WH-1000XM5',         quantity:60, date:'2025-01-10', supplier:'Sony India' },
  { productDocId:'', productName:'Nike Air Max 2024',        quantity:120,date:'2025-01-12', supplier:'Nike Wholesale' },
  { productDocId:'', productName:'Adidas Ultraboost 23',    quantity:90, date:'2025-01-15', supplier:'Adidas India' },
  { productDocId:'', productName:"Levi's 501 Slim Jeans",   quantity:200,date:'2025-01-18', supplier:"Levi's Dist." },
  { productDocId:'', productName:'Allen Solly Formal Shirt',quantity:150,date:'2025-01-20', supplier:'Madura Fashion' },
  { productDocId:'', productName:'HP Laptop 15s Core i5',   quantity:30, date:'2025-02-15', supplier:'HP India' },
  { productDocId:'', productName:'Tata Tea Premium 1kg',    quantity:400,date:'2025-03-12', supplier:'Tata Consumer' },
  { productDocId:'', productName:'Nescafe Classic 200g',    quantity:300,date:'2025-03-15', supplier:'Nestle India' },
];

// ── Outgoing stock seed data ──
const DEFAULT_OUTGOING = [
  { productDocId:'', productName:'Apple iPhone 15 Pro',     quantity:12, date:'2025-02-01', customer:'Raj Electronics' },
  { productDocId:'', productName:'Nike Air Max 2024',        quantity:35, date:'2025-02-05', customer:'Sports Zone' },
  { productDocId:'', productName:'Sony WH-1000XM5',         quantity:18, date:'2025-02-10', customer:'Audio World' },
  { productDocId:'', productName:"Levi's 501 Slim Jeans",   quantity:60, date:'2025-02-15', customer:'Fashion Hub' },
  { productDocId:'', productName:'Tata Tea Premium 1kg',    quantity:120,date:'2025-03-20', customer:'BigMart Store' },
  { productDocId:'', productName:'HP Laptop 15s Core i5',   quantity:8,  date:'2025-03-25', customer:'Tech Solutions' },
  { productDocId:'', productName:'Boat Rockerz 450 BT',     quantity:50, date:'2025-03-28', customer:'Gadget House' },
  { productDocId:'', productName:'Dove Shampoo 650ml',      quantity:90, date:'2025-03-30', customer:'Daily Needs Mart' },
];

function getCurrentUID() {
  const user = auth.currentUser;
  if (!user) { window.location.href = 'index.html'; return null; }
  return user.uid;
}

// ── Seed default data — returns true if newly seeded ──
// NOTE: Does NOT call showToast (not available when db.js loads)
async function seedDefaultData(uid) {
  try {
    // Check if products already exist for this user
    const existing = await db.collection(COLLECTIONS.PRODUCTS)
      .where('uid','==',uid).limit(1).get();
    if (!existing.empty) return false; // Already seeded — skip

    // Split into two batches because Firestore limit is 500 writes per batch
    // Batch 1: Products + incoming + outgoing
    const batch1 = db.batch();

    DEFAULT_PRODUCTS.forEach(p => {
      const ref = db.collection(COLLECTIONS.PRODUCTS).doc();
      batch1.set(ref, { ...p, uid, createdAt: firebase.firestore.FieldValue.serverTimestamp() });
    });
    DEFAULT_INCOMING.forEach(r => {
      const ref = db.collection(COLLECTIONS.INCOMING).doc();
      batch1.set(ref, { ...r, uid, type:'incoming', createdAt: firebase.firestore.FieldValue.serverTimestamp() });
    });
    DEFAULT_OUTGOING.forEach(r => {
      const ref = db.collection(COLLECTIONS.OUTGOING).doc();
      batch1.set(ref, { ...r, uid, type:'outgoing', createdAt: firebase.firestore.FieldValue.serverTimestamp() });
    });

    await batch1.commit();

    // Batch 2: Monthly sales + budget (separate to stay under 500 limit)
    const batch2 = db.batch();
    DEFAULT_MONTHLY_SALES.forEach(m => {
      const ref = db.collection(COLLECTIONS.MONTHLY_SALES).doc();
      batch2.set(ref, { ...m, uid, createdAt: firebase.firestore.FieldValue.serverTimestamp() });
    });
    const budgetRef = db.collection(COLLECTIONS.BUDGET).doc(uid);
    batch2.set(budgetRef, { ...DEFAULT_BUDGET, uid, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
    await batch2.commit();

    // Small delay to let Firestore propagate before we immediately read back
    await new Promise(r => setTimeout(r, 800));

    return true; // Newly seeded

  } catch (e) {
    console.error('Seed error:', e);
    return false;
  }
}

// ── Products ──
async function addProduct(data) {
  const uid = getCurrentUID(); if (!uid) return;
  const ref = await db.collection(COLLECTIONS.PRODUCTS).add({
    ...data, uid, createdAt: firebase.firestore.FieldValue.serverTimestamp()
  });
  return ref.id;
}

async function getProducts() {
  const uid = getCurrentUID(); if (!uid) return [];
  try {
    const snap = await db.collection(COLLECTIONS.PRODUCTS)
      .where('uid','==',uid)
      .get();
    const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    // Sort client-side — avoids requiring a Firestore composite index
    docs.sort((a,b) => (b.createdAt?.seconds||0) - (a.createdAt?.seconds||0));
    return docs;
  } catch(e) {
    console.error('getProducts error:', e);
    return [];
  }
}

async function updateProduct(docId, data) {
  await db.collection(COLLECTIONS.PRODUCTS).doc(docId).update({
    ...data, updatedAt: firebase.firestore.FieldValue.serverTimestamp()
  });
}

async function deleteProduct(docId) {
  await db.collection(COLLECTIONS.PRODUCTS).doc(docId).delete();
}

// ── Incoming/Outgoing ──
async function addIncomingStock(data) {
  const uid = getCurrentUID(); if (!uid) return;
  await db.collection(COLLECTIONS.INCOMING).add({
    ...data, uid, type:'incoming',
    createdAt: firebase.firestore.FieldValue.serverTimestamp()
  });
  await db.collection(COLLECTIONS.PRODUCTS).doc(data.productDocId).update({
    currentStock: firebase.firestore.FieldValue.increment(Number(data.quantity))
  });
}

async function addOutgoingStock(data) {
  const uid = getCurrentUID(); if (!uid) return;
  await db.collection(COLLECTIONS.OUTGOING).add({
    ...data, uid, type:'outgoing',
    createdAt: firebase.firestore.FieldValue.serverTimestamp()
  });
  await db.collection(COLLECTIONS.PRODUCTS).doc(data.productDocId).update({
    currentStock: firebase.firestore.FieldValue.increment(-Number(data.quantity))
  });
}

async function getIncomingStock() {
  const uid = getCurrentUID(); if (!uid) return [];
  try {
    const snap = await db.collection(COLLECTIONS.INCOMING)
      .where('uid','==',uid).get();
    const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    docs.sort((a,b) => (b.createdAt?.seconds||0) - (a.createdAt?.seconds||0));
    return docs;
  } catch(e) { return []; }
}

async function getOutgoingStock() {
  const uid = getCurrentUID(); if (!uid) return [];
  try {
    const snap = await db.collection(COLLECTIONS.OUTGOING)
      .where('uid','==',uid).get();
    const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    docs.sort((a,b) => (b.createdAt?.seconds||0) - (a.createdAt?.seconds||0));
    return docs;
  } catch(e) { return []; }
}

// ── Scenarios ──
async function saveScenario(data) {
  const uid = getCurrentUID(); if (!uid) return;
  await db.collection(COLLECTIONS.SCENARIOS).add({
    ...data, uid, createdAt: firebase.firestore.FieldValue.serverTimestamp()
  });
}

async function getScenarios() {
  const uid = getCurrentUID(); if (!uid) return [];
  try {
    const snap = await db.collection(COLLECTIONS.SCENARIOS).where('uid','==',uid).get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch(e) { return []; }
}

// ── Budget ──
async function getBudget() {
  const uid = getCurrentUID(); if (!uid) return null;
  try {
    const doc = await db.collection(COLLECTIONS.BUDGET).doc(uid).get();
    return doc.exists ? doc.data() : DEFAULT_BUDGET;
  } catch(e) { return DEFAULT_BUDGET; }
}

async function saveBudget(data) {
  const uid = getCurrentUID(); if (!uid) return;
  await db.collection(COLLECTIONS.BUDGET).doc(uid).set({
    ...data, uid, updatedAt: firebase.firestore.FieldValue.serverTimestamp()
  }, { merge: true });
}

// ── Monthly Sales ──
async function getMonthlySales() {
  const uid = getCurrentUID(); if (!uid) return DEFAULT_MONTHLY_SALES;
  try {
    const snap = await db.collection(COLLECTIONS.MONTHLY_SALES)
      .where('uid','==',uid).get();
    if (snap.empty) return DEFAULT_MONTHLY_SALES;
    const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    docs.sort((a,b) => (a.createdAt?.seconds||0) - (b.createdAt?.seconds||0));
    return docs;
  } catch(e) { return DEFAULT_MONTHLY_SALES; }
}

// ── Real-time listener ──
function listenToProducts(callback) {
  const uid = getCurrentUID(); if (!uid) return;
  return db.collection(COLLECTIONS.PRODUCTS)
    .where('uid','==',uid)
    .onSnapshot(snap => {
      const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      docs.sort((a,b) => (b.createdAt?.seconds||0) - (a.createdAt?.seconds||0));
      callback(docs);
    }, err => console.error('listener error:', err));
}

// ── Analytics helpers ──
function calculateKPIs(products) {
  let totalProducts=products.length, totalStock=0, totalPurchaseVal=0,
      totalSalesVal=0, totalProfit=0, lowStock=0, outOfStock=0;
  products.forEach(p => {
    const s=Number(p.currentStock||p.initialStock||0),
          b=Number(p.buyPrice||0), sell=Number(p.sellPrice||0), m=Number(p.minStock||0);
    totalStock+=s; totalPurchaseVal+=s*b; totalSalesVal+=s*sell; totalProfit+=s*(sell-b);
    if(s===0) outOfStock++; else if(s<=m) lowStock++;
  });
  return { totalProducts, totalStock,
    totalPurchaseVal: totalPurchaseVal.toFixed(2),
    totalSalesVal:    totalSalesVal.toFixed(2),
    totalProfit:      totalProfit.toFixed(2),
    lowStock, outOfStock
  };
}

function movingAverage(data, period=3) {
  return data.map((_,i) => i<period-1 ? null :
    parseFloat((data.slice(i-period+1,i+1).reduce((a,b)=>a+b,0)/period).toFixed(2)));
}

function exponentialSmoothing(data, alpha=0.3) {
  const r=[data[0]];
  for(let i=1;i<data.length;i++)
    r.push(parseFloat((alpha*data[i]+(1-alpha)*r[i-1]).toFixed(2)));
  return r;
}

function linearForecast(data, n=3) {
  const len=data.length;
  if(len<2) return Array(n).fill(data[0]||0);
  const xMean=(len-1)/2;
  const yMean=data.reduce((a,b)=>a+b,0)/len;
  let num=0, den=0;
  data.forEach((y,x)=>{ num+=(x-xMean)*(y-yMean); den+=(x-xMean)**2; });
  const slope=den?num/den:0;
  const intercept=yMean-slope*xMean;
  return Array.from({length:n},(_,i)=>Math.max(0,parseFloat((intercept+slope*(len+i)).toFixed(2))));
}