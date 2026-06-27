const express = require('express');
const cors = require('cors');
const axios = require('axios');
const dotenv = require('dotenv');
const { connectDB } = require('./config/db');

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:8000';

// Middlewares
app.use(cors());
app.use(express.json());

// Initialize Database
connectDB();

// User Auth & Scenarios Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/scenarios', require('./routes/scenarios'));

// ML Service Gateway Proxy Endpoints
app.get('/api/ml/grid', async (req, res) => {
  try {
    const response = await axios.get(`${ML_SERVICE_URL}/grid`);
    res.json(response.data);
  } catch (error) {
    console.error('Error contacting ML service /grid:', error.message);
    res.status(502).json({ 
      message: 'ML Service unavailable', 
      details: error.message 
    });
  }
});

app.get('/api/ml/drivers', async (req, res) => {
  try {
    const response = await axios.get(`${ML_SERVICE_URL}/drivers`);
    res.json(response.data);
  } catch (error) {
    console.error('Error contacting ML service /drivers:', error.message);
    res.status(502).json({ 
      message: 'ML Service unavailable', 
      details: error.message 
    });
  }
});

app.post('/api/ml/simulate', async (req, res) => {
  try {
    const response = await axios.post(`${ML_SERVICE_URL}/simulate`, req.body);
    res.json(response.data);
  } catch (error) {
    console.error('Error contacting ML service /simulate:', error.message);
    res.status(502).json({ 
      message: 'ML Service simulation failed', 
      details: error.message 
    });
  }
});

// Root ping
app.get('/health', (req, res) => {
  res.json({ status: 'API Gateway is healthy' });
});

// Start Server
app.listen(PORT, () => {
  console.log(`Backend API Gateway running on port ${PORT}`);
  console.log(`Configured ML Service URL: ${ML_SERVICE_URL}`);
});
