const { Client } = require('pg');

async function seedPendingKYC() {
  const client = new Client({
    host: 'localhost',
    port: 5432,
    database: 'rohwinbghit',
    user: 'postgres',
    password: 'your_password' // Assuming from .env
  });

  try {
    await client.connect();
    
    // Check if there are users
    const res = await client.query('SELECT id FROM users LIMIT 3');
    
    if (res.rows.length === 0) {
      console.log('No users to update');
      return;
    }
    
    // Update up to 3 users to be pending KYC
    const ids = res.rows.map(r => r.id);
    
    // Dummy images (can be any placeholder, e.g. via placehold.co)
    const dummyFront = 'https://placehold.co/600x400/png?text=CIN+Recto';
    const dummyBack = 'https://placehold.co/600x400/png?text=CIN+Verso';
    const dummySelfie = 'https://placehold.co/400x400/png?text=Selfie';
    
    for (const id of ids) {
        await client.query(`
            UPDATE users 
            SET verification_status = 'pending',
                identity_status = 'pending',
                identity_card_front_url = $1,
                identity_card_back_url = $2,
                portrait_photo_url = $3,
                updated_at = NOW()
            WHERE id = $4
        `, [dummyFront, dummyBack, dummySelfie, id]);
        
        // Also insert into identity_verifications to provide AI scores mock
        await client.query(`
            INSERT INTO identity_verifications (user_id, status, face_match_score, liveness_score, ai_score, created_at, updated_at)
            VALUES ($1, 'pending', 0.95, 0.98, 0.96, NOW(), NOW())
        `, [id]);
        
        console.log(`User ${id} set to pending KYC`);
    }

    console.log('Successfully injected mock KYC verification data.');

  } catch (err) {
    console.error('Error:', err);
  } finally {
    await client.end();
  }
}

seedPendingKYC();
