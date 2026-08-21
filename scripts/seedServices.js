const mongoose = require('mongoose');
const dotenv = require('dotenv');
const Service = require('../models/Service.model');
const AddOn = require('../models/AddOn.model');
const ProductType = require('../models/ProductType.model');

dotenv.config();

/*
  Seeds the service catalogue based on the services listed on
  bluelogtechnologies.com.

  IMPORTANT: every price below is a PLACEHOLDER so the screens have something
  realistic to render. Replace them with real rates from the Service
  Management screen before quoting anything to a client.
*/

const CATEGORIES = [
  { name: 'Website Development', description: 'Landing pages, business sites and web applications' },
  { name: 'Enterprise Software', description: 'ERP, CRM, LMS, HMS and HRM platforms' },
  { name: 'Digital Marketing', description: 'SEO, SMO, GEO and performance marketing' },
  { name: 'Mobile App Development', description: 'iOS and Android applications' },
  { name: 'Branding', description: 'Personal and business branding services' },
  { name: 'Training & Internship', description: 'Courses and paid internship programmes' },
];

const SERVICES = [
  {
    name: 'Website Development',
    code: 'WEB',
    category: 'Website Development',
    description: 'Modern, conversion-focused websites from single landing pages to full web apps.',
    highlights: ['Responsive design', 'SEO ready structure', 'Speed optimised'],
    displayOrder: 1,
    packages: [
      {
        name: 'Landing Page',
        price: 15000,
        billingCycle: 'One Time',
        deliveryDays: 7,
        features: ['Single page', 'Mobile responsive', 'Enquiry form', 'Basic on-page SEO'],
      },
      {
        name: 'Business Website',
        price: 35000,
        billingCycle: 'One Time',
        deliveryDays: 15,
        isPopular: true,
        features: ['Up to 8 pages', 'CMS admin panel', 'Blog module', 'On-page SEO', '3 months support'],
      },
      {
        name: 'E-Commerce Website',
        price: 75000,
        billingCycle: 'One Time',
        deliveryDays: 30,
        features: ['Product catalogue', 'Payment gateway', 'Order management', 'Customer accounts', '6 months support'],
      },
    ],
  },
  {
    name: 'CRM Software',
    code: 'CRM',
    category: 'Enterprise Software',
    description: 'Customer relationship management to track leads, followups and conversions.',
    highlights: ['Lead pipeline', 'Followup automation', 'Sales reporting'],
    displayOrder: 2,
    packages: [
      {
        name: 'CRM Starter',
        price: 60000,
        billingCycle: 'One Time',
        recurringPrice: 2000,
        recurringCycle: 'Monthly',
        deliveryDays: 30,
        features: ['Up to 5 users', 'Lead management', 'Followup scheduling', 'Basic reports'],
      },
      {
        name: 'CRM Professional',
        price: 120000,
        billingCycle: 'One Time',
        recurringPrice: 4000,
        recurringCycle: 'Monthly',
        deliveryDays: 45,
        isPopular: true,
        features: ['Up to 25 users', 'Custom pipelines', 'Role based access', 'Advanced reports', 'WhatsApp integration'],
      },
      {
        name: 'CRM Enterprise',
        price: 250000,
        billingCycle: 'One Time',
        recurringPrice: 8000,
        recurringCycle: 'Monthly',
        deliveryDays: 60,
        features: ['Unlimited users', 'Custom modules', 'API access', 'Dedicated support'],
      },
    ],
  },
  {
    name: 'ERP Software',
    code: 'ERP',
    category: 'Enterprise Software',
    description: 'Custom ERP covering inventory, accounts, purchase and production.',
    highlights: ['Custom modules', 'Multi-branch', 'GST ready'],
    displayOrder: 3,
    packages: [
      {
        name: 'ERP Essential',
        price: 150000,
        billingCycle: 'One Time',
        deliveryDays: 45,
        features: ['Inventory', 'Billing & GST', 'Purchase management', 'Up to 10 users'],
      },
      {
        name: 'ERP Advanced',
        price: 350000,
        billingCycle: 'One Time',
        recurringPrice: 10000,
        recurringCycle: 'Monthly',
        deliveryDays: 90,
        isPopular: true,
        features: ['All Essential features', 'Production planning', 'Accounts module', 'Multi-branch', 'Custom reports'],
      },
    ],
  },
  {
    name: 'LMS Software',
    code: 'LMS',
    category: 'Enterprise Software',
    description: 'Learning management platform for institutes and corporate training.',
    highlights: ['Course builder', 'Assessments', 'Certificates'],
    displayOrder: 4,
    packages: [
      {
        name: 'LMS Basic',
        price: 80000,
        billingCycle: 'One Time',
        deliveryDays: 30,
        features: ['Course management', 'Student portal', 'Quiz module', 'Up to 200 students'],
      },
      {
        name: 'LMS Pro',
        price: 180000,
        billingCycle: 'One Time',
        recurringPrice: 5000,
        recurringCycle: 'Monthly',
        deliveryDays: 60,
        isPopular: true,
        features: ['Unlimited students', 'Live class integration', 'Certificates', 'Payment gateway', 'Mobile app'],
      },
    ],
  },
  {
    name: 'HMS Software',
    code: 'HMS',
    category: 'Enterprise Software',
    description: 'Hospital management system covering OP, IP, pharmacy and billing.',
    highlights: ['Patient records', 'Appointment booking', 'Pharmacy & billing'],
    displayOrder: 5,
    packages: [
      {
        name: 'HMS Clinic',
        price: 100000,
        billingCycle: 'One Time',
        deliveryDays: 45,
        features: ['OP management', 'Appointments', 'Billing', 'Up to 10 users'],
      },
      {
        name: 'HMS Hospital',
        price: 280000,
        billingCycle: 'One Time',
        recurringPrice: 8000,
        recurringCycle: 'Monthly',
        deliveryDays: 90,
        isPopular: true,
        features: ['OP & IP management', 'Pharmacy', 'Lab module', 'Insurance claims', 'Multi-department'],
      },
    ],
  },
  {
    name: 'HRM Software',
    code: 'HRM',
    category: 'Enterprise Software',
    description: 'Human resource management with attendance, payroll and leave tracking.',
    highlights: ['Payroll', 'Attendance', 'Leave management'],
    displayOrder: 6,
    packages: [
      {
        name: 'HRM Standard',
        price: 90000,
        billingCycle: 'One Time',
        recurringPrice: 3000,
        recurringCycle: 'Monthly',
        deliveryDays: 30,
        isPopular: true,
        features: ['Employee records', 'Attendance', 'Payroll', 'Leave management', 'Up to 100 employees'],
      },
    ],
  },
  {
    name: 'SEO',
    code: 'SEO',
    category: 'Digital Marketing',
    description: 'Search engine optimisation to grow organic traffic and rankings.',
    highlights: ['Keyword research', 'On-page & off-page', 'Monthly reporting'],
    displayOrder: 7,
    packages: [
      {
        name: 'SEO Starter',
        price: 12000,
        billingCycle: 'Monthly',
        features: ['10 keywords', 'On-page optimisation', '5 backlinks / month', 'Monthly report'],
      },
      {
        name: 'SEO Growth',
        price: 25000,
        billingCycle: 'Monthly',
        isPopular: true,
        features: ['30 keywords', 'On-page & off-page', '20 backlinks / month', 'Content writing', 'Competitor analysis'],
      },
      {
        name: 'SEO Enterprise',
        price: 50000,
        billingCycle: 'Monthly',
        features: ['75+ keywords', 'Full technical SEO', 'Dedicated strategist', 'Weekly reporting'],
      },
    ],
  },
  {
    name: 'Local SEO',
    code: 'LSEO',
    category: 'Digital Marketing',
    description: 'Google Business Profile and map ranking for location-based businesses.',
    highlights: ['GMB optimisation', 'Map pack ranking', 'Review management'],
    displayOrder: 8,
    packages: [
      {
        name: 'Local SEO Basic',
        price: 8000,
        billingCycle: 'Monthly',
        features: ['GMB setup & optimisation', 'Local citations', '4 posts / month'],
      },
      {
        name: 'Local SEO Pro',
        price: 18000,
        billingCycle: 'Monthly',
        isPopular: true,
        features: ['Multi-location GMB', 'Review management', '12 posts / month', 'Local landing pages'],
      },
    ],
  },
  {
    name: 'SMO / Social Media Marketing',
    code: 'SMO',
    category: 'Digital Marketing',
    description: 'Social media optimisation and content management across platforms.',
    highlights: ['Content calendar', 'Creative design', 'Community management'],
    displayOrder: 9,
    packages: [
      {
        name: 'Social Starter',
        price: 10000,
        billingCycle: 'Monthly',
        features: ['2 platforms', '12 posts / month', 'Basic creatives', 'Monthly report'],
      },
      {
        name: 'Social Growth',
        price: 22000,
        billingCycle: 'Monthly',
        isPopular: true,
        features: ['4 platforms', '24 posts / month', 'Reels & video edits', 'Community management'],
      },
    ],
  },
  {
    name: 'Performance Marketing (PEO)',
    code: 'PEO',
    category: 'Digital Marketing',
    description: 'Paid ad campaigns on Google and Meta managed for lead generation and ROI.',
    highlights: ['Campaign setup', 'Creative testing', 'ROI tracking'],
    displayOrder: 10,
    packages: [
      {
        name: 'Ads Management Basic',
        price: 15000,
        billingCycle: 'Monthly',
        description: 'Management fee only. Ad spend billed separately by the platform.',
        features: ['1 platform', 'Up to 2 campaigns', 'Monthly optimisation', 'Conversion tracking'],
      },
      {
        name: 'Ads Management Pro',
        price: 30000,
        billingCycle: 'Monthly',
        isPopular: true,
        description: 'Management fee only. Ad spend billed separately by the platform.',
        features: ['Google + Meta', 'Unlimited campaigns', 'Landing page support', 'Weekly optimisation', 'Call tracking'],
      },
    ],
  },
  {
    name: 'Mobile App Development',
    code: 'APP',
    category: 'Mobile App Development',
    description: 'Native and cross-platform iOS and Android applications.',
    highlights: ['iOS & Android', 'API integration', 'Play Store / App Store launch'],
    displayOrder: 11,
    packages: [
      {
        name: 'App Basic',
        price: 120000,
        billingCycle: 'One Time',
        deliveryDays: 45,
        features: ['Single platform', 'Up to 8 screens', 'API integration', 'Store submission'],
      },
      {
        name: 'App Business',
        price: 250000,
        billingCycle: 'One Time',
        deliveryDays: 75,
        isPopular: true,
        features: ['iOS + Android', 'Admin dashboard', 'Push notifications', 'Payment gateway', '6 months support'],
      },
    ],
  },
  {
    name: 'Personal Branding',
    code: 'BRAND',
    category: 'Branding',
    description: 'Personal brand building for founders and professionals across social platforms.',
    highlights: ['Profile positioning', 'Content strategy', 'Reels production'],
    displayOrder: 12,
    packages: [
      {
        name: 'Branding Starter',
        price: 20000,
        billingCycle: 'Monthly',
        features: ['Profile optimisation', 'Content strategy', '8 reels / month', 'Caption & hashtag research'],
      },
      {
        name: 'Branding Premium',
        price: 45000,
        billingCycle: 'Monthly',
        isPopular: true,
        features: ['Full content calendar', '20 reels / month', 'Shoot coordination', 'Personal PR support'],
      },
    ],
  },
  {
    name: 'Training & Courses',
    code: 'TRN',
    category: 'Training & Internship',
    description: 'Frontend, backend, full stack, testing and digital marketing courses.',
    highlights: ['Live classes', 'Real projects', 'Placement support'],
    displayOrder: 13,
    packages: [
      {
        name: 'Frontend Development',
        price: 25000,
        billingCycle: 'One Time',
        features: ['HTML, CSS, JavaScript', 'React', '3 months', 'Live projects'],
      },
      {
        name: 'Full Stack Development',
        price: 45000,
        billingCycle: 'One Time',
        isPopular: true,
        features: ['Frontend + Backend', 'Database & APIs', '6 months', 'Placement support'],
      },
      {
        name: 'Digital Marketing Course',
        price: 20000,
        billingCycle: 'One Time',
        features: ['SEO, SMO, Ads', 'Live campaigns', '3 months', 'Certification'],
      },
    ],
  },
];

const ADD_ONS = [
  {
    name: 'Domain Registration',
    description: '.com / .in domain registered and configured',
    price: 1200,
    billingCycle: 'Yearly',
    unit: 'per domain',
    services: ['Website Development', 'CRM Software', 'ERP Software'],
  },
  {
    name: 'Web Hosting - Basic',
    description: 'Shared hosting, 10GB SSD storage',
    price: 4000,
    billingCycle: 'Yearly',
    unit: 'per site',
    services: ['Website Development'],
  },
  {
    name: 'Web Hosting - Business',
    description: 'Cloud hosting, 50GB SSD, daily backups',
    price: 12000,
    billingCycle: 'Yearly',
    unit: 'per site',
    services: ['Website Development', 'CRM Software', 'ERP Software', 'LMS Software'],
  },
  {
    name: 'SSL Certificate',
    description: 'HTTPS security certificate',
    price: 2000,
    billingCycle: 'Yearly',
    unit: 'per domain',
    services: [],
  },
  {
    name: 'Business Email (5 IDs)',
    description: 'Professional email on your own domain',
    price: 6000,
    billingCycle: 'Yearly',
    unit: 'per 5 users',
    services: [],
  },
  {
    name: 'Annual Maintenance Contract',
    description: 'Bug fixes, updates and priority support',
    price: 15000,
    billingCycle: 'Yearly',
    unit: 'per project',
    services: [],
  },
  {
    name: 'Extra Web Page',
    description: 'Additional page beyond the package limit',
    price: 3000,
    billingCycle: 'One Time',
    unit: 'per page',
    services: ['Website Development'],
  },
  {
    name: 'Additional CRM User',
    description: 'Extra named user beyond the package limit',
    price: 500,
    billingCycle: 'Monthly',
    unit: 'per user',
    services: ['CRM Software', 'ERP Software', 'HRM Software'],
  },
  {
    name: 'Content Writing',
    description: 'SEO optimised page or blog content',
    price: 1500,
    billingCycle: 'One Time',
    unit: 'per page',
    services: ['SEO', 'Local SEO', 'Website Development'],
  },
  {
    name: 'Logo & Brand Kit',
    description: 'Logo design with colour palette and typography guide',
    price: 8000,
    billingCycle: 'One Time',
    unit: 'per brand',
    services: [],
  },
];

const seedServices = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ MongoDB Connected');

    // 1. Service categories (stored in the existing ProductType collection)
    let categoriesAdded = 0;
    for (const cat of CATEGORIES) {
      const existing = await ProductType.findOne({
        name: { $regex: `^${cat.name}$`, $options: 'i' },
        status: { $ne: 2 },
      });
      if (!existing) {
        await ProductType.create({ ...cat, status: 0 });
        categoriesAdded += 1;
      }
    }
    console.log(`📁 Categories: ${categoriesAdded} added, ${CATEGORIES.length - categoriesAdded} already present`);

    // 2. Services with their packages
    let servicesAdded = 0;
    for (const svc of SERVICES) {
      const existing = await Service.findOne({
        name: { $regex: `^${svc.name}$`, $options: 'i' },
        status: { $ne: 2 },
      });
      if (!existing) {
        await Service.create({ ...svc, status: 0 });
        servicesAdded += 1;
      }
    }
    console.log(`🧩 Services: ${servicesAdded} added, ${SERVICES.length - servicesAdded} already present`);

    // 3. Add-ons
    let addOnsAdded = 0;
    for (const addOn of ADD_ONS) {
      const existing = await AddOn.findOne({
        name: { $regex: `^${addOn.name}$`, $options: 'i' },
        status: { $ne: 2 },
      });
      if (!existing) {
        await AddOn.create({ ...addOn, status: 0 });
        addOnsAdded += 1;
      }
    }
    console.log(`➕ Add-ons: ${addOnsAdded} added, ${ADD_ONS.length - addOnsAdded} already present`);

    console.log('\n🎉 Service catalogue seeded.');
    console.log('⚠️  All prices are placeholders - update them in Service Management.');
    process.exit(0);
  } catch (error) {
    console.error('❌ Seed error:', error.message);
    process.exit(1);
  }
};

seedServices();
