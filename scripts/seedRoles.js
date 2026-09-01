const mongoose = require('mongoose');
const dotenv = require('dotenv');
const Role = require('../models/Role.model');
const { allPermissions } = require('../config/permissionRegistry');

dotenv.config();

/*
  Seeds the roles Blue Log actually uses. Permissions start empty for every
  role except Super Admin - map them in User Management -> Roles & Permissions.
*/

const ROLES = [
  { name: 'Super Admin', isSystem: true, description: 'Full access to every module' },
  { name: 'CEO', description: 'Company head - full visibility' },
  { name: 'Manager', description: 'Runs a department and its team' },
  { name: 'Team Lead', description: 'Leads a delivery team' },
  { name: 'Developer', description: 'Builds websites and software' },
  { name: 'Designer', description: 'UI, graphics and branding work' },
  { name: 'SEO Executive', description: 'Search and local SEO delivery' },
  { name: 'Content Writer', description: 'Website and campaign content' },
  { name: 'Digital Marketing Executive', description: 'Social and paid campaigns' },
  { name: 'Sales Executive', description: 'Lead handling and conversions' },
  { name: 'HR Executive', description: 'Staff records, attendance and payroll' },
  { name: 'Accountant', description: 'Billing, payments and compliance' },
  { name: 'Intern', description: 'Limited access while training' },
];

const seedRoles = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ MongoDB Connected\n');

    let added = 0;
    let refreshed = 0;
    for (const row of ROLES) {
      const existing = await Role.findOne({
        name: { $regex: `^${row.name}$`, $options: 'i' },
        status: { $ne: 2 },
      });

      if (existing) {
        /*
          Super Admin means "everything", so when a new module is added to the
          registry it has to land here too - otherwise the permission matrix
          shows the new module unticked for the one role that owns all of them.
          Every other role keeps whatever was mapped by hand.
        */
        if (row.isSystem && existing.permissions.length !== allPermissions().length) {
          existing.permissions = allPermissions();
          await existing.save();
          refreshed += 1;
        }
        continue;
      }

      await Role.create({
        ...row,
        // Super Admin is seeded holding everything
        permissions: row.isSystem ? allPermissions() : [],
        status: 0,
      });
      added += 1;
    }

    console.log(
      `🔐 Roles: ${added} added, ${ROLES.length - added} already present` +
        (refreshed ? `, ${refreshed} refreshed with new registry permissions` : '')
    );
    console.log('\n🎉 Roles seeded.');
    console.log('⚠️  Only Super Admin has permissions. Map the rest in');
    console.log('    User Management -> Roles & Permissions.');
    process.exit(0);
  } catch (error) {
    console.error('❌ Seed error:', error.message);
    process.exit(1);
  }
};

seedRoles();
