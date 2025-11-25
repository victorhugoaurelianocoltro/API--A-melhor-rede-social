import { Router } from 'express';
import { Board } from '../models/Board';
import { authMiddleware, AuthRequest } from '../middleware/auth';

const router = Router();

router.get('/', async (_req, res) => {
  const boards = await Board.find().populate('owner', '-password');
  res.json(boards);
});

router.get('/:id', async (req, res) => {
  const board = await Board.findById(req.params.id).populate('owner', '-password');
  if (!board) return res.status(404).json({ message: 'Board não encontrado' });
  res.json(board);
});

router.post('/', authMiddleware, async (req: AuthRequest, res) => {
  const { title, description } = req.body;
  const board = await Board.create({
    title,
    description,
    owner: req.userId!,
  });
  res.status(201).json(board);
});

router.put('/:id', authMiddleware, async (req: AuthRequest, res) => {
  const { title, description } = req.body;
  const board = await Board.findByIdAndUpdate(
    req.params.id,
    { title, description },
    { new: true }
  );
  if (!board) return res.status(404).json({ message: 'Board não encontrado' });
  res.json(board);
});

router.delete('/:id', authMiddleware, async (req: AuthRequest, res) => {
  const board = await Board.findByIdAndDelete(req.params.id);
  if (!board) return res.status(404).json({ message: 'Board não encontrado' });
  res.status(204).send();
});

export default router;
