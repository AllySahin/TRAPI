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

async function testEndpoint(name, url, method, body = null) {
  console.log(`\n--- Testing [${name}] ---`);
  console.log(`URL: ${url}`);
  try {
    const response = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : null
    });
    
    console.log(`Status Code: ${response.status}`);
    const text = await response.text();
    console.log(`Response text: ${text}`);
  } catch (e) {
    console.error(`Fetch error:`, e.message);
  }
}

async function run() {
  const invoicePayload = {
    invoiceAmount: 540.0,
    bagCount: 1,
    receiptLink: null
  };

  // Test 1: without supplierId in path
  await testEndpoint("meal packages/packageId/invoiced", 
    `https://api.tgoapis.com/integrator/order/meal/packages/${packageId}/invoiced`, 
    "PUT", 
    invoicePayload
  );

  // Test 2: without integrator in path (maybe just order/meal/suppliers?)
  await testEndpoint("order/meal/suppliers/supplierId/packages/packageId/invoiced", 
    `https://api.tgoapis.com/order/meal/suppliers/${supplierId}/packages/${packageId}/invoiced`, 
    "PUT", 
    invoicePayload
  );

  // Test 3: meal /suppliers/supplierId/packages/packageId/invoiced -> without order/
  await testEndpoint("meal /suppliers/supplierId/packages/packageId/invoiced", 
    `https://api.tgoapis.com/integrator/meal/suppliers/${supplierId}/packages/${packageId}/invoiced`, 
    "PUT", 
    invoicePayload
  );
}

run();
