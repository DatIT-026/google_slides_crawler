// Offline characterization tests for GSC 1.0.3.
// No Google account, network access or Chrome extension installation is needed.
// The page DOM, Chrome APIs and image retrieval are simulated; jsPDF is real.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const os = require('node:os');

const root = path.resolve(__dirname, '..');
const source = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const jsPDF = require(path.join(root, 'assets/lib/jspdf.umd.min.js')).jsPDF;
const jpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAASACADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDy+iiiv10/JwooooAKKKKACiiigD//2Q==';
const outDir = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'gsc-tests-'));
fs.mkdirSync(outDir, { recursive: true });
let passed = 0;

function run(name, fn) {
  return Promise.resolve().then(fn).then(() => {
    passed++;
    console.log('PASS ' + name);
  });
}

function extract(backgrounds, notes, title) {
  let listener;
  const document = {
    querySelectorAll(sel) {
      if (sel === 'section.slide-content') return backgrounds.map(backgroundImage => ({ style: { backgroundImage } }));
      if (sel === 'div.slide') return notes.map(n => ({
        querySelectorAll() { return n.map(innerText => ({ innerText })); }
      }));
      throw Error('Unexpected selector ' + sel);
    },
    querySelector() { return title == null ? null : { innerText: title }; }
  };
  vm.runInNewContext(source('src/model/slide_extractor.js'), {
    document, chrome: { runtime: { onMessage: { addListener(fn) { listener = fn; } } } }
  });
  let result;
  listener({ action: 'GET_SLIDE_DATA' }, null, r => { result = JSON.parse(JSON.stringify(r)); });
  return result;
}

async function popup(url, response, reject = false) {
  const nodes = new Map();
  function el(id) {
    if (!nodes.has(id)) nodes.set(id, {
      style: {}, className: '', textContent: '', innerHTML: '',
      disabled: id === 'btn', checked: id === 'opt-notes',
      classList: { add() {}, remove() {} },
      addEventListener(_, fn) { this.click = fn; }
    });
    return nodes.get(id);
  }
  let handler, sent;
  const chrome = {
    tabs: {
      query: async () => [{ id: 7, url }],
      sendMessage: async () => {
        if (reject) throw Error('fixture');
        return response;
      }
    },
    scripting: { executeScript: async () => {} },
    runtime: {
      sendMessage: async payload => { sent = payload; },
      onMessage: { addListener(fn) { handler = fn; } }
    }
  };
  await vm.runInNewContext(source('src/view/popup.js'), {
    document: { getElementById: el }, chrome
  });
  return { el, update: handler, sent: () => sent };
}

async function build({ urls, notes, includeNotes = true, title = 'Fixture', filename, fail = [] }) {
  let pdf, blob, saved;
  let active = 0, maxActive = 0;
  const sent = [], rendered = [], textCalls = [];
  const window = {};
  const intercept = function (opts) {
    pdf = new jsPDF(opts);
    const addImage = pdf.addImage.bind(pdf);
    const text = pdf.text.bind(pdf);
    pdf.text = (...args) => { textCalls.push(args[0]); return text(...args); };
    pdf.addImage = (...args) => { rendered.push(args); return addImage(...args); };
    return pdf;
  };
  window.jspdf = { jsPDF: intercept };
  window.__slideGrabberConfig = { urls, notes, includeNotes, title, extensionId: 'local-fixture' };
  class Image {
    constructor() { this.naturalWidth = 32; this.naturalHeight = 18; }
    set src(value) { this._src = value; queueMicrotask(() => this.onload()); }
    get src() { return this._src; }
  }
  const document = {
    createElement(tag) {
      if (tag === 'canvas') return {
        getContext() { return { fillRect() {}, drawImage() {} }; },
        toDataURL() { return jpeg; }
      };
      if (tag === 'a') return { click() { saved = this.download; } };
      throw Error('Unexpected element: ' + tag);
    },
    body: { appendChild() {}, removeChild() {} }
  };
  const context = vm.createContext({
    window, document, Image,
    URL: {
      createObjectURL(value) {
        if (value instanceof Blob && value.type === 'application/pdf') blob = value;
        return 'blob:fixture';
      },
      revokeObjectURL() {}
    },
    setTimeout(fn, delay) { if (delay < 15000) return setTimeout(fn, 0); },
    fetch: async (url, opts) => {
      assert.equal(opts.credentials, 'include');
      active++; maxActive = Math.max(active, maxActive);
      await new Promise(resolve => setTimeout(resolve, url.endsWith('0') ? 15 : 2));
      active--;
      return fail.includes(url)
        ? { ok: false, status: 404 }
        : { ok: true, blob: async () => new Blob(['fixture'], { type: 'image/jpeg' }) };
    },
    chrome: { runtime: { sendMessage: async (_, msg) => { sent.push(msg); } } }
  });
  vm.runInContext(source('assets/fonts/fonts.js'), context);
  await vm.runInContext(source('src/model/pdf_builder.js'), context);
  assert.ok(blob && saved, 'PDF download was not initiated');
  const bytes = Buffer.from(await blob.arrayBuffer());
  assert.equal(bytes.subarray(0, 4).toString(), '%PDF');
  const out = path.join(outDir, filename);
  fs.writeFileSync(out, bytes);
  return { pageCount: pdf.getNumberOfPages(), width: pdf.internal.pageSize.getWidth(),
    height: pdf.internal.pageSize.getHeight(), saved, sent, rendered, textCalls, maxActive, out };
}

async function main() {
  await run('extractor returns ordered URLs, notes, title and count', () => {
    const result = extract(['url("https://example.test/0?x=1&showText=0")', "url('https://example.test/1')"],
      [[' First note ', ' ', 'Second paragraph'], []], 'Fixture - Google Slides');
    assert.deepEqual(result, {
      urls: ['https://example.test/0?x=1&showText=1', 'https://example.test/1'],
      notes: ['First note\nSecond paragraph', ''], title: 'Fixture', count: 2
    });
  });
  await run('extractor returns zero URLs when no inline background images exist', () => {
    assert.equal(extract([''], [[]], null).count, 0);
  });
  await run('popup blocks unsupported page and /edit URL', async () => {
    const a = await popup('https://example.test', null);
    assert.equal(a.el('btn').disabled, true);
    assert.match(a.el('status-text').innerHTML, /Not a Google Slides/);
    const b = await popup('https://docs.google.com/presentation/d/demo/edit', null);
    assert.equal(b.el('btn').disabled, true);
    assert.match(b.el('status-text').innerHTML, /htmlpresent/);
  });
  await run('popup blocks empty data and shows scan failures', async () => {
    const a = await popup('https://docs.google.com/presentation/d/demo/htmlpresent', { count: 0 });
    assert.match(a.el('status-text').innerHTML, /No slides found/);
    assert.equal(a.el('btn').disabled, true);
    const b = await popup('https://docs.google.com/presentation/d/demo/htmlpresent', null, true);
    assert.match(b.el('status-text').innerHTML, /Refresh and retry/);
  });
  await run('popup forwards notes preference and handles progress, error and done events', async () => {
    const data = { count: 2, urls: ['a','b'], notes: ['x','y'], title: 'Demo' };
    const a = await popup('https://docs.google.com/presentation/d/demo/htmlpresent', data);
    assert.equal(a.el('count-badge').textContent, 2);
    assert.equal(a.el('btn').disabled, false);
    a.el('opt-notes').checked = false;
    await a.el('btn').click();
    assert.equal(a.sent().includeNotes, false);
    assert.equal(a.sent().action, 'START_EXPORT');
    assert.equal(a.el('btn').disabled, true);
    a.update({ action: 'JOB_UPDATE', status: 'running', progress: 42, step: 'Slide 2 / 5' });
    assert.equal(a.el('prog-pct').textContent, '42%');
    a.update({ action: 'JOB_UPDATE', status: 'error', step: 'Fixture error' });
    assert.equal(a.el('btn-label').textContent, 'Retry');
    a.update({ action: 'JOB_UPDATE', status: 'done' });
    assert.equal(a.el('btn-label').textContent, 'Export Again');
    assert.equal(a.el('prog-pct').textContent, '100%');
  });
  await run('builder creates A4 PDF, saves on completion and handles a failed image', async () => {
    const r = await build({
      urls: ['u0','u1','u2'], notes: ['First note', 'Second note', 'Third note'],
      fail: ['u1'], title: 'Demo:notes', filename: 'notes-on.pdf'
    });
    assert.equal(r.pageCount, 3);
    assert.ok(Math.abs(r.width - 210) < 0.1 && Math.abs(r.height - 297) < 0.1);
    assert.equal(r.rendered.length, 2);
    assert.ok(r.textCalls.includes('[Image unavailable]'));
    assert.ok(r.textCalls.includes('First note'));
    assert.ok(r.textCalls.includes('Second note'));
    assert.ok(r.textCalls.includes('Third note'));
    assert.equal(r.saved, 'Demo-notes.pdf');
    assert.ok(r.sent.some(x => x.action === 'TAB_DONE' && x.filename === r.saved));
    assert.deepEqual(r.sent.filter(x => x.action === 'TAB_PROGRESS').map(x => x.progress), [0,26,52,78,82,85,97,100]);
  });
  await run('builder excludes note content when disabled', async () => {
    const r = await build({ urls: ['u0','u1'], notes: ['Secret marker','Secret marker 2'],
      includeNotes: false, filename: 'notes-off.pdf' });
    assert.equal(r.pageCount, 2);
    assert.ok(!r.textCalls.some(x => String(x).includes('Secret marker')));
    assert.equal(r.textCalls.filter(x => x === 'Note:').length, 2);
  });
  await run('builder uses continuation pages for long notes', async () => {
    const r = await build({ urls: ['u0'], notes: [Array.from({length: 120}, (_,i) => 'Paragraph ' + (i+1)).join('\n')],
      filename: 'long-notes.pdf' });
    assert.ok(r.pageCount > 1);
    assert.ok(r.textCalls.includes('Paragraph 120'));
  });
  await run('builder bounds concurrent retrieval to six workers', async () => {
    const urls = Array.from({length: 9}, (_,i) => 'u'+i);
    const r = await build({ urls, notes: urls.map((_,i) => 'Note '+(i+1)), filename: 'concurrency.pdf' });
    assert.equal(r.maxActive, 6);
    assert.equal(r.pageCount, 9);
  });
  console.log(passed + ' offline checks passed. PDF fixtures: ' + outDir);
}
main().catch(e => { console.error(e); process.exitCode = 1; });
