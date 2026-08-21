const Product = require('../models/Product.model');

// @desc    Get all active/inactive products (excluding soft-deleted status = 2)
// @route   GET /api/products
// @access  Private
const getProducts = async (req, res) => {
  try {
    const { search, status } = req.query;
    let query = { status: { $ne: 2 } };

    if (search && search.trim() !== '') {
      query.name = { $regex: search.trim(), $options: 'i' };
    }

    if (status !== undefined && status !== '') {
      query.status = Number(status);
    }

    const products = await Product.find(query).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: products.length,
      data: products,
    });
  } catch (error) {
    console.error('Error getting products:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch products',
    });
  }
};

// @desc    Create new product
// @route   POST /api/products
// @access  Private
const createProduct = async (req, res) => {
  try {
    const { name, price, description, status } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Product Name is required',
      });
    }

    const existing = await Product.findOne({
      name: { $regex: `^${name.trim()}$`, $options: 'i' },
      status: { $ne: 2 },
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'Product with this name already exists',
      });
    }

    const product = await Product.create({
      name: name.trim(),
      price: price !== undefined ? Number(price) : 0,
      description: description ? description.trim() : '',
      status: status !== undefined ? Number(status) : 0,
    });

    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      data: product,
    });
  } catch (error) {
    console.error('Error creating product:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to create product',
    });
  }
};

// @desc    Update product
// @route   PUT /api/products/:id
// @access  Private
const updateProduct = async (req, res) => {
  try {
    const { name, price, description, status } = req.body;

    let product = await Product.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    if (name && name.trim() !== product.name) {
      const existing = await Product.findOne({
        name: { $regex: `^${name.trim()}$`, $options: 'i' },
        status: { $ne: 2 },
        _id: { $ne: req.params.id },
      });

      if (existing) {
        return res.status(400).json({
          success: false,
          message: 'Product with this name already exists',
        });
      }
      product.name = name.trim();
    }

    if (price !== undefined) {
      product.price = Number(price);
    }

    if (description !== undefined) {
      product.description = description.trim();
    }

    if (status !== undefined) {
      product.status = Number(status);
    }

    await product.save();

    res.status(200).json({
      success: true,
      message: 'Product updated successfully',
      data: product,
    });
  } catch (error) {
    console.error('Error updating product:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to update product',
    });
  }
};

// @desc    Soft Delete product
// @route   DELETE /api/products/:id
// @access  Private
const deleteProduct = async (req, res) => {
  try {
    const product = await Product.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found or already deleted',
      });
    }

    product.status = 2; // soft delete
    await product.save();

    res.status(200).json({
      success: true,
      message: 'Product deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting product:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete product',
    });
  }
};

module.exports = {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
};
