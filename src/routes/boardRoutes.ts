import { Router } from 'express';
import { 
  createBoard, 
  getUserBoards, 
  getBoard, 
  updateBoard, 
  deleteBoard,
  getBoardPins
} from '../controllers/boardController';
import { authMiddleware } from '../middleware/auth';

const router = Router();

// Public routes
router.get('/user/:userId', getUserBoards);
router.get('/:id', getBoard);
router.get('/:id/pins', getBoardPins);

// Protected routes
router.post('/', authMiddleware, createBoard);
router.put('/:id', authMiddleware, updateBoard);
router.delete('/:id', authMiddleware, deleteBoard);

export default router;
