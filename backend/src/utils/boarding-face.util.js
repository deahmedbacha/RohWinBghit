// Callers hold the user lock. Only the exact dossier under review can
// replace the approved face, including when a video decision arrives late.
async function stageFace(trx, userId, verificationId, embedding) {
    await trx('face_embeddings').where({ user_id: userId, source: 'selfie_pending' }).del();
    if (!Array.isArray(embedding) || !embedding.length || !embedding.every(Number.isFinite)) return;
    await trx('face_embeddings').insert({
        user_id: userId, verification_id: verificationId, source: 'selfie_pending',
        embedding: Buffer.from(new Float32Array(embedding).buffer),
    });
}

async function decideFace(trx, userId, verificationId, approved) {
    const pending = trx('face_embeddings').where({
        user_id: userId, verification_id: verificationId, source: 'selfie_pending',
    });
    if (!approved) return pending.del();
    if (!await pending.clone().first('id')) return;
    await trx('face_embeddings').where({ user_id: userId, source: 'selfie' }).del();
    await pending.update({ source: 'selfie', verification_id: null });
}

module.exports = { stageFace, decideFace };
