// src/app.js
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import authRoutes from './routes/authRoutes.js';
import reportesRoutes from './routes/reportesRoutes.js';
import grandSlamRoutes from './routes/grandSlamRoutes.js';

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/reportes', reportesRoutes);
app.use('/api/grand-slam', grandSlamRoutes);
export default app;
