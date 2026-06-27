const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

let isMongoConnected = false;

// Local JSON file fallback configuration
const localDbPath = path.join(__dirname, '../../data/db.json');

// Ensure database directory and file exist
if (!fs.existsSync(path.dirname(localDbPath))) {
  fs.mkdirSync(path.dirname(localDbPath), { recursive: true });
}
if (!fs.existsSync(localDbPath)) {
  fs.writeFileSync(localDbPath, JSON.stringify({ users: [], scenarios: [] }, null, 2));
}

const getLocalDb = () => {
  try {
    const data = fs.readFileSync(localDbPath, 'utf8');
    return JSON.parse(data);
  } catch (e) {
    console.error("Error reading local DB:", e);
    return { users: [], scenarios: [] };
  }
};

const saveLocalDb = (data) => {
  try {
    fs.writeFileSync(localDbPath, JSON.stringify(data, null, 2));
  } catch (e) {
    console.error("Error writing to local DB:", e);
  }
};

const connectDB = async () => {
  const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017/urbanheat';
  console.log(`Attempting to connect to MongoDB at ${mongoUri}...`);
  try {
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 4000 // Timeout after 4 seconds
    });
    isMongoConnected = true;
    console.log('MongoDB connection established successfully.');
  } catch (error) {
    console.warn(`[WARNING] MongoDB connection failed: ${error.message}`);
    console.warn(`Falling back to local file database at: ${localDbPath}`);
    isMongoConnected = false;
  }
};

module.exports = {
  connectDB,
  isMongo: () => isMongoConnected,
  getLocalDb,
  saveLocalDb
};
