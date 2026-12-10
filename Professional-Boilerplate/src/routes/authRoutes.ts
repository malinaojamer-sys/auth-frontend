import { Router } from 'express';
import { AuthController } from '../controllers/authController';
import { validate } from '../config/utils/middleware/validate';
import { loginSchema } from '../config/dto/auth.dto';
import { asyncHandler } from '../config/utils/asyncHandler';
import { authMiddleware } from '../config/utils/middleware/auth';
import { verificationRoutes } from './verificationRoutes';  // ← Add this


export const authRoutes = Router();


// Mount verification routes
authRoutes.use('/', verificationRoutes);  // ← Add this


// POST /api/auth/login
authRoutes.post(
   '/login',
   validate(loginSchema),
   asyncHandler(AuthController.login)
);


// GET /api/auth/me
authRoutes.get(
   '/me',
   authMiddleware,
   asyncHandler(AuthController.getMe)
);
