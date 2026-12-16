const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const path = require('path');
require('dotenv').config();

const { connectDB } = require('./config/db');
const errorHandler = require('./middleware/errorHandler');
const seedDatabase = require('./utils/seedData');

// Route files
const authRoutes = require('./routes/authRoutes');
const donorRoutes = require('./routes/donorRoutes');
const requestRoutes = require('./routes/requestRoutes');
const bloodBankRoutes = require('./routes/bloodBankRoutes');
const campRoutes = require('./routes/campRoutes');
const adminRoutes = require('./routes/adminRoutes');
const notificationRoutes = require('./routes/notificationRoutes');

const app = express();

// Body parser
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Enable CORS
app.use(cors());

// HTTP Request Logger in development
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// Serve Static Files from public folder
app.use(express.static(path.join(__dirname, 'public')));

// API Health Check
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'online',
    system: 'Blood Donor & Emergency Management System API',
    timestamp: new Date().toISOString()
  });
});

// Mount REST API Routes
app.use('/api/auth', authRoutes);
app.use('/api/donors', donorRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/blood-banks', bloodBankRoutes);
app.use('/api/camps', campRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', notificationRoutes);

// Single Page Application route fallback
app.get('*', (req, res, next) => {
  if (req.originalUrl.startsWith('/api')) {
    return res.status(404).json({ success: false, message: 'API route not found' });
  }
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Error handling middleware
app.use(errorHandler);

let currentPort = Number(process.env.PORT) || 5000;

// Initialize Server and Database
const startServer = async () => {
  try {
    await connectDB();
    await seedDatabase();

    const listenOnPort = (portToTry) => {
      const server = app.listen(portToTry, () => {
        console.log(`=====================================================`);
        console.log(`🩸 Blood Donor & Emergency Management System running!`);
        console.log(`📡 URL: http://localhost:${portToTry}`);
        console.log(`🏥 Mode: ${process.env.NODE_ENV || 'development'}`);
        console.log(`=====================================================`);
      });

      server.on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
          console.warn(`[Port Warning] Port ${portToTry} is occupied, trying ${portToTry + 1}...`);
          listenOnPort(portToTry + 1);
        } else {
          console.error(`[Server Error]:`, err);
        }
      });
    };

    listenOnPort(currentPort);

    process.on('unhandledRejection', (err) => {
      console.error(`[Server Unhandled Rejection]: ${err.message}`);
    });
  } catch (error) {
    console.error(`[Fatal Server Initialization Error]:`, error);
    process.exit(1);
  }
};

startServer();

module.exports = app;
