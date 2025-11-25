import { Request, Response } from 'express';
import pool from '../config/db';
import { AuthRequest } from '../middleware/auth';

export const createPin = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const { title, description, imageUrl, link, boardId } = req.body;
    const connection = await pool.getConnection();

    // Check if board exists and belongs to user
    const [boards] = await connection.execute(
      'SELECT id, user_id FROM boards WHERE id = ?',
      [boardId]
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

    // Create pin
    const [result] = await connection.execute(
      'INSERT INTO pins (id, title, description, image_url, link, user_id, board_id) VALUES (UUID(), ?, ?, ?, ?, ?, ?)',
      [title, description, imageUrl, link, userId, boardId]
    );

    // Get pin with user and counts
    const [pins] = await connection.execute(`
      SELECT 
        p.*,
        u.id as user_id,
        u.name as user_name,
        u.avatar as user_avatar,
        (SELECT COUNT(*) FROM likes WHERE pin_id = p.id) as likes_count,
        (SELECT COUNT(*) FROM comments WHERE pin_id = p.id) as comments_count
      FROM pins p
      JOIN users u ON p.user_id = u.id
      WHERE p.id = LAST_INSERT_ID()
    `);

    connection.release();

    const pin = (pins as any)[0];
    const formattedPin = {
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
    };

    res.status(201).json(formattedPin);
  } catch (error) {
    console.error('Create pin error:', error);
    res.status(500).json({ message: 'Erro ao criar pin' });
  }
};

export const getPin = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const connection = await pool.getConnection();

    // Get pin with user, board and counts
    const [pins] = await connection.execute(`
      SELECT 
        p.*,
        u.id as user_id,
        u.name as user_name,
        u.avatar as user_avatar,
        b.id as board_id,
        b.name as board_name,
        (SELECT COUNT(*) FROM likes WHERE pin_id = p.id) as likes_count,
        (SELECT COUNT(*) FROM comments WHERE pin_id = p.id) as comments_count
      FROM pins p
      JOIN users u ON p.user_id = u.id
      JOIN boards b ON p.board_id = b.id
      WHERE p.id = ?
    `, [id]);

    if (!Array.isArray(pins) || pins.length === 0) {
      connection.release();
      return res.status(404).json({ message: 'Pin não encontrado' });
    }

    const pin = (pins as any)[0];

    // Get recent comments
    const [comments] = await connection.execute(`
      SELECT 
        c.*,
        u.id as user_id,
        u.name as user_name,
        u.avatar as user_avatar
      FROM comments c
      JOIN users u ON c.user_id = u.id
      WHERE c.pin_id = ?
      ORDER BY c.created_at DESC
      LIMIT 5
    `, [id]);

    connection.release();

    const formattedPin = {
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
      board: {
        id: pin.board_id,
        name: pin.board_name,
      },
      _count: {
        likes: pin.likes_count,
        comments: pin.comments_count,
      },
      comments: (comments as any[]).map(c => ({
        id: c.id,
        content: c.content,
        userId: c.user_id,
        pinId: c.pin_id,
        createdAt: c.created_at,
        updatedAt: c.updated_at,
        user: {
          id: c.user_id,
          name: c.user_name,
          avatar: c.user_avatar,
        },
      })),
    };

    res.json(formattedPin);
  } catch (error) {
    console.error('Get pin error:', error);
    res.status(500).json({ message: 'Erro ao buscar pin' });
  }
};

export const updatePin = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const { id } = req.params;
    const { title, description, link, boardId } = req.body;
    const connection = await pool.getConnection();

    // Check if pin exists and belongs to user
    const [pins] = await connection.execute(
      'SELECT id, user_id, board_id FROM pins WHERE id = ?',
      [id]
    );

    if (!Array.isArray(pins) || pins.length === 0) {
      connection.release();
      return res.status(404).json({ message: 'Pin não encontrado' });
    }

    const pin = pins[0] as any;
    if (pin.user_id !== userId) {
      connection.release();
      return res.status(403).json({ message: 'Acesso negado' });
    }

    // If changing board, verify the new board exists and belongs to user
    if (boardId && boardId !== pin.board_id) {
      const [boards] = await connection.execute(
        'SELECT id, user_id FROM boards WHERE id = ?',
        [boardId]
      );

      if (!Array.isArray(boards) || boards.length === 0) {
        connection.release();
        return res.status(400).json({ message: 'Quadro inválido' });
      }

      const board = boards[0] as any;
      if (board.user_id !== userId) {
        connection.release();
        return res.status(400).json({ message: 'Quadro inválido' });
      }
    }

    // Update pin
    await connection.execute(
      'UPDATE pins SET title = ?, description = ?, link = ?, board_id = ? WHERE id = ?',
      [title, description, link, boardId || pin.board_id, id]
    );

    // Get updated pin with user and counts
    const [updatedPins] = await connection.execute(`
      SELECT 
        p.*,
        u.id as user_id,
        u.name as user_name,
        u.avatar as user_avatar,
        (SELECT COUNT(*) FROM likes WHERE pin_id = p.id) as likes_count,
        (SELECT COUNT(*) FROM comments WHERE pin_id = p.id) as comments_count
      FROM pins p
      JOIN users u ON p.user_id = u.id
      WHERE p.id = ?
    `, [id]);

    connection.release();

    const updatedPin = (updatedPins as any)[0];
    const formattedPin = {
      id: updatedPin.id,
      title: updatedPin.title,
      description: updatedPin.description,
      imageUrl: updatedPin.image_url,
      link: updatedPin.link,
      userId: updatedPin.user_id,
      boardId: updatedPin.board_id,
      createdAt: updatedPin.created_at,
      updatedAt: updatedPin.updated_at,
      user: {
        id: updatedPin.user_id,
        name: updatedPin.user_name,
        avatar: updatedPin.user_avatar,
      },
      _count: {
        likes: updatedPin.likes_count,
        comments: updatedPin.comments_count,
      },
    };

    res.json(formattedPin);
  } catch (error) {
    console.error('Update pin error:', error);
    res.status(500).json({ message: 'Erro ao atualizar pin' });
  }
};

export const deletePin = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const { id } = req.params;
    const connection = await pool.getConnection();

    // Check if pin exists and belongs to user
    const [pins] = await connection.execute(
      'SELECT id, user_id FROM pins WHERE id = ?',
      [id]
    );

    if (!Array.isArray(pins) || pins.length === 0) {
      connection.release();
      return res.status(404).json({ message: 'Pin não encontrado' });
    }

    const pin = pins[0] as any;
    if (pin.user_id !== userId) {
      connection.release();
      return res.status(403).json({ message: 'Acesso negado' });
    }

    // Delete pin (cascades will handle likes and comments)
    await connection.execute('DELETE FROM pins WHERE id = ?', [id]);

    connection.release();
    res.json({ message: 'Pin excluído com sucesso' });
  } catch (error) {
    console.error('Delete pin error:', error);
    res.status(500).json({ message: 'Erro ao excluir pin' });
  }
};

export const likePin = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const { id } = req.params;
    const connection = await pool.getConnection();

    // Check if pin exists
    const [pins] = await connection.execute(
      'SELECT id FROM pins WHERE id = ?',
      [id]
    );

    if (!Array.isArray(pins) || pins.length === 0) {
      connection.release();
      return res.status(404).json({ message: 'Pin não encontrado' });
    }

    // Check if already liked
    const [existingLikes] = await connection.execute(
      'SELECT id FROM likes WHERE user_id = ? AND pin_id = ?',
      [userId, id]
    );

    if (Array.isArray(existingLikes) && existingLikes.length > 0) {
      // Unlike
      await connection.execute(
        'DELETE FROM likes WHERE user_id = ? AND pin_id = ?',
        [userId, id]
      );
      connection.release();
      return res.json({ liked: false });
    }

    // Like
    await connection.execute(
      'INSERT INTO likes (id, user_id, pin_id) VALUES (UUID(), ?, ?)',
      [userId, id]
    );

    connection.release();
    res.json({ liked: true });
  } catch (error) {
    console.error('Like pin error:', error);
    res.status(500).json({ message: 'Erro ao curtir pin' });
  }
};

export const addComment = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const { id } = req.params;
    const { content } = req.body;
    const connection = await pool.getConnection();

    // Check if pin exists
    const [pins] = await connection.execute(
      'SELECT id FROM pins WHERE id = ?',
      [id]
    );

    if (!Array.isArray(pins) || pins.length === 0) {
      connection.release();
      return res.status(404).json({ message: 'Pin não encontrado' });
    }

    // Create comment
    await connection.execute(
      'INSERT INTO comments (id, content, user_id, pin_id) VALUES (UUID(), ?, ?, ?)',
      [content, userId, id]
    );

    // Get created comment with user
    const [comments] = await connection.execute(`
      SELECT 
        c.*,
        u.id as user_id,
        u.name as user_name,
        u.avatar as user_avatar
      FROM comments c
      JOIN users u ON c.user_id = u.id
      WHERE c.id = LAST_INSERT_ID()
    `);

    connection.release();

    const comment = (comments as any)[0];
    const formattedComment = {
      id: comment.id,
      content: comment.content,
      userId: comment.user_id,
      pinId: comment.pin_id,
      createdAt: comment.created_at,
      updatedAt: comment.updated_at,
      user: {
        id: comment.user_id,
        name: comment.user_name,
        avatar: comment.user_avatar,
      },
    };

    res.status(201).json(formattedComment);
  } catch (error) {
    console.error('Add comment error:', error);
    res.status(500).json({ message: 'Erro ao adicionar comentário' });
  }
};

export const getFeed = async (req: Request, res: Response) => {
  try {
    const { cursor, limit = 20 } = req.query;
    const connection = await pool.getConnection();

    let query = `
      SELECT 
        p.*,
        u.id as user_id,
        u.name as user_name,
        u.avatar as user_avatar,
        b.id as board_id,
        b.name as board_name,
        (SELECT COUNT(*) FROM likes WHERE pin_id = p.id) as likes_count,
        (SELECT COUNT(*) FROM comments WHERE pin_id = p.id) as comments_count
      FROM pins p
      JOIN users u ON p.user_id = u.id
      JOIN boards b ON p.board_id = b.id
      ORDER BY p.created_at DESC
      LIMIT ?
    `;

    let params: any[] = [Number(limit) + 1]; // +1 to check if there are more

    if (cursor) {
      query = `
        SELECT 
          p.*,
          u.id as user_id,
          u.name as user_name,
          u.avatar as user_avatar,
          b.id as board_id,
          b.name as board_name,
          (SELECT COUNT(*) FROM likes WHERE pin_id = p.id) as likes_count,
          (SELECT COUNT(*) FROM comments WHERE pin_id = p.id) as comments_count
        FROM pins p
        JOIN users u ON p.user_id = u.id
        JOIN boards b ON p.board_id = b.id
        WHERE p.created_at < (SELECT created_at FROM pins WHERE id = ?)
        ORDER BY p.created_at DESC
        LIMIT ?
      `;
      params = [cursor, Number(limit) + 1];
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
      board: {
        id: pin.board_id,
        name: pin.board_name,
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
    console.error('Get feed error:', error);
    res.status(500).json({ message: 'Erro ao buscar feed' });
  }
};
