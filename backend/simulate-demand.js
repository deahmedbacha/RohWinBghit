const redis = require('ioredis');
const HeatmapService = require('./src/services/heatmap.service');

// Coordonnées de base : Centre d'Alger
const centerLat = 36.7538;
const centerLng = 3.0588;

// Cluster de haute densité (Bab Ezzouar / Aéroport)
const denseLat = 36.7138;
const denseLng = 3.1900; 

async function run() {
    console.log('🚀 Démarrage de la simulation de demande Uber-grade (Heatmap)...');
    
    // 1. Simuler 50 requêtes dispersées (Demande modérée / verte-jaune) dans un grand rayon (~5km)
    console.log('📍 Injection de 50 passagers aléatoires sur Alger Centre...');
    for (let i = 0; i < 50; i++) {
        const userId = `fake_pax_${i}`;
        const lat = centerLat + (Math.random() - 0.5) * 0.08;
        const lng = centerLng + (Math.random() - 0.5) * 0.08;
        await HeatmapService.recordRequest(userId, lat, lng);
    }
    
    // 2. Créer un cluster ultra-dense (Surcharge extrême / rouge vif) sur Bab Ezzouar
    console.log('🔥 Injection de 30 passagers ULTRA denses sur Bab Ezzouar (Zone Rouge)...');
    for (let i = 50; i < 80; i++) {
        const userId = `fake_pax_${i}`;
        const lat = denseLat + (Math.random() - 0.5) * 0.005; // Très serré
        const lng = denseLng + (Math.random() - 0.5) * 0.005;
        await HeatmapService.recordRequest(userId, lat, lng);
    }
    
    console.log('✅ 80 faux passagers injectés directement dans Redis avec succès !');
    console.log('🔄 Déclenchement forcé du Worker GeoHash pour calculer la densité...');
    
    await HeatmapService.computeHeatmap();
    
    console.log('🎉 Terminé ! Les résultats sont en cache.');
    console.log('👉 Allez vite sur votre application mobile Driver et activez le bouton "DEMANDE LIVE" (Vérifiez bien de recharger Metro avec R avant).');
    
    process.exit(0);
}

run().catch(e => {
    console.error(e);
    process.exit(1);
});
