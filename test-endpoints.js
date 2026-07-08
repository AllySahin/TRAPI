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
  console.log(`Method: ${method}`);
  if (body) console.log(`Body: ${JSON.stringify(body)}`);
  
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

  // Test 1: meal /packages/{packageId}/invoiced (PUT)
  await testEndpoint("meal /packages/{packageId}/invoiced (PUT)", 
    `https://api.tgoapis.com/integrator/order/meal/suppliers/${supplierId}/packages/${packageId}/invoiced`, 
    "PUT", 
    invoicePayload
  );

  // Test 2: meal /packages/{packageId}/picked (PUT)
  await testEndpoint("meal /packages/{packageId}/picked (PUT)", 
    `https://api.tgoapis.com/integrator/order/meal/suppliers/${supplierId}/packages/${packageId}/picked`, 
    "PUT"
  );

  // Test 3: meal /orders/{packageId}/invoiced (PUT) -> using orders instead of packages
  await testEndpoint("meal /orders/{packageId}/invoiced (PUT)", 
    `https://api.tgoapis.com/integrator/order/meal/suppliers/${supplierId}/orders/${packageId}/invoiced`, 
    "PUT",
    invoicePayload
  );

  // Test 4: meal /packages/{packageId} (PUT) -> status update in body
  await testEndpoint("meal /packages/{packageId} (PUT) with status body", 
    `https://api.tgoapis.com/integrator/order/meal/suppliers/${supplierId}/packages/${packageId}`, 
    "PUT",
    { status: "Invoiced", invoiceAmount: 540.0 }
  );

  // Test 5: grocery /packages/{packageId}/invoiced (PUT) -> just to verify if grocery does return Record not found
  await testEndpoint("grocery /packages/{packageId}/invoiced (PUT)", 
    `https://api.tgoapis.com/integrator/order/grocery/suppliers/${supplierId}/packages/${packageId}/invoiced`, 
    "PUT",
    invoicePayload
  );
}

run();
