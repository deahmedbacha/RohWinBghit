/**
 * Refund a wallet-paid booking back to the passenger's wallet.
 * Must be called INSIDE an open knex transaction; no-op for cash/other
 * methods or bookings that aren't in 'paid' state (idempotent).
 */
async function refundWalletBooking(trx, booking, reason) {
    if (booking.payment_method !== 'wallet' || booking.payment_status !== 'paid') return false;

    let wallet = await trx('wallets').where({ user_id: booking.passenger_id }).forUpdate().first();
    if (!wallet) {
        [wallet] = await trx('wallets').insert({ user_id: booking.passenger_id }).returning('*');
    }

    const amount = parseFloat(booking.total_price);
    const newBalance = parseFloat(wallet.balance) + amount;

    await trx('wallets').where({ id: wallet.id }).update({ balance: newBalance, updated_at: new Date() });
    await trx('wallet_transactions').insert({
        wallet_id: wallet.id,
        type: 'booking_refund',
        amount,
        balance_after: newBalance,
        description: reason || 'Remboursement réservation',
        reference_id: booking.id,
        reference_type: 'booking',
    });
    await trx('bookings').where({ id: booking.id }).update({ payment_status: 'refunded', updated_at: new Date() });
    return true;
}

module.exports = { refundWalletBooking };
