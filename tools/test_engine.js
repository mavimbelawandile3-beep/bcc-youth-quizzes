const {Engine, modernize} = require('../js/engine.js');
const fs = require('fs');
const meta = JSON.parse(fs.readFileSync(__dirname + '/../data/meta.json'));
const eng = new Engine(meta);
let bad = 0, total = 0, short = [];
const typeCount = {};
for (let b = 0; b < 66; b++) {
  const book = JSON.parse(fs.readFileSync(`${__dirname}/../data/books/${b+1}.json`));
  const extraIdx = b === 65 ? 64 : b + 1;
  const extra = JSON.parse(fs.readFileSync(`${__dirname}/../data/books/${extraIdx+1}.json`));
  for (let c = 1; c <= book.length; c++) for (const level of ['easy','medium','hard']) for (const version of ['KJV','NKJV']) {
    for (let seed of [1]) {
      const qs = eng.generate({bookIdx: b, chapter: c, book, extra, level, version, seed: seed * 1000 + c});
      total++;
      if (qs.length !== 10) { bad++; short.push(`${meta.books[b].name} ${c} ${level} ${version}: ${qs.length}`); }
      for (const q of qs) {
        typeCount[level+':'+q.type] = (typeCount[level+':'+q.type]||0)+1;
        if (q.options.length !== 4 || q.answer < 0 || new Set(q.options.map(o=>o.toLowerCase())).size !== 4) { bad++; console.log('BAD', q); }
      }
    }
  }
}
console.log({total, bad}); console.log(short.slice(0, 20)); console.log(typeCount);
const book = JSON.parse(fs.readFileSync(__dirname + '/../data/books/1.json'));
for (const level of ['easy','medium','hard']) {
  console.log('\n=== Genesis 3', level);
  eng.generate({bookIdx:0, chapter:3, book, level, version: level==='medium'?'NKJV':'KJV', seed: 7}).slice(0,5).forEach(q => console.log(`- ${q.prompt} ${q.quote}\n   ${q.options.map((o,i)=>(i===q.answer?'*':'')+o).join(' | ')}`));
}
console.log(modernize("And he saith unto them, Thou art he that cometh; he walketh and knoweth, sitteth, passeth, giveth, seeth, goeth."));
