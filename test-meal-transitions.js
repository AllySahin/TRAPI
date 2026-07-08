const supplierId = "937718";
const token = "dDRTNHk2Y0Q5M2p2NjNMWWhUUWY6S0lLbjJVeVdCcHFzNVZEMzU1Wjg=";
const agentName = "3b63e914-f88d-4a40-ba94-2d8fd7e1a29b";
const executorUser = "entegrasyon@vefa.com";
const packageId = "58e37f93756fca8b4da9c0ae29c7a07ef5549b4778d76bff576ba9d56b018a0a";

const headers = {
  'Authorization': `Basic ${token}`,
  'User-Agent': `${supplierId} - SelfIntegration`,
  'x-agentname': agentName,
  'x-executor-user': executorUser,
  'Accept': 'application/json',
  'Content-Type': 'application/json'
};

async function testEndpoint(subpath, body = null) {
  const url = `https://api.tgoapis.com/integrator/order/meal/suppliers/${supplierId}/packages/${packageId}/${subpath}`;
  try {
    const response = await fetch(url, {
      method: "PUT",
      headers,
      body: body ? JSON.stringify(body) : null
    });
    
    console.log(`Subpath: /${subpath} | Status Code: ${response.status}`);
    const text = await response.text();
    if (response.status !== 404) {
      console.log(`-> Response text: ${text}`);
    }
  } catch (e) {
    console.error(`Error for /${subpath}:`, e.message);
  }
}

async function run() {
  const subpaths = [
    "picking",
    "picked",
    "accept",
    "accepted",
    "approve",
    "approved",
    "prepared",
    "invoiced",
    "invoice",
    "ready",
    "completed",
    "delivered",
    "shipped"
  ];

  const invoicePayload = {
    invoiceAmount: 540.0,
    bagCount: 1,
    receiptLink: null
  };

  for (const subpath of subpaths) {
    // try with payload for invoiced-like endpoints, or just try without payload first
    await testEndpoint(subpath, subpath.includes("invoice") || subpath.includes("prepare") ? invoicePayload : null);
  }
}

run();
