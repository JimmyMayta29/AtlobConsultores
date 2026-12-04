const fs = require('node:fs');
const path = require('node:path');

const frontend = path.resolve(__dirname, '../Front-end');
const fragments = Object.fromEntries(
  ['services-editorial', 'reports-editorial', 'sectors-editorial', 'about-editorial', 'resources-contact-editorial', 'experience-editorial']
    .map(name => [name, fs.readFileSync(path.join(frontend, 'Components', `${name}.html`), 'utf8').trim()])
);
const contactStart = fragments['resources-contact-editorial'].indexOf('<section class="ed-contact"');
if (contactStart < 0) throw new Error('Falta la sección de contacto en resources-contact-editorial.html');
const contact = fragments['resources-contact-editorial'].slice(contactStart)
  .replace(/<h2 id="ed-contact-title">([\s\S]*?)<\/h2>/, '<h1 id="ed-contact-title">$1</h1>');
const pages = {
  'index.html': {
    'experience-editorial': fragments['experience-editorial']
  },
  'nosotros.html': {
    'about-editorial': fragments['about-editorial'].replace('aria-labelledby="ed-about-title"', 'aria-labelledby="nosotros-page-title"')
  },
  'contacto.html': { 'resources-contact-editorial': contact }
};

const outputs = Object.entries(pages).map(([page, includes]) => {
  const file = path.join(frontend, page);
  const original = fs.readFileSync(file, 'utf8');
  const newline = original.includes('\r\n') ? '\r\n' : '\n';
  let html = original;
  for (const [name, content] of Object.entries(includes)) {
    const open = `<!-- include:${name} -->`;
    const close = `<!-- /include:${name} -->`;
    const start = html.indexOf(open);
    const end = html.indexOf(close);
    if (start < 0 || end < start || html.lastIndexOf(open) !== start || html.lastIndexOf(close) !== end) {
      throw new Error(`${page}: faltan marcadores únicos y ordenados para ${name}`);
    }
    html = html.slice(0, start + open.length) + newline + content.replace(/\r?\n/g, newline)
      + newline + html.slice(end);
  }
  return { file, original, html };
});

for (const { file, original, html } of outputs) {
  if (html !== original) fs.writeFileSync(file, html);
}
console.log('Fragmentos editoriales sincronizados: index.html, nosotros.html, contacto.html.');
