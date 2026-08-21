const SalaryGrade = require('../models/SalaryGrade.model');
const buildCrudController = require('../utils/crudController');

module.exports = buildCrudController({
  Model: SalaryGrade,
  label: 'Pay Structure',
  extraFields: [
    'basicPay',
    'hra',
    'conveyance',
    'medical',
    'specialAllowance',
    'pf',
    'esi',
    'professionalTax',
  ],
});
