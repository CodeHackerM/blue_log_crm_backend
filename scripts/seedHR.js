const mongoose = require('mongoose');
const dotenv = require('dotenv');
const Department = require('../models/Department.model');
const Designation = require('../models/Designation.model');
const EmploymentType = require('../models/EmploymentType.model');
const SalaryGrade = require('../models/SalaryGrade.model');

dotenv.config();

/*
  Starter HR settings so the module is usable straight away.

  IMPORTANT: the pay figures below are PLACEHOLDERS. Replace them with your
  real salary bands in Settings -> HR -> Pay Structure before assigning staff.
*/

const DEPARTMENTS = [
  { name: 'Sales', code: 'SLS', description: 'Lead generation, client acquisition and account management' },
  { name: 'Development', code: 'DEV', description: 'Web, software and mobile app development' },
  { name: 'Digital Marketing', code: 'DGM', description: 'SEO, social media, ads and content' },
  { name: 'Design', code: 'DSG', description: 'UI/UX, graphics and branding' },
  { name: 'Human Resources', code: 'HR', description: 'Recruitment, payroll and employee relations' },
  { name: 'Accounts', code: 'ACC', description: 'Billing, accounts and compliance' },
  { name: 'Support', code: 'SUP', description: 'Client support and maintenance' },
];

const DESIGNATIONS = [
  { name: 'Sales Executive', department: 'Sales', level: 1 },
  { name: 'Senior Sales Executive', department: 'Sales', level: 2 },
  { name: 'Sales Manager', department: 'Sales', level: 3 },
  { name: 'Junior Developer', department: 'Development', level: 1 },
  { name: 'Software Developer', department: 'Development', level: 2 },
  { name: 'Senior Developer', department: 'Development', level: 3 },
  { name: 'Team Lead', department: 'Development', level: 4 },
  { name: 'Digital Marketing Executive', department: 'Digital Marketing', level: 1 },
  { name: 'SEO Analyst', department: 'Digital Marketing', level: 2 },
  { name: 'Marketing Manager', department: 'Digital Marketing', level: 3 },
  { name: 'UI/UX Designer', department: 'Design', level: 2 },
  { name: 'Graphic Designer', department: 'Design', level: 1 },
  { name: 'HR Executive', department: 'Human Resources', level: 1 },
  { name: 'HR Manager', department: 'Human Resources', level: 3 },
  { name: 'Accountant', department: 'Accounts', level: 2 },
  { name: 'Support Engineer', department: 'Support', level: 1 },
];

const EMPLOYMENT_TYPES = [
  { name: 'Full Time', description: 'Permanent full time employee', isContract: false, defaultDurationMonths: 0 },
  { name: 'Part Time', description: 'Reduced hours, ongoing', isContract: false, defaultDurationMonths: 0 },
  { name: 'Probation', description: 'Initial probation period before confirmation', isContract: true, defaultDurationMonths: 6 },
  { name: 'Contract', description: 'Fixed term contract, renewable', isContract: true, defaultDurationMonths: 12 },
  { name: 'Intern', description: 'Internship programme', isContract: true, defaultDurationMonths: 3 },
  { name: 'Freelancer', description: 'Project based, paid per engagement', isContract: true, defaultDurationMonths: 0 },
];

const SALARY_GRADES = [
  {
    name: 'Grade A - Entry',
    basicPay: 10000,
    hra: 4000,
    conveyance: 1600,
    medical: 1250,
    specialAllowance: 0,
    pf: 1200,
    esi: 130,
    professionalTax: 200,
    description: 'Freshers and interns',
  },
  {
    name: 'Grade B - Junior',
    basicPay: 15000,
    hra: 6000,
    conveyance: 1600,
    medical: 1250,
    specialAllowance: 2000,
    pf: 1800,
    esi: 195,
    professionalTax: 200,
    description: '0-2 years experience',
  },
  {
    name: 'Grade C - Mid',
    basicPay: 25000,
    hra: 10000,
    conveyance: 1600,
    medical: 1250,
    specialAllowance: 4000,
    pf: 1800,
    esi: 0,
    professionalTax: 200,
    description: '2-5 years experience',
  },
  {
    name: 'Grade D - Senior',
    basicPay: 40000,
    hra: 16000,
    conveyance: 1600,
    medical: 1250,
    specialAllowance: 8000,
    pf: 1800,
    esi: 0,
    professionalTax: 200,
    description: '5+ years experience',
  },
  {
    name: 'Grade E - Lead',
    basicPay: 60000,
    hra: 24000,
    conveyance: 1600,
    medical: 1250,
    specialAllowance: 15000,
    pf: 1800,
    esi: 0,
    professionalTax: 200,
    description: 'Team leads and managers',
  },
];

// Insert only what is missing, so the script is safe to re-run
const seedCollection = async (Model, rows, labelPlural) => {
  let added = 0;
  for (const row of rows) {
    const existing = await Model.findOne({
      name: { $regex: `^${row.name}$`, $options: 'i' },
      status: { $ne: 2 },
    });
    if (!existing) {
      await Model.create({ ...row, status: 0 });
      added += 1;
    }
  }
  console.log(`   ${labelPlural}: ${added} added, ${rows.length - added} already present`);
};

const seedHR = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ MongoDB Connected\n');

    await seedCollection(Department, DEPARTMENTS, 'Departments      ');
    await seedCollection(Designation, DESIGNATIONS, 'Designations     ');
    await seedCollection(EmploymentType, EMPLOYMENT_TYPES, 'Employment Types ');
    await seedCollection(SalaryGrade, SALARY_GRADES, 'Pay Structures   ');

    console.log('\n🎉 HR settings seeded.');
    console.log('⚠️  Pay figures are placeholders - update them in Settings -> HR.');
    process.exit(0);
  } catch (error) {
    console.error('❌ Seed error:', error.message);
    process.exit(1);
  }
};

seedHR();
