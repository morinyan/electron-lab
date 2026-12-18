import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cellAddress,
  createToneWav,
  findText,
  flipMemoryCard,
  grayscalePixels,
  hideMemoryMismatch,
  initialSheet,
  newMemoryGame,
  recalculateSheet,
  sheetToCsv,
} from '../src/business/engines';

test('quotes recalculate indirect dependencies and honor arithmetic precedence without mutating cells', () => {
  const cells = initialSheet.map((row) => [...row]);
  const before = structuredClone(cells);
  let result = recalculateSheet(cells);
  assert.equal(result[1][3].value, 98);
  assert.equal(result[1][5].value, 88);
  assert.equal(result[4][5].value, 396);
  assert.deepEqual(cells, before);
  cells[1][1] = '50';
  result = recalculateSheet(cells);
  assert.equal(result[1][3].value, 100);
  assert.equal(result[4][5].value, 398);
  assert.deepEqual(
    recalculateSheet([['=2+3*4', '=(2+3)*4', '=-2*-3', '=10/2-1', '=1.5+.5']])[0].map(
      (item) => item.value,
    ),
    [14, 20, 6, 4, 2],
  );
});
test('range aggregates ignore literal labels, support lower case references and detect empty averages', () => {
  const result = recalculateSheet([
    ['2', 'text', '=sum(a1:b2)', '=avg(a1:b2)'],
    ['4', '', '=A1+A2', '=AVG(B1:B2)'],
  ]);
  assert.equal(result[0][2].value, 6);
  assert.equal(result[0][3].value, 3);
  assert.equal(result[1][2].value, 6);
  assert.equal(result[1][3].error, '#DIV/0!');
  assert.equal(cellAddress(4, 5), 'F5');
  assert.equal(cellAddress(0, 26), 'AA1');
});
test('circular references, bounds, divide by zero, text arithmetic and invalid syntax are explicit per-cell errors', () => {
  const result = recalculateSheet([
    ['=B1', '=A1', '=A1+1', '=1/0', '=Z9', '=SUM(B2:A1)'],
    ['text', '=A2*2', '=0/0', '=A0', '=A1+(', '=SIN(2)'],
  ]);
  assert.deepEqual(
    result[0].map((item) => item.error),
    ['#CYCLE!', '#CYCLE!', '#CYCLE!', '#DIV/0!', '#REF!', '#REF!'],
  );
  assert.deepEqual(
    result[1].map((item) => item.error),
    [undefined, '#VALUE!', '#DIV/0!', '#REF!', '#CYCLE!', '#NAME?'],
  );
  assert.equal(recalculateSheet([['=2**3']])[0][0].error, '#SYNTAX!');
  assert.equal(recalculateSheet([['=SUM(A1:A1)']])[0][0].error, '#CYCLE!');
  assert.equal(recalculateSheet([['=1' + '0'.repeat(310)]])[0][0].error, '#NUM!');
  assert.throws(() => recalculateSheet([['1'], ['1', '2']]));
});
test('expressions never execute JavaScript and CSV exports evaluated numbers with safe escaping', () => {
  const marker = '__electron_formula_should_not_run';
  const target = globalThis as unknown as Record<string, unknown>;
  delete target[marker];
  assert.equal(recalculateSheet([['=globalThis.' + marker + '=true']])[0][0].error, '#SYNTAX!');
  assert.equal(target[marker], undefined);
  const csv = sheetToCsv([['a,b', 'say "hi"', '=2+3', '@SUM(A1)', 'line1\nline2']]);
  assert.equal(csv, '"a,b","say ""hi""",5,\'@SUM(A1),"line1\nline2"');
  assert.equal(
    sheetToCsv([
      ['-text', '+text', '12'],
      ['3', '4', '=A2+B2'],
    ]),
    "'-text,'+text,12\r\n3,4,7",
  );
});
test('PCM WAV sample has independently valid RIFF headers, duration and bounded signed audio samples', () => {
  const bytes = createToneWav(),
    view = new DataView(bytes.buffer);
  assert.equal(new TextDecoder().decode(bytes.subarray(0, 4)), 'RIFF');
  assert.equal(new TextDecoder().decode(bytes.subarray(8, 12)), 'WAVE');
  assert.equal(view.getUint32(4, true), bytes.length - 8);
  assert.equal(view.getUint16(20, true), 1);
  assert.equal(view.getUint16(22, true), 1);
  assert.equal(view.getUint32(24, true), 16000);
  assert.equal(view.getUint32(28, true), 32000);
  assert.equal(view.getUint16(34, true), 16);
  assert.equal(view.getUint32(40, true), 64000);
  assert.equal(view.getUint32(40, true) / view.getUint32(28, true), 2);
  assert.equal(view.getInt16(44, true), 0);
  assert.equal(view.getInt16(bytes.length - 2, true), 0);
  const independentSample = Math.round(Math.sin((500 / 16000) * 440 * Math.PI * 2) * 0.22 * 32767);
  assert.equal(view.getInt16(44 + 500 * 2, true), independentSample);
  let peak = 0;
  for (let offset = 44; offset < bytes.length; offset += 2)
    peak = Math.max(peak, Math.abs(view.getInt16(offset, true)));
  assert.ok(peak > 5000 && peak < 7500);
  assert.throws(() => createToneWav(0));
  assert.throws(() => createToneWav(2, 16000, 8000));
});
test('memory game is deterministic, rejects extra flips, tracks mismatch and permits a complete real game', () => {
  let game = newMemoryGame(7);
  assert.deepEqual(game, newMemoryGame(7));
  assert.notDeepEqual(game.deck, newMemoryGame(8).deck);
  assert.equal(new Set(game.deck).size, 6);
  for (const symbol of new Set(game.deck))
    assert.equal(game.deck.filter((item) => item === symbol).length, 2);
  const original = structuredClone(game);
  const first = 0,
    different = game.deck.findIndex((symbol) => symbol !== game.deck[0]);
  game = flipMemoryCard(flipMemoryCard(game, first), different);
  assert.equal(game.moves, 1);
  assert.equal(game.revealed.length, 2);
  assert.equal(flipMemoryCard(game, 5), game);
  game = hideMemoryMismatch(game);
  assert.deepEqual(game.revealed, []);
  assert.deepEqual(original, newMemoryGame(7));
  for (const symbol of new Set(game.deck)) {
    const positions = game.deck.flatMap((item, index) => (item === symbol ? [index] : []));
    game = flipMemoryCard(flipMemoryCard(game, positions[0]), positions[1]);
  }
  assert.equal(game.matched.length, 12);
  assert.equal(game.moves, 7);
  assert.equal(flipMemoryCard(game, -1), game);
  assert.equal(flipMemoryCard(game, game.matched[0]), game);
});
test('image grayscale preserves alpha and its input; editor search wraps without interpreting patterns', () => {
  const pixels = new Uint8ClampedArray([255, 0, 0, 9, 0, 255, 0, 255, 0, 0, 255, 100]);
  const before = new Uint8ClampedArray(pixels),
    result = grayscalePixels(pixels);
  assert.deepEqual([...result], [54, 54, 54, 9, 182, 182, 182, 255, 18, 18, 18, 100]);
  assert.deepEqual(pixels, before);
  assert.throws(() => grayscalePixels(new Uint8ClampedArray([1, 2, 3])));
  assert.equal(findText('one [two] one', 'one', 3), 10);
  assert.equal(findText('one [two] one', 'one', 13), 0);
  assert.equal(findText('one [two] one', '[two]'), 4);
  assert.equal(findText('anything', ''), -1);
});
