import { Router, Response, NextFunction } from 'express';
import { AppDataSource } from '../config/data-source';
import { authMiddleware } from '../config/utils/middleware/auth';
import { requireAdmin, AdminRequest } from '../config/utils/middleware/admin';
import { User } from '../config/utils/entities/User';

export const adminRoutes = Router();

// Require valid JWT and 'admin' role on all admin routes
adminRoutes.use(authMiddleware, requireAdmin);

// 1. Get all users (for admin task assignment / management)
adminRoutes.get('/users', async (_req: AdminRequest, res: Response, next: NextFunction) => {
  try {
    const userRepo = AppDataSource.getRepository(User);
    const users = await userRepo.find({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        isVerified: true,
        createdAt: true,
      },
      order: { id: 'ASC' },
    });

    return res.status(200).json({
      success: true,
      data: users,
    });
  } catch (err) {
    return next(err);
  }
});

// 2. Get all tasks (admin view)
adminRoutes.get('/tasks', async (_req: AdminRequest, res: Response, next: NextFunction) => {
  try {
    const tasks = await AppDataSource.query(
      `SELECT t.*, u.name AS assigneeName, u.email AS assigneeEmail
       FROM tasks t
       LEFT JOIN users u ON u.id = t.assignedToId
       ORDER BY t.id DESC`
    );

    return res.status(200).json({
      success: true,
      data: tasks,
    });
  } catch (err) {
    return next(err);
  }
});

// 3. Create a task (admin)
adminRoutes.post('/tasks', async (req: AdminRequest, res: Response, next: NextFunction) => {
  try {
    const { title, description, dueDate, assigneeId } = req.body;

    if (!title || !String(title).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Task title is required',
      });
    }

    const cleanTitle = String(title).trim();
    const cleanDescription = description ?? '';
    const cleanDueDate = dueDate || null;
    const cleanAssigneeId = assigneeId ?? null;

    const result = await AppDataSource.query(
      `INSERT INTO tasks (title, description, dueDate, assignedToId)
       VALUES (?, ?, ?, ?)`,
      [cleanTitle, cleanDescription, cleanDueDate, cleanAssigneeId]
    );

    const insertedId = result?.insertId;
    const createdRows = insertedId
      ? await AppDataSource.query(
          `SELECT t.*, u.name AS assigneeName, u.email AS assigneeEmail
           FROM tasks t
           LEFT JOIN users u ON u.id = t.assignedToId
           WHERE t.id = ?`,
          [insertedId]
        )
      : [];

    return res.status(201).json({
      success: true,
      data: createdRows[0] ?? {
        id: insertedId,
        title: cleanTitle,
        description: cleanDescription,
        dueDate: cleanDueDate,
        assignedToId: cleanAssigneeId,
      },
    });
  } catch (err) {
    return next(err);
  }
});