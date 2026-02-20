const axios = require('axios');
async function test() {
    const from = [3.0588, 36.7538];
    const to = [-0.6331, 35.6969];
    const url = `https://router.project-osrm.org/route/v1/driving/${from[0]},${from[1]};${to[0]},${to[1]}?overview=full&geometries=geojson`;
    try {
        const res = await axios.get(url);
        console.log("Status:", res.status);
        if (res.data.routes && res.data.routes[0]) {
            console.log("Geometry sample:", res.data.routes[0].geometry.type, res.data.routes[0].geometry.coordinates.length, "points");
        } else {
            console.log("No routes found", res.data);
        }
    } catch (e) {
        console.error("Error:", e.message);
    }
}
test();
