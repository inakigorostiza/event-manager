import express from 'express';
import cors from 'cors';
import path from 'path';
import domainRoutes from './routes/domains';
import goalRoutes from './routes/goals';
import journeyRoutes from './routes/journeys';
import funnelRoutes from './routes/funnels';
import eventRoutes from './routes/events';
import ga4Routes from './routes/ga4-library';
import uploadRoutes from './routes/uploads';
import { errorHandler } from './middleware/errorHandler';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Serve uploaded screenshots
app.use('/uploads', express.static(path.resolve(process.env.UPLOAD_DIR || './uploads')));

// API routes
app.use('/api/domains', domainRoutes);
app.use('/api/goals', goalRoutes);
app.use('/api/journeys', journeyRoutes);
app.use('/api/funnels', funnelRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/ga4-events', ga4Routes);
app.use('/api/upload', uploadRoutes);

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
