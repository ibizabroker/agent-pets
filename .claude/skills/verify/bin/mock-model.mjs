// Usage: bun mock-model.mjs <requests.jsonl> <port-file>
// A fake OpenAI-compatible model for Kilo runs. Answers every chat request with a fixed reply and
// logs one JSON line per request, so a run can prove which prompts reached the model.
import http from 'node:http';
import fs from 'node:fs';

const [log, portFile] = process.argv.slice(2);
const chunk = (delta, finish = null) =>
  `data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 0, model: 'echo', choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`;

http
  .createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      let messages = [];
      try {
        messages = JSON.parse(body).messages ?? [];
      } catch {}
      const lastUser = messages.filter((m) => m.role === 'user').pop();
      fs.appendFileSync(log, JSON.stringify({ url: req.url, lastUser: JSON.stringify(lastUser?.content ?? null) }) + '\n');
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      res.write(chunk({ role: 'assistant', content: 'MOCK REPLY (no real model)' }));
      setTimeout(() => res.end(chunk({}, 'stop') + 'data: [DONE]\n\n'), 500);
    });
  })
  .listen(0, '127.0.0.1', function () {
    fs.writeFileSync(portFile, String(this.address().port));
  });
