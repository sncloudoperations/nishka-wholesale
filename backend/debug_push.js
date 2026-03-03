const ZKLib = require('zkteco-js');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// APPLY MONKEY PATCH
ZKLib.prototype.setUser = async function (uid, userid, name, password, role = 0, cardno = 0) {
    console.log(`[PATCH] setUser called for ${name} (uid: ${uid}, userid: ${userid})`);
    try {
        if (parseInt(uid) <= 0 || parseInt(uid) > 65535) throw new Error('Invalid UID');

        return await this.functionWrapper(
            async () => {
                console.log(`[PATCH] TCP callback executed for ${uid}`);
                const commandBuffer = Buffer.alloc(72);
                commandBuffer.writeUInt16LE(parseInt(uid), 0);
                commandBuffer.writeUInt16LE(role, 2);
                commandBuffer.write(password.padEnd(8, '\0'), 3, 8);
                commandBuffer.write(name.padEnd(24, '\0'), 11, 24);
                commandBuffer.writeUInt16LE(parseInt(cardno), 35);
                commandBuffer.writeUInt32LE(0, 40);
                commandBuffer.write(userid.padEnd(9, '\0'), 48, 9);

                const { COMMANDS } = require('zkteco-js/src/helper/command');
                console.log(`[PATCH] Executing CMD_USER_WRQ (8) via ztcp...`);
                const result = await this.ztcp.executeCmd(COMMANDS.CMD_USER_WRQ, commandBuffer);
                console.log(`[PATCH] CMD_USER_WRQ result length: ${result ? result.length : 'null'}`);
                return result;
            },
            async () => {
                console.error(`[PATCH] UDP callback executed (NOT IMPLEMENTED IN PATCH)`);
                throw new Error('UDP setUser not supported in patch');
            }
        );
    } catch (err) {
        console.error('[PATCH] Error in setUser:', err);
        throw err;
    }
};

async function debugPush() {
    const machineId = 4; // Head Office
    const machine = await prisma.biometricMachine.findUnique({ where: { id: machineId } });
    if (!machine) { console.error('Machine 1 not found'); return; }

    console.log(`Targeting machine: ${machine.name} (${machine.ip}:${machine.port || 4370})`);

    const zk = new ZKLib(machine.ip, machine.port || 4370, 5200, 4000);
    try {
        console.log('Connecting...');
        await zk.createSocket();
        console.log('Connected! Connection Type:', zk.connectionType);

        // Try to push one user
        console.log('Attempting to push user Jamshad (10029)...');
        await zk.setUser(10029, '10029', 'Jamshad', '', 0, 0);
        console.log('Push SUCCESS!');

        // Optional: Refresh data
        console.log('Sending CMD_REFRESHDATA (1013)...');
        const { COMMANDS } = require('zkteco-js/src/helper/command');
        await zk.executeCmd(COMMANDS.CMD_REFRESHDATA, '');
        console.log('Refresh SUCCESS!');

    } catch (e) {
        console.error('DEBUG PUSH FAILED:', e);
    } finally {
        await zk.disconnect();
        await prisma.$disconnect();
    }
}

debugPush();
