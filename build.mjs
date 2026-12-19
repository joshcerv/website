// Run with node build.mjs. Serve dist/ at the domain root.
import {readFileSync, writeFileSync, mkdirSync, cpSync, readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const read = path => readFileSync(path, 'utf8');
const routes = new Set();
const html = read('index.html').replace(/<script src="\/pages\/(\w+)\.js"><\/script>/g, (_, id) => {
  assert(!routes.has(id));
  routes.add(id);
  const source = read('pages/' + id + '.js');
  assert(source.startsWith('PAGES.' + id + ' = '));
  new Function(source);
  return '<script>\n' + source + '</script>';
});
assert(routes.has('index'));
function publish(route, content) {
  const dir = 'dist/' + route;
  mkdirSync(dir, {recursive:true});
  writeFileSync(dir + '/index.html', content);
}
publish('', html);
for (const route of routes) publish(route, html);
writeFileSync('dist/404.html', html.replace('let currentPage = pageFromPath();', 'let currentPage = null;'));
for (const name of readdirSync('.')) {
  if (name === 'tiles' || /\.(png|ico|svg|webmanifest)$/.test(name))
    cpSync(name, 'dist/' + name, {recursive:true});
}
