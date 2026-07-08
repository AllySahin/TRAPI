const supplierId = "937718";
const storeId = "276341";
const token = "dDRTNHk2Y0Q5M2p2NjNMWWhUUWY6S0lLbjJVeVdCcHFzNVZEMzU1Wjg=";
const agentName = "3b63e914-f88d-4a40-ba94-2d8fd7e1a29b";
const executorUser = "entegrasyon@vefa.com";

const headers = {
  'Authorization': `Basic ${token}`,
  'User-Agent': `${supplierId} - SelfIntegration`,
  'x-agentname': agentName,
  'x-executor-user': executorUser,
  'Accept': 'application/json',
  'Content-Type': 'application/json'
};

async function run() {
  const url = `https://api.tgoapis.com/integrator/review/meal/suppliers/${supplierId}/stores/${storeId}/reviews/filter?page=0&size=20`;
  console.log(`Fetching reviews: ${url}`);
  try {
    const res = await fetch(url, { headers });
    console.log(`Status: ${res.status}`);
    const text = await res.text();
    console.log(`Response:`, text.substring(0, 2000));
  } catch (e) {
    console.error(e);
  }
}

run();
