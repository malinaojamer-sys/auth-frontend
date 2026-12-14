import { Router, Request, Response, NextFunction } from 'express';
import { AppDataSource } from '../config/data-source';
import { authMiddleware } from '../config/utils/middleware/auth';

const router = Router();

router.use(authMiddleware);

// Get tasks belonging to the logged-in user
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.id ?? (req as any).userId;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const tasks = await AppDataSource.query(
      'SELECT * FROM tasks WHERE assignedToId = ? ORDER BY id DESC',
      [userId]
    );

    return res.json({ success: true, data: tasks });
  } catch (error) {
    next(error);
  }
});

// Create a task inside the logged-in user's account
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.id ?? (req as any).userId;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const { title, description, dueDate } = req.body as {
      title?: string;
      description?: string | null;
      dueDate?: string | null;
    };

    if (!title || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Task title is required.',
      });
    }

    const result = await AppDataSource.query(
      'INSERT INTO tasks (title, description, dueDate, status, assignedToId) VALUES (?, ?, ?, ?, ?)',
      [title.trim(), description?.trim() || null, dueDate || null, 'todo', userId]
    );

    const [createdTask] = await AppDataSource.query('SELECT * FROM tasks WHERE id = ?', [
      result.insertId,
    ]);

    return res.status(201).json({
      success: true,
      data: createdTask,
    });
  } catch (error) {
    next(error);
  }
});

// Update task status
router.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.id ?? (req as any).userId;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const taskId = Number(req.params.id);
    const { status } = req.body as { status?: string };

    if (!status) {
      return res.status(400).json({ success: false, message: 'Status is required.' });
    }

    const result = await AppDataSource.query(
      'UPDATE tasks SET status = ? WHERE id = ? AND assignedToId = ?',
      [status, taskId, userId]
    );

    if (!result.affectedRows) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    const [updatedTask] = await AppDataSource.query('SELECT * FROM tasks WHERE id = ?', [taskId]);
    return res.json({ success: true, data: updatedTask });
  } catch (error) {
    next(error);
  }
});

// Delete user's own task
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.id ?? (req as any).userId;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized.' });
    }

    const taskId = Number(req.params.id);
    const result = await AppDataSource.query(
      'DELETE FROM tasks WHERE id = ? AND assignedToId = ?',
      [taskId, userId]
    );

    if (!result.affectedRows) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    return res.json({ success: true, message: 'Task deleted.' });
  } catch (error) {
    next(error);
  }
});

export default router;