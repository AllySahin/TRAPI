const supplierId = "937718";
const storeId = "276341";
const token = "dDRTNHk2Y0Q5M2p2NjNMWWhUUWY6S0lLbjJVeVdCcHFzNVZEMzU1Wjg=";
const agentName = "3b63e914-f88d-4a40-ba94-2d8fd7e1a29b";
const executorUser = "entegrasyon@vefa.com";
const reviewId = "5d9056ab-fa1e-4d3f-bb28-e43f67668933";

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
  // Option 1
  await testEndpoint("Option 1 (reviewId in path, under reviews/)", 
    `https://api.tgoapis.com/integrator/review/meal/suppliers/${supplierId}/stores/${storeId}/reviews/${reviewId}/answer`, 
    "POST",
    { text: "Güzel yorumunuz için teşekkür ederiz." }
  );

  // Option 2 (without stores/)
  await testEndpoint("Option 2 (without stores/)", 
    `https://api.tgoapis.com/integrator/review/meal/suppliers/${supplierId}/reviews/${reviewId}/answer`, 
    "POST",
    { text: "Güzel yorumunuz için teşekkür ederiz." }
  );

  // Option 3 (reply in body)
  await testEndpoint("Option 3 (reply in body)", 
    `https://api.tgoapis.com/integrator/review/meal/suppliers/${supplierId}/reviews/answer`, 
    "POST",
    { reviewId, text: "Güzel yorumunuz için teşekkür ederiz." }
  );

  // Option 4 (using reply instead of answer)
  await testEndpoint("Option 4 (using reply)", 
    `https://api.tgoapis.com/integrator/review/meal/suppliers/${supplierId}/stores/${storeId}/reviews/${reviewId}/reply`, 
    "POST",
    { text: "Güzel yorumunuz için teşekkür ederiz." }
  );
}

run();
