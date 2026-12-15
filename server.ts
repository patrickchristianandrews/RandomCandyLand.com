import express from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
dotenv.config();

const app = express();
const PORT = 3000;

app.get('/standalone.html', (_req, res) => res.redirect(301, '/'));

app.get('/download-index-html', (_req, res) => {
  const filePath = path.resolve(process.cwd(), 'dist/index.html');
  if (fs.existsSync(filePath)) {
    res.setHeader('Content-Disposition', 'attachment; filename="index.html"');
    res.setHeader('Content-Type', 'text/html');
    return res.sendFile(filePath);
  }
  return res.status(404).send('File not found');
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    app.use(express.static('public'));
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'mpa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static('dist'));
    app.use((_req, res) => res.status(404).sendFile(path.resolve('dist/404.html')));
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Random Candy Land running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
