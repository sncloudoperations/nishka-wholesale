const jwt = require('jsonwebtoken');


const prisma = require('../utils/prismaClient');

const authMiddleware = async (req, res, next) => {
  try {
    // Get token from Authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Get user from database
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        username: true,
        name: true,
        role: true,
        branchId: true,
        branch: {
          select: {
            type: true
          }
        },
        allowedModules: true
      }
    });

    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }

    // Flatten user object for easier consumption
    const processedUser = {
      ...user,
      branchType: user.branch?.type
    };

    // Attach user to request object
    req.user = processedUser;
    next();
  } catch (error) {
    console.error('🔥 [Auth Error]:', error);
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ error: 'Invalid token' });
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired' });
    }
    return res.status(500).json({ error: 'Authentication failed', details: error.message });
  }
};

module.exports = authMiddleware;
