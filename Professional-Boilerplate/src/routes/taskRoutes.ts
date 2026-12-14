import { Router, Request, Response, NextFunction } from 'express';
import { AppDataSource } from '../config/data-source';
import { requireAdmin, AdminRequest } from '../config/utils/middleware/admin';
import { AuthService } from '../services/authService';
import { UnauthorizedError } from '../config/utils/errors';

const router = Router();

const STATUSES = ['todo', 'in_progress', 'done'];

interface LoginRequest extends Request {
  userId?: number;
}

const TASK_SELECT = `
  SELECT t.id, t.title, t.description, t.status,
         DATE_FORMAT(t.dueDate, '%Y-%m-%d') AS dueDate,
         t.assignedToId,
         u.name AS assigneeName,
         u.email AS assigneeEmail
  FROM tasks t
  LEFT JOIN users u ON u.id = t.assignedToId
`;

const fail = (res: Response, status: number, message: string): void => {
  res.status(status).json({ success: false, message });
};

const userExists = async (id: number): Promise<boolean> => {
  const rows = await AppDataSource.query('SELECT id FROM users WHERE id = ?', [id]);
  return rows.length > 0;
};

// null = nobody, 'invalid' = bad value
const parseAssignee = (value: unknown): number | null | 'invalid' => {
  if (value === null || value === undefined || value === '') return null;
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : 'invalid';
};

const parseDueDate = (value: unknown): string | null | 'invalid' => {
  if (value === null || value === undefined || value === '') return null;
  const text = String(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : 'invalid';
};

// Any logged-in, active user
const requireLogin = async (
  req: LoginRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw new UnauthorizedError('Authentication required');
    }

    const payload = await AuthService.verifyToken(header.slice(7));
    const rows = await AppDataSource.query(
      'SELECT id, isActive FROM users WHERE id = ?',
      [payload.userId]
    );

    if (rows.length === 0 || !rows[0].isActive) {
      throw new UnauthorizedError('Account not found or deactivated');
    }

    req.userId = rows[0].id;
    next();
  } catch (error) {
    next(error);
  }
};

/* ---------------------------- Admin: manage tasks --------------------------- */

router.get(
  '/admin/tasks',
  requireAdmin,
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const tasks = await AppDataSource.query(`${TASK_SELECT} ORDER BY t.id DESC`);
      res.json({ success: true, data: tasks });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/admin/tasks',
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as Record<string, unknown>;

      const title = String(body.title ?? '').trim();
      if (!title || title.length > 150) {
        fail(res, 400, 'Title is required (max 150 characters)');
        return;
      }

      const description =
        body.description === null || body.description === undefined
          ? null
          : String(body.description).trim() || null;

      const dueDate = parseDueDate(body.dueDate);
      if (dueDate === 'invalid') {
        fail(res, 400, 'Due date must look like 2026-12-31');
        return;
      }

      const assignedToId = parseAssignee(body.assignedToId);
      if (assignedToId === 'invalid') {
        fail(res, 400, 'Invalid user');
        return;
      }
      if (assignedToId !== null && !(await userExists(assignedToId))) {
        fail(res, 404, 'That user does not exist');
        return;
      }

      const result = await AppDataSource.query(
        'INSERT INTO tasks (title, description, dueDate, assignedToId, createdById) VALUES (?, ?, ?, ?, ?)',
        [title, description, dueDate, assignedToId, (req as AdminRequest).adminId ?? null]
      );

      const rows = await AppDataSource.query(`${TASK_SELECT} WHERE t.id = ?`, [
        result.insertId,
      ]);
      res.status(201).json({ success: true, data: rows[0] });
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  '/admin/tasks/:id',
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) {
        fail(res, 400, 'Invalid task id');
        return;
      }

      const body = req.body as Record<string, unknown>;
      const sets: string[] = [];
      const values: unknown[] = [];

      if ('title' in body) {
        const title = String(body.title ?? '').trim();
        if (!title || title.length > 150) {
          fail(res, 400, 'Title is required (max 150 characters)');
          return;
        }
        sets.push('title = ?');
        values.push(title);
      }

      if ('description' in body) {
        const description =
          body.description === null || body.description === undefined
            ? null
            : String(body.description).trim() || null;
        sets.push('description = ?');
        values.push(description);
      }

      if ('dueDate' in body) {
        const dueDate = parseDueDate(body.dueDate);
        if (dueDate === 'invalid') {
          fail(res, 400, 'Due date must look like 2026-12-31');
          return;
        }
        sets.push('dueDate = ?');
        values.push(dueDate);
      }

      if ('status' in body) {
        const status = String(body.status);
        if (!STATUSES.includes(status)) {
          fail(res, 400, `Status must be one of: ${STATUSES.join(', ')}`);
          return;
        }
        sets.push('status = ?');
        values.push(status);
      }

      if ('assignedToId' in body) {
        const assignedToId = parseAssignee(body.assignedToId);
        if (assignedToId === 'invalid') {
          fail(res, 400, 'Invalid user');
          return;
        }
        if (assignedToId !== null && !(await userExists(assignedToId))) {
          fail(res, 404, 'That user does not exist');
          return;
        }
        sets.push('assignedToId = ?');
        values.push(assignedToId);
      }

      if (sets.length === 0) {
        fail(res, 400, 'Nothing to update');
        return;
      }

      values.push(id);
      const result = await AppDataSource.query(
        `UPDATE tasks SET ${sets.join(', ')} WHERE id = ?`,
        values
      );

      if (!result.affectedRows) {
        fail(res, 404, 'Task not found');
        return;
      }

      const rows = await AppDataSource.query(`${TASK_SELECT} WHERE t.id = ?`, [id]);
      res.json({ success: true, data: rows[0] });
    } catch (error) {
      next(error);
    }
  }
);

router.delete(
  '/admin/tasks/:id',
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) {
        fail(res, 400, 'Invalid task id');
        return;
      }

      const result = await AppDataSource.query('DELETE FROM tasks WHERE id = ?', [id]);
      if (!result.affectedRows) {
        fail(res, 404, 'Task not found');
        return;
      }

      res.json({ success: true, message: 'Task deleted' });
    } catch (error) {
      next(error);
    }
  }
);

/* ------------------------ Any user: their own tasks ------------------------ */

router.get(
  '/tasks/mine',
  requireLogin,
  async (req: LoginRequest, res: Response, next: NextFunction) => {
    try {
      const tasks = await AppDataSource.query(
        `${TASK_SELECT} WHERE t.assignedToId = ? ORDER BY t.id DESC`,
        [req.userId]
      );
      res.json({ success: true, data: tasks });
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  '/tasks/:id/status',
  requireLogin,
  async (req: LoginRequest, res: Response, next: NextFunction) => {
    try {
      const id = Number(req.params.id);
      const status = String((req.body as Record<string, unknown>).status ?? '');

      if (!Number.isInteger(id)) {
        fail(res, 400, 'Invalid task id');
        return;
      }
      if (!STATUSES.includes(status)) {
        fail(res, 400, `Status must be one of: ${STATUSES.join(', ')}`);
        return;
      }

      // Only the person the task is assigned to can change its status
      const result = await AppDataSource.query(
        'UPDATE tasks SET status = ? WHERE id = ? AND assignedToId = ?',
        [status, id, req.userId]
      );

      if (!result.affectedRows) {
        fail(res, 404, 'Task not found');
        return;
      }

      res.json({ success: true, message: 'Status updated' });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
export { router as taskRoutes };