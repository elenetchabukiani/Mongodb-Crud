require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');

const app = express();
const PORT = process.env.PORT || 3000;

// JSON Middleware
app.use(express.json());

// ==========================================
// Mongoose Schemas & Models
// ==========================================

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'name სავალდებულოა'], trim: true },
    username: { type: String, default: '', trim: true },
    email: { type: String, required: [true, 'email სავალდებულოა'], trim: true },
    role: { type: String, default: 'User' },
    location: { type: String, default: '' },
    bio: { type: String, default: '' },
    joinedAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

const projectSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'name სავალდებულოა'], trim: true },
    description: { type: String, required: [true, 'description სავალდებულოა'], trim: true },
    technologies: { type: [String], default: [] },
    status: { type: String, default: 'Planning' },
    year: { type: Number, default: () => new Date().getFullYear() }
  },
  { timestamps: true }
);

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'title სავალდებულოა'], trim: true },
    description: { type: String, default: '', trim: true },
    status: {
      type: String,
      enum: ['pending', 'in-progress', 'completed'],
      default: 'pending'
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium'
    },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project' },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    dueDate: { type: Date }
  },
  { timestamps: true }
);

const User = mongoose.model('User', userSchema);
const Project = mongoose.model('Project', projectSchema);
const Task = mongoose.model('Task', taskSchema);

// ==========================================
// მთავარი Route (API დოკუმენტაცია)
// ==========================================
app.get('/', (req, res) => {
  res.status(200).json({
    message: 'მოგესალმებით Express.js + MongoDB (Mongoose) REST API-ში!',
    endpoints: {
      users: {
        'GET /api/users': 'ყველა მომხმარებლის მიღება',
        'GET /api/users/:id': 'კონკრეტული მომხმარებლის მიღება ID-ით',
        'POST /api/users': 'ახალი მომხმარებლის დამატება',
        'PATCH /api/users/:id': 'მომხმარებლის რედაქტირება ID-ით',
        'DELETE /api/users/:id': 'მომხმარებლის წაშლა ID-ით'
      },
      projects: {
        'GET /api/projects': 'ყველა პროექტის მიღება',
        'GET /api/projects/:id': 'კონკრეტული პროექტის მიღება ID-ით',
        'POST /api/projects': 'ახალი პროექტის დამატება',
        'PATCH /api/projects/:id': 'პროექტის რედაქტირება ID-ით',
        'DELETE /api/projects/:id': 'პროექტის წაშლა ID-ით'
      },
      tasks: {
        'GET /api/tasks': 'ყველა დავალების მიღება',
        'GET /api/tasks/:id': 'კონკრეტული დავალების მიღება ID-ით',
        'POST /api/tasks': 'ახალი დავალების დამატება',
        'PATCH /api/tasks/:id': 'დავალების რედაქტირება ID-ით',
        'DELETE /api/tasks/:id': 'დავალების წაშლა ID-ით'
      }
    }
  });
});

// ==========================================
// საერთო CRUD Route-ების რეგისტრაციის Helper
// ==========================================
function registerCrudRoutes(basePath, Model, label, allowedFields) {
  // GET ALL
  app.get(basePath, async (req, res) => {
    try {
      const items = await Model.find().sort({ createdAt: -1 });
      res.status(200).json({
        success: true,
        count: items.length,
        data: items
      });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // GET BY ID
  app.get(`${basePath}/:id`, async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'არასწორი ID ფორმატი'
      });
    }

    try {
      const item = await Model.findById(req.params.id);
      if (!item) {
        return res.status(404).json({
          success: false,
          message: `${label} ID-ით ${req.params.id} ვერ მოიძებნა`
        });
      }
      res.status(200).json({ success: true, data: item });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // POST - CREATE
  app.post(basePath, async (req, res) => {
    try {
      const payload = {};
      allowedFields.forEach((field) => {
        if (req.body[field] !== undefined) {
          payload[field] = req.body[field];
        }
      });

      const created = await Model.create(payload);
      res.status(201).json({
        success: true,
        message: `${label} წარმატებით დაემატა`,
        data: created
      });
    } catch (err) {
      if (err.name === 'ValidationError' || err.name === 'CastError') {
        return res.status(400).json({ success: false, message: err.message });
      }
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // PATCH - UPDATE BY ID
  app.patch(`${basePath}/:id`, async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'არასწორი ID ფორმატი'
      });
    }

    const updates = {};
    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'განახლებისთვის გადმოცემული მონაცემები ცარიელია'
      });
    }

    try {
      const updated = await Model.findByIdAndUpdate(req.params.id, updates, {
        new: true,
        runValidators: true
      });

      if (!updated) {
        return res.status(404).json({
          success: false,
          message: `${label} ID-ით ${req.params.id} ვერ მოიძებნა`
        });
      }

      res.status(200).json({
        success: true,
        message: `${label} წარმატებით განახლდა`,
        data: updated
      });
    } catch (err) {
      if (err.name === 'ValidationError' || err.name === 'CastError') {
        return res.status(400).json({ success: false, message: err.message });
      }
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // DELETE - DELETE BY ID
  app.delete(`${basePath}/:id`, async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'არასწორი ID ფორმატი'
      });
    }

    try {
      const deleted = await Model.findByIdAndDelete(req.params.id);
      if (!deleted) {
        return res.status(404).json({
          success: false,
          message: `${label} ID-ით ${req.params.id} ვერ მოიძებნა`
        });
      }

      res.status(200).json({
        success: true,
        message: `${label} წარმატებით წაიშალა`,
        data: deleted
      });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });
}

// რესურსების რეგისტრაცია
registerCrudRoutes('/api/users', User, 'მომხმარებელი', [
  'name',
  'username',
  'email',
  'role',
  'location',
  'bio',
  'joinedAt'
]);

registerCrudRoutes('/api/projects', Project, 'პროექტი', [
  'name',
  'description',
  'technologies',
  'status',
  'year'
]);

registerCrudRoutes('/api/tasks', Task, 'დავალება', [
  'title',
  'description',
  'status',
  'priority',
  'projectId',
  'assignedTo',
  'dueDate'
]);

// ==========================================
// MongoDB-სთან დაკავშირება და სერვერის გაშვება
// ==========================================
async function startServer() {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error('MONGO_URI არ არის მითითებული .env ფაილში');
    }

    await mongoose.connect(process.env.MONGO_URI);
    console.log('MongoDB-სთან კავშირი წარმატებით დამყარდა!');

    app.listen(PORT, () => {
      console.log(`Server is running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('MongoDB-სთან დაკავშირების შეცდომა:', err.message);
    process.exit(1);
  }
}

startServer();
