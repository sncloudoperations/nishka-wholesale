const { exec } = require('child_process');

console.log('Stopping node processes...');
exec('taskkill /F /IM node.exe', (err, stdout, stderr) => {
    if (err) {
        console.log('No node process found or failed to kill:', err.message);
    } else {
        console.log('Node processes killed.');
    }

    console.log('Regenerating Prisma Client...');
    exec('npx prisma generate', { cwd: 'd:\\jewellery-\\backend' }, (error, stdout, stderr) => {
        if (error) {
            console.error(`exec error: ${error}`);
            // Fallback for permissions
            exec('cmd /c npx prisma generate', { cwd: 'd:\\jewellery-\\backend' }, (e, out, err2) => {
                console.log(out);
                console.error(err2);
            });
            return;
        }
        console.log(`stdout: ${stdout}`);
        console.error(`stderr: ${stderr}`);
    });
});
