const dns = require('dns');
const mongoose = require('mongoose');
const env = require('./env');

const PUBLIC_DNS_SERVERS = ['8.8.8.8', '1.1.1.1'];

const isSrvLookupError = (err) =>
  Boolean(
    err &&
      (err.syscall === 'querySrv' ||
        (typeof err.message === 'string' && err.message.includes('querySrv')))
  );

/**
 * Connect to MongoDB, falling back to public DNS servers when system DNS
 * refuses SRV record lookups for mongodb+srv:// URIs.
 */
const connectDB = async () => {
  try {
    await mongoose.connect(env.MONGO_URI);
    console.log('MongoDB connected');
  } catch (err) {
    if (env.MONGO_URI.startsWith('mongodb+srv://') && isSrvLookupError(err)) {
      try {
        // Node's c-ares resolver can fail SRV queries with ECONNREFUSED on Windows with some local DNS setups.
        dns.setServers(PUBLIC_DNS_SERVERS);
        await mongoose.connect(env.MONGO_URI);
        console.log('MongoDB connected');
        return;
      } catch (retryErr) {
        err = retryErr;
      }
    }

    console.error('MongoDB connection error:', err.message);
    if (isSrvLookupError(err)) {
      console.error(
        "SRV DNS lookup failed. Check your internet/DNS settings or use MongoDB Atlas's standard (non-SRV) mongodb:// connection string in .env."
      );
    }
    process.exit(1);
  }
};

module.exports = connectDB;
