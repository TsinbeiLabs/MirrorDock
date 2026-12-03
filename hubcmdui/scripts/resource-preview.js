const http = require('node:http');
const { catalog, createResourceGateway } = require('../services/resourceGateway');
const gateway = createResourceGateway();
const server = http.createServer(async (req, res) => {
  if (req.url === '/api/resources') { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(catalog)); return; }
  if (!await gateway(req, res)) { res.writeHead(404); res.end('Resource route not found'); }
});
server.listen(5175, '127.0.0.1', () => console.log('Resource preview: http://127.0.0.1:5175'));
