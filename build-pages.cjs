const { copyFileSync, mkdirSync, rmSync, writeFileSync } = require('node:fs');
const { dirname, join } = require('node:path');
const assets = require('./site-assets.cjs');

const output = join(__dirname, 'dist');
rmSync(output, { recursive: true, force: true });

for (const asset of assets) {
    const destination = join(output, asset);
    mkdirSync(dirname(destination), { recursive: true });
    copyFileSync(join(__dirname, asset), destination);
}

copyFileSync(join(__dirname, 'pages-worker.mjs'), join(output, '_worker.js'));
writeFileSync(join(output, '_routes.json'), JSON.stringify({
    version: 1,
    include: ['/api/leads', '/api/leads/'],
    exclude: []
}, null, 2) + '\n');
console.log(`Prepared ${assets.size} static assets and the Pages Worker in dist/.`);
