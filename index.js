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

/*
  CORS.

  A single origin does not survive a real deployment: Vercel serves the
  production domain plus a fresh hostname for every preview build, and a
  mismatch here fails as an opaque browser error rather than an API error, so
  it is worth being explicit.

    CLIENT_URL   one origin, or several separated by commas
                 e.g. https://bluelogcrm.vercel.app,https://crm.bluelogtechnologies.com

  Preview deployments on *.vercel.app are allowed as well, and localhost stays
  allowed unless NODE_ENV is production.
*/
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:3000')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

const isAllowedOrigin = (origin) => {
  // no Origin header: curl, health checks, server-to-server
  if (!origin) return true;

  const clean = origin.replace(/\/$/, '');
  if (allowedOrigins.includes(clean)) return true;

  // Vercel preview builds get a new hostname every deploy
  if (/^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(clean)) return true;

  if (process.env.NODE_ENV !== 'production' && /^http:\/\/localhost:\d+$/.test(clean)) {
    return true;
  }

  return false;
};

app.use(cors({
  origin: (origin, callback) => {
    if (isAllowedOrigin(origin)) return callback(null, true);
    // named in the log so a blocked deploy is one grep away
    console.warn(`CORS: blocked origin ${origin}`);
    return callback(new Error(`Origin ${origin} is not allowed by CORS`));
  },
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
app.use('/api/coupons', require('./routes/coupon.routes'));
app.use('/api/products', require('./routes/product.routes'));
app.use('/api/services', require('./routes/service.routes'));
app.use('/api/add-ons', require('./routes/addOn.routes'));
app.use('/api/packages', require('./routes/package.routes'));
app.use('/api/quotes', require('./routes/quote.routes'));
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
app.use('/api/payments', require('./routes/payment.routes'));
app.use('/api/harvestings', require('./routes/harvesting.routes'));
// Public - customers sign their agreement here without a CRM login
app.use('/api/reports', require('./routes/report.routes'));
app.use('/api/agreements', require('./routes/agreement.routes'));
app.use('/api/proposals', require('./routes/proposal.routes'));
// Public - clients read their proposal here without a CRM login
app.use('/api/public-proposals', require('./routes/publicProposal.routes'));
// app.use('/api/contacts', require('./routes/contact.routes'));
// app.use('/api/deals', require('./routes/deal.routes'));
// app.use('/api/tasks', require('./routes/task.routes'));

/*
  Root route. Nothing is served here - every route lives under /api - but the
  base URL is the first thing anyone opens after a deploy, and a bare "Route
  not found" reads as a broken service when the service is fine. Say what this
  is and where to look instead.
*/
app.get('/', (req, res) => {
  res.status(200).json({
    service: 'Blue Log CRM API',
    status: 'running',
    health: '/api/health',
    note: 'All endpoints are served under /api',
    timestamp: new Date().toISOString(),
  });
});

// Health check
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    message: 'Blue Log CRM API is running',
    timestamp: new Date().toISOString(),
  });
});

// 404 handler - name the path, so a typo or a missing /api prefix is obvious
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
    hint: req.originalUrl.startsWith('/api')
      ? 'Check the path against the routes mounted in index.js'
      : 'API endpoints are served under /api - try /api/health',
  });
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
