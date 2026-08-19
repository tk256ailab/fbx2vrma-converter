const http = require('http');
const fs = require('fs-extra');
const os = require('os');
const path = require('path');
const { randomUUID } = require('crypto');
const FBXToVRMAConverter = require('./fbx2vrma-converter');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';
const ROOT = __dirname;
const PAGE_PATH = path.join(ROOT, 'public', 'index.html');
const MAX_UPLOAD_BYTES = 500 * 1024 * 1024;

function sendJson(response, statusCode, body) {
  response.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(body));
}

function safeFileName(fileName) {
  const baseName = path.basename(fileName || 'animation.fbx');
  return baseName.toLowerCase().endsWith('.fbx') ? baseName : `${baseName}.fbx`;
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;

    request.on('data', chunk => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_UPLOAD_BYTES) {
        reject(new Error('Uploaded file is too large. Maximum size is 500 MB.'));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('Invalid request data.'));
      }
    });
    request.on('error', reject);
  });
}

async function convertUpload(payload) {
  if (!payload.fileName || typeof payload.fileData !== 'string') {
    throw new Error('An FBX file is required.');
  }

  const framerate = Number(payload.framerate) || 30;
  if (framerate <= 0 || framerate > 240) {
    throw new Error('Framerate must be between 1 and 240.');
  }

  const jobDirectory = path.join(os.tmpdir(), `fbx2vrma-${randomUUID()}`);
  await fs.ensureDir(jobDirectory);
  const inputPath = path.join(jobDirectory, safeFileName(payload.fileName));
  const outputPath = path.join(jobDirectory, `${path.parse(inputPath).name}.vrma`);
  const binaryPath = path.join(ROOT, FBXToVRMAConverter.getDefaultBinaryName());

  try {
    const fileBuffer = Buffer.from(payload.fileData, 'base64');
    if (fileBuffer.length === 0) throw new Error('The uploaded file is empty.');
    await fs.writeFile(inputPath, fileBuffer);

    const converter = new FBXToVRMAConverter();
    const success = await converter.convert(inputPath, outputPath, binaryPath, String(framerate));
    if (!success || !await fs.pathExists(outputPath)) {
      throw new Error('Conversion failed. Check the server terminal for details.');
    }

    return {
      fileName: path.basename(outputPath),
      data: (await fs.readFile(outputPath)).toString('base64')
    };
  } finally {
    await fs.remove(jobDirectory);
  }
}

const server = http.createServer(async (request, response) => {
  try {
    if (request.method === 'GET' && request.url === '/') {
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      response.end(await fs.readFile(PAGE_PATH));
      return;
    }

    if (request.method === 'GET' && request.url === '/api/health') {
      sendJson(response, 200, { status: 'ok' });
      return;
    }

    if (request.method === 'POST' && request.url === '/api/convert') {
      const result = await convertUpload(await readJson(request));
      sendJson(response, 200, result);
      return;
    }

    sendJson(response, 404, { error: 'Not found' });
  } catch (error) {
    sendJson(response, 400, { error: error.message });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`FBX to VRMA web server running at http://${HOST}:${PORT}`);
});
