import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = file => readFileSync(new URL('../' + file, import.meta.url));
const cards = JSON.parse(read('src/data/cards.json'));

test('La baraja conserva las 53 posiciones y sus imágenes', () => {
  assert.equal(cards.length, 53);
  for (const key of ['name','photo','art','message','question','practice']) {
    assert.equal(new Set(cards.map(card => card[key])).size, 53, key);
  }
  cards.forEach((card, i) => {
    assert.equal(card.id, i+1);
    for(const key of ['name','quality','habitat','sides','meaning','light','shadow','message','question','practice','author','license']) {
      assert.ok(card[key]?.trim(), card.id + ' ' + key);
    }
    assert.equal(new URL(card.source).hostname, 'commons.wikimedia.org');
    assert.equal(read('public'+card.photo).toString('ascii',8,12), 'WEBP');
    assert.match(card.art, new RegExp('^/animales/arte/' + String(card.id).padStart(2,'0') + '-[a-z-]+\\.webp$'));
    assert.equal(read('public'+card.art).toString('ascii',8,12), 'WEBP');
  });
});
test('Las tres lecturas del recorrido coinciden con la colección', () => {
  const trio=read('src/data/animals.ts').toString();
  for(const n of [27,38,49]) {
    const {name,quality}=cards[n-1];
    assert.ok(trio.includes("name: '"+name+"',\n    quality: '"+quality+"'"));
  }
});
