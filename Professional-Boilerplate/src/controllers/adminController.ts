import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcrypt';
import { AppDataSource } from '../config/data-source';
import { User } from '../config/utils/entities/User';

export const createUserByAdmin = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { name, email, password, role } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const userRepository = AppDataSource.getRepository(User);

    // Check if email already exists
    const existingUser = await userRepository.findOne({ where: { email } });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'A user with this email already exists.',
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user already verified (bypasses email verification)
    const newUser = userRepository.create({
      name: name || email.split('@')[0],
      email,
      password: hashedPassword,
      role: role || 'user',
      isVerified: true,          // Change if your column is named e.g. `verified`
      verificationToken: null,   // Clears verification token if your entity has one
    });

    const savedUser = await userRepository.save(newUser);

    return res.status(201).json({
      success: true,
      message: 'User created and automatically verified.',
      data: {
        id: savedUser.id,
        name: savedUser.name,
        email: savedUser.email,
        role: savedUser.role,
        isVerified: savedUser.isVerified,
      },
    });
  } catch (error) {
    next(error);
  }
};