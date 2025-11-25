import { Router } from 'express';
import { User } from '../models/User';
import { authMiddleware, AuthRequest } from '../middleware/auth';

const router = Router();

router.get('/', async (_req, res) => {
  const users = await User.find().select('-password');
  res.json(users);
});

router.get('/me', authMiddleware, async (req: AuthRequest, res) => {
  const user = await User.findById(req.userId).select('-password');
  if (!user) return res.status(404).json({ message: 'Usuário não encontrado' });
  res.json(user);
});

router.get('/:id', async (req, res) => {
  const user = await User.findById(req.params.id).select('-password');
  if (!user) return res.status(404).json({ message: 'Usuário não encontrado' });
  res.json(user);
});

router.put('/me', authMiddleware, async (req: AuthRequest, res) => {
  const { name, avatarUrl, bio } = req.body;
  const user = await User.findByIdAndUpdate(
    req.userId,
    { name, avatarUrl, bio },
    { new: true }
  ).select('-password');

  res.json(user);
});

export default router;
