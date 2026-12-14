import { Router, Request, Response, NextFunction } from 'express';
import { Like } from 'typeorm';
import bcrypt from 'bcrypt';
import { AppDataSource } from '../config/data-source';
import { User } from '../config/utils/entities/User';
import { requireAdmin, AdminRequest } from '../config/utils/middleware/admin';

const router = Router();
const userRepository = AppDataSource.getRepository(User);

const VALID_ROLES = ['user', 'admin'];

// Every route below needs an admin
router.use(requireAdmin);

/**
 * Finds the target user from :id. Sends the error response itself
 * and returns null when the request cannot continue.
 */
const loadTarget = async (
  req: Request,
  res: Response,
  action: string
): Promise<User | null> => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ success: false, message: 'Invalid user id' });
    return null;
  }

  if (id === (req as AdminRequest).adminId) {
    res
      .status(400)
      .json({ success: false, message: `You cannot ${action} your own account` });
    return null;
  }

  const user = await userRepository.findOne({ where: { id } });
  if (!user) {
    res.status(404).json({ success: false, message: 'User not found' });
    return null;
  }
  return user;
};

// Used by the frontend guard to check admin access
router.get('/me', (req: Request, res: Response) => {
  res.json({ success: true, data: { id: (req as AdminRequest).adminId } });
});

// List users (optional ?search=name-or-email)
router.get('/users', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const search = String(req.query.search ?? '').trim();
    const where = search
      ? [{ name: Like(`%${search}%`) }, { email: Like(`%${search}%`) }]
      : undefined;

    const users = await userRepository.find({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        isVerified: true,
      },
      order: { id: 'ASC' },
    });

    res.json({ success: true, data: users });
  } catch (error) {
    next(error);
  }
});

// Create a user who is already verified (no email step)
router.post('/users', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = req.body as Record<string, unknown>;
    const name = String(body.name ?? '').trim();
    const email = String(body.email ?? '').trim();
    const password = String(body.password ?? '');
    const role =
      body.role === undefined || body.role === '' ? 'user' : String(body.role);

    if (name.length < 2 || name.length > 100) {
      res.status(400).json({ success: false, message: 'Name must be 2 to 100 characters' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 100) {
      res.status(400).json({ success: false, message: 'Enter a valid email address' });
      return;
    }
    if (password.length < 8) {
      res
        .status(400)
        .json({ success: false, message: 'Password must be at least 8 characters' });
      return;
    }
    if (!VALID_ROLES.includes(role)) {
      res
        .status(400)
        .json({ success: false, message: `Role must be one of: ${VALID_ROLES.join(', ')}` });
      return;
    }

    const existing = await userRepository.findOne({ where: { email } });
    if (existing) {
      res.status(409).json({ success: false, message: 'Email already registered' });
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = userRepository.create({
      name,
      email,
      password: hashedPassword,
      role,
      isVerified: true,
      isActive: true,
    });
    const saved = await userRepository.save(user);

    res.status(201).json({
      success: true,
      data: {
        id: saved.id,
        name: saved.name,
        email: saved.email,
        role: saved.role,
        isActive: saved.isActive,
        isVerified: saved.isVerified,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Assign a role
router.patch('/users/:id/role', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { role } = req.body as { role?: string };
    if (!role || !VALID_ROLES.includes(role)) {
      res
        .status(400)
        .json({ success: false, message: `Role must be one of: ${VALID_ROLES.join(', ')}` });
      return;
    }

    const user = await loadTarget(req, res, 'change the role of');
    if (!user) return;

    await userRepository.update(user.id, { role });
    res.json({ success: true, message: 'Role updated' });
  } catch (error) {
    next(error);
  }
});

// Activate or deactivate
router.patch('/users/:id/active', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { isActive } = req.body as { isActive?: boolean };
    if (typeof isActive !== 'boolean') {
      res.status(400).json({ success: false, message: 'isActive must be true or false' });
      return;
    }

    const user = await loadTarget(req, res, 'deactivate');
    if (!user) return;

    await userRepository.update(user.id, { isActive });
    res.json({ success: true, message: 'Account status updated' });
  } catch (error) {
    next(error);
  }
});

// Force-verify an email address
router.patch('/users/:id/verify', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await loadTarget(req, res, 'verify');
    if (!user) return;

    // cast: token fields may be typed as non-nullable in the entity
    await userRepository.update(user.id, {
      isVerified: true,
      verificationToken: null,
      verificationTokenExpiry: null,
    } as any);

    res.json({ success: true, message: 'User verified' });
  } catch (error) {
    next(error);
  }
});

// Delete a user
router.delete('/users/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await loadTarget(req, res, 'delete');
    if (!user) return;

    await userRepository.delete(user.id);
    res.json({ success: true, message: 'User deleted' });
  } catch (error) {
    next(error);
  }
});

// ---------------------------------------------------------------------------
// Tasks (admin)
// ---------------------------------------------------------------------------

// List all tasks with the assigned user's name and email
router.get('/tasks', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const tasks = await AppDataSource.query(
      `SELECT t.*, u.name AS assignedToName, u.email AS assignedToEmail
       FROM tasks t
       LEFT JOIN users u ON u.id = t.assignedToId
       ORDER BY t.id DESC`
    );
    res.json({ success: true, data: tasks });
  } catch (error) {
    next(error);
  }
});

// Create a task and assign it to a user
router.post('/tasks', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = req.body as Record<string, unknown>;
    const title = String(body.title ?? '').trim();
    const description =
      body.description === undefined || body.description === ''
        ? null
        : String(body.description);
    const dueDate =
      body.dueDate === undefined || body.dueDate === '' ? null : String(body.dueDate);
    const assignedToId = Number(body.userId ?? body.assignedToId);

    if (!title) {
      res.status(400).json({ success: false, message: 'Title is required' });
      return;
    }
    if (!Number.isInteger(assignedToId)) {
      res.status(400).json({ success: false, message: 'Choose a user to assign the task to' });
      return;
    }

    const assignee = await userRepository.findOne({ where: { id: assignedToId } });
    if (!assignee) {
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }

    const result = await AppDataSource.query(
      'INSERT INTO tasks (title, description, dueDate, assignedToId) VALUES (?, ?, ?, ?)',
      [title, description, dueDate, assignedToId]
    );

    res.status(201).json({
      success: true,
      data: { id: result.insertId, title, description, dueDate, assignedToId },
    });
  } catch (error) {
    next(error);
  }
});

export default router;
export { router as adminRoutes };