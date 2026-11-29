// server.js
import https from 'https';
import fs from 'fs';
import dotenv from 'dotenv';
import app from './src/index.js';

dotenv.config();

const PORT = process.env.PORT || 3443;

const sslOptions = {
  key: fs.readFileSync(process.env.SSL_KEY_PATH),
  cert: fs.readFileSync(process.env.SSL_CERT_PATH)
};

https.createServer(sslOptions, app).listen(PORT, () => {
  console.log(`API REST Grand Slam ejecutándose de forma segura en https://localhost:${PORT}`);
});
