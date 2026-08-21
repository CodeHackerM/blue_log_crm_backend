const Project = require('../models/Project.model');
const Task = require('../models/Task.model');
const Customer = require('../models/Customer.model');

/*
  Which stage can move to which. Keeping this in one place is what stops a
  project jumping straight from "Not Started" to "Delivered".
*/
const ALLOWED_TRANSITIONS = {
  'Not Started': ['In Progress', 'On Hold', 'Cancelled'],
  'In Progress': ['Completed', 'On Hold', 'Cancelled'],
  Completed: ['Revision', 'Delivered', 'On Hold'],
  Revision: ['In Progress', 'Completed', 'Cancelled'],
  Delivered: ['Revision'],
  'On Hold': ['In Progress', 'Cancelled'],
  Cancelled: [],
};

// Recount tasks onto the project so list views stay cheap
const refreshTaskStats = async (projectId) => {
  if (!projectId) return;
  const tasks = await Task.find({ project: projectId, status: { $ne: 2 } });
  const completed = tasks.filter((t) => ['Completed', 'Approved'].includes(t.taskStatus)).length;
  await Project.updateOne(
    { _id: projectId },
    { $set: { 'taskStats.total': tasks.length, 'taskStats.completed': completed } }
  );
};

// @desc    List projects
// @route   GET /api/projects
// @access  Private
const getProjects = async (req, res) => {
  try {
    const { search, stage, customer, assignedTo } = req.query;
    const query = { status: { $ne: 2 } };

    if (search && search.trim() !== '') {
      const term = search.trim();
      query.$or = [
        { title: { $regex: term, $options: 'i' } },
        { projectId: { $regex: term, $options: 'i' } },
        { customerName: { $regex: term, $options: 'i' } },
      ];
    }
    if (stage && stage.trim() !== '' && stage !== 'All') query.stage = stage.trim();
    if (customer && customer.trim() !== '') query.customer = customer.trim();
    if (assignedTo && assignedTo.trim() !== '') {
      query.$or = [{ projectLead: assignedTo.trim() }, { teamMembers: assignedTo.trim() }];
    }

    const projects = await Project.find(query).sort({ createdAt: -1 });
    const all = await Project.find({ status: { $ne: 2 } });

    const countBy = (s) => all.filter((p) => p.stage === s).length;

    res.status(200).json({
      success: true,
      count: projects.length,
      totals: {
        totalProjects: all.length,
        notStarted: countBy('Not Started'),
        inProgress: countBy('In Progress'),
        completed: countBy('Completed'),
        revision: countBy('Revision'),
        delivered: countBy('Delivered'),
        overdue: all.filter((p) => p.daysToDue !== null && p.daysToDue < 0).length,
      },
      data: projects,
    });
  } catch (error) {
    console.error('Error getting projects:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch projects' });
  }
};

// @desc    Get one project with its tasks
// @route   GET /api/projects/:id
// @access  Private
const getProject = async (req, res) => {
  try {
    const project = await Project.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }
    const tasks = await Task.find({ project: project._id, status: { $ne: 2 } }).sort({
      createdAt: 1,
    });
    res.status(200).json({ success: true, data: project, tasks });
  } catch (error) {
    console.error('Error getting project:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch project' });
  }
};

// @desc    Create a project
// @route   POST /api/projects
// @access  Private
const createProject = async (req, res) => {
  try {
    const {
      customer,
      title,
      description,
      serviceName,
      packageName,
      projectLead,
      teamMembers,
      startDate,
      dueDate,
      priority,
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Project title is required' });
    }

    let customerDoc = null;
    if (customer) {
      customerDoc = await Customer.findOne({ _id: customer, status: { $ne: 2 } });
      if (!customerDoc) {
        return res.status(404).json({ success: false, message: 'Customer not found' });
      }
    }

    const project = await Project.create({
      customer: customerDoc?._id || null,
      customerName: customerDoc?.customerName || '',
      customerCode: customerDoc?.customerId || '',
      title: title.trim(),
      description: (description || '').trim(),
      serviceName: (serviceName || customerDoc?.serviceName || '').trim(),
      packageName: (packageName || customerDoc?.packageName || '').trim(),
      projectLead: (projectLead || '').trim(),
      teamMembers: Array.isArray(teamMembers) ? teamMembers.filter(Boolean) : [],
      startDate: startDate ? new Date(startDate) : null,
      dueDate: dueDate ? new Date(dueDate) : null,
      priority: priority || 'Medium',
    });

    res.status(201).json({ success: true, message: 'Project created', data: project });
  } catch (error) {
    console.error('Error creating project:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to create project' });
  }
};

// @desc    Update project details (not the stage - that has its own route)
// @route   PUT /api/projects/:id
// @access  Private
const updateProject = async (req, res) => {
  try {
    const project = await Project.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    ['title', 'description', 'serviceName', 'packageName', 'projectLead', 'priority',
     'deliveryNote', 'deliveryLink'].forEach((f) => {
      if (req.body[f] !== undefined) project[f] = String(req.body[f]).trim();
    });
    ['startDate', 'dueDate'].forEach((f) => {
      if (req.body[f] !== undefined) project[f] = req.body[f] ? new Date(req.body[f]) : null;
    });
    if (req.body.teamMembers !== undefined) {
      project.teamMembers = Array.isArray(req.body.teamMembers)
        ? req.body.teamMembers.filter(Boolean)
        : [];
    }

    await project.save();
    res.status(200).json({ success: true, message: 'Project updated', data: project });
  } catch (error) {
    console.error('Error updating project:', error);
    res.status(500).json({ success: false, message: 'Failed to update project' });
  }
};

// @desc    Move a project along its lifecycle
// @route   PATCH /api/projects/:id/stage
// @access  Private
const changeStage = async (req, res) => {
  try {
    const { stage, reason, deliveryNote, deliveryLink } = req.body;

    const project = await Project.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    const allowed = ALLOWED_TRANSITIONS[project.stage] || [];
    if (!allowed.includes(stage)) {
      return res.status(400).json({
        success: false,
        message: `A project in "${project.stage}" can only move to: ${
          allowed.length ? allowed.join(', ') : 'nothing - it is final'
        }`,
      });
    }

    // Delivering requires the work to actually be finished
    if (stage === 'Delivered') {
      const openTasks = await Task.countDocuments({
        project: project._id,
        status: { $ne: 2 },
        taskStatus: { $nin: ['Completed', 'Approved'] },
      });
      if (openTasks > 0) {
        return res.status(400).json({
          success: false,
          message: `${openTasks} task${openTasks === 1 ? ' is' : 's are'} still open. Finish them before delivering.`,
        });
      }
    }

    if (stage === 'Revision') {
      project.revisions.push({
        reason: (reason || '').trim(),
        requestedBy: req.user?.name || '',
        requestedOn: new Date(),
      });
    }

    // Coming out of revision closes the open revision entry
    if (project.stage === 'Revision' && stage !== 'Revision') {
      const open = [...project.revisions].reverse().find((r) => !r.resolvedOn);
      if (open) open.resolvedOn = new Date();
    }

    if (stage === 'In Progress' && !project.startDate) project.startDate = new Date();
    if (stage === 'Completed') project.completedOn = new Date();
    if (stage === 'Delivered') {
      project.deliveredOn = new Date();
      if (deliveryNote !== undefined) project.deliveryNote = String(deliveryNote).trim();
      if (deliveryLink !== undefined) project.deliveryLink = String(deliveryLink).trim();
    }

    project.stage = stage;
    await project.save();

    res.status(200).json({
      success: true,
      message: `Project moved to ${stage}`,
      data: project,
    });
  } catch (error) {
    console.error('Error changing project stage:', error);
    res.status(500).json({ success: false, message: 'Failed to change stage' });
  }
};

// @desc    Soft delete a project and its tasks
// @route   DELETE /api/projects/:id
// @access  Private
const deleteProject = async (req, res) => {
  try {
    const project = await Project.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }
    project.status = 2;
    await project.save();
    await Task.updateMany({ project: project._id }, { $set: { status: 2 } });

    res.status(200).json({ success: true, message: 'Project deleted' });
  } catch (error) {
    console.error('Error deleting project:', error);
    res.status(500).json({ success: false, message: 'Failed to delete project' });
  }
};

module.exports = {
  getProjects,
  getProject,
  createProject,
  updateProject,
  changeStage,
  deleteProject,
  refreshTaskStats,
  ALLOWED_TRANSITIONS,
};
