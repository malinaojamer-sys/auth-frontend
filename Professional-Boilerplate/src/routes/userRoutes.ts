import { Router } from 'express';
import { UserController } from '../controllers/userController';
import { validate } from '../config/utils/middleware/validate';
import {
  createUserSchema, 
  updateUserSchema,
  idParamSchema,
  paginationQuerySchema,
} from '../config/dto/user.dto';
import { asyncHandler } from '../config/utils/asyncHandler';
export const userRoutes = Router();

userRoutes.get(
    '/',
    validate(paginationQuerySchema, 'query'),
    asyncHandler(UserController.getAll)
);

userRoutes.get(
    '/:id',
    validate(idParamSchema, 'params'),
    asyncHandler(UserController.getById)
);

userRoutes.post(
    '/',
    validate(createUserSchema),
    asyncHandler(UserController.create)
);

userRoutes.put(
    '/:id',
    validate(idParamSchema, 'params'),
    validate(updateUserSchema),
    asyncHandler(UserController.update)
);

userRoutes.delete(
    '/:id',
    validate(idParamSchema, 'params'),
    asyncHandler(UserController.delete)
);
