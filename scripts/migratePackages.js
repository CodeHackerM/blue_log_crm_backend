const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config();

/*
  Moves the tiered-pricing rework onto existing data.

    1. Every package embedded in services.packages becomes a row in the new
       packages collection, KEEPING ITS ORIGINAL _id so anything already
       holding a package id still resolves.
         features    -> deliverables
         status 0/1  -> isActive true/false
         priceType   -> 'fixed' (nothing was indicative before)

    2. Every add-on gets the new shape:
         unit "per page"  -> unitLabel "per page", unit "per_unit"
         unit ""          -> unit "flat"
         applicablePackages -> []  (empty means "every package under the
                                    services this add-on already applies to",
                                    so no add-on narrows until reassigned)

    3. The embedded services.packages array is left in place and untouched
       unless --drop-embedded is passed. Read paths no longer use it, so it
       costs nothing and is a free rollback.

  Safe to run more than once - packages already migrated are skipped, and
  add-ons already converted are left alone.

    node scripts/migratePackages.js                   # dry run
    node scripts/migratePackages.js --yes             # migrate
    node scripts/migratePackages.js --yes --drop-embedded
*/

const run = async () => {
  const confirmed = process.argv.includes('--yes');
  const dropEmbedded = process.argv.includes('--drop-embedded');

  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db;
  console.log(`✅ MongoDB Connected: ${mongoose.connection.name}\n`);

  const services = db.collection('services');
  const packages = db.collection('packages');
  const addons = db.collection('addons');

  /* ── 1. Services -> packages ── */
  const allServices = await services.find({}).toArray();
  const toInsert = [];
  let alreadyThere = 0;

  for (const service of allServices) {
    for (const [index, pkg] of (service.packages || []).entries()) {
      if (!pkg?.name) continue;

      // Idempotent: skip anything already carried across
      const exists = await packages.findOne({
        $or: [{ _id: pkg._id }, { service: service._id, name: pkg.name }],
      });
      if (exists) {
        alreadyThere += 1;
        continue;
      }

      toInsert.push({
        ...(pkg._id ? { _id: pkg._id } : {}),
        service: service._id,
        name: pkg.name,
        description: pkg.description || '',
        price: pkg.price || 0,
        // Nothing was indicative before this change
        priceType: 'fixed',
        billingCycle: pkg.billingCycle || 'One Time',
        recurringPrice: pkg.recurringPrice || 0,
        recurringCycle: pkg.recurringCycle || '',
        deliverables: Array.isArray(pkg.features) ? pkg.features : [],
        deliveryDays: pkg.deliveryDays || 0,
        targetReach: pkg.targetReach || '',
        isPopular: Boolean(pkg.isPopular),
        isActive: (pkg.status ?? 0) === 0,
        displayOrder: index,
        createdAt: service.createdAt || new Date(),
        updatedAt: new Date(),
      });
    }
  }

  /* ── 2. Add-ons -> new unit + package scoping ── */
  const allAddOns = await addons.find({}).toArray();
  const addOnUpdates = [];

  for (const addOn of allAddOns) {
    // Already converted if unit is one of the new enum values
    const converted =
      (addOn.unit === 'flat' || addOn.unit === 'per_unit') && addOn.applicablePackages !== undefined;
    if (converted) continue;

    const legacyLabel = typeof addOn.unit === 'string' ? addOn.unit.trim() : '';
    addOnUpdates.push({
      _id: addOn._id,
      name: addOn.name,
      from: legacyLabel || '(none)',
      set: {
        unit: legacyLabel ? 'per_unit' : 'flat',
        unitLabel: legacyLabel,
        applicablePackages: [],
      },
    });
  }

  /* ── Report ── */
  console.log('PACKAGES');
  console.log(`   ${String(toInsert.length).padStart(4)}  embedded package(s) to move`);
  console.log(`   ${String(alreadyThere).padStart(4)}  already migrated, skipped`);
  if (toInsert.length > 0) {
    toInsert.slice(0, 10).forEach((p) => {
      const owner = allServices.find((s) => String(s._id) === String(p.service));
      console.log(`         · ${owner?.name || '?'} → ${p.name} (${p.price})`);
    });
    if (toInsert.length > 10) console.log(`         · …and ${toInsert.length - 10} more`);
  }

  console.log('\nADD-ONS');
  console.log(`   ${String(addOnUpdates.length).padStart(4)}  add-on(s) to convert`);
  addOnUpdates.slice(0, 10).forEach((a) => {
    console.log(`         · ${a.name}: unit "${a.from}" → ${a.set.unit}` +
      (a.set.unitLabel ? ` / label "${a.set.unitLabel}"` : ''));
  });
  if (addOnUpdates.length > 10) console.log(`         · …and ${addOnUpdates.length - 10} more`);

  if (!confirmed) {
    console.log('\n🔍 Dry run - nothing written. Re-run with --yes to apply.');
    await mongoose.disconnect();
    process.exit(0);
  }

  /* ── Apply ── */
  if (toInsert.length > 0) {
    await packages.insertMany(toInsert, { ordered: false });
    console.log(`\n📦 ${toInsert.length} package(s) written to the packages collection`);
  }

  for (const update of addOnUpdates) {
    await addons.updateOne({ _id: update._id }, { $set: update.set });
  }
  if (addOnUpdates.length > 0) {
    console.log(`🧩 ${addOnUpdates.length} add-on(s) converted`);
  }

  /*
    The unique (service, name) index is what stops two tiers on one service
    sharing a name. Created after the insert so migrating dirty data reports a
    clear duplicate error rather than failing halfway.
  */
  await packages.createIndex({ service: 1, name: 1 }, { unique: true });
  await packages.createIndex({ service: 1 });
  console.log('🔑 Indexes ensured on packages');

  if (dropEmbedded) {
    const { modifiedCount } = await services.updateMany({}, { $unset: { packages: '' } });
    console.log(`🧹 Embedded packages array removed from ${modifiedCount} service(s)`);
  } else {
    console.log('ℹ️  services.packages left in place as a rollback copy.');
    console.log('   Re-run with --drop-embedded once you are happy.');
  }

  console.log('\n🎉 Migration complete.');
  await mongoose.disconnect();
  process.exit(0);
};

run().catch((error) => {
  console.error('❌ Migration error:', error.message);
  process.exit(1);
});
