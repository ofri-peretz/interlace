// Interlace UI hygiene rules, run by oxlint as a jsPlugin (see .oxlintrc.json).
//   ui-hygiene/effect-cleanup     an effect that starts something must hand React a way to stop it
//   ui-hygiene/no-real-timers     tests wait on fake timers or on the DOM, never on the clock
//   ui-hygiene/no-trojan-source   no bidi controls or invisible characters in source
// Import cycles are import-next/no-cycle (already on); not repeated here.
// Tests: tools/oxlint-plugins/ui-hygiene.test.mjs

const EFFECT_HOOKS = new Set(['useEffect', 'useLayoutEffect', 'useInsertionEffect']);
const TIMER_CALLS = new Set([
  'setTimeout',
  'setInterval',
  'requestAnimationFrame',
  'requestIdleCallback',
]);
const OBSERVERS = new Set([
  'ResizeObserver',
  'IntersectionObserver',
  'MutationObserver',
  'PerformanceObserver',
]);
const FAKE_TIMER_METHODS = new Set(['useFakeTimers']);

const calleeName = (callee) => {
  if (!callee) return '';
  if (callee.type === 'Identifier') return callee.name;
  if (
    callee.type === 'MemberExpression' &&
    !callee.computed &&
    callee.property.type === 'Identifier'
  ) {
    return callee.property.name;
  }
  return '';
};

// Visit every node under `node`. Each visit gets the node; `false` skips its children.
function walk(node, visit) {
  if (!node || typeof node.type !== 'string') return;
  if (visit(node) === false) return;
  for (const key of Object.keys(node)) {
    if (key === 'parent' || key === 'loc' || key === 'range') continue;
    const value = node[key];
    if (Array.isArray(value)) for (const child of value) walk(child, visit);
    else if (value && typeof value.type === 'string') walk(value, visit);
  }
}

// What an effect body starts: a listener, a timer, an observer or a subscription.
function startsSomething(call) {
  const name = calleeName(call.callee);
  if (call.type === 'NewExpression') return OBSERVERS.has(name);
  return name === 'addEventListener' || name === 'subscribe' || TIMER_CALLS.has(name);
}

const effectCleanup = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'An effect that starts a listener, timer, observer or subscription must return a cleanup.',
    },
    messages: {
      missing:
        '`{{what}}` starts work in this effect but the effect returns no cleanup. Return a function that stops it.',
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (!EFFECT_HOOKS.has(calleeName(node.callee))) return;
        const fn = node.arguments[0];
        if (!fn || (fn.type !== 'ArrowFunctionExpression' && fn.type !== 'FunctionExpression'))
          return;
        if (fn.body.type !== 'BlockStatement') return;
        let started = '';
        let cleanup = false;
        walk(fn.body, (n) => {
          if (n !== fn.body && /Function/.test(n.type)) {
            // Work started inside a nested function still belongs to the effect; a return in it does not.
            walk(n.body, (m) => {
              if (
                (m.type === 'CallExpression' || m.type === 'NewExpression') &&
                startsSomething(m)
              ) {
                started ||= calleeName(m.callee);
              }
            });
            return false;
          }
          if ((n.type === 'CallExpression' || n.type === 'NewExpression') && startsSomething(n)) {
            started ||= calleeName(n.callee);
          }
          if (n.type === 'ReturnStatement' && n.argument) cleanup = true;
        });
        if (started && !cleanup) {
          context.report({ node: fn, messageId: 'missing', data: { what: started } });
        }
      },
    };
  },
};

const noRealTimers = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Tests must not call setTimeout or setInterval; use fake timers or wait on the DOM.',
    },
    messages: {
      real: '`{{name}}` runs on the real clock in a test. Use `vi.useFakeTimers()` and advance it, or `waitFor`/`findBy*`.',
    },
    schema: [],
  },
  create(context) {
    const found = [];
    let fake = false;
    return {
      CallExpression(node) {
        const name = calleeName(node.callee);
        if (FAKE_TIMER_METHODS.has(name)) fake = true;
        if (name === 'setTimeout' || name === 'setInterval') found.push({ node, name });
      },
      'Program:exit'() {
        if (fake) return;
        for (const { node, name } of found)
          context.report({ node, messageId: 'real', data: { name } });
      },
    };
  },
};

// Bidirectional controls rewrite how code reads (CVE-2021-42574); the rest hide in plain sight.
const SUSPECT =
  /[\u00AD\u034F\u061C\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/gu;

const noTrojanSource = {
  meta: {
    type: 'problem',
    docs: { description: 'No bidirectional controls or invisible characters in source.' },
    messages: {
      hidden: 'Hidden character U+{{code}} in source. Delete it, or write it as an escape.',
    },
    schema: [],
  },
  create(context) {
    return {
      Program() {
        const text = context.sourceCode.text;
        for (const m of text.matchAll(SUSPECT)) {
          // A BOM as the very first character is allowed.
          if (m.index === 0 && m[0] === '\uFEFF') continue;
          const before = text.slice(0, m.index).split('\n');
          const line = before.length;
          const column = before[before.length - 1].length;
          context.report({
            loc: { start: { line, column }, end: { line, column: column + 1 } },
            messageId: 'hidden',
            data: { code: m[0].codePointAt(0).toString(16).toUpperCase().padStart(4, '0') },
          });
        }
      },
    };
  },
};

export default {
  meta: { name: 'ui-hygiene' },
  rules: {
    'effect-cleanup': effectCleanup,
    'no-real-timers': noRealTimers,
    'no-trojan-source': noTrojanSource,
  },
};
