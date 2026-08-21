const EmploymentType = require('../models/EmploymentType.model');
const buildCrudController = require('../utils/crudController');

module.exports = buildCrudController({
  Model: EmploymentType,
  label: 'Employment Type',
  extraFields: ['isContract', 'defaultDurationMonths'],
});
