import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../config/db';
import { AuthRequest } from '../middleware/auth';

const JWT_SECRET = process.env.JWT_SECRET || 'changeme';

export const register = async (req: Request, res: Response) => {
  try {
    const { name, email, password } = req.body;
    const connection = await pool.getConnection();

    // Check if user already exists
    const [existingUsers] = await connection.execute(
      'SELECT id FROM users WHERE email = ?',
      [email]
    );

    if (Array.isArray(existingUsers) && existingUsers.length > 0) {
      connection.release();
      return res.status(400).json({ message: 'Email já cadastrado' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create user
    const [result] = await connection.execute(
      'INSERT INTO users (id, name, email, password) VALUES (UUID(), ?, ?, ?)',
      [name, email, hashedPassword]
    );

    connection.release();

    // Get created user
    const [newUsers] = await pool.execute(
      'SELECT id, name, email, created_at FROM users WHERE email = ?',
      [email]
    );

    const user = (newUsers as any)[0];

    // Create JWT token
    const token = jwt.sign({ userId: user.id }, JWT_SECRET, {
      expiresIn: '30d',
    });

    res.status(201).json({ user, token });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Erro ao registrar usuário' });
  }
};

export const login = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    const connection = await pool.getConnection();

    // Find user by email
    const [users] = await connection.execute(
      'SELECT * FROM users WHERE email = ?',
      [email]
    );

    connection.release();

    if (!Array.isArray(users) || users.length === 0) {
      return res.status(401).json({ message: 'Credenciais inválidas' });
    }

    const user = users[0] as any;

    // Check password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Credenciais inválidas' });
    }

    // Create JWT token
    const token = jwt.sign({ userId: user.id }, JWT_SECRET, {
      expiresIn: '30d',
    });

    // Return user data (excluding password)
    const { password: _, ...userData } = user;

    res.json({ user: userData, token });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Erro ao fazer login' });
  }
};

export const getProfile = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    const connection = await pool.getConnection();

    // Get user basic info
    const [users] = await connection.execute(
      'SELECT id, name, email, avatar, bio, website, location, created_at FROM users WHERE id = ?',
      [userId]
    );

    if (!Array.isArray(users) || users.length === 0) {
      connection.release();
      return res.status(404).json({ message: 'Usuário não encontrado' });
    }

    const user = users[0] as any;

    // Get counts
    const [pinsCount] = await connection.execute(
      'SELECT COUNT(*) as count FROM pins WHERE user_id = ?',
      [userId]
    );
    const [boardsCount] = await connection.execute(
      'SELECT COUNT(*) as count FROM boards WHERE user_id = ?',
      [userId]
    );
    const [followersCount] = await connection.execute(
      'SELECT COUNT(*) as count FROM follows WHERE following_id = ?',
      [userId]
    );
    const [followingCount] = await connection.execute(
      'SELECT COUNT(*) as count FROM follows WHERE follower_id = ?',
      [userId]
    );

    connection.release();

    const userWithCounts = {
      ...user,
      _count: {
        pins: (pinsCount as any)[0].count,
        boards: (boardsCount as any)[0].count,
        followers: (followersCount as any)[0].count,
        following: (followingCount as any)[0].count,
      },
    };

    res.json(userWithCounts);
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ message: 'Erro ao buscar perfil' });
  }
};

export const updateProfile = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    const { name, bio, website, location, avatar } = req.body;
    const connection = await pool.getConnection();

    await connection.execute(
      'UPDATE users SET name = ?, bio = ?, website = ?, location = ?, avatar = ? WHERE id = ?',
      [name, bio, website, location, avatar, userId]
    );

    const [updatedUsers] = await connection.execute(
      'SELECT id, name, email, avatar, bio, website, location, created_at FROM users WHERE id = ?',
      [userId]
    );

    connection.release();

    if (!Array.isArray(updatedUsers) || updatedUsers.length === 0) {
      return res.status(404).json({ message: 'Usuário não encontrado' });
    }

    res.json(updatedUsers[0]);
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ message: 'Erro ao atualizar perfil' });
  }
};
