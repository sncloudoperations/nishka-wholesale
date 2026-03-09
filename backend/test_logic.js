const prisma = require('./utils/prismaClient');

async function testNonAdminLogin() {
    try {
        const user = await prisma.user.findFirst({
            where: { role: { not: 'admin' } },
            include: {
                branch: true,
                terminals: {
                    select: { id: true, terminalCode: true, name: true }
                }
            }
        });

        if (!user) {
            console.log('No non-admin users found');
            return;
        }

        console.log('Testing logic for user:', user.username);

        // Run the logic from authController
        const terminalLockSetting = await prisma.systemSetting.findUnique({
            where: { key: 'TERMINAL_LOCK' }
        });
        console.log('Setting:', terminalLockSetting);

        let isTerminalLockActive = terminalLockSetting && terminalLockSetting.value === 'true';

        const terminalCode = 'TEST01';

        if (terminalCode) {
            const terminal = await prisma.terminal.findUnique({
                where: { terminalCode },
                include: { users: { select: { id: true, username: true } } }
            });
            console.log('Terminal:', terminal);
        }

        // Test jwt sign
        const jwt = require('jsonwebtoken');
        const token = jwt.sign(
            { userId: user.id, username: user.username, role: user.role, branchId: user.branchId },
            process.env.JWT_SECRET || 'secret',
            { expiresIn: '24h' }
        );
        console.log('Token created length:', token.length);

        // Test Response payload evaluation
        const payload = {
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
        };
        console.log('Payload evaluated successfully.');

    } catch (err) {
        console.error('ERROR ENCOUNTERED:', err.message);
        console.error(err.stack);
    }
}

testNonAdminLogin();
