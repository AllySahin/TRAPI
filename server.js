import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import fs from 'fs';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

// Middlewares
app.use(cors());
app.use(express.json());

// Load Environment Variables
const {
  TRENDYOL_SUPPLIER_ID,
  TRENDYOL_TOKEN,
  TRENDYOL_AGENT_NAME,
  TRENDYOL_EXECUTOR_USER
} = process.env;

if (!TRENDYOL_SUPPLIER_ID || !TRENDYOL_TOKEN || !TRENDYOL_AGENT_NAME || !TRENDYOL_EXECUTOR_USER) {
  console.error("CRITICAL ERROR: Missing required env variables in .env!");
  process.exit(1);
}

// Path for local status tracking file and stores config
const statusesFilePath = path.join(__dirname, 'local_statuses.json');
const storesFilePath = path.join(__dirname, 'stores.json');

const readLocalStatuses = () => {
  try {
    if (fs.existsSync(statusesFilePath)) {
      const data = fs.readFileSync(statusesFilePath, 'utf8');
      return JSON.parse(data);
    }
  } catch (e) {
    console.error("Error reading local statuses:", e);
  }
  return {};
};

const writeLocalStatuses = (statuses) => {
  try {
    fs.writeFileSync(statusesFilePath, JSON.stringify(statuses, null, 2), 'utf8');
  } catch (e) {
    console.error("Error writing local statuses:", e);
  }
};

const readStores = () => {
  try {
    if (fs.existsSync(storesFilePath)) {
      const data = fs.readFileSync(storesFilePath, 'utf8');
      return JSON.parse(data);
    }
  } catch (e) {
    console.error("Error reading stores database:", e);
  }
  return [];
};

const writeStores = (stores) => {
  try {
    fs.writeFileSync(storesFilePath, JSON.stringify(stores, null, 2), 'utf8');
  } catch (e) {
    console.error("Error writing stores database:", e);
  }
};

const getAllStores = () => {
  const defaultStore = {
    name: 'Varsayılan Mağaza',
    supplierId: TRENDYOL_SUPPLIER_ID,
    token: TRENDYOL_TOKEN,
    agentName: TRENDYOL_AGENT_NAME,
    executorUser: TRENDYOL_EXECUTOR_USER,
    storeId: '276341', // Default store reviews ID
    isDefault: true,
    isActive: true
  };
  const additionalStores = readStores();
  return [defaultStore, ...additionalStores];
};

const getStoreHeaders = (store) => ({
  'Authorization': `Basic ${store.token}`,
  'User-Agent': `${store.supplierId} - SelfIntegration`,
  'x-agentname': store.agentName,
  'x-executor-user': store.executorUser,
  'Accept': 'application/json',
  'Content-Type': 'application/json'
});

const getHeadersForSupplier = (supplierId) => {
  const stores = getAllStores();
  const store = stores.find(s => String(s.supplierId) === String(supplierId));
  if (store) {
    return getStoreHeaders(store);
  }
  // Fallback to default store
  const defaultStore = stores.find(s => s.isDefault);
  return getStoreHeaders(defaultStore);
};

// Endpoints

// 1. Fetch all orders (with local status override merging)
app.get('/api/orders', async (req, res) => {
  const activeStores = getAllStores().filter(s => s.isActive);
  console.log(`[GET] Fetching orders for ${activeStores.length} stores...`);
  
  const fetchPromises = activeStores.map(async (store) => {
    const url = `https://api.tgoapis.com/integrator/order/meal/suppliers/${store.supplierId}/packages`;
    const response = await fetch(url, {
      method: 'GET',
      headers: getStoreHeaders(store)
    });
    
    if (!response.ok) {
      throw new Error(`Status ${response.status}: ${await response.text()}`);
    }
    
    const text = await response.text();
    const data = JSON.parse(text);
    const content = data.content || data.orders || [];
    
    // Tag each order with the store name
    return content.map(order => ({
      ...order,
      storeName: store.name
    }));
  });

  const results = await Promise.allSettled(fetchPromises);
  
  let allOrders = [];
  let fetchErrors = [];

  results.forEach((result, idx) => {
    const store = activeStores[idx];
    if (result.status === 'fulfilled') {
      allOrders = allOrders.concat(result.value);
    } else {
      console.error(`Error fetching from store ${store.name}:`, result.reason);
      fetchErrors.push({
        storeName: store.name,
        message: result.reason.message || "Bilinmeyen bir hata oluştu"
      });
    }
  });

  try {
    const localStatuses = readLocalStatuses();
    let changed = false;

    allOrders = allOrders.map(order => {
      const localStatus = localStatuses[order.id];
      if (localStatus) {
        const currentTrendyolStatus = order.packageStatus?.toLowerCase();
        // If the order has progressed past picking/preparing on Trendyol, clear local override
        if (
          currentTrendyolStatus !== 'picking' && 
          currentTrendyolStatus !== 'preparing' && 
          currentTrendyolStatus !== 'created' && 
          currentTrendyolStatus !== 'awaiting' && 
          currentTrendyolStatus !== 'new' &&
          currentTrendyolStatus !== 'awaitingapproval'
        ) {
          delete localStatuses[order.id];
          changed = true;
        } else {
          order.packageStatus = localStatus;
        }
      }
      return order;
    });

    if (changed) {
      writeLocalStatuses(localStatuses);
    }

    return res.status(200).json({
      content: allOrders,
      errors: fetchErrors
    });
  } catch (error) {
    console.error("Error processing aggregated orders:", error);
    return res.status(500).json({ error: "Internal Server Error", message: error.message });
  }
});

// 2. Accept / Approve Order (Transition from Created to Picking)
app.put('/api/orders/:packageId/accept', async (req, res) => {
  const { packageId } = req.params;
  const supplierId = req.query.supplierId;
  const targetSupplierId = supplierId || TRENDYOL_SUPPLIER_ID;
  const headers = getHeadersForSupplier(supplierId);
  const url = `https://api.tgoapis.com/integrator/order/meal/suppliers/${targetSupplierId}/packages/${packageId}/accept`;
  console.log(`[PUT] Accepting order: ${packageId} for supplier: ${targetSupplierId}...`);

  try {
    const response = await fetch(url, {
      method: 'PUT',
      headers
    });

    const status = response.status;
    const text = await response.text();
    console.log(`[PUT] Accept order response status: ${status}`);

    if (status >= 200 && status < 300) {
      const localStatuses = readLocalStatuses();
      localStatuses[packageId] = "Picking";
      writeLocalStatuses(localStatuses);
    }

    try {
      const data = JSON.parse(text);
      return res.status(status).json(data);
    } catch (e) {
      return res.status(status).send(text);
    }
  } catch (error) {
    console.error("Error accepting order:", error);
    return res.status(500).json({ error: "Internal Server Error", message: error.message });
  }
});

// 3. Mark Prepared (Local status override)
app.put('/api/orders/:packageId/prepare', async (req, res) => {
  const { packageId } = req.params;
  console.log(`[PUT] Preparing order (local override): ${packageId}`);
  
  try {
    const localStatuses = readLocalStatuses();
    localStatuses[packageId] = "Invoiced"; // "Invoiced" status string corresponds to Hazırlandı (Prepared)
    writeLocalStatuses(localStatuses);
    
    return res.status(200).json({ success: true, status: "Invoiced" });
  } catch (error) {
    console.error("Error saving local prepared status:", error);
    return res.status(500).json({ error: "Internal Server Error", message: error.message });
  }
});

// 4. Mark Shipped (Manual Shipped for Store Couriers)
app.put('/api/orders/:packageId/shipped', async (req, res) => {
  const { packageId } = req.params;
  const supplierId = req.query.supplierId;
  const targetSupplierId = supplierId || TRENDYOL_SUPPLIER_ID;
  const headers = getHeadersForSupplier(supplierId);
  const url = `https://api.tgoapis.com/integrator/order/meal/suppliers/${targetSupplierId}/packages/${packageId}/manual-shipped`;
  console.log(`[PUT] Shipping order (Manual Shipped): ${packageId} for supplier: ${targetSupplierId}...`);

  try {
    const response = await fetch(url, {
      method: 'PUT',
      headers
    });

    const status = response.status;
    const text = await response.text();
    console.log(`[PUT] Shipped order response status: ${status}`);

    if (status >= 200 && status < 300) {
      const localStatuses = readLocalStatuses();
      localStatuses[packageId] = "Shipped";
      writeLocalStatuses(localStatuses);
    }

    try {
      const data = JSON.parse(text);
      return res.status(status).json(data);
    } catch (e) {
      return res.status(status).send(text);
    }
  } catch (error) {
    console.error("Error shipping order:", error);
    return res.status(500).json({ error: "Internal Server Error", message: error.message });
  }
});

// 5. Mark Delivered (Manual Delivered for Store Couriers)
app.put('/api/orders/:packageId/delivered', async (req, res) => {
  const { packageId } = req.params;
  const supplierId = req.query.supplierId;
  const targetSupplierId = supplierId || TRENDYOL_SUPPLIER_ID;
  const headers = getHeadersForSupplier(supplierId);
  const url = `https://api.tgoapis.com/integrator/order/meal/suppliers/${targetSupplierId}/packages/${packageId}/manual-delivered`;
  console.log(`[PUT] Delivering order (Manual Delivered): ${packageId} for supplier: ${targetSupplierId}...`);

  try {
    const response = await fetch(url, {
      method: 'PUT',
      headers
    });

    const status = response.status;
    const text = await response.text();
    console.log(`[PUT] Delivered order response status: ${status}`);

    if (status >= 200 && status < 300) {
      const localStatuses = readLocalStatuses();
      localStatuses[packageId] = "Delivered";
      writeLocalStatuses(localStatuses);
    }

    try {
      const data = JSON.parse(text);
      return res.status(status).json(data);
    } catch (e) {
      return res.status(status).send(text);
    }
  } catch (error) {
    console.error("Error delivering order:", error);
    return res.status(500).json({ error: "Internal Server Error", message: error.message });
  }
});

// 6. Fetch Restaurant Reviews
app.get('/api/reviews', async (req, res) => {
  const activeStores = getAllStores().filter(s => s.isActive);
  console.log(`[GET] Fetching reviews for ${activeStores.length} active stores...`);

  const fetchPromises = activeStores.map(async (store) => {
    if (!store.storeId) return [];
    const url = `https://api.tgoapis.com/integrator/review/meal/suppliers/${store.supplierId}/stores/${store.storeId}/reviews/filter?page=0&size=50`;
    
    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: getStoreHeaders(store)
      });
      
      if (!response.ok) {
        throw new Error(`Status ${response.status}`);
      }
      
      const text = await response.text();
      const data = JSON.parse(text);
      const content = data.content || [];
      
      // Tag reviews with store credentials for identification/answering
      return content.map(review => ({
        ...review,
        storeName: store.name,
        storeId: store.storeId,
        supplierId: store.supplierId
      }));
    } catch (err) {
      console.error(`Error fetching reviews for store ${store.name}:`, err.message);
      return [];
    }
  });

  try {
    const results = await Promise.all(fetchPromises);
    // Flatten and sort reviews by creation date descending
    const allReviews = results.flat().sort((a, b) => b.createdDate - a.createdDate);
    return res.json({ content: allReviews });
  } catch (error) {
    console.error("Error aggregating reviews:", error);
    return res.status(500).json({ error: "Internal Server Error", message: error.message });
  }
});

// 7. Submit Review Answer
app.post('/api/reviews/:reviewId/answer', async (req, res) => {
  const { reviewId } = req.params;
  const supplierId = req.query.supplierId;
  const storeId = req.query.storeId || "276341";
  
  const targetSupplierId = supplierId || TRENDYOL_SUPPLIER_ID;
  const headers = getHeadersForSupplier(supplierId);
  const url = `https://api.tgoapis.com/integrator/review/meal/suppliers/${targetSupplierId}/stores/${storeId}/reviews/${reviewId}/answer`;
  console.log(`[POST] Replying to review ${reviewId} for supplier ${targetSupplierId} / store ${storeId}...`);
  console.log(`[POST] Body:`, req.body);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        text: req.body.text
      })
    });

    const status = response.status;
    const text = await response.text();
    console.log(`[POST] Reply review response status: ${status}`);

    try {
      const data = JSON.parse(text);
      return res.status(status).json(data);
    } catch (e) {
      return res.status(status).send(text);
    }
  } catch (error) {
    console.error("Error replying to review:", error);
    return res.status(500).json({ error: "Internal Server Error", message: error.message });
  }
});

// 8. Get all stores
app.get('/api/stores', (req, res) => {
  const stores = getAllStores();
  // Mask the token for safety
  const maskedStores = stores.map(store => ({
    ...store,
    token: store.token ? `${store.token.substring(0, 4)}...******` : ''
  }));
  return res.json(maskedStores);
});

// 9. Add a new store
app.post('/api/stores', (req, res) => {
  const { name, supplierId, storeId, token, agentName, executorUser } = req.body;
  if (!name || !supplierId || !storeId || !token || !agentName || !executorUser) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  const stores = readStores();
  if (stores.some(s => String(s.supplierId) === String(supplierId)) || String(supplierId) === String(TRENDYOL_SUPPLIER_ID)) {
    return res.status(400).json({ error: "Bu Satıcı ID ile kayıtlı bir mağaza zaten var." });
  }

  const newStore = {
    name,
    supplierId: String(supplierId),
    storeId: String(storeId),
    token,
    agentName,
    executorUser,
    isActive: true,
    isDefault: false
  };

  stores.push(newStore);
  writeStores(stores);
  return res.status(201).json(newStore);
});

// 10. Update a store
app.put('/api/stores/:supplierId', (req, res) => {
  const { supplierId } = req.params;
  const { name, storeId, token, agentName, executorUser, isActive } = req.body;

  if (String(supplierId) === String(TRENDYOL_SUPPLIER_ID)) {
    return res.status(400).json({ error: "Varsayılan mağaza düzenlenemez." });
  }

  const stores = readStores();
  const index = stores.findIndex(s => String(s.supplierId) === String(supplierId));
  if (index === -1) {
    return res.status(404).json({ error: "Mağaza bulunamadı" });
  }

  if (name !== undefined) stores[index].name = name;
  if (storeId !== undefined) stores[index].storeId = String(storeId);
  if (token !== undefined && !token.includes('...***')) stores[index].token = token;
  if (agentName !== undefined) stores[index].agentName = agentName;
  if (executorUser !== undefined) stores[index].executorUser = executorUser;
  if (isActive !== undefined) stores[index].isActive = isActive;

  writeStores(stores);
  return res.json(stores[index]);
});

// 11. Delete a store
app.delete('/api/stores/:supplierId', (req, res) => {
  const { supplierId } = req.params;

  if (String(supplierId) === String(TRENDYOL_SUPPLIER_ID)) {
    return res.status(400).json({ error: "Varsayılan mağaza silinemez." });
  }

  let stores = readStores();
  const exists = stores.some(s => String(s.supplierId) === String(supplierId));
  if (!exists) {
    return res.status(404).json({ error: "Mağaza bulunamadı" });
  }

  stores = stores.filter(s => String(s.supplierId) !== String(supplierId));
  writeStores(stores);
  return res.json({ success: true });
});

// Serving static files in production
app.use(express.static(path.join(__dirname, 'dist')));

// Fallback all non-static / non-API routes to index.html
app.use((req, res) => {
  if (req.path.startsWith('/api')) {
    return res.status(404).json({ error: "API Route Not Found" });
  }
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

// Start Server
app.listen(PORT, () => {
  console.log(`🚀 Proxy server running on http://localhost:${PORT}`);
  console.log(`🔌 Supplier ID: ${TRENDYOL_SUPPLIER_ID}`);
});
