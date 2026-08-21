const ProductType = require('../models/ProductType.model');

// @desc    Get all active/inactive product types (excluding soft-deleted status = 2)
// @route   GET /api/settings/product-types
// @access  Private
const getProductTypes = async (req, res) => {
  try {
    const { search, status } = req.query;
    let query = { status: { $ne: 2 } };

    if (search && search.trim() !== '') {
      query.name = { $regex: search.trim(), $options: 'i' };
    }

    if (status !== undefined && status !== '') {
      query.status = Number(status);
    }

    const productTypes = await ProductType.find(query).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: productTypes.length,
      data: productTypes,
    });
  } catch (error) {
    console.error('Error getting product types:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch product types',
    });
  }
};

// @desc    Create new product type
// @route   POST /api/settings/product-types
// @access  Private
const createProductType = async (req, res) => {
  try {
    const { name, description, status } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Product Type name is required',
      });
    }

    const existing = await ProductType.findOne({
      name: { $regex: `^${name.trim()}$`, $options: 'i' },
      status: { $ne: 2 },
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'Product Type with this name already exists',
      });
    }

    const productType = await ProductType.create({
      name: name.trim(),
      description: description ? description.trim() : '',
      status: status !== undefined ? Number(status) : 0,
    });

    res.status(201).json({
      success: true,
      message: 'Product Type created successfully',
      data: productType,
    });
  } catch (error) {
    console.error('Error creating product type:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to create product type',
    });
  }
};

// @desc    Update product type
// @route   PUT /api/settings/product-types/:id
// @access  Private
const updateProductType = async (req, res) => {
  try {
    const { name, description, status } = req.body;

    let productType = await ProductType.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!productType) {
      return res.status(404).json({
        success: false,
        message: 'Product Type not found',
      });
    }

    if (name && name.trim() !== productType.name) {
      const existing = await ProductType.findOne({
        name: { $regex: `^${name.trim()}$`, $options: 'i' },
        status: { $ne: 2 },
        _id: { $ne: req.params.id },
      });

      if (existing) {
        return res.status(400).json({
          success: false,
          message: 'Product Type with this name already exists',
        });
      }
      productType.name = name.trim();
    }

    if (description !== undefined) {
      productType.description = description.trim();
    }

    if (status !== undefined) {
      productType.status = Number(status);
    }

    await productType.save();

    res.status(200).json({
      success: true,
      message: 'Product Type updated successfully',
      data: productType,
    });
  } catch (error) {
    console.error('Error updating product type:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to update product type',
    });
  }
};

// @desc    Delete product type (Soft delete)
// @route   DELETE /api/settings/product-types/:id
// @access  Private
const deleteProductType = async (req, res) => {
  try {
    const productType = await ProductType.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!productType) {
      return res.status(404).json({
        success: false,
        message: 'Product Type not found or already deleted',
      });
    }

    productType.status = 2; // soft delete
    await productType.save();

    res.status(200).json({
      success: true,
      message: 'Product Type deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting product type:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete product type',
    });
  }
};

// @desc    Toggle product type status (Active <-> Inactive)
// @route   PATCH /api/settings/product-types/:id/status
// @access  Private
const toggleProductTypeStatus = async (req, res) => {
  try {
    const productType = await ProductType.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!productType) {
      return res.status(404).json({
        success: false,
        message: 'Product Type not found',
      });
    }

    productType.status = productType.status === 0 ? 1 : 0;
    await productType.save();

    res.status(200).json({
      success: true,
      message: `Product Type marked as ${productType.status === 0 ? 'Active' : 'Inactive'}`,
      data: productType,
    });
  } catch (error) {
    console.error('Error toggling product type status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to toggle status',
    });
  }
};

module.exports = {
  getProductTypes,
  createProductType,
  updateProductType,
  deleteProductType,
  toggleProductTypeStatus,
};
