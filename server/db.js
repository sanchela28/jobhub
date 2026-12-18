import mongoose from 'mongoose';

let connected = false;

// Connect to MongoDB if a URI is configured. The app still runs the job search
// without a database — only auth/sync need it — so a missing URI is not fatal.
export async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.log('  MongoDB: no MONGODB_URI set — login & sync disabled (job search still works)');
    return false;
  }
  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
    connected = true;
    console.log('  MongoDB: connected');
    return true;
  } catch (e) {
    console.log(`  MongoDB: connection FAILED (${e.message}) — login & sync disabled`);
    return false;
  }
}

export function dbReady() {
  return connected && mongoose.connection.readyState === 1;
}
