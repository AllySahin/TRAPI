const supplierId = "937718";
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
  const url = `https://api.tgoapis.com/integrator/order/meal/suppliers/${supplierId}/packages?packageStatuses=Created,Picking,Preparing,Shipped`;
  try {
    const res = await fetch(url, { headers });
    console.log(`Status: ${res.status}`);
    const data = await res.json();
    console.log(`Response count: ${data.content ? data.content.length : 0}`);
    console.log(JSON.stringify(data.content, null, 2));
  } catch (e) {
    console.error(e);
  }
}

run();
