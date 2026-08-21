const Department = require('../models/Department.model');
const buildCrudController = require('../utils/crudController');

module.exports = buildCrudController({
  Model: Department,
  label: 'Department',
  extraFields: ['code', 'headOfDepartment'],
});
