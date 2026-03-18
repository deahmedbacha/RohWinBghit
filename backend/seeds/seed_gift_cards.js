/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> } 
 */
exports.seed = async function(knex) {
  // Deletes ALL existing entries
  await knex('gift_cards').del()
  await knex('gift_cards').insert([
    { code: 'GIFT-1000', amount: 1000 },
    { code: 'GIFT-2000', amount: 2000 },
    { code: 'GIFT-5000', amount: 5000 },
    { code: 'ROHWIN-SUPER', amount: 10000 },
    { code: 'WELCOME500', amount: 500 },
    { code: 'PROMO-SUMMER', amount: 1500 },
    { code: 'TRAVEL-DZ', amount: 2500 },
    { code: 'BONUS-3000', amount: 3000 },
    { code: 'VIP-PASS', amount: 4000 },
    { code: 'LUCKY-777', amount: 777 }
  ]);
};
