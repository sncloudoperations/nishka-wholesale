
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// In-Memory Cache for performance optimization
let isSystemSetup = false;
let terminalLockCache = {
  value: null,
  expiry: 0
};

const prisma = require('../utils/prismaClient');

// Check if the system is already set up (has at least one user)
exports.checkSetup = async (req, res) => {
  try {
    // If we already know the system is set up, return immediately from cache
    if (isSystemSetup) {
      return res.json({ isSetup: true });
    }

    const userCount = await prisma.user.count();
    const isSetup = userCount > 0;

    // Once setup is true, it never goes back to false in normal operation
    if (isSetup) isSystemSetup = true;

    res.json({ isSetup });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Initial Setup: Create Admin and Company Profile
exports.setup = async (req, res) => {
  const { username, password, name, companyName, address, phone, email } = req.body;

  try {
    const userCount = await prisma.user.count();
    if (userCount > 0) {
      return res.status(400).json({ message: 'System already set up' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Fetch all available modules to assign to the first admin
    // Try to fetch from DB, fallback to hardcoded list if table doesn't exist yet or is empty
    let moduleKeys = [];
    try {
      const modules = await prisma.module.findMany({
        select: { key: true }
      });
      moduleKeys = modules.map(m => m.key);
    } catch (e) {
      console.warn('Failed to fetch modules from database:', e.message);
    }

    // If still empty (either table missing or table empty), use fallback
    if (moduleKeys.length === 0) {
      console.log('No modules found in database, using hardcoded fallback for first admin');
      moduleKeys = ["DASHBOARD", "MASTER", "PURCHASE", "SALES", "ACCOUNTING", "REPORTS", "USERS", "SETTINGS", "INVENTORY", "CRM", "HRMS", "OMS", "PRODUCTION", "SCHEMES"];
    }

    // Transaction to create User and Company
    await prisma.$transaction([
      prisma.user.create({
        data: {
          username,
          name: name || 'Admin User',
          password: hashedPassword,
          role: 'admin',
          branchId: null, // Admin user doesn't need branch initially
          allowedModules: moduleKeys
        },
      }),
      prisma.companyProfile.create({
        data: {
          companyName,
          address,
          phone,
          email,
        },
      }),
    ]);

    res.status(201).json({ message: 'Setup complete' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Login
exports.login = async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ message: 'Username and password are required.' });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { username },
      include: {
        branch: true,
        terminals: {
          select: { id: true, terminalCode: true, name: true }
        }
      }
    });

    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Terminal Access Control (Skip for Admin to prevent lockout)
    if (user.role !== 'admin') {
      let isTerminalLockActive = false;
      const now = Date.now();

      // Check cache for terminal lock setting (5 minute TTL)
      if (terminalLockCache.expiry > now) {
        isTerminalLockActive = terminalLockCache.value === 'true';
      } else {
        const terminalLockSetting = await prisma.systemSetting.findUnique({
          where: { key: 'TERMINAL_LOCK' }
        });
        isTerminalLockActive = terminalLockSetting && terminalLockSetting.value === 'true';

        // Update cache
        terminalLockCache = {
          value: terminalLockSetting ? terminalLockSetting.value : 'false',
          expiry: now + (5 * 60 * 1000)
        };
      }

      const { terminalCode } = req.body;

      if (isTerminalLockActive && !terminalCode) {
        return res.status(403).json({ message: 'STRICT_TERMINAL_LOCK: This system requires terminal authorization. Please register this device.' });
      }

      if (terminalCode) {
        const terminal = await prisma.terminal.findUnique({
          where: { terminalCode },
          include: { users: { select: { id: true, username: true } } }
        });

        // Strict User-Terminal Mapping Check
        if (terminal) {
          // Rule 1: If THIS terminal is restricted to specific users, check if current user is one of them
          if (terminal.users && terminal.users.length > 0) {
            const isUserAuthorizedOnThisTerminal = terminal.users.some(u => u.id === user.id);
            if (!isUserAuthorizedOnThisTerminal) {
              return res.status(403).json({
                message: `ACCESS_DENIED: This terminal is restricted to specific users. Your account is not authorized on this device.`
              });
            }
          }

          // Rule 2: If THIS user is restricted to specific terminals, check if current terminal is one of them
          if (user.terminals && user.terminals.length > 0) {
            const isTerminalAuthorizedForThisUser = user.terminals.some(t => t.terminalCode === terminalCode);
            if (!isTerminalAuthorizedForThisUser) {
              return res.status(403).json({
                message: `ACCESS_DENIED: Your account is restricted to specific terminals. This device (${terminal.name}) is not in your authorized list.`
              });
            }
          }

          if (isTerminalLockActive && !terminal.isActive) {
            return res.status(403).json({ message: 'STRICT_TERMINAL_LOCK: This device is registered but not authorized yet. Please contact administrator.' });
          }

          // Update last used
          await prisma.terminal.update({
            where: { id: terminal.id },
            data: { lastUsed: new Date(), ipAddress: req.ip }
          });
        } else if (isTerminalLockActive) {
          // Device not registered at all
          return res.status(403).json({ message: 'STRICT_TERMINAL_LOCK: This device is not registered. Please register it first.' });
        }
      }
    } else if (req.body.terminalCode) {
      // Still update last used for Admins if terminal is registered
      const terminal = await prisma.terminal.findUnique({
        where: { terminalCode: req.body.terminalCode }
      });
      if (terminal) {
        await prisma.terminal.update({
          where: { id: terminal.id },
          data: { lastUsed: new Date(), ipAddress: req.ip }
        });
      }
    }

    // Generate JWT
    const token = jwt.sign(
      { userId: user.id, username: user.username, role: user.role, branchId: user.branchId },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        role: user.role,
        branchId: user.branchId,
        branchName: user.branch?.name,
        branchType: user.branch?.type,
        profileImage: user.profileImage,
        profileImage: user.profileImage,
        allowedModules: user.allowedModules,
        themeColor: user.themeColor
      }
    });
  } catch (error) {
    console.error('CRITICAL LOGIN ERROR:', error);
    res.status(500).json({ error: error.message, stack: error.stack });
  }
};
// Change Password
exports.changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const userId = req.user.id;

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId }
    });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Verify current password
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters' });
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update password
    await prisma.user.update({
      where: { id: userId },
      data: { password: hashedPassword }
    });

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
