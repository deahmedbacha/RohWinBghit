const BONUS_DZD = 200;

// Called inside both trip completion transactions. Lock participants in a
// stable order, then check the ledger (including historical signup credits).
async function rewardTripReferrals(trx, driverId, boarded) {
    const ids = [driverId, ...boarded.map(b => b.passenger_id)];
    const users = await trx('users').whereIn('id', ids).whereNotNull('referred_by')
        .orderBy('id').forUpdate().select('id', 'referred_by');
    for (const user of users.sort((a, b) => a.referred_by.localeCompare(b.referred_by))) {
        const reference = { type: 'referral_bonus', reference_id: user.id };
        if (await trx('wallet_transactions').where(reference).first('id')) continue;
        await trx('wallets').insert({ user_id: user.referred_by }).onConflict('user_id').ignore();
        const [wallet] = await trx('wallets').where({ user_id: user.referred_by })
            .update({ balance: trx.raw('balance + ?', [BONUS_DZD]), updated_at: new Date() })
            .returning(['id', 'balance']);
        await trx('wallet_transactions').insert({
            ...reference, reference_type: 'user', wallet_id: wallet.id, amount: BONUS_DZD,
            balance_after: wallet.balance, description: 'Parrainage — premier trajet terminé',
        });
    }
}

module.exports = { rewardTripReferrals };
