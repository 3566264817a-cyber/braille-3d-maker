import { MathExpressionCheck } from '../types';

/**
 * Safe recursive-descent math expression parser and evaluator.
 * ZERO eval / Function / dynamic code execution — immune to injection attacks.
 */

type Token =
  | { type: 'number'; value: number; pos: number }
  | { type: 'ident'; name: string; pos: number }
  | { type: 'op'; op: string; pos: number }
  | { type: 'lparen'; pos: number }
  | { type: 'rparen'; pos: number }
  | { type: 'comma'; pos: number };

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
  tau: Math.PI * 2,
  phi: (1 + Math.sqrt(5)) / 2,
};

const UNARY_FUNCS: Record<string, (v: number) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  sinh: Math.sinh,
  cosh: Math.cosh,
  tanh: Math.tanh,
  exp: Math.exp,
  ln: Math.log,
  log: Math.log10,
  log2: Math.log2,
  sqrt: Math.sqrt,
  cbrt: Math.cbrt,
  abs: Math.abs,
  sign: Math.sign,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  sinc: (v: number) => (Math.abs(v) < 1e-8 ? 1 : Math.sin(v) / v),
  gauss: (v: number) => Math.exp(-(v * v)),
  step: (v: number) => (v >= 0 ? 1 : 0),
  heaviside: (v: number) => (v >= 0 ? 1 : 0),
  sigmoid: (v: number) => 1 / (1 + Math.exp(-v)),
};

const BINARY_FUNCS: Record<string, (a: number, b: number) => number> = {
  min: Math.min,
  max: Math.max,
  pow: Math.pow,
};

type AstNode =
  | { kind: 'num'; value: number }
  | { kind: 'var' }
  | { kind: 'unary'; op: '+' | '-'; arg: AstNode }
  | { kind: 'binary'; op: '+' | '-' | '*' | '/' | '%' | '^'; left: AstNode; right: AstNode }
  | { kind: 'call1'; fn: (v: number) => number; arg: AstNode }
  | { kind: 'call2'; fn: (a: number, b: number) => number; a: AstNode; b: AstNode };

const MAX_EXPR_LENGTH = 256;
const MAX_AST_DEPTH = 48;

function preprocessMathInput(raw: string): string {
  return raw
    .trim()
    .replace(/^[yY]\s*=\s*/, '')
    .replace(/^[fF]\s*\(\s*[xX]\s*\)\s*=\s*/, '')
    .replace(/π/g, 'pi')
    .replace(/τ/g, 'tau')
    .replace(/φ/g, 'phi')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/\*\*/g, '^');
}

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      const start = i;
      let seenDot = false;
      let seenExp = false;
      while (i < input.length) {
        const c = input[i];
        if (/[0-9]/.test(c)) {
          i++;
        } else if (c === '.' && !seenDot && !seenExp) {
          seenDot = true;
          i++;
        } else if ((c === 'e' || c === 'E') && !seenExp) {
          // Only treat 'e' as scientific exponent if followed by digit or +/- digit
          const next = input[i + 1];
          const next2 = input[i + 2];
          if (/[0-9]/.test(next ?? '') || ((next === '+' || next === '-') && /[0-9]/.test(next2 ?? ''))) {
            seenExp = true;
            i++;
            if (input[i] === '+' || input[i] === '-') i++;
          } else {
            break;
          }
        } else {
          break;
        }
      }
      const rawNum = input.slice(start, i);
      const val = Number(rawNum);
      if (!Number.isFinite(val)) {
        throw new Error(`Invalid number literal "${rawNum}" at position ${start}`);
      }
      tokens.push({ type: 'number', value: val, pos: start });
      continue;
    }

    if (/[a-zA-Z]/.test(ch)) {
      const start = i;
      while (i < input.length && /[a-zA-Z0-9_]/.test(input[i])) {
        i++;
      }
      const ident = input.slice(start, i).toLowerCase();
      tokens.push({ type: 'ident', name: ident, pos: start });
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen', pos: i });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen', pos: i });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma', pos: i });
      i++;
      continue;
    }
    if ('+-*/%^'.includes(ch)) {
      tokens.push({ type: 'op', op: ch, pos: i });
      i++;
      continue;
    }

    throw new Error(`Disallowed character "${ch}" at position ${i}`);
  }

  return injectImplicitMultiplication(tokens);
}

function endsPrimary(tok: Token): boolean {
  return tok.type === 'number' || tok.type === 'rparen' || tok.type === 'ident';
}

function startsPrimary(tok: Token): boolean {
  return tok.type === 'number' || tok.type === 'lparen' || tok.type === 'ident';
}

const hasOwn = (obj: object, key: string): boolean => Object.prototype.hasOwnProperty.call(obj, key);

function injectImplicitMultiplication(raw: Token[]): Token[] {
  const out: Token[] = [];
  for (let i = 0; i < raw.length; i++) {
    const curr = raw[i];
    if (out.length > 0) {
      const prev = out[out.length - 1];
      const isFunctionCall =
        prev.type === 'ident' &&
        curr.type === 'lparen' &&
        (hasOwn(UNARY_FUNCS, prev.name) || hasOwn(BINARY_FUNCS, prev.name));
      if (!isFunctionCall && endsPrimary(prev) && startsPrimary(curr)) {
        out.push({ type: 'op', op: '*', pos: curr.pos });
      }
    }
    out.push(curr);
  }
  return out;
}

class Parser {
  private pos = 0;
  constructor(private readonly tokens: Token[]) {}

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private consume(): Token {
    return this.tokens[this.pos++];
  }

  parse(): AstNode {
    if (this.tokens.length === 0) {
      throw new Error('Expression is empty');
    }
    const node = this.parseAddSub(0);
    if (this.pos < this.tokens.length) {
      const leftover = this.tokens[this.pos];
      throw new Error(`Unexpected token at position ${leftover.pos}`);
    }
    return node;
  }

  private parseAddSub(depth: number): AstNode {
    if (depth > MAX_AST_DEPTH) throw new Error('Expression nesting limit exceeded');
    let left = this.parseMulDiv(depth + 1);
    while (true) {
      const tok = this.peek();
      if (tok?.type === 'op' && (tok.op === '+' || tok.op === '-')) {
        this.consume();
        const right = this.parseMulDiv(depth + 1);
        left = { kind: 'binary', op: tok.op, left, right };
      } else {
        break;
      }
    }
    return left;
  }

  private parseMulDiv(depth: number): AstNode {
    if (depth > MAX_AST_DEPTH) throw new Error('Expression nesting limit exceeded');
    let left = this.parseUnary(depth + 1);
    while (true) {
      const tok = this.peek();
      if (tok?.type === 'op' && (tok.op === '*' || tok.op === '/' || tok.op === '%')) {
        this.consume();
        const right = this.parseUnary(depth + 1);
        left = { kind: 'binary', op: tok.op, left, right };
      } else {
        break;
      }
    }
    return left;
  }

  private parseUnary(depth: number): AstNode {
    if (depth > MAX_AST_DEPTH) throw new Error('Expression nesting limit exceeded');
    const tok = this.peek();
    if (tok?.type === 'op' && (tok.op === '+' || tok.op === '-')) {
      this.consume();
      const arg = this.parseUnary(depth + 1);
      return { kind: 'unary', op: tok.op, arg };
    }
    return this.parsePower(depth + 1);
  }

  private parsePower(depth: number): AstNode {
    if (depth > MAX_AST_DEPTH) throw new Error('Expression nesting limit exceeded');
    const base = this.parsePrimary(depth + 1);
    const tok = this.peek();
    if (tok?.type === 'op' && tok.op === '^') {
      this.consume();
      // Right-associative power, allowing unary sign in exponent (e.g. exp(-x^2) or x^-2)
      const exponent = this.parseUnary(depth + 1);
      return { kind: 'binary', op: '^', left: base, right: exponent };
    }
    return base;
  }

  private parsePrimary(depth: number): AstNode {
    if (depth > MAX_AST_DEPTH) throw new Error('Expression nesting limit exceeded');
    const tok = this.peek();
    if (!tok) {
      throw new Error('Unexpected end of expression');
    }

    if (tok.type === 'number') {
      this.consume();
      return { kind: 'num', value: tok.value };
    }

    if (tok.type === 'lparen') {
      this.consume();
      const inner = this.parseAddSub(depth + 1);
      const close = this.peek();
      if (close?.type !== 'rparen') {
        throw new Error(`Missing closing parenthesis for "(" at position ${tok.pos}`);
      }
      this.consume();
      return inner;
    }

    if (tok.type === 'ident') {
      this.consume();
      const name = tok.name;
      if (name === 'x') {
        return { kind: 'var' };
      }
      if (hasOwn(CONSTANTS, name)) {
        return { kind: 'num', value: CONSTANTS[name] };
      }

      if (hasOwn(UNARY_FUNCS, name)) {
        const next = this.peek();
        if (next?.type !== 'lparen') {
          throw new Error(`Function "${name}" requires parentheses, e.g. ${name}(x)`);
        }
        this.consume();
        const arg = this.parseAddSub(depth + 1);
        const close = this.peek();
        if (close?.type !== 'rparen') {
          throw new Error(`Missing ")" after ${name}(...)`);
        }
        this.consume();
        return { kind: 'call1', fn: UNARY_FUNCS[name], arg };
      }

      if (hasOwn(BINARY_FUNCS, name)) {
        const next = this.peek();
        if (next?.type !== 'lparen') {
          throw new Error(`Function "${name}" requires parentheses, e.g. ${name}(x, 0)`);
        }
        this.consume();
        const a = this.parseAddSub(depth + 1);
        const comma = this.peek();
        if (comma?.type !== 'comma') {
          throw new Error(`Function "${name}" expects 2 comma-separated arguments`);
        }
        this.consume();
        const b = this.parseAddSub(depth + 1);
        const close = this.peek();
        if (close?.type !== 'rparen') {
          throw new Error(`Missing ")" after ${name}(a, b)`);
        }
        this.consume();
        return { kind: 'call2', fn: BINARY_FUNCS[name], a, b };
      }

      throw new Error(`Unknown identifier "${name}" at position ${tok.pos}`);
    }

    throw new Error(`Unexpected token at position ${tok.pos}`);
  }
}

function evalAst(node: AstNode, x: number): number {
  switch (node.kind) {
    case 'num':
      return node.value;
    case 'var':
      return x;
    case 'unary': {
      const v = evalAst(node.arg, x);
      return node.op === '-' ? -v : v;
    }
    case 'binary': {
      const l = evalAst(node.left, x);
      const r = evalAst(node.right, x);
      switch (node.op) {
        case '+':
          return l + r;
        case '-':
          return l - r;
        case '*':
          return l * r;
        case '/':
          return l / r;
        case '%':
          return l % r;
        case '^':
          return Math.pow(l, r);
      }
    }
    case 'call1':
      return node.fn(evalAst(node.arg, x));
    case 'call2':
      return node.fn(evalAst(node.a, x), evalAst(node.b, x));
  }
}

/**
 * Validates a mathematical expression without compiling/executing arbitrary JS.
 */
export function validateMathExpression(expr: string): MathExpressionCheck {
  const normalized = preprocessMathInput(expr);
  if (!normalized) {
    return {
      valid: false,
      normalized: '',
      errorZh: '表达式不能为空，请输入如 sin(x)、x^2 或 exp(-x^2)',
      errorEn: 'Expression cannot be empty. Try sin(x), x^2, or exp(-x^2).',
    };
  }
  if (normalized.length > MAX_EXPR_LENGTH) {
    return {
      valid: false,
      normalized,
      errorZh: `表达式长度超过限制 (${MAX_EXPR_LENGTH} 字符)`,
      errorEn: `Expression exceeds maximum length (${MAX_EXPR_LENGTH} chars).`,
    };
  }
  try {
    const tokens = tokenize(normalized);
    new Parser(tokens).parse();
    return { valid: true, normalized };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid expression';
    return {
      valid: false,
      normalized,
      errorZh: `数学表达式无效：${msg}`,
      errorEn: `Invalid math expression: ${msg}`,
    };
  }
}

/**
 * Compiles a pure safe mathematical expression f(x) using an explicit AST evaluator.
 * Throws a descriptive Error if the expression contains disallowed tokens or syntax errors.
 */
export function compileSafeMathExpression(expr: string): (x: number) => number {
  const normalized = preprocessMathInput(expr);
  if (!normalized) {
    throw new Error('Math expression cannot be empty');
  }
  if (normalized.length > MAX_EXPR_LENGTH) {
    throw new Error(`Math expression exceeds max length of ${MAX_EXPR_LENGTH}`);
  }
  const tokens = tokenize(normalized);
  const ast = new Parser(tokens).parse();
  return (x: number) => evalAst(ast, x);
}
