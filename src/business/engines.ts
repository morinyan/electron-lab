/** Bounded teaching spreadsheet. Expressions are parsed, never executed as JavaScript. */
import { businessSheetSample } from '../../shared/business-seeds';
export type CellValue = { value: string | number; error?: string };
export type CellGrid = string[][];

class FormulaError extends Error {}
type Token = { kind: 'number' | 'word' | 'symbol' | 'end'; text: string };
function tokenize(source: string): Token[] {
  if (source.length > 1000) throw new FormulaError('#LIMIT!');
  const tokens: Token[] = [];
  let cursor = 0;
  while (cursor < source.length) {
    const remainder = source.slice(cursor);
    const whitespace = /^\s+/.exec(remainder);
    if (whitespace) {
      cursor += whitespace[0].length;
      continue;
    }
    const number = /^(?:\d+(?:\.\d*)?|\.\d+)/.exec(remainder);
    const word = /^[A-Za-z][A-Za-z0-9]*/.exec(remainder);
    if (number || word) {
      const text = (number || word)![0];
      tokens.push({ kind: number ? 'number' : 'word', text: text.toUpperCase() });
      cursor += text.length;
    } else if ('+-*/():,'.includes(source[cursor])) {
      tokens.push({ kind: 'symbol', text: source[cursor++] });
    } else throw new FormulaError('#SYNTAX!');
  }
  return [...tokens, { kind: 'end', text: '' }];
}

export function cellAddress(row: number, column: number): string {
  let name = '';
  for (let number = column + 1; number > 0; number = Math.floor((number - 1) / 26))
    name = String.fromCharCode(65 + ((number - 1) % 26)) + name;
  return name + (row + 1);
}

export function recalculateSheet(cells: CellGrid): CellValue[][] {
  const rows = cells.length,
    columns = cells[0]?.length ?? 0;
  if (
    !rows ||
    rows > 100 ||
    !columns ||
    columns > 26 ||
    cells.some((row) => row.length !== columns)
  )
    throw new Error('表格需要 1～100 行、1～26 列，且每行长度相同。');
  const cache = new Map<string, CellValue>(),
    visiting = new Set<string>();
  function coordinates(address: string): [number, number] {
    const match = /^([A-Z]+)([1-9]\d*)$/.exec(address);
    if (!match) throw new FormulaError('#REF!');
    const column =
      [...match[1]].reduce((total, char) => total * 26 + char.charCodeAt(0) - 64, 0) - 1;
    const row = Number(match[2]) - 1;
    if (row >= rows || column >= columns) throw new FormulaError('#REF!');
    return [row, column];
  }
  function numeric(address: string): number {
    const [row, column] = coordinates(address);
    const cell = calculate(row, column);
    if (cell.error) throw new FormulaError(cell.error);
    if (cell.value === '') return 0;
    if (typeof cell.value !== 'number') throw new FormulaError('#VALUE!');
    return cell.value;
  }
  function expression(source: string): number {
    const tokens = tokenize(source);
    let cursor = 0;
    const peek = () => tokens[cursor];
    function take(text: string) {
      if (peek().text !== text) throw new FormulaError('#SYNTAX!');
      cursor++;
    }
    function primary(): number {
      if (peek().text === '+' || peek().text === '-') {
        const sign = tokens[cursor++].text === '-' ? -1 : 1;
        return sign * primary();
      }
      if (peek().text === '(') {
        cursor++;
        const value = add();
        take(')');
        return value;
      }
      if (peek().kind === 'number') return Number(tokens[cursor++].text);
      if (peek().kind !== 'word') throw new FormulaError('#SYNTAX!');
      const word = tokens[cursor++].text;
      if (peek().text !== '(') return numeric(word);
      if (!['SUM', 'AVG'].includes(word)) throw new FormulaError('#NAME?');
      take('(');
      const start = tokens[cursor++].text;
      take(':');
      const end = tokens[cursor++].text;
      take(')');
      const [r1, c1] = coordinates(start),
        [r2, c2] = coordinates(end);
      if (r1 > r2 || c1 > c2) throw new FormulaError('#REF!');
      let total = 0,
        count = 0;
      for (let row = r1; row <= r2; row++)
        for (let column = c1; column <= c2; column++) {
          const value = calculate(row, column);
          if (value.error) throw new FormulaError(value.error);
          if (typeof value.value === 'number') {
            total += value.value;
            count++;
          }
        }
      if (word === 'AVG' && !count) throw new FormulaError('#DIV/0!');
      return word === 'SUM' ? total : total / count;
    }
    function multiply(): number {
      let value = primary();
      while (peek().text === '*' || peek().text === '/') {
        const operator = tokens[cursor++].text,
          operand = primary();
        if (operator === '/' && operand === 0) throw new FormulaError('#DIV/0!');
        value = operator === '*' ? value * operand : value / operand;
      }
      return value;
    }
    function add(): number {
      let value = multiply();
      while (peek().text === '+' || peek().text === '-') {
        const operator = tokens[cursor++].text,
          operand = multiply();
        value = operator === '+' ? value + operand : value - operand;
      }
      return value;
    }
    const value = add();
    if (peek().kind !== 'end') throw new FormulaError('#SYNTAX!');
    if (!Number.isFinite(value)) throw new FormulaError('#NUM!');
    return value;
  }
  function calculate(row: number, column: number): CellValue {
    const address = cellAddress(row, column);
    if (cache.has(address)) return cache.get(address)!;
    if (visiting.has(address)) throw new FormulaError('#CYCLE!');
    visiting.add(address);
    let result: CellValue;
    try {
      const text = cells[row][column].trim();
      if (text.startsWith('=')) result = { value: expression(text.slice(1)) };
      else if (text && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) {
        const value = Number(text);
        if (!Number.isFinite(value)) throw new FormulaError('#NUM!');
        result = { value };
      } else result = { value: cells[row][column] };
    } catch (error) {
      const message = error instanceof FormulaError ? error.message : '#SYNTAX!';
      result = { value: message, error: message };
    } finally {
      visiting.delete(address);
    }
    cache.set(address, result);
    return result;
  }
  return cells.map((row, rowIndex) => row.map((_, column) => calculate(rowIndex, column)));
}

/** Export evaluated values by default; literal text is escaped against CSV formula injection. */
export function sheetToCsv(cells: CellGrid): string {
  return recalculateSheet(cells)
    .map((row) =>
      row
        .map(({ value }) => {
          let text = String(value);
          if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = "'" + text;
          return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
        })
        .join(','),
    )
    .join('\r\n');
}

export const initialSheet: CellGrid = businessSheetSample;

/** PCM16 mono RIFF/WAVE, with a short fade to avoid clicks. No external codec/runtime. */
export function createToneWav(seconds = 2, sampleRate = 16000, frequency = 440): Uint8Array {
  if (
    !Number.isFinite(seconds) ||
    seconds <= 0 ||
    seconds > 10 ||
    !Number.isInteger(sampleRate) ||
    sampleRate < 8000 ||
    sampleRate > 48000 ||
    !Number.isFinite(frequency) ||
    frequency < 20 ||
    frequency >= sampleRate / 2
  )
    throw new Error('音调长度、采样率或频率超出样例范围。');
  const samples = Math.floor(seconds * sampleRate),
    bytes = new Uint8Array(44 + samples * 2);
  const view = new DataView(bytes.buffer);
  const text = (offset: number, value: string) =>
    [...value].forEach((char, index) => view.setUint8(offset + index, char.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, bytes.length - 8, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, samples * 2, true);
  const fade = sampleRate * 0.03;
  for (let index = 0; index < samples; index++) {
    const envelope = Math.min(1, index / fade, (samples - 1 - index) / fade);
    view.setInt16(
      44 + index * 2,
      Math.round(
        Math.sin((index / sampleRate) * frequency * Math.PI * 2) * 0.22 * 32767 * envelope,
      ),
      true,
    );
  }
  return bytes;
}

export type MemoryGame = { deck: string[]; revealed: number[]; matched: number[]; moves: number };
const symbols = ['猫', '犬', '鸟', '鱼', '花', '树'];
export function newMemoryGame(seed = 7): MemoryGame {
  let random = seed >>> 0;
  const deck = [...symbols, ...symbols];
  for (let index = deck.length - 1; index > 0; index--) {
    random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
    const position = random % (index + 1);
    [deck[index], deck[position]] = [deck[position], deck[index]];
  }
  return { deck, revealed: [], matched: [], moves: 0 };
}
export function flipMemoryCard(game: MemoryGame, index: number): MemoryGame {
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index >= game.deck.length ||
    game.matched.includes(index) ||
    game.revealed.includes(index) ||
    game.revealed.length >= 2
  )
    return game;
  const revealed = [...game.revealed, index];
  if (revealed.length < 2) return { ...game, revealed };
  const [first, second] = revealed;
  if (game.deck[first] === game.deck[second])
    return {
      ...game,
      moves: game.moves + 1,
      revealed: [],
      matched: [...game.matched, first, second],
    };
  return { ...game, moves: game.moves + 1, revealed };
}
export function hideMemoryMismatch(game: MemoryGame): MemoryGame {
  return game.revealed.length === 2 ? { ...game, revealed: [] } : game;
}

export function findText(text: string, query: string, after = 0): number {
  if (!query) return -1;
  const found = text.indexOf(query, Math.max(0, after));
  return found >= 0 ? found : text.indexOf(query);
}

export function grayscalePixels(pixels: Uint8ClampedArray): Uint8ClampedArray {
  if (pixels.length % 4 !== 0) throw new Error('像素数组需要 RGBA 四通道。');
  const result = new Uint8ClampedArray(pixels);
  for (let index = 0; index < result.length; index += 4) {
    const brightness = Math.round(
      result[index] * 0.2126 + result[index + 1] * 0.7152 + result[index + 2] * 0.0722,
    );
    result[index] = result[index + 1] = result[index + 2] = brightness;
  }
  return result;
}
