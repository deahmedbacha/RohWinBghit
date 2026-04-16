const axios = require('axios');

async function testApi() {
  try {
    // 1. Log in as admin
    const loginRes = await axios.post('http://localhost:8080/api/auth/login', {
      email: 'admin@rohwinbghit.com',
      password: 'password123'
    });
    
    const token = loginRes.data.data.accessToken;
    console.log("Got token:", token ? "YES" : "NO");
    
    // 2. Fetch pending kyc
    const kycRes = await axios.get('http://localhost:8080/api/admin/kyc/pending', {
      headers: { Authorization: `Bearer ${token}` }
    });
    
    console.log("Pending KYC count via API:", kycRes.data.data.length);
    console.log(kycRes.data.data);
  } catch (error) {
    console.error("Error:", error.response ? error.response.data : error.message);
  }
}

testApi();
