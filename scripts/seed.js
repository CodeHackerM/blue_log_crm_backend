const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('../models/User.model');

dotenv.config();

const seedSuperAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ MongoDB Connected');

    // Check if superadmin already exists
    const existing = await User.findOne({ username: 'superadmin' });

    if (existing) {
      console.log('⚠️  superadmin user already exists. Skipping seed.');
      process.exit(0);
    }

    const superadmin = await User.create({
      username: 'superadmin',
      name: 'Super Admin',
      email: 'superadmin@bluelogcrm.com',
      password: 'superadmin@123',
      role: 'admin',
      isActive: true,
    });

    console.log('🎉 Superadmin user created successfully!');
    console.log(`   Username: superadmin`);
    console.log(`   Password: superadmin@123`);
    console.log(`   Role: ${superadmin.role}`);

    process.exit(0);
  } catch (error) {
    console.error('❌ Seed error:', error.message);
    process.exit(1);
  }
};

seedSuperAdmin();
