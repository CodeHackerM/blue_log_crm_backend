const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config();

/*
  Wipes the CRM back to an empty slate so the business can start entering real
  data - without destroying the things that would lock you out or that you do
  not want to type again.

    CLEARED   every record the team enters day to day, plus the master data
              lists (services, lead types, HR settings)
    KEPT      General Settings (branding, company details)
              Users and Roles (otherwise nobody can log in)

  Every collection is dumped to a timestamped JSON folder first, so a mistaken
  run can be put back. Nothing is deleted unless --yes is passed.

    node scripts/resetData.js            # dry run - shows what would go
    node scripts/resetData.js --yes      # take the backup, then delete
*/

// Cleared: what the team enters, and the master data behind it
const CLEAR_COLLECTIONS = [
  // ── Day-to-day records ──
  'leads',
  'followups',
  'coupons',
  'customers',
  'proposals',
  'projects',
  'tasks',
  'payments',
  'harvestings',
  'attendances',
  'staffs',
  // ── Master data / settings lists ──
  'services',
  'packages',
  'addons',
  'products',
  'leadtypes',
  'leadsources',
  'leadpotentialtypes',
  'spamreasons',
  'producttypes',
  'departments',
  'designations',
  'employmenttypes',
  'salarygrades',
];

// Kept: branding, and the credentials needed to get back in
const KEEP_COLLECTIONS = ['settings', 'users', 'roles'];

const run = async () => {
  const confirmed = process.argv.includes('--yes');

  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db;
  console.log(`✅ MongoDB Connected: ${mongoose.connection.name}\n`);

  const present = (await db.listCollections().toArray()).map((c) => c.name);

  // Anything new that nobody has classified yet is surfaced, never guessed at
  const unknown = present.filter(
    (name) => !CLEAR_COLLECTIONS.includes(name) && !KEEP_COLLECTIONS.includes(name)
  );

  const targets = CLEAR_COLLECTIONS.filter((name) => present.includes(name));

  console.log('Will CLEAR:');
  let total = 0;
  for (const name of targets) {
    const count = await db.collection(name).countDocuments();
    total += count;
    console.log(`   ${String(count).padStart(5)}  ${name}`);
  }

  console.log('\nWill KEEP:');
  for (const name of KEEP_COLLECTIONS.filter((n) => present.includes(n))) {
    const count = await db.collection(name).countDocuments();
    console.log(`   ${String(count).padStart(5)}  ${name}`);
  }

  if (unknown.length > 0) {
    console.log(`\n⚠️  Not in either list, left untouched: ${unknown.join(', ')}`);
    console.log('    Add them to CLEAR_COLLECTIONS or KEEP_COLLECTIONS in this script.');
  }

  if (!confirmed) {
    console.log(`\n🔍 Dry run - ${total} document(s) would be deleted.`);
    console.log('   Re-run with --yes to take a backup and delete.');
    await mongoose.disconnect();
    process.exit(0);
  }

  // ── Back everything up, including the kept collections ──
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const backupDir = path.join(__dirname, '..', 'backups', `backup-${stamp}`);
  fs.mkdirSync(backupDir, { recursive: true });

  for (const name of present) {
    const docs = await db.collection(name).find({}).toArray();
    fs.writeFileSync(path.join(backupDir, `${name}.json`), JSON.stringify(docs, null, 2));
  }
  console.log(`\n💾 Backup written to ${path.relative(process.cwd(), backupDir)}`);

  // ── Delete ──
  let deleted = 0;
  for (const name of targets) {
    const { deletedCount } = await db.collection(name).deleteMany({});
    deleted += deletedCount;
    console.log(`   🗑  ${String(deletedCount).padStart(5)}  ${name}`);
  }

  console.log(`\n🎉 Reset complete - ${deleted} document(s) removed.`);
  console.log('   General Settings, Users and Roles were left alone.');
  console.log('   New records start at 1000: LED-01000/26, CUS-01000/26, INV-01000/26.');

  await mongoose.disconnect();
  process.exit(0);
};

run().catch((error) => {
  console.error('❌ Reset error:', error.message);
  process.exit(1);
});
