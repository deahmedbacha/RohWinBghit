const dbConfig = require('./src/config/database');
const knex = require('knex')(dbConfig);

async function resetMessages() {
  const otherUserId = '2e631f8c-c2f9-4222-a2c3-7a2a1dd75129';
  console.log(`Deleting messages associated with user: ${otherUserId}`);
  
  try {
    // 1. Find the chats where the passenger is a participant
    const chats = await knex('chats')
      .where('user1_id', otherUserId)
      .orWhere('user2_id', otherUserId);
      
    if (chats.length > 0) {
        const chatIds = chats.map(c => c.id);
        console.log(`Found chats: ${chatIds.join(', ')}`);
        
        // 2. Delete all messages for these chats
        const delMsgs = await knex('messages')
            .whereIn('chat_id', chatIds)
            .delete();
        console.log(`Deleted ${delMsgs} messages.`);
        
        // 3. Delete the chats
        const delChats = await knex('chats')
            .whereIn('id', chatIds)
            .delete();
        console.log(`Deleted ${delChats} chats.`);
    } else {
        console.log("No chats found associated with this user.");
    }
  } catch(e) {
      console.error(e);
  }

  process.exit(0);
}

resetMessages().catch(err => {
  console.error(err);
  process.exit(1);
});
