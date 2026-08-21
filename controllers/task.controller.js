const Task = require('../models/Task.model');
const Project = require('../models/Project.model');
const Staff = require('../models/Staff.model');
const { refreshTaskStats } = require('./project.controller');

const ALLOWED_TRANSITIONS = {
  'To Do': ['In Progress', 'Completed'],
  'In Progress': ['Completed', 'To Do'],
  Completed: ['Revision', 'Approved'],
  Revision: ['In Progress', 'Completed'],
  Approved: ['Revision'],
};

// @desc    List tasks
// @route   GET /api/tasks
// @access  Private
const getTasks = async (req, res) => {
  try {
    const { search, taskStatus, project, assignedTo, priority } = req.query;
    const query = { status: { $ne: 2 } };

    if (search && search.trim() !== '') {
      const term = search.trim();
      query.$or = [
        { title: { $regex: term, $options: 'i' } },
        { taskId: { $regex: term, $options: 'i' } },
        { assignedToName: { $regex: term, $options: 'i' } },
        { customerName: { $regex: term, $options: 'i' } },
      ];
    }
    if (taskStatus && taskStatus.trim() !== '' && taskStatus !== 'All') {
      query.taskStatus = taskStatus.trim();
    }
    if (project && project.trim() !== '') query.project = project.trim();
    if (assignedTo && assignedTo.trim() !== '') query.assignedTo = assignedTo.trim();
    if (priority && priority.trim() !== '') query.priority = priority.trim();

    const tasks = await Task.find(query).sort({ boardOrder: 1, createdAt: -1 });
    const all = await Task.find({ status: { $ne: 2 } });
    const countBy = (s) => all.filter((t) => t.taskStatus === s).length;

    res.status(200).json({
      success: true,
      count: tasks.length,
      totals: {
        totalTasks: all.length,
        toDo: countBy('To Do'),
        inProgress: countBy('In Progress'),
        completed: countBy('Completed'),
        revision: countBy('Revision'),
        approved: countBy('Approved'),
        overdue: all.filter((t) => t.isOverdue).length,
      },
      data: tasks,
    });
  } catch (error) {
    console.error('Error getting tasks:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch tasks' });
  }
};

// @desc    Assign a task
// @route   POST /api/tasks
// @access  Private
const createTask = async (req, res) => {
  try {
    const {
      project,
      title,
      description,
      assignedTo,
      priority,
      dueDate,
      estimatedHours,
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Task title is required' });
    }

    let projectDoc = null;
    if (project) {
      projectDoc = await Project.findOne({ _id: project, status: { $ne: 2 } });
      if (!projectDoc) {
        return res.status(404).json({ success: false, message: 'Project not found' });
      }
    }

    // Only currently-working staff can be given work
    let staffDoc = null;
    if (assignedTo) {
      staffDoc = await Staff.findOne({ _id: assignedTo, status: { $ne: 2 } });
      if (!staffDoc) {
        return res.status(404).json({ success: false, message: 'Staff member not found' });
      }
      if (staffDoc.hasExited) {
        return res.status(400).json({
          success: false,
          message: `${staffDoc.name} has exited and cannot be assigned work.`,
        });
      }
    }

    // Place the new card at the bottom of the "To Do" column
    const lastInColumn = await Task.findOne({ taskStatus: 'To Do', status: { $ne: 2 } })
      .sort({ boardOrder: -1 })
      .select('boardOrder');

    const task = await Task.create({
      boardOrder: (lastInColumn?.boardOrder ?? 0) + 1,
      project: projectDoc?._id || null,
      projectTitle: projectDoc?.title || '',
      projectCode: projectDoc?.projectId || '',
      customerName: projectDoc?.customerName || '',
      title: title.trim(),
      description: (description || '').trim(),
      assignedTo: staffDoc?._id || null,
      assignedToName: staffDoc?.name || '',
      assignedBy: req.user?.name || '',
      priority: priority || 'Medium',
      dueDate: dueDate ? new Date(dueDate) : null,
      estimatedHours:
        estimatedHours !== undefined && estimatedHours !== '' ? Number(estimatedHours) : 0,
    });

    await refreshTaskStats(projectDoc?._id);

    res.status(201).json({ success: true, message: 'Task assigned', data: task });
  } catch (error) {
    console.error('Error creating task:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to create task' });
  }
};

// @desc    Update task details
// @route   PUT /api/tasks/:id
// @access  Private
const updateTask = async (req, res) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    ['title', 'description', 'priority'].forEach((f) => {
      if (req.body[f] !== undefined) task[f] = String(req.body[f]).trim();
    });
    if (req.body.dueDate !== undefined) {
      task.dueDate = req.body.dueDate ? new Date(req.body.dueDate) : null;
    }
    ['estimatedHours', 'actualHours'].forEach((f) => {
      if (req.body[f] !== undefined && req.body[f] !== '') task[f] = Number(req.body[f]);
    });

    // Re-assigning refreshes the name snapshot too
    if (req.body.assignedTo !== undefined) {
      if (req.body.assignedTo) {
        const staffDoc = await Staff.findOne({ _id: req.body.assignedTo, status: { $ne: 2 } });
        if (!staffDoc) {
          return res.status(404).json({ success: false, message: 'Staff member not found' });
        }
        if (staffDoc.hasExited) {
          return res.status(400).json({
            success: false,
            message: `${staffDoc.name} has exited and cannot be assigned work.`,
          });
        }
        task.assignedTo = staffDoc._id;
        task.assignedToName = staffDoc.name;
      } else {
        task.assignedTo = null;
        task.assignedToName = '';
      }
    }

    await task.save();
    res.status(200).json({ success: true, message: 'Task updated', data: task });
  } catch (error) {
    console.error('Error updating task:', error);
    res.status(500).json({ success: false, message: 'Failed to update task' });
  }
};

// @desc    Move a task along its lifecycle
// @route   PATCH /api/tasks/:id/status
// @access  Private
const changeTaskStatus = async (req, res) => {
  try {
    const { taskStatus, note, actualHours } = req.body;

    const task = await Task.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    const allowed = ALLOWED_TRANSITIONS[task.taskStatus] || [];
    if (!allowed.includes(taskStatus)) {
      return res.status(400).json({
        success: false,
        message: `A task in "${task.taskStatus}" can only move to: ${allowed.join(', ')}`,
      });
    }

    if (taskStatus === 'Revision') {
      if (!note || !note.trim()) {
        return res
          .status(400)
          .json({ success: false, message: 'Please say what needs revising' });
      }
      task.revisionNotes.push({
        note: note.trim(),
        raisedBy: req.user?.name || '',
        raisedOn: new Date(),
      });
      // Back in someone's hands, so it is no longer complete
      task.completedOn = null;
    }

    if (taskStatus === 'In Progress' && !task.startedOn) task.startedOn = new Date();
    if (taskStatus === 'Completed') task.completedOn = new Date();
    if (actualHours !== undefined && actualHours !== '') task.actualHours = Number(actualHours);

    task.taskStatus = taskStatus;
    if (req.body.boardOrder !== undefined && req.body.boardOrder !== '') {
      task.boardOrder = Number(req.body.boardOrder);
    }
    await task.save();

    await refreshTaskStats(task.project);

    res.status(200).json({
      success: true,
      message: `Task moved to ${taskStatus}`,
      data: task,
    });
  } catch (error) {
    console.error('Error changing task status:', error);
    res.status(500).json({ success: false, message: 'Failed to change task status' });
  }
};

// @desc    Soft delete a task
// @route   DELETE /api/tasks/:id
// @access  Private
const deleteTask = async (req, res) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, status: { $ne: 2 } });
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }
    task.status = 2;
    await task.save();
    await refreshTaskStats(task.project);

    res.status(200).json({ success: true, message: 'Task deleted' });
  } catch (error) {
    console.error('Error deleting task:', error);
    res.status(500).json({ success: false, message: 'Failed to delete task' });
  }
};

// @desc    Persist card order within a board column
// @route   PATCH /api/tasks/reorder
// @access  Private
const reorderTasks = async (req, res) => {
  try {
    const { orderedIds } = req.body;

    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
      return res.status(400).json({ success: false, message: 'No task order sent' });
    }

    // One bulk write rather than a save per card
    await Task.bulkWrite(
      orderedIds.map((id, index) => ({
        updateOne: { filter: { _id: id }, update: { $set: { boardOrder: index } } },
      }))
    );

    res.status(200).json({ success: true, message: 'Board order saved' });
  } catch (error) {
    console.error('Error reordering tasks:', error);
    res.status(500).json({ success: false, message: 'Failed to save board order' });
  }
};

module.exports = {
  getTasks,
  reorderTasks,
  createTask,
  updateTask,
  changeTaskStatus,
  deleteTask,
  ALLOWED_TRANSITIONS,
};
