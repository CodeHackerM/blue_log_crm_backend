const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const dotenv = require('dotenv');
const connectDB = require('./config/db');

// Load environment variables
dotenv.config();

// Connect to MongoDB
connectDB();

const app = express();

// Security middleware
app.use(helmet());

// CORS
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:3000',
  credentials: true,
}));

// Body parser
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Cookie parser
app.use(cookieParser());

// Logging (development only)
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// API Routes
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/settings', require('./routes/settings.routes'));
app.use('/api/settings/lead-sources', require('./routes/leadSource.routes'));
app.use('/api/settings/lead-types', require('./routes/leadType.routes'));
app.use('/api/settings/lead-potential-types', require('./routes/leadPotentialType.routes'));
app.use('/api/settings/spam-reasons', require('./routes/spamReason.routes'));
app.use('/api/settings/product-types', require('./routes/productType.routes'));
app.use('/api/leads', require('./routes/lead.routes'));
app.use('/api/followups', require('./routes/followup.routes'));
app.use('/api/products', require('./routes/product.routes'));
app.use('/api/services', require('./routes/service.routes'));
app.use('/api/add-ons', require('./routes/addOn.routes'));
app.use('/api/settings/departments', require('./routes/department.routes'));
app.use('/api/settings/designations', require('./routes/designation.routes'));
app.use('/api/settings/employment-types', require('./routes/employmentType.routes'));
app.use('/api/settings/salary-grades', require('./routes/salaryGrade.routes'));
app.use('/api/staff', require('./routes/staff.routes'));
app.use('/api/settings/roles', require('./routes/role.routes'));
app.use('/api/permissions', require('./routes/permission.routes'));
app.use('/api/users', require('./routes/user.routes'));
app.use('/api/customers', require('./routes/customer.routes'));
app.use('/api/projects', require('./routes/project.routes'));
app.use('/api/tasks', require('./routes/task.routes'));
app.use('/api/attendance', require('./routes/attendance.routes'));
// Public - customers sign their agreement here without a CRM login
app.use('/api/agreements', require('./routes/agreement.routes'));
// app.use('/api/contacts', require('./routes/contact.routes'));
// app.use('/api/deals', require('./routes/deal.routes'));
// app.use('/api/tasks', require('./routes/task.routes'));

// Health check
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    message: 'Blue Log CRM API is running',
    timestamp: new Date().toISOString(),
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.statusCode || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`🚀 Blue Log CRM Server running on port ${PORT}`);
});
