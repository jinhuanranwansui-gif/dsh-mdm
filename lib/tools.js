import { createClient } from './api.js';

const ACTIONS = ['pause', 'start', 'remove', 'delete'];

function looseSchema() {
  return {
    type: 'object',
    additionalProperties: true,
    properties: {
      ok: { type: 'boolean', description: 'False when the request failed (MDM not running, timeout, bad response).' },
      reason: { type: 'string', description: 'Machine-readable cause on failure.' },
      message: { type: 'string', description: 'Short explanation on failure.' },
    },
  };
}

function fmtSpeed(bytesPerSec) {
  const v = Number(bytesPerSec) || 0;
  if (v >= 1048576) return (v / 1048576).toFixed(1) + ' MB/s';
  if (v >= 1024) return (v / 1024).toFixed(0) + ' KB/s';
  return v + ' B/s';
}

function format(value) {
  if (!value || typeof value !== 'object') return String(value ?? '');
  if (value.ok === false) return value.message || value.reason || 'failed';
  if (Array.isArray(value.downloads)) {
    if (value.downloads.length === 0) return 'No downloads.';
    return value.downloads.map((d) => {
      const pct = d.size ? Math.round((d.downloaded / d.size) * 100) : 0;
      const tail = d.status === 'Downloading' ? ` ${pct}% at ${fmtSpeed(d.speed)}` : '';
      return `#${d.id} ${d.file} — ${d.status}${tail}`;
    }).join('\n');
  }
  if (Array.isArray(value.done) || Array.isArray(value.skipped)) {
    const done = (value.done || []).join(', ');
    const skipped = (value.skipped || []).map((s) => `${s.id} (${s.why})`).join(', ');
    return `done: [${done}]${skipped ? `; skipped: ${skipped}` : ''}`;
  }
  return JSON.stringify(value);
}

export function createTools(mdmHome) {
  const client = createClient(mdmHome);
  const render = (_args, value) => [{ type: 'text', text: format(value) }];

  return [
    {
      name: 'mdm_list',
      description: 'List downloads in Mister Download Manager: each with id, file, url, status, size, downloaded, speed, path. Also returns queues, categories and free disk space. Use when asked what is downloading, paused or finished.',
      parameters: { type: 'object', additionalProperties: false, properties: {} },
      output: { schema: looseSchema(), render },
      async execute() {
        return client.request({ query: 'list' });
      },
    },
    {
      name: 'mdm_add',
      description: 'Add a download to Mister Download Manager and start it. url is required. dir is the save folder. later=true only queues it. silent=true skips the info dialog. checksum is optional (sha256:…, md5, sha1, sha512, crc32). category is a key from mdm_list.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          url: { type: 'string', description: 'The http/https/ftp/ftps address to download.' },
          dir: { type: 'string', description: 'Save folder. Defaults to the category folder.' },
          file_name: { type: 'string', description: 'Save under this name instead of the one from the server.' },
          later: { type: 'boolean', description: 'Add to the main queue without starting.' },
          silent: { type: 'boolean', description: 'No Download File Info dialog; start at once.' },
          checksum: { type: 'string', description: 'Expected hash: hex md5/sha1/sha256/sha512/crc32, optionally named (sha256:…).' },
          category: { type: 'string', description: 'Category key from mdm_list.' },
        },
        required: ['url'],
      },
      output: { schema: looseSchema(), render },
      async execute(args) {
        const fields = { url: args.url };
        for (const k of ['dir', 'file_name', 'later', 'silent', 'checksum', 'category']) {
          if (args[k] !== undefined && args[k] !== null) fields[k] = args[k];
        }
        return client.request(fields);
      },
    },
    {
      name: 'mdm_act',
      description: 'Act on downloads by id: pause, start (resume), remove, delete. ids is an array of download ids from mdm_list. remove keeps the file; delete removes it from disk too.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          action: { type: 'string', enum: ACTIONS, description: 'What to do: pause, start (resume), remove, delete.' },
          ids: { type: 'array', items: { type: 'integer' }, description: 'Download ids from mdm_list.' },
        },
        required: ['action', 'ids'],
      },
      output: { schema: looseSchema(), render },
      async execute(args) {
        return client.request({ action: args.action, ids: args.ids });
      },
    },
    {
      name: 'mdm_raw',
      description: 'Send any request to the MDM automation API, for fields the typed tools do not cover: queue control (action=start_queue/stop_queue with queue name), api on/off, startup toggle, browser cookies and referer, video lookup/pick, link grabber, send-to-device, show/exit. Pass field names and values; the token is added automatically.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          fields: {
            type: 'object',
            additionalProperties: true,
            description: 'Field name to value, e.g. {"api": true} or {"action": "start_queue", "queue": "Main download queue"}.',
          },
        },
        required: ['fields'],
      },
      output: { schema: looseSchema(), render },
      async execute(args) {
        return client.request(args.fields || {});
      },
    },
  ];
}
