/*
  Builds the standard settings CRUD handlers used across the app
  (list / create / update / soft-delete / toggle status).

  The existing settings controllers each repeat this logic verbatim; the HR
  settings share it instead. Response shapes are identical to those, so the
  frontend pages work the same way.
*/

const buildCrudController = ({ Model, label, extraFields = [] }) => {
  // Copy whitelisted extra fields off a payload, skipping undefined
  const pickExtras = (body) => {
    const out = {};
    extraFields.forEach((field) => {
      if (body[field] !== undefined) out[field] = body[field];
    });
    return out;
  };

  const list = async (req, res) => {
    try {
      const { search, status } = req.query;
      const query = { status: { $ne: 2 } };

      if (search && search.trim() !== '') {
        query.name = { $regex: search.trim(), $options: 'i' };
      }
      if (status !== undefined && status !== '') {
        query.status = Number(status);
      }

      const items = await Model.find(query).sort({ createdAt: -1 });

      res.status(200).json({ success: true, count: items.length, data: items });
    } catch (error) {
      console.error(`Error getting ${label}:`, error);
      res.status(500).json({ success: false, message: `Failed to fetch ${label}` });
    }
  };

  const create = async (req, res) => {
    try {
      const { name, description, status } = req.body;

      if (!name || !name.trim()) {
        return res.status(400).json({ success: false, message: `${label} name is required` });
      }

      const existing = await Model.findOne({
        name: { $regex: `^${name.trim()}$`, $options: 'i' },
        status: { $ne: 2 },
      });
      if (existing) {
        return res
          .status(400)
          .json({ success: false, message: `${label} with this name already exists` });
      }

      const item = await Model.create({
        name: name.trim(),
        description: description ? description.trim() : '',
        status: status !== undefined ? Number(status) : 0,
        ...pickExtras(req.body),
      });

      res.status(201).json({
        success: true,
        message: `${label} created successfully`,
        data: item,
      });
    } catch (error) {
      console.error(`Error creating ${label}:`, error);
      res
        .status(500)
        .json({ success: false, message: error.message || `Failed to create ${label}` });
    }
  };

  const update = async (req, res) => {
    try {
      const { name, description, status } = req.body;

      const item = await Model.findOne({ _id: req.params.id, status: { $ne: 2 } });
      if (!item) {
        return res.status(404).json({ success: false, message: `${label} not found` });
      }

      if (name && name.trim() !== item.name) {
        const existing = await Model.findOne({
          name: { $regex: `^${name.trim()}$`, $options: 'i' },
          status: { $ne: 2 },
          _id: { $ne: req.params.id },
        });
        if (existing) {
          return res
            .status(400)
            .json({ success: false, message: `${label} with this name already exists` });
        }
        item.name = name.trim();
      }

      if (description !== undefined) item.description = description.trim();
      if (status !== undefined) item.status = Number(status);

      Object.entries(pickExtras(req.body)).forEach(([field, value]) => {
        item[field] = value;
      });

      await item.save();

      res.status(200).json({ success: true, message: `${label} updated successfully`, data: item });
    } catch (error) {
      console.error(`Error updating ${label}:`, error);
      res
        .status(500)
        .json({ success: false, message: error.message || `Failed to update ${label}` });
    }
  };

  const remove = async (req, res) => {
    try {
      const item = await Model.findOne({ _id: req.params.id, status: { $ne: 2 } });
      if (!item) {
        return res
          .status(404)
          .json({ success: false, message: `${label} not found or already deleted` });
      }

      item.status = 2;
      await item.save();

      res.status(200).json({ success: true, message: `${label} deleted successfully` });
    } catch (error) {
      console.error(`Error deleting ${label}:`, error);
      res.status(500).json({ success: false, message: `Failed to delete ${label}` });
    }
  };

  const toggleStatus = async (req, res) => {
    try {
      const item = await Model.findOne({ _id: req.params.id, status: { $ne: 2 } });
      if (!item) {
        return res.status(404).json({ success: false, message: `${label} not found` });
      }

      item.status = item.status === 0 ? 1 : 0;
      await item.save();

      res.status(200).json({
        success: true,
        message: `${label} marked as ${item.status === 0 ? 'Active' : 'Inactive'}`,
        data: item,
      });
    } catch (error) {
      console.error(`Error toggling ${label} status:`, error);
      res.status(500).json({ success: false, message: 'Failed to toggle status' });
    }
  };

  return { list, create, update, remove, toggleStatus };
};

module.exports = buildCrudController;
