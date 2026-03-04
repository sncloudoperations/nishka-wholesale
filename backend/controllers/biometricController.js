const ZKLib = require('zkteco-js');
const prisma = require('../utils/prismaClient');
const { getIO } = require('../utils/socket');

// Monkey-patch ZKLib to lift the 3000 ID limit
// The library hardcodes uid > 3000 as invalid, but ZK devices support up to 65535
const originalSetUser = ZKLib.prototype.setUser;
const originalDeleteUser = ZKLib.prototype.deleteUser;

ZKLib.prototype.setUser = async function (uid, userid, name, password, role = 0, cardno = 0) {
    try {
        if (parseInt(uid) <= 0 || parseInt(uid) > 65535 || userid.length > 9 || name.length > 24) {
            throw new Error(`Invalid input parameters (UID: ${uid}, UserID: ${userid})`);
        }

        const commandBuffer = Buffer.alloc(72);
        commandBuffer.writeUInt16LE(parseInt(uid), 0);
        commandBuffer.writeUInt16LE(role, 2);
        commandBuffer.write(password.padEnd(8, '\0'), 3, 8);
        commandBuffer.write(name.padEnd(24, '\0'), 11, 24);
        commandBuffer.writeUInt16LE(parseInt(cardno), 35);
        commandBuffer.writeUInt32LE(0, 40);
        commandBuffer.write(userid.padEnd(9, '\0'), 48, 9);

        return await this.functionWrapper(
            async () => {
                // TCP: CMD_USER_WRQ = 8
                return await this.ztcp.executeCmd(8, commandBuffer);
            },
            async () => {
                // UDP: Not typically supported for writing users in this lib, but let's avoid crashing
                throw new Error('User sync not supported via UDP connection');
            }
        );
    } catch (err) {
        console.error(`[Biometric Patch] setUser failed for ${name}:`, err.message);
        throw err;
    }
};

ZKLib.prototype.deleteUser = async function (uid) {
    try {
        if (parseInt(uid) <= 0 || parseInt(uid) > 65535) throw new Error('Invalid UID');
        return await this.functionWrapper(
            async () => {
                const commandBuffer = Buffer.alloc(72);
                commandBuffer.writeUInt16LE(parseInt(uid), 0);
                // TCP: CMD_DELETE_USER = 18
                return await this.ztcp.executeCmd(18, commandBuffer);
            },
            async () => {
                throw new Error('User deletion not supported via UDP connection');
            }
        );
    } catch (err) {
        console.error(`[Biometric Patch] deleteUser failed:`, err.message);
        throw err;
    }
};

const getErrorMessage = (err) => {
    if (!err) return 'Unknown Error';
    if (typeof err === 'string') return err;
    if (err.message) return err.message;
    if (err.err && err.err.message) return err.err.message;
    if (err.err && typeof err.err === 'string') return err.err;
    return JSON.stringify(err);
};

// Machine Management
exports.getMachines = async (req, res) => {
    try {
        const machines = await prisma.biometricMachine.findMany({
            include: { branch: true },
            orderBy: { id: 'asc' }
        });

        res.json(machines);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.createMachine = async (req, res) => {
    try {
        const { name, ip, port, branchId, isActive } = req.body;

        // Parse values safely
        const parsedPort = port ? parseInt(port) : 4370;
        const parsedBranchId = (branchId && branchId !== '') ? parseInt(branchId) : null;

        const machine = await prisma.biometricMachine.create({
            data: {
                name,
                ip,
                port: isNaN(parsedPort) ? 4370 : parsedPort,
                branchId: (parsedBranchId && !isNaN(parsedBranchId)) ? parsedBranchId : null,
                isActive: isActive !== undefined ? isActive : true
            }
        });
        res.json(machine);
    } catch (error) {
        console.error('Create Machine Error:', error);
        res.status(500).json({ error: getErrorMessage(error) });
    }
};

exports.updateMachine = async (req, res) => {
    const { id } = req.params;
    try {
        const { name, ip, port, branchId, isActive } = req.body;

        // Parse values safely
        const parsedPort = port ? parseInt(port) : 4370;
        const parsedBranchId = (branchId && branchId !== '') ? parseInt(branchId) : null;

        const machine = await prisma.biometricMachine.update({
            where: { id: parseInt(id) },
            data: {
                name,
                ip,
                port: isNaN(parsedPort) ? 4370 : parsedPort,
                branchId: (parsedBranchId && !isNaN(parsedBranchId)) ? parsedBranchId : null,
                isActive: isActive !== undefined ? isActive : true
            }
        });
        res.json(machine);
    } catch (error) {
        console.error('Update Machine Error:', error);
        res.status(500).json({ error: getErrorMessage(error) });
    }
};

exports.deleteMachine = async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.biometricMachine.delete({
            where: { id: parseInt(id) }
        });
        res.json({ success: true, message: 'Machine deleted successfully' });
    } catch (error) {
        console.error('Delete Machine Error:', error);
        res.status(500).json({ error: getErrorMessage(error) });
    }
};

exports.getMachineLogs = async (req, res) => {
    const { id } = req.params;
    try {
        const logs = await prisma.biometricLog.findMany({
            where: { biometricId: parseInt(id) },
            include: { user: true },
            orderBy: { timestamp: 'desc' },
            take: 100 // Last 100 logs
        });
        res.json(logs);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getUsersFromDevice = async (req, res) => {
    const { id } = req.params;
    let zkInstance = null;
    try {
        const machine = await prisma.biometricMachine.findUnique({ where: { id: parseInt(id) } });
        if (!machine) return res.status(404).json({ error: 'Machine not found' });

        zkInstance = new ZKLib(machine.ip, machine.port || 4370, 5200, 4000);
        await zkInstance.createSocket();

        const machineUsers = await zkInstance.getUsers();

        // Map them to system names to show if they are correctly linked
        const employees = await prisma.employeeProfile.findMany({
            where: { biometricId: { in: machineUsers.data.map(u => u.uid?.toString()).filter(Boolean) } },
            include: { user: true }
        });
        const empMap = new Map(employees.map(e => [e.biometricId, { name: e.user.name, code: e.employeeCode }]));

        const detailedUsers = machineUsers.data.map(u => {
            const mUid = u.uid?.toString();
            const mappedData = mUid ? empMap.get(mUid) : null;
            return {
                uid: u.uid,
                userId: u.userId,
                name: u.name,
                mappedName: mappedData?.name || null,
                employeeCode: mappedData?.code || null
            };
        });

        res.json(detailedUsers);
    } catch (error) {
        console.error('Get Users From Device Error:', error);
        const errMsg = getErrorMessage(error);
        if (errMsg.includes('TIMEOUT')) {
            return res.status(504).json({ error: 'Device response timed out. The machine might be offline or busy.' });
        }
        res.status(500).json({ error: errMsg });
    } finally {
        if (zkInstance) {
            try { await zkInstance.disconnect(); } catch (e) { console.error('Error disconnecting zkInstance:', e.message); }
        }
    }
};

// Machine Interactions
exports.testConnection = async (req, res) => {
    const { ip, port, id } = req.body;
    let zkInstance = new ZKLib(ip, port || 4370, 5200, 4000);
    try {
        await zkInstance.createSocket();
        await zkInstance.getInfo();

        if (id) {
            await prisma.biometricMachine.update({
                where: { id: parseInt(id) },
                data: { isOnline: true }
            });
        }

        res.json({ success: true, message: 'Connected successfully' });
    } catch (error) {
        console.error('Test Connection Error:', error);
        if (id) {
            await prisma.biometricMachine.update({
                where: { id: parseInt(id) },
                data: { isOnline: false }
            });
        }
        res.status(500).json({ success: false, message: 'Connection failed: ' + getErrorMessage(error) });
    } finally {
        if (zkInstance) {
            try { await zkInstance.disconnect(); } catch (e) { }
        }
    }
};

exports.syncUsersToMachine = async (req, res) => {
    const { id } = req.params;
    let zkInstance = null;
    try {
        const machine = await prisma.biometricMachine.findUnique({ where: { id: parseInt(id) } });
        if (!machine) return res.status(404).json({ error: 'Machine not found' });

        const query = {
            employeeCode: { not: null, notIn: ['', '-'] }
        };

        // If machine has a branch, only sync users of that branch
        if (machine.branchId) {
            query.user = { branchId: machine.branchId };
        }

        const employees = await prisma.employeeProfile.findMany({
            where: query,
            include: { user: true }
        });

        if (employees.length === 0) {
            return res.json({ message: 'No users with Employee Code found for this machine\'s branch.' });
        }

        zkInstance = new ZKLib(machine.ip, machine.port || 4370, 5200, 4000);
        await zkInstance.createSocket();

        // Fetch existing users from machine to avoid duplicates
        let machineUsers = [];
        try {
            const usersResponse = await zkInstance.getUsers();
            machineUsers = usersResponse.data || [];
        } catch (err) {
            console.error('Failed to fetch existing users from machine:', err.message);
            // We continue even if we can't fetch users, though duplication check will be skipped
        }

        const existingUserIds = new Map(machineUsers.map(u => [u.userId?.toString(), u.name]));

        let successCount = 0;
        let updateCount = 0;
        let failCount = 0;
        let skipCount = 0;

        for (const emp of employees) {
            try {
                // Biometric machines need a numeric internal UID. 
                // We use the numeric parts of the Employee Code, or fallback to database User ID.
                const numericPart = emp.employeeCode.replace(/\D/g, '');
                const uid = numericPart ? parseInt(numericPart) : emp.user.id;

                // Use the full Employee Code as the UserID on the machine
                const machineUserId = emp.employeeCode;

                // Check for duplication / update
                const existingName = existingUserIds.get(machineUserId.toString());
                if (existingName !== undefined) {
                    if (existingName === emp.user.name) {
                        skipCount++;
                        continue;
                    } else {
                        // Name differs, update it
                        updateCount++;
                    }
                } else {
                    successCount++;
                }

                // (uid, userid, name, password, role, cardno)
                await zkInstance.setUser(uid, machineUserId.toString(), emp.user.name, '', 0, 0);

                // Auto-link biometricId in DB if not set
                if (emp.biometricId !== machineUserId.toString()) {
                    await prisma.employeeProfile.update({
                        where: { id: emp.id },
                        data: { biometricId: machineUserId.toString() }
                    });
                }
            } catch (e) {
                console.error(`Failed to sync user ${emp.user.name}: ${e.message}`);
                failCount++;
            }
        }

        // Refresh data on machine to show new users immediately
        try {
            await zkInstance.executeCmd(1013, '');
        } catch (refreshErr) {
            console.warn('Failed to refresh data on machine:', refreshErr.message);
        }

        res.json({
            success: true,
            message: `Process completed: ${successCount} new, ${updateCount} updated, ${skipCount} skipped, ${failCount} failed.`,
            total: employees.length
        });
    } catch (error) {
        console.error('Sync Users To Machine Error:', error);
        const errMsg = getErrorMessage(error);
        if (errMsg.includes('TIMEOUT')) {
            return res.status(504).json({ error: 'Device response timed out. Please check connectivity.' });
        }
        res.status(500).json({ error: errMsg });
    } finally {
        if (zkInstance) {
            try { await zkInstance.disconnect(); } catch (e) { console.error('Error disconnecting zkInstance:', e.message); }
        }
    }
};

exports.syncUsersFromMachine = async (req, res) => {
    const { id } = req.params;
    try {
        const machine = await prisma.biometricMachine.findUnique({ where: { id: parseInt(id) } });
        if (!machine) return res.status(404).json({ error: 'Machine not found' });

        let zkInstance = new ZKLib(machine.ip, machine.port || 4370, 5200, 4000);
        await zkInstance.createSocket();

        const machineUsers = await zkInstance.getUsers();
        console.log(`Fetched ${machineUsers.data.length} users from machine`);

        let updatedCount = 0;
        let foundEmployees = [];

        for (const mUser of machineUsers.data) {
            const mUid = mUser.uid?.toString();
            const mUserId = mUser.userId?.toString(); // Alphanumeric UserID (should match employeeCode)
            if (!mUid) continue;
            const mName = mUser.name;

            // Find employee by exact Employee Code
            let employee = mUserId ? await prisma.employeeProfile.findUnique({
                where: { employeeCode: mUserId }
            }) : null;

            if (!employee) {
                // If not found, try to find by Name (case insensitive)
                employee = await prisma.employeeProfile.findFirst({
                    where: {
                        user: { name: { equals: mName, mode: 'insensitive' } }
                    }
                });
            }

            if (employee && employee.biometricId !== mUserId) {
                // Auto-link if found but not linked
                await prisma.employeeProfile.update({
                    where: { id: employee.id },
                    data: { biometricId: mUserId }
                });
                updatedCount++;
            }

            foundEmployees.push({
                uid: mUid,
                userId: mUserId,
                name: mName,
                mapped: !!employee,
                autoLinked: employee && employee.biometricId === mUserId
            });
        }

        res.json({
            message: `Users pulled and mapped successfully. ${updatedCount} profiles auto-linked.`,
            details: foundEmployees
        });
    } catch (error) {
        console.error('Pull Users Error:', error);
        const errMsg = getErrorMessage(error);
        if (errMsg.includes('TIMEOUT')) {
            return res.status(504).json({ error: 'Device response timed out. The machine might be slow or offline.' });
        }
        res.status(500).json({ error: errMsg });
    } finally {
        // Disconnect if possible
        try { if (zkInstance) await zkInstance.disconnect(); } catch (e) { }
    }
};

exports.syncLogsFromMachine = async (req, res) => {
    const { id } = req.params;
    try {
        const machine = await prisma.biometricMachine.findUnique({ where: { id: parseInt(id) } });
        if (!machine) return res.status(404).json({ error: 'Machine not found' });

        let zkInstance = new ZKLib(machine.ip, machine.port || 4370, 5200, 4000);
        try {
            await zkInstance.createSocket();
        } catch (connErr) {
            await prisma.biometricMachine.update({
                where: { id: machine.id },
                data: { isOnline: false }
            });
            throw connErr;
        }

        const logs = await zkInstance.getAttendances();
        // Update status to online
        await prisma.biometricMachine.update({
            where: { id: machine.id },
            data: { isOnline: true }
        });
        const logsData = logs.data || [];
        console.log(`Fetched ${logsData.length} logs from machine`);

        if (logsData.length === 0) {
            await zkInstance.disconnect();
            return res.json({ message: 'No logs found on machine' });
        }

        // 1. Build a mapping from employeeCode to userId
        const employees = await prisma.employeeProfile.findMany({
            where: {
                employeeCode: { not: null, notIn: ['', '-'] }
            },
            select: { userId: true, employeeCode: true }
        });

        const empMap = new Map();
        employees.forEach(e => {
            if (e.employeeCode && e.employeeCode !== '-') empMap.set(e.employeeCode, e.userId);
        });

        // 2. Fetch existing logs in bulk to avoid N+1 findFirst
        const logTimes = logsData.map(l => new Date(l.recordTime));
        const minDate = new Date(Math.min(...logTimes));
        const maxDate = new Date(Math.max(...logTimes));

        const existingLogs = await prisma.biometricLog.findMany({
            where: {
                biometricId: machine.id,
                timestamp: { gte: minDate, lte: maxDate }
            },
            select: { machineId: true, timestamp: true }
        });

        const existingLogSet = new Set(existingLogs.map(l => `${l.machineId}_${l.timestamp.getTime()}`));

        let newLogsCount = 0;
        const logsToCreate = [];
        const attendanceToProcess = [];

        for (const log of logsData) {
            const mUserIdentifier = log.deviceUserId?.toString();
            if (!mUserIdentifier) continue;

            const logTime = new Date(log.recordTime);
            const logKey = `${mUserIdentifier}_${logTime.getTime()}`;

            if (!existingLogSet.has(logKey)) {
                const userId = empMap.get(mUserIdentifier) || null;
                logsToCreate.push({
                    biometricId: machine.id,
                    userId,
                    timestamp: logTime,
                    machineId: mUserIdentifier,
                    status: log.type === 0 ? 'CHECK_IN' : 'CHECK_OUT',
                    synced: true
                });

                if (userId) {
                    attendanceToProcess.push({ userId, timestamp: logTime });
                }
                newLogsCount++;
                // Add to set to avoid duplicates within the same batch
                existingLogSet.add(logKey);
            }
        }

        if (logsToCreate.length > 0) {
            await prisma.biometricLog.createMany({ data: logsToCreate });

            // Process Attendance in slightly better way (still one-by-one but only for new logs)
            // Ideally this could be batched too, but processAttendance has "earliest/latest" logic.
            for (const att of attendanceToProcess) {
                await processAttendance(att.userId, att.timestamp);
            }
        }

        // Update last sync time
        await prisma.biometricMachine.update({
            where: { id: machine.id },
            data: { lastSync: new Date() }
        });

        if (newLogsCount > 0) {
            try {
                getIO().emit('new_biometric_log', {
                    machineId: machine.id,
                    machineName: machine.name,
                    newLogsCount
                });
            } catch (ioErr) {
                console.warn('Failed to emit biometric log event:', ioErr.message);
            }
        }

        await zkInstance.disconnect();
        res.json({ message: `Synced ${newLogsCount} new logs successfully` });
    } catch (error) {
        console.error('Sync Logs Error:', error);
        const errMsg = getErrorMessage(error);
        if (errMsg.includes('TIMEOUT')) {
            return res.status(504).json({ error: 'Sync timed out. Try again or check machine connection.' });
        }
        res.status(500).json({ error: errMsg });
    } finally {
        try { if (zkInstance) await zkInstance.disconnect(); } catch (e) { }
    }
};

// Helper to update HRM Attendance table
async function processAttendance(userId, timestamp) {
    const date = new Date(timestamp);
    date.setHours(0, 0, 0, 0);

    const existingAtt = await prisma.attendance.findFirst({
        where: {
            userId,
            date
        }
    });

    if (!existingAtt) {
        // Create new record with check-in
        await prisma.attendance.create({
            data: {
                userId,
                date,
                checkIn: timestamp,
                status: 'PRESENT'
            }
        });
    } else {
        // Update existing record
        if (!existingAtt.checkIn || timestamp < existingAtt.checkIn) {
            await prisma.attendance.update({
                where: { id: existingAtt.id },
                data: { checkIn: timestamp }
            });
        }

        if (!existingAtt.checkOut || timestamp > existingAtt.checkOut) {
            await prisma.attendance.update({
                where: { id: existingAtt.id },
                data: { checkOut: timestamp }
            });
        }
    }
}

exports.syncSingleUserToMachine = async (req, res) => {
    const { userId } = req.params;
    let zkInstance = null;
    try {
        const employee = await prisma.employeeProfile.findUnique({
            where: { userId: parseInt(userId) },
            include: { user: true }
        });

        if (!employee || !employee.employeeCode) {
            return res.status(400).json({ error: 'Employee not found or Employee Code not assigned' });
        }

        const machines = await prisma.biometricMachine.findMany({
            where: {
                OR: [
                    { branchId: employee.user.branchId },
                    { branchId: null }
                ],
                isActive: true
            }
        });

        let results = [];
        // Numeric internal UID
        const numericPart = employee.employeeCode.replace(/\D/g, '');
        const uid = numericPart ? parseInt(numericPart) : employee.user.id;

        // Display Alphanumeric UserID
        const machineUserId = employee.employeeCode;

        for (const machine of machines) {
            try {
                zkInstance = new ZKLib(machine.ip, machine.port || 4370, 5200, 4000);
                await zkInstance.createSocket();
                await zkInstance.setUser(uid, machineUserId.toString(), employee.user.name, '', 0, 0);
                // Refresh
                await zkInstance.executeCmd(1013, '');
                results.push({ machine: machine.name, status: 'Success' });
            } catch (e) {
                console.error(`Failed to push to machine ${machine.name}:`, e);
                results.push({ machine: machine.name, status: 'Failed', error: getErrorMessage(e) });
            } finally {
                if (zkInstance) {
                    try { await zkInstance.disconnect(); } catch (disError) { }
                    zkInstance = null; // Important to nullify so it can be recreated in loop or correctly checked in outer finally
                }
            }
        }

        res.json({
            message: `Push completed for ${employee.user.name}`,
            results
        });
    } catch (error) {
        console.error('Push Single User Error:', error);
        res.status(500).json({ error: getErrorMessage(error) });
    }
};

exports.fullSyncMachine = async (req, res) => {
    console.log('🚀 DEBUG: fullSyncMachine endpoint hit for ID:', req.params.id);
    const { id } = req.params;
    let zkInstance = null;
    try {
        const machine = await prisma.biometricMachine.findUnique({ where: { id: parseInt(id) } });
        if (!machine) return res.status(404).json({ error: 'Machine not found' });

        console.log(`[Full Sync] Starting for machine: ${machine.name} (${machine.ip})`);

        zkInstance = new ZKLib(machine.ip, machine.port || 4370, 5200, 4000);
        try {
            await zkInstance.createSocket();
        } catch (connErr) {
            await prisma.biometricMachine.update({
                where: { id: machine.id },
                data: { isOnline: false }
            });
            throw connErr;
        }

        // Update status to online
        await prisma.biometricMachine.update({
            where: { id: machine.id },
            data: { isOnline: true }
        });

        // 1. PUSH USERS - Push ALL valid employees regardless of branch
        console.log(`[Full Sync] Step 1: Pushing Users...`);
        const employees = await prisma.employeeProfile.findMany({
            where: { employeeCode: { not: null, notIn: ['', '-'] } },
            include: { user: true }
        });

        let machineUsers = [];
        try {
            const usersResp = await zkInstance.getUsers();
            machineUsers = usersResp.data || [];
        } catch (e) { console.warn(`[Full Sync] Could not fetch machine users for diff: ${e.message}`); }

        const existingUserIds = new Map(machineUsers.map(u => [u.userId?.toString(), u.name]));
        let pushCount = 0;
        let updateCount = 0;

        for (const emp of employees) {
            const numericPart = emp.employeeCode.replace(/\D/g, '');
            const uid = numericPart ? parseInt(numericPart) : emp.user.id;
            const machineUserId = emp.employeeCode;
            const existingName = existingUserIds.get(machineUserId.toString());

            if (existingName === undefined || existingName !== emp.user.name) {
                await zkInstance.setUser(uid, machineUserId.toString(), emp.user.name, '', 0, 0);
                if (existingName === undefined) pushCount++; else updateCount++;

                if (emp.biometricId !== machineUserId.toString()) {
                    await prisma.employeeProfile.update({ where: { id: emp.id }, data: { biometricId: machineUserId.toString() } });
                }
            }
        }
        // Refresh
        await zkInstance.executeCmd(1013, '');

        // 2. PULL LOGS
        console.log(`[Full Sync] Step 2: Pulling Logs...`);
        const logs = await zkInstance.getAttendances();
        const logsData = logs.data || [];
        const empMap = new Map(employees.map(e => [e.employeeCode, e.userId]));

        let newLogsCount = 0;
        const logsToCreate = [];
        const attendanceToProcess = [];

        if (logsData.length > 0) {
            const logTimes = logsData.map(l => new Date(l.recordTime));
            const minDate = new Date(Math.min(...logTimes));
            const maxDate = new Date(Math.max(...logTimes));

            const existingLogs = await prisma.biometricLog.findMany({
                where: {
                    biometricId: machine.id,
                    timestamp: { gte: minDate, lte: maxDate }
                },
                select: { machineId: true, timestamp: true }
            });

            const existingLogSet = new Set(existingLogs.map(l => `${l.machineId}_${l.timestamp.getTime()}`));

            for (const log of logsData) {
                const mUserIdentifier = log.deviceUserId?.toString();
                if (!mUserIdentifier) continue;

                const logTime = new Date(log.recordTime);
                const logKey = `${mUserIdentifier}_${logTime.getTime()}`;

                if (!existingLogSet.has(logKey)) {
                    const userId = empMap.get(mUserIdentifier) || null;
                    logsToCreate.push({
                        biometricId: machine.id,
                        userId,
                        timestamp: logTime,
                        machineId: mUserIdentifier,
                        status: log.type === 0 ? 'CHECK_IN' : 'CHECK_OUT',
                        synced: true
                    });

                    if (userId) {
                        attendanceToProcess.push({ userId, timestamp: logTime });
                    }
                    newLogsCount++;
                    existingLogSet.add(logKey);
                }
            }

            if (logsToCreate.length > 0) {
                await prisma.biometricLog.createMany({ data: logsToCreate });
                for (const att of attendanceToProcess) {
                    await processAttendance(att.userId, att.timestamp);
                }
            }
        }

        await prisma.biometricMachine.update({
            where: { id: machine.id },
            data: { lastSync: new Date() }
        });

        if (newLogsCount > 0) {
            try {
                getIO().emit('new_biometric_log', {
                    machineId: machine.id,
                    machineName: machine.name,
                    newLogsCount
                });
            } catch (ioErr) {
                console.warn('Failed to emit biometric log event:', ioErr.message);
            }
        }

        res.json({
            success: true,
            message: `Full Sync Successful! Pushed: ${pushCount}, Updated: ${updateCount}, New Logs: ${newLogsCount}`,
            details: { pushCount, updateCount, newLogsCount }
        });

    } catch (error) {
        console.error('[Full Sync] Error:', error);
        res.status(500).json({ error: getErrorMessage(error) });
    } finally {
        if (zkInstance) {
            try { await zkInstance.disconnect(); } catch (e) { }
        }
    }
};

// List raw punching history with filters
exports.getPunchingHistory = async (req, res) => {
    try {
        const { startDate, endDate, branchId, biometricId, userId, search } = req.query;

        let whereClause = {};

        // Date Range Filter
        if (startDate || endDate) {
            whereClause.timestamp = {};
            if (startDate) whereClause.timestamp.gte = new Date(startDate);
            if (endDate) {
                const end = new Date(endDate);
                end.setHours(23, 59, 59, 999);
                whereClause.timestamp.lte = end;
            }
        }

        // Machine Filter
        if (biometricId) {
            whereClause.biometricId = parseInt(biometricId);
        }

        // Branch Filter (via Machine)
        if (branchId) {
            whereClause.machine = {
                branchId: parseInt(branchId)
            };
        }

        // User Filter
        if (userId) {
            whereClause.userId = parseInt(userId);
        }

        // Search Filter (Employee Name or machineId)
        if (search) {
            whereClause.OR = [
                { user: { name: { contains: search, mode: 'insensitive' } } },
                { user: { username: { contains: search, mode: 'insensitive' } } },
                { machineId: { contains: search, mode: 'insensitive' } }
            ];
        }

        const logs = await prisma.biometricLog.findMany({
            where: whereClause,
            include: {
                machine: {
                    select: { id: true, name: true, ip: true, branch: { select: { id: true, name: true } } }
                },
                user: {
                    select: { id: true, name: true, username: true, employeeProfile: { select: { employeeCode: true } } }
                }
            },
            orderBy: {
                timestamp: 'desc'
            },
            take: 1000
        });

        // Dynamic Mapping: If a log has no userId, try to find the user by matching machineId with employeeCode
        const enhancedLogs = await Promise.all(logs.map(async (log) => {
            if (log.userId || !log.machineId) return log;

            const profile = await prisma.employeeProfile.findFirst({
                where: { employeeCode: log.machineId },
                include: { user: { select: { id: true, name: true, username: true, employeeProfile: { select: { employeeCode: true } } } } }
            });

            if (profile?.user) {
                return { ...log, user: profile.user };
            }
            return log;
        }));

        res.json(enhancedLogs);
    } catch (error) {
        console.error('Fetch Punch History Error:', error);
        res.status(500).json({ error: error.message });
    }
};

module.exports = {
    ...exports
};
