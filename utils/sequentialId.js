const mongoose = require('mongoose');

/*
  The one place that mints the human-readable ids used across the CRM -
  LED-01000/26, CUS-01000/26, INV-01000/26 and the rest.

  Two rules hold everywhere:

    1. Every series starts at 1000, not 1. A business does not want its first
       invoice to read INV-00001, and a five-digit number keeps the format
       stable all the way to 99999.

    2. The next number is derived from the HIGHEST id already issued for the
       year, never from a document count. Counting breaks the moment a record
       is deleted - the next save would reuse a number that is already on a
       signed agreement or an issued invoice.

  Numbering restarts each calendar year, which is why the year suffix is part
  of both the id and the lookup.
*/

const SEQUENCE_START = 1000;
const SEQUENCE_PAD = 5;

const yearSuffix = () => String(new Date().getFullYear()).slice(-2);

/**
 * Work out the next id in a series.
 *
 * @param {String} modelName  Registered mongoose model, e.g. 'Payment'
 * @param {String} field      Field holding the id, e.g. 'invoiceNumber'
 * @param {String} prefix     Series prefix, e.g. 'INV'
 * @returns {Promise<String>} e.g. 'INV-01000/26'
 */
const nextSequentialId = async (modelName, field, prefix) => {
  const suffix = yearSuffix();
  const pattern = new RegExp(`^${prefix}-\\d{${SEQUENCE_PAD}}/${suffix}$`);

  /*
    Sorting the matched ids as strings is safe here: they are fixed-width and
    zero-padded, so lexical order is numeric order.
  */
  const latest = await mongoose
    .model(modelName)
    .findOne({ [field]: { $regex: pattern } })
    .sort({ [field]: -1 })
    .select(field)
    .lean();

  let next = SEQUENCE_START;
  if (latest?.[field]) {
    const digits = String(latest[field]).slice(prefix.length + 1, prefix.length + 1 + SEQUENCE_PAD);
    const parsed = Number(digits);
    if (Number.isFinite(parsed)) next = Math.max(parsed + 1, SEQUENCE_START);
  }

  return `${prefix}-${String(next).padStart(SEQUENCE_PAD, '0')}/${suffix}`;
};

/*
  Customer ids and their agreement numbers share one running number, so the
  paperwork lines up - CUS-01000/26 is always covered by AGR-01000/26. Same
  for a payment and the invoice raised for it.
*/
const nextPairedId = async (modelName, field, prefix, siblingPrefix) => {
  const id = await nextSequentialId(modelName, field, prefix);
  const [, tail] = id.split(`${prefix}-`);
  return { id, sibling: `${siblingPrefix}-${tail}` };
};

module.exports = { nextSequentialId, nextPairedId, SEQUENCE_START, SEQUENCE_PAD };
