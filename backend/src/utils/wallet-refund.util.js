/**
 * Refund a prepaid booking back to the passenger's wallet.
 * Must be called INSIDE an open knex transaction; no-op for cash/other
 * methods or bookings that aren't in 'paid' state (idempotent).
 */
async function refundPrepaidBooking(trx, booking, reason) {
    if (!['wallet', 'cib', 'edahabia'].includes(booking.payment_method) || booking.payment_status !== 'paid') return false;

    const claimed = await trx('bookings').where({ id: booking.id, payment_status: 'paid' })
        .update({ payment_status: 'refunded', updated_at: new Date() });
    if (!claimed) return false;

    await trx('wallets').insert({ user_id: booking.passenger_id }).onConflict('user_id').ignore();
    const wallet = await trx('wallets').where({ user_id: booking.passenger_id }).forUpdate().first();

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
    return true;
}

module.exports = { refundPrepaidBooking };
