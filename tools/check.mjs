import fs from 'node:fs';
import vm from 'node:vm';

const required = ['dist/index.html', 'dist/styles.css', 'dist/app.js', 'dist/data.js', '.openai/hosting.json'];
for (const file of required) {
  if (!fs.existsSync(file)) throw new Error(`Missing ${file}`);
  if (fs.statSync(file).size === 0) throw new Error(`Empty ${file}`);
}
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync('dist/data.js', 'utf8'), sandbox);
const data = sandbox.window.NIN_DATA;
if (data.tree.paths.length !== 8) throw new Error('Expected 8 talent paths');
if (data.tree.paths.reduce((sum, path) => sum + path.talents.length, 0) !== 511) throw new Error('Expected 511 talents');
if (data.clans.catalogClans.length !== 15) throw new Error('Expected 15 clans');
if (!fs.readFileSync('dist/index.html', 'utf8').includes('app.js')) throw new Error('app.js not linked');
console.log('Static checks passed: 8 paths, 511 talents, 15 clans.');
