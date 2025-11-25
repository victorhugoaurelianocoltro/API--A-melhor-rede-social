import { Request, Response } from 'express';
import pool from '../config/db';
import { AuthRequest } from '../middleware/auth';

export const createBoard = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const { name, description, isPrivate } = req.body;
    const connection = await pool.getConnection();

    const [result] = await connection.execute(
      'INSERT INTO boards (id, name, description, is_private, user_id) VALUES (UUID(), ?, ?, ?, ?)',
      [name, description, isPrivate || false, userId]
    );

    // Get created board with pins count
    const [boards] = await connection.execute(`
      SELECT 
        b.*,
        (SELECT COUNT(*) FROM pins WHERE board_id = b.id) as pins_count
      FROM boards b
      WHERE b.id = LAST_INSERT_ID()
    `);

    connection.release();

    const board = (boards as any)[0];
    const formattedBoard = {
      id: board.id,
      name: board.name,
      description: board.description,
      isPrivate: board.is_private,
      userId: board.user_id,
      createdAt: board.created_at,
      updatedAt: board.updated_at,
      _count: {
        pins: board.pins_count,
      },
    };

    res.status(201).json(formattedBoard);
  } catch (error) {
    console.error('Create board error:', error);
    res.status(500).json({ message: 'Erro ao criar quadro' });
  }
};

export const getUserBoards = async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const { includePins = 'false' } = req.query;
    const connection = await pool.getConnection();

    // Get user
    const [users] = await connection.execute(
      'SELECT id, name FROM users WHERE id = ?',
      [userId]
    );

    if (!Array.isArray(users) || users.length === 0) {
      connection.release();
      return res.status(404).json({ message: 'Usuário não encontrado' });
    }

    const user = users[0] as any;

    // Get boards with pins count
    let query = `
      SELECT 
        b.*,
        (SELECT COUNT(*) FROM pins WHERE board_id = b.id) as pins_count
      FROM boards b
      WHERE b.user_id = ?
      ORDER BY b.updated_at DESC
    `;

    const [boards] = await connection.execute(query, [userId]);

    const boardsArray = boards as any[];
    const formattedBoards = await Promise.all(
      boardsArray.map(async (board) => {
        const formattedBoard = {
          id: board.id,
          name: board.name,
          description: board.description,
          isPrivate: board.is_private,
          userId: board.user_id,
          createdAt: board.created_at,
          updatedAt: board.updated_at,
          _count: {
            pins: board.pins_count,
          },
        };

        // If includePins is true, get recent pins
        if (includePins === 'true' && board.pins_count > 0) {
          const [recentPins] = await connection.execute(
            'SELECT id, image_url FROM pins WHERE board_id = ? ORDER BY created_at DESC LIMIT 4',
            [board.id]
          );

          (formattedBoard as any).pins = (recentPins as any[]).map(pin => ({
            id: pin.id,
            imageUrl: pin.image_url,
          }));
        }

        return formattedBoard;
      })
    );

    connection.release();

    res.json({
      user,
      boards: formattedBoards,
    });
  } catch (error) {
    console.error('Get user boards error:', error);
    res.status(500).json({ message: 'Erro ao buscar quadros' });
  }
};

export const getBoard = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const connection = await pool.getConnection();

    const [boards] = await connection.execute(`
      SELECT 
        b.*,
        u.id as user_id,
        u.name as user_name,
        u.avatar as user_avatar,
        (SELECT COUNT(*) FROM pins WHERE board_id = b.id) as pins_count
      FROM boards b
      JOIN users u ON b.user_id = u.id
      WHERE b.id = ?
    `, [id]);

    if (!Array.isArray(boards) || boards.length === 0) {
      connection.release();
      return res.status(404).json({ message: 'Quadro não encontrado' });
    }

    const board = boards[0] as any;
    const formattedBoard = {
      id: board.id,
      name: board.name,
      description: board.description,
      isPrivate: board.is_private,
      userId: board.user_id,
      createdAt: board.created_at,
      updatedAt: board.updated_at,
      user: {
        id: board.user_id,
        name: board.user_name,
        avatar: board.user_avatar,
      },
      _count: {
        pins: board.pins_count,
      },
    };

    connection.release();
    res.json(formattedBoard);
  } catch (error) {
    console.error('Get board error:', error);
    res.status(500).json({ message: 'Erro ao buscar quadro' });
  }
};

export const updateBoard = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const { id } = req.params;
    const { name, description, isPrivate } = req.body;
    const connection = await pool.getConnection();

    // Check if board exists and belongs to user
    const [boards] = await connection.execute(
      'SELECT id, user_id FROM boards WHERE id = ?',
      [id]
    );

    if (!Array.isArray(boards) || boards.length === 0) {
      connection.release();
      return res.status(404).json({ message: 'Quadro não encontrado' });
    }

    const board = boards[0] as any;
    if (board.user_id !== userId) {
      connection.release();
      return res.status(403).json({ message: 'Acesso negado' });
    }

    // Update board
    await connection.execute(
      'UPDATE boards SET name = ?, description = ?, is_private = ? WHERE id = ?',
      [name, description, isPrivate, id]
    );

    // Get updated board with pins count
    const [updatedBoards] = await connection.execute(`
      SELECT 
        b.*,
        (SELECT COUNT(*) FROM pins WHERE board_id = b.id) as pins_count
      FROM boards b
      WHERE b.id = ?
    `, [id]);

    connection.release();

    const updatedBoard = (updatedBoards as any)[0];
    const formattedBoard = {
      id: updatedBoard.id,
      name: updatedBoard.name,
      description: updatedBoard.description,
      isPrivate: updatedBoard.is_private,
      userId: updatedBoard.user_id,
      createdAt: updatedBoard.created_at,
      updatedAt: updatedBoard.updated_at,
      _count: {
        pins: updatedBoard.pins_count,
      },
    };

    res.json(formattedBoard);
  } catch (error) {
    console.error('Update board error:', error);
    res.status(500).json({ message: 'Erro ao atualizar quadro' });
  }
};

export const deleteBoard = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const { id } = req.params;
    const connection = await pool.getConnection();

    // Check if board exists and belongs to user
    const [boards] = await connection.execute(
      'SELECT id, user_id FROM boards WHERE id = ?',
      [id]
    );

    if (!Array.isArray(boards) || boards.length === 0) {
      connection.release();
      return res.status(404).json({ message: 'Quadro não encontrado' });
    }

    const board = boards[0] as any;
    if (board.user_id !== userId) {
      connection.release();
      return res.status(403).json({ message: 'Acesso negado' });
    }

    // Delete board (cascades will handle pins)
    await connection.execute('DELETE FROM boards WHERE id = ?', [id]);

    connection.release();
    res.json({ message: 'Quadro excluído com sucesso' });
  } catch (error) {
    console.error('Delete board error:', error);
    res.status(500).json({ message: 'Erro ao excluir quadro' });
  }
};

export const getBoardPins = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { cursor, limit = 20 } = req.query;
    const connection = await pool.getConnection();

    // Check if board exists
    const [boards] = await connection.execute(
      'SELECT id FROM boards WHERE id = ?',
      [id]
    );

    if (!Array.isArray(boards) || boards.length === 0) {
      connection.release();
      return res.status(404).json({ message: 'Quadro não encontrado' });
    }

    let query = `
      SELECT 
        p.*,
        u.id as user_id,
        u.name as user_name,
        u.avatar as user_avatar,
        (SELECT COUNT(*) FROM likes WHERE pin_id = p.id) as likes_count,
        (SELECT COUNT(*) FROM comments WHERE pin_id = p.id) as comments_count
      FROM pins p
      JOIN users u ON p.user_id = u.id
      WHERE p.board_id = ?
      ORDER BY p.created_at DESC
      LIMIT ?
    `;

    let params: any[] = [id, Number(limit) + 1]; // +1 to check if there are more

    if (cursor) {
      query = `
        SELECT 
          p.*,
          u.id as user_id,
          u.name as user_name,
          u.avatar as user_avatar,
          (SELECT COUNT(*) FROM likes WHERE pin_id = p.id) as likes_count,
          (SELECT COUNT(*) FROM comments WHERE pin_id = p.id) as comments_count
        FROM pins p
        JOIN users u ON p.user_id = u.id
        WHERE p.board_id = ? AND p.created_at < (SELECT created_at FROM pins WHERE id = ?)
        ORDER BY p.created_at DESC
        LIMIT ?
      `;
      params = [id, cursor, Number(limit) + 1];
    }

    const [pins] = await connection.execute(query, params);

    connection.release();

    let nextCursor = null;
    const pinsArray = pins as any[];
    if (pinsArray.length > Number(limit)) {
      const nextItem = pinsArray.pop();
      nextCursor = nextItem.id;
    }

    const formattedPins = pinsArray.map(pin => ({
      id: pin.id,
      title: pin.title,
      description: pin.description,
      imageUrl: pin.image_url,
      link: pin.link,
      userId: pin.user_id,
      boardId: pin.board_id,
      createdAt: pin.created_at,
      updatedAt: pin.updated_at,
      user: {
        id: pin.user_id,
        name: pin.user_name,
        avatar: pin.user_avatar,
      },
      _count: {
        likes: pin.likes_count,
        comments: pin.comments_count,
      },
    }));

    res.json({
      pins: formattedPins,
      nextCursor,
    });
  } catch (error) {
    console.error('Get board pins error:', error);
    res.status(500).json({ message: 'Erro ao buscar pins do quadro' });
  }
};
