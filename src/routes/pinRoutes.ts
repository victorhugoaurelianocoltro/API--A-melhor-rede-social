import { Router } from 'express';
import { 
  createPin, 
  getPin, 
  updatePin, 
  deletePin, 
  likePin, 
  addComment, 
  getFeed 
} from '../controllers/pinController';
import { authMiddleware } from '../middleware/auth';

const router = Router();

// Public routes
router.get('/feed', getFeed);
router.get('/:id', getPin);

// Protected routes
router.post('/', authMiddleware, createPin);
router.put('/:id', authMiddleware, updatePin);
router.delete('/:id', authMiddleware, deletePin);
router.post('/:id/like', authMiddleware, likePin);
router.post('/:id/comments', authMiddleware, addComment);

export default router;
