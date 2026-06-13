const axios = require('axios');
async function test() {
    try {
        const res = await axios.post('http://localhost:8080/api/auth/login', {
            email: 'karim@rohwinbghit.com',
            password: 'password123'
        });
        console.log("Logged in!");
    } catch(e) {
        console.error(e.message);
    }
}
test();
