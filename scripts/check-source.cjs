const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('@babel/parser');
const roots = ['App.js','index.js','components','config','context','hooks','models','navigation','screens','services','theme','utils','scripts','tests'];
let count = 0;
function check(entry) {
  if (fs.statSync(entry).isDirectory()) {
    for (const child of fs.readdirSync(entry)) check(path.join(entry,child));
  } else if (/\.[cm]?js$/.test(entry)) {
    parse(fs.readFileSync(entry,'utf8'),{ sourceType:'unambiguous',plugins:['jsx'] });
    count += 1;
  }
}
for (const root of roots) check(root);
console.log('Parsed ' + count + ' JavaScript files.');
