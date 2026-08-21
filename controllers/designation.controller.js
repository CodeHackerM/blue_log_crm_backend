const Designation = require('../models/Designation.model');
const buildCrudController = require('../utils/crudController');

module.exports = buildCrudController({
  Model: Designation,
  label: 'Designation',
  extraFields: ['department', 'level'],
});
