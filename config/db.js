const mongoose = require('mongoose');

let mongodInstance = null;

const connectDB = async () => {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/blood_donor_emergency_db';
  
  try {
    // Attempt connecting to the configured MongoDB URI with a short timeout
    mongoose.set('strictQuery', false);
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 3000
    });
    console.log(`[MongoDB] Successfully connected to database at: ${uri}`);
  } catch (error) {
    console.warn(`[MongoDB] Local/Atlas connection failed (${error.message}).`);
    
    // Check if in-memory MongoDB fallback is enabled
    if (process.env.ENABLE_IN_MEMORY_DB !== 'false') {
      try {
        console.log('[MongoDB] Initializing embedded MongoDB Memory Server fallback...');
        const { MongoMemoryServer } = require('mongodb-memory-server');
        mongodInstance = await MongoMemoryServer.create();
        const memUri = mongodInstance.getUri();
        
        await mongoose.connect(memUri);
        console.log(`[MongoDB] Connected to Embedded MongoDB Server at: ${memUri}`);
      } catch (memError) {
        console.error('[MongoDB] Embedded MongoDB initialization failed:', memError.message);
        throw memError;
      }
    } else {
      throw error;
    }
  }
};

const disconnectDB = async () => {
  await mongoose.disconnect();
  if (mongodInstance) {
    await mongodInstance.stop();
  }
};

module.exports = { connectDB, disconnectDB };
