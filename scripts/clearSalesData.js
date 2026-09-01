const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config();

/*
  Clears the sales pipeline back to empty - leads, customers and payments -
  along with every record that points at one of them.

  This is narrower than scripts/resetData.js: the master data you had to type
  in once (services, packages, add-ons, lead types, sources, HR settings) is
  left alone, and so are your coupons. Only the day-to-day sales records go.

    CLEARED   leads, customers, payments
              projects, proposals, tasks, followups, harvestings
                (each of these references a lead or a customer - leaving them
                 behind would put rows in Work Management and the proposal
                 list pointing at records that no longer exist)
              coupon usage history (the redemptions named customers that are
                being deleted; the coupons themselves are kept and their
                remaining uses go back up)

    KEPT      coupons, services, packages, add-ons, products
              lead types / sources / potential types, spam reasons
              all HR master data, settings, users, roles

  Every affected collection is dumped to a timestamped JSON folder first, so a
  mistaken run can be put back. Nothing is deleted unless --yes is passed.

    node scripts/clearSalesData.js         # dry run - shows what would go
    node scripts/clearSalesData.js --yes   # take the backup, then delete

  Note on numbering: ids are derived from the highest one already issued, not
  from a count, so once these are gone the next records start again at
  LED-01000, CUS-01000 and INV-01000 for the current year.
*/

const CLEAR_COLLECTIONS = [
  'leads',
  'customers',
  'payments',
  'projects',
  'proposals',
  'tasks',
  'followups',
  'harvestings',
];

// Backed up as well, because the usage history inside them is being reset
const BACKUP_ALSO = ['coupons'];

const run = async () => {
  const confirmed = process.argv.includes('--yes');

  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db;

  const existing = (await db.listCollections().toArray()).map((c) => c.name);
  const targets = CLEAR_COLLECTIONS.filter((n) => existing.includes(n));

  console.log(`\n${confirmed ? 'CLEARING' : 'DRY RUN — nothing will be deleted'}\n`);

  let total = 0;
  for (const name of targets) {
    const count = await db.collection(name).countDocuments();
    total += count;
    console.log(`  ${String(count).padStart(5)}  ${name}`);
  }

  const couponUses = (await db.collection('coupons').find({}).toArray()).reduce(
    (sum, c) => sum + (c.usages || []).length,
    0
  );
  console.log(`  ${String(couponUses).padStart(5)}  coupon usage records (coupons themselves kept)`);
  console.log(`\n  ${total} document(s) across ${targets.length} collection(s)\n`);

  if (!confirmed) {
    console.log('  Re-run with --yes to take a backup and delete.\n');
    await mongoose.disconnect();
    return;
  }

  // ── Backup first, always ──
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const dir = path.join(__dirname, '..', 'backups', `backup-${stamp}`);
  fs.mkdirSync(dir, { recursive: true });

  for (const name of [...targets, ...BACKUP_ALSO]) {
    const docs = await db.collection(name).find({}).toArray();
    fs.writeFileSync(path.join(dir, `${name}.json`), JSON.stringify(docs, null, 2));
  }
  console.log(`  Backup written to ${dir}\n`);

  // ── Delete ──
  for (const name of targets) {
    const res = await db.collection(name).deleteMany({});
    console.log(`  deleted ${String(res.deletedCount).padStart(5)}  ${name}`);
  }

  /*
    The redemptions recorded against customers that no longer exist. Clearing
    them puts each coupon's remaining uses back where it was before.
  */
  const res = await db.collection('coupons').updateMany({}, { $set: { usages: [], usedCount: 0 } });
  console.log(`  reset   ${String(res.modifiedCount).padStart(5)}  coupons (usage history)`);

  console.log('\n  What is left:\n');
  for (const name of existing.sort()) {
    const count = await db.collection(name).countDocuments();
    if (count > 0) console.log(`  ${String(count).padStart(5)}  ${name}`);
  }

  console.log('\n  Done.\n');
  await mongoose.disconnect();
};

run().catch((error) => {
  console.error('Failed:', error.message);
  process.exit(1);
});
