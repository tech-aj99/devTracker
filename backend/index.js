const http = require('http');
const env = require('./src/config/env');
const connectDB = require('./src/config/db');
const app = require('./src/app');
const { initSocket } = require('./src/config/socket');

const start = async () => {
  await connectDB();
  const server = http.createServer(app);
  initSocket(server);
  server.listen(env.PORT, () => {
    console.log(`Server running on port ${env.PORT} (${env.NODE_ENV})`);
  });
};

start();
