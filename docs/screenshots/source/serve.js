const http = require('http');
const fs = require('fs');
const path = require('path');

const root = __dirname;
const port = Number(process.env.PORT || 4173);

const contentTypes = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
};

http.createServer((request, response) => {
    const requestPath = decodeURIComponent((request.url || '/').split('?')[0]);
    const relativePath = requestPath === '/' ? '/01-install.html' : requestPath;
    const filePath = path.join(root, relativePath);

    fs.readFile(filePath, (error, content) => {
        if (error) {
            response.writeHead(404);
            response.end('not found');
            return;
        }

        response.writeHead(200, {
            'Content-Type': contentTypes[path.extname(filePath)] || 'application/octet-stream',
        });
        response.end(content);
    });
}).listen(port, '127.0.0.1', () => {
    console.log(`Screenshot server: http://127.0.0.1:${port}`);
});
