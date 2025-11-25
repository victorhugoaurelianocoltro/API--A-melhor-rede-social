import { Router } from 'express';
import { Pin } from '../models/Pin';
import { authMiddleware, AuthRequest } from '../middleware/auth';

const router = Router();

router.get('/', async (req, res) => {
  const { search, boardId, ownerId } = req.query;

  const filters: any = {};
  if (boardId) filters.board = boardId;
  if (ownerId) filters.owner = ownerId;
  if (search) {
    filters.title = { $regex: search as string, $options: 'i' };
  }

  const pins = await Pin.find(filters)
    .populate('owner', '-password')
    .populate('board');

  res.json(pins);
});

router.get('/:id', async (req, res) => {
  const pin = await Pin.findById(req.params.id)
    .populate('owner', '-password')
    .populate('board');
  if (!pin) return res.status(404).json({ message: 'Pin não encontrado' });
  res.json(pin);
});

router.post('/', authMiddleware, async (req: AuthRequest, res) => {
  const { title, description, imageUrl, boardId, tags } = req.body;

  const pin = await Pin.create({
    title,
    description,
    imageUrl,
    board: boardId,
    owner: req.userId!,
    tags,
  });

  res.status(201).json(pin);
});

router.put('/:id', authMiddleware, async (req: AuthRequest, res) => {
  const { title, description, imageUrl, boardId, tags } = req.body;

  const pin = await Pin.findByIdAndUpdate(
    req.params.id,
    { title, description, imageUrl, board: boardId, tags },
    { new: true }
  );

  if (!pin) return res.status(404).json({ message: 'Pin não encontrado' });
  res.json(pin);
});

router.delete('/:id', authMiddleware, async (req: AuthRequest, res) => {
  const pin = await Pin.findByIdAndDelete(req.params.id);
  if (!pin) return res.status(404).json({ message: 'Pin não encontrado' });
  res.status(204).send();
});

export default router;
