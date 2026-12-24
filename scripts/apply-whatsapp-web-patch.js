const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const clientPath = path.resolve(
    __dirname,
    '..',
    'node_modules',
    'whatsapp-web.js',
    'src',
    'Client.js',
);
const clientSource = fs.readFileSync(clientPath, 'utf8');
const patchMarkers = [
    "if (qr || chats)",
    'const emitPaintedQR = () =>',
    "typeof bus?.triggerRefreshQR === 'function'",
];

if (patchMarkers.every((marker) => clientSource.includes(marker))) {
    console.log('whatsapp-web.js patch already applied');
    process.exit(0);
}

const patchPackageCli = path.resolve(
    path.dirname(require.resolve('patch-package')),
    '..',
    'index.js',
);
execFileSync(process.execPath, [patchPackageCli], { stdio: 'inherit' });
