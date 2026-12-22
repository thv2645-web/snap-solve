import { create, all } from 'mathjs';
import {
  SolveStep,
  SolverError,
  SubjectCategory,
  VisionSolvePayload,
} from '../types/solver';

const math = create(all, {});
const EPS = 1e-9;

const KNOWN_FUNCTIONS = new Set([
  'sin',
  'cos',
  'tan',
  'cot',
  'sec',
  'csc',
  'asin',
  'acos',
  'atan',
  'sinh',
  'cosh',
  'tanh',
  'sqrt',
  'cbrt',
  'abs',
  'log',
  'log10',
  'log2',
  'ln',
  'exp',
  'floor',
  'ceil',
  'round',
  'min',
  'max',
  'pow',
  'mod',
  'factorial',
  'pi',
  'e',
  'i',
  'to',
  'in',
]);

const PHYSICS_UNIT_HINTS =
  /\b(m\/s\^?2|m\/s|km\/h|newton|joule|watt|volt|ohm|amp|coulomb|tesla|hertz|pascal|kg|km|cm|mm|mg|ns|ms|hz|pa|degc|degf|degk|kelvin|rad|deg|N|J|W|V|A|C|T|Hz|Pa)\b/;
const CHEM_UNIT_HINTS = /\b(mol|molar|atm|kPa|L|mL|g\/mol)\b/;

export function normalizeMathInput(raw: string): string {
  let text = raw
    .trim()
    .replace(/\r\n/g, '\n')
    .replace(/[×·]/g, '*')
    .replace(/÷/g, '/')
    .replace(/[−–—]/g, '-')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/√\s*\(/g, 'sqrt(')
    .replace(/√\s*([a-zA-Z0-9.]+)/g, 'sqrt($1)')
    .replace(/π/g, 'pi')
    .replace(/\bln\s*\(/gi, 'log(');

  // Strip natural command prefixes
  text = text.replace(/^(?:please\s+)?(?:solve|calculate|compute|evaluate|find)\s+(?:for\s+[a-zA-Z]\s*[:,-]?\s*)?/i, '');
  text = text.replace(/\s+/g, ' ').trim();

  // Implicit multiplication tweaks common in textbook problems:
  // e.g. "2x" -> "2*x", "3(x+1)" -> "3*(x+1)", ")(" -> ")*(", ")x" -> ")*x"
  // Avoid breaking scientific notation like 1e5 or units like "5 kg" / "9.8 m/s^2"
  text = text.replace(/(\d)\s*\(/g, '$1*(');
  text = text.replace(/\)\s*\(/g, ')*(');
  text = text.replace(/\)\s*([a-zA-Z])/g, ')*$1');

  return text;
}

function addImplicitVarMult(expr: string): string {
  // For algebraic equations without units, expand "2x" -> "2*x" safely
  return expr.replace(/(\d)([a-zA-Z])(?![a-zA-Z])/g, (match, num: string, sym: string) => {
    if (sym === 'e' || sym === 'E') return match;
    return `${num}*${sym}`;
  });
}

export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return String(n);
  if (Math.abs(n) < EPS) return '0';
  const roundedInt = Math.round(n);
  if (Math.abs(n - roundedInt) < 1e-8) return String(roundedInt);
  const rounded = Number(n.toPrecision(8));
  return String(rounded);
}

function formatLinearPoly(b: number, c: number, variable: string): string {
  const parts: string[] = [];
  if (Math.abs(b) > EPS) {
    if (Math.abs(b - 1) < EPS) parts.push(variable);
    else if (Math.abs(b + 1) < EPS) parts.push(`-${variable}`);
    else parts.push(`${formatNumber(b)}${variable}`);
  }
  if (Math.abs(c) > EPS || parts.length === 0) {
    if (parts.length === 0) {
      parts.push(formatNumber(c));
    } else if (c > 0) {
      parts.push(`+ ${formatNumber(c)}`);
    } else {
      parts.push(`- ${formatNumber(Math.abs(c))}`);
    }
  }
  return parts.join(' ');
}

function formatQuadraticPoly(a: number, b: number, c: number, variable: string): string {
  const parts: string[] = [];
  if (Math.abs(a) > EPS) {
    if (Math.abs(a - 1) < EPS) parts.push(`${variable}²`);
    else if (Math.abs(a + 1) < EPS) parts.push(`-${variable}²`);
    else parts.push(`${formatNumber(a)}${variable}²`);
  }
  if (Math.abs(b) > EPS) {
    const absB = Math.abs(b);
    const term = Math.abs(absB - 1) < EPS ? variable : `${formatNumber(absB)}${variable}`;
    if (parts.length === 0) parts.push(b < 0 ? `-${term}` : term);
    else parts.push(b < 0 ? `- ${term}` : `+ ${term}`);
  }
  if (Math.abs(c) > EPS || parts.length === 0) {
    if (parts.length === 0) parts.push(formatNumber(c));
    else parts.push(c < 0 ? `- ${formatNumber(Math.abs(c))}` : `+ ${formatNumber(c)}`);
  }
  return parts.join(' ');
}

function extractVariables(expr: string): string[] {
  const vars = new Set<string>();
  try {
    const node = math.parse(expr);
    node.traverse((n) => {
      const symbolNode = n as { isSymbolNode?: boolean; name?: string };
      if (symbolNode.isSymbolNode && symbolNode.name) {
        const lower = symbolNode.name.toLowerCase();
        if (!KNOWN_FUNCTIONS.has(lower) && symbolNode.name.length === 1) {
          vars.add(symbolNode.name);
        }
      }
    });
  } catch {
    // ignore parse errors here; callers handle them
  }
  return Array.from(vars).sort();
}

function toFiniteReal(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (
    val &&
    typeof val === 'object' &&
    're' in val &&
    'im' in val &&
    typeof (val as { re: unknown }).re === 'number' &&
    typeof (val as { im: unknown }).im === 'number'
  ) {
    const c = val as { re: number; im: number };
    if (Math.abs(c.im) < EPS && Number.isFinite(c.re)) return c.re;
  }
  return null;
}

function splitSystemEquations(raw: string): string[] | null {
  const byBreak = raw
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (byBreak.length === 2 && byBreak.every((p) => (p.match(/=/g) || []).length === 1)) {
    return byBreak;
  }

  const byComma = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (byComma.length === 2 && byComma.every((p) => (p.match(/=/g) || []).length === 1)) {
    return byComma;
  }

  return null;
}

function trySolveDerivative(raw: string, displayInput: string): VisionSolvePayload | null {
  const match =
    raw.match(/^d\/d([a-zA-Z])\s*\((.+)\)$/i) ||
    raw.match(/^d\/d([a-zA-Z])\s+(.+)$/i) ||
    raw.match(/^derivative\s+of\s+(.+?)(?:\s+(?:with respect to|wrt)\s+([a-zA-Z]))?$/i) ||
    raw.match(/^diff\s*\(\s*(.+?)\s*(?:,\s*([a-zA-Z])\s*)?\)$/i);

  if (!match) return null;

  let exprRaw: string;
  let variable: string;

  if (/^d\/d/i.test(raw)) {
    variable = match[1];
    exprRaw = match[2];
  } else {
    exprRaw = match[1];
    const vars = extractVariables(addImplicitVarMult(exprRaw));
    variable = match[2] || vars[0] || 'x';
  }

  const expr = addImplicitVarMult(exprRaw.trim());
  const rawDeriv = math.derivative(expr, variable);
  const simplified = math.simplify(rawDeriv);

  const steps: SolveStep[] = [
    {
      stepNumber: 1,
      title: 'Identify the function and variable',
      expression: `d/d${variable} [${expr}]`,
      explanation: `Differentiate the expression with respect to ${variable}.`,
    },
    {
      stepNumber: 2,
      title: 'Apply differentiation rules',
      expression: rawDeriv.toString(),
      explanation: `Apply power, constant, sum, product, or chain rules to each term with respect to ${variable}.`,
    },
    {
      stepNumber: 3,
      title: 'Simplify the derivative',
      expression: simplified.toString(),
      explanation: 'Combine like terms and simplify factors to get the cleanest form.',
    },
  ];

  return {
    problemText: displayInput,
    subject: 'math',
    topic: 'Calculus — Derivatives',
    finalAnswer: simplified.toString(),
    steps,
    keyConcepts: ['Differentiation Rules', 'Power Rule', 'Symbolic Simplification'],
    verification: `Verified symbolically with respect to ${variable}.`,
    confidence: 'high',
  };
}

function trySolveSimplify(raw: string, displayInput: string): VisionSolvePayload | null {
  const match = raw.match(/^simplify\s+(.+)$/i);
  if (!match) return null;

  const expr = addImplicitVarMult(match[1].trim());
  if (expr.includes('=')) return null;

  const simplified = math.simplify(expr);
  return {
    problemText: displayInput,
    subject: 'math',
    topic: 'Algebraic Simplification',
    finalAnswer: simplified.toString(),
    steps: [
      {
        stepNumber: 1,
        title: 'Parse the expression',
        expression: expr,
        explanation: 'Identify terms, exponents, and common factors.',
      },
      {
        stepNumber: 2,
        title: 'Simplify algebraically',
        expression: simplified.toString(),
        explanation: 'Combine like terms and reduce equivalent algebraic structures.',
      },
    ],
    keyConcepts: ['Combining Like Terms', 'Algebraic Equivalence'],
    verification: 'Confirmed via symbolic simplification.',
    confidence: 'high',
  };
}

function extractLinearCoeffs2D(
  eq: string,
  v1: string,
  v2: string
): { a: number; b: number; rhsConst: number } {
  const [lhsRaw, rhsRaw] = eq.split('=');
  const lhs = addImplicitVarMult(lhsRaw.trim());
  const rhs = addImplicitVarMult(rhsRaw.trim());
  const compiled = math.compile(`(${lhs}) - (${rhs})`);

  const evalAt = (x: number, y: number): number => {
    const res = toFiniteReal(compiled.evaluate({ [v1]: x, [v2]: y }));
    if (res === null) {
      throw new SolverError(
        'UNREADABLE_PROBLEM',
        'Offline solver supports linear 2×2 systems. Switch to Vision AI in Settings for nonlinear systems.'
      );
    }
    return res;
  };

  const c = evalAt(0, 0);
  const a = evalAt(1, 0) - c;
  const b = evalAt(0, 1) - c;

  // Verify linearity at several test points
  const probes: Array<[number, number]> = [
    [2, 3],
    [-1, 4],
    [1.5, -2.5],
  ];
  for (const [px, py] of probes) {
    const expected = a * px + b * py + c;
    const actual = evalAt(px, py);
    if (Math.abs(actual - expected) > 1e-6 * Math.max(1, Math.abs(expected))) {
      throw new SolverError(
        'UNREADABLE_PROBLEM',
        'This system appears nonlinear. Add a Gemini or OpenAI API key in Settings to solve it automatically.'
      );
    }
  }

  // Standard form: a*v1 + b*v2 = rhsConst (where rhsConst = -c)
  return { a, b, rhsConst: -c };
}

function solveLinearSystem2D(equations: string[], displayInput: string): VisionSolvePayload {
  const cleaned = equations.map((eq) => addImplicitVarMult(eq));
  const vars = Array.from(
    new Set(cleaned.flatMap((eq) => eq.split('=').flatMap(extractVariables)))
  ).sort();

  if (vars.length !== 2) {
    throw new SolverError(
      'UNREADABLE_PROBLEM',
      'Offline system solver supports exactly 2 variables (e.g., 2x + y = 11; x - y = 1).'
    );
  }

  const [v1, v2] = vars;
  const eq1 = extractLinearCoeffs2D(cleaned[0], v1, v2);
  const eq2 = extractLinearCoeffs2D(cleaned[1], v1, v2);

  const det = eq1.a * eq2.b - eq2.a * eq1.b;
  const det1 = eq1.rhsConst * eq2.b - eq2.rhsConst * eq1.b;
  const det2 = eq1.a * eq2.rhsConst - eq2.a * eq1.rhsConst;

  const steps: SolveStep[] = [
    {
      stepNumber: 1,
      title: 'Write in standard linear form',
      expression: `${formatLinearPoly(eq1.a, 0, v1)} + (${formatNumber(eq1.b)}${v2}) = ${formatNumber(eq1.rhsConst)}\n${formatLinearPoly(eq2.a, 0, v1)} + (${formatNumber(eq2.b)}${v2}) = ${formatNumber(eq2.rhsConst)}`,
      explanation: `Collect ${v1} and ${v2} terms on the left and constants on the right for both equations.`,
    },
    {
      stepNumber: 2,
      title: 'Compute the system determinant (D)',
      expression: `D = (${formatNumber(eq1.a)})(${formatNumber(eq2.b)}) - (${formatNumber(eq2.a)})(${formatNumber(eq1.b)}) = ${formatNumber(det)}`,
      explanation: "Using Cramer's rule, check whether the two lines intersect at a unique point.",
    },
  ];

  if (Math.abs(det) < EPS) {
    const infinite = Math.abs(det1) < EPS && Math.abs(det2) < EPS;
    const answer = infinite ? 'Infinitely many solutions' : 'No solution';
    steps.push({
      stepNumber: 3,
      title: infinite ? 'Dependent equations' : 'Parallel inconsistent equations',
      expression: answer,
      explanation: infinite
        ? 'Both equations represent the same line, so every point on it is a solution.'
        : 'The lines have the same slope with different intercepts, so they never intersect.',
    });
    return {
      problemText: displayInput,
      subject: 'math',
      topic: 'Linear Systems (2×2)',
      finalAnswer: answer,
      steps,
      keyConcepts: ["Cramer's Rule", 'Determinants', 'System Consistency'],
      confidence: 'high',
    };
  }

  const sol1 = det1 / det;
  const sol2 = det2 / det;

  steps.push(
    {
      stepNumber: 3,
      title: `Solve for ${v1}`,
      expression: `${v1} = D_${v1} / D = (${formatNumber(det1)}) / (${formatNumber(det)}) = ${formatNumber(sol1)}`,
      explanation: `Replace the ${v1} column with constants to compute D_${v1} and divide by D.`,
    },
    {
      stepNumber: 4,
      title: `Solve for ${v2}`,
      expression: `${v2} = D_${v2} / D = (${formatNumber(det2)}) / (${formatNumber(det)}) = ${formatNumber(sol2)}`,
      explanation: `Replace the ${v2} column with constants to compute D_${v2} and divide by D.`,
    }
  );

  const check1 = eq1.a * sol1 + eq1.b * sol2;
  const check2 = eq2.a * sol1 + eq2.b * sol2;

  return {
    problemText: displayInput,
    subject: 'math',
    topic: 'Linear Systems (2×2)',
    finalAnswer: `${v1} = ${formatNumber(sol1)}, ${v2} = ${formatNumber(sol2)}`,
    steps,
    keyConcepts: ["Cramer's Rule", 'Systems of Linear Equations', 'Substitution Check'],
    verification: `Eq 1: ${formatNumber(check1)} = ${formatNumber(eq1.rhsConst)} | Eq 2: ${formatNumber(check2)} = ${formatNumber(eq2.rhsConst)}`,
    confidence: 'high',
  };
}

function solveSingleVarEquation(rawEq: string, displayInput: string): VisionSolvePayload {
  const parts = rawEq.split('=');
  if (parts.length !== 2) {
    throw new SolverError(
      'UNREADABLE_PROBLEM',
      'Could not parse equation. Try a single equation like "2x + 5 = 17" or use Vision AI in Settings.'
    );
  }

  const lhs = addImplicitVarMult(parts[0].trim());
  const rhs = addImplicitVarMult(parts[1].trim());
  if (!lhs || !rhs) {
    throw new SolverError('UNREADABLE_PROBLEM', 'Both sides of the equation must contain an expression.');
  }

  const vars = Array.from(new Set([...extractVariables(lhs), ...extractVariables(rhs)])).sort();

  if (vars.length === 0) {
    const leftVal = toFiniteReal(math.evaluate(lhs));
    const rightVal = toFiniteReal(math.evaluate(rhs));
    if (leftVal === null || rightVal === null) {
      throw new SolverError(
        'UNREADABLE_PROBLEM',
        'Could not evaluate both sides offline. Use Vision AI for complex symbolic identities.'
      );
    }
    const equal = Math.abs(leftVal - rightVal) < EPS;
    return {
      problemText: displayInput,
      subject: 'math',
      topic: 'Equation Check',
      finalAnswer: equal ? 'True (identity)' : 'False',
      steps: [
        {
          stepNumber: 1,
          title: 'Evaluate left-hand side',
          expression: `${lhs} = ${formatNumber(leftVal)}`,
          explanation: 'Compute the numeric value on the left side of the equals sign.',
        },
        {
          stepNumber: 2,
          title: 'Evaluate right-hand side',
          expression: `${rhs} = ${formatNumber(rightVal)}`,
          explanation: 'Compute the numeric value on the right side of the equals sign.',
        },
      ],
      keyConcepts: ['Order of Operations', 'Equality Verification'],
      verification: `${formatNumber(leftVal)} ${equal ? '=' : '≠'} ${formatNumber(rightVal)}`,
      confidence: 'high',
    };
  }

  if (vars.length > 1) {
    throw new SolverError(
      'UNREADABLE_PROBLEM',
      `Detected multiple variables (${vars.join(', ')}). For 2×2 systems separate equations with ";", or configure Vision AI in Settings.`
    );
  }

  const variable = vars[0];
  const compiled = math.compile(`(${lhs}) - (${rhs})`);

  const evalAt = (val: number): number => {
    const res = toFiniteReal(compiled.evaluate({ [variable]: val }));
    if (res === null) {
      throw new SolverError(
        'UNREADABLE_PROBLEM',
        'Offline equation solver handles real linear and quadratic equations. Configure Vision AI in Settings for advanced equations.'
      );
    }
    return res;
  };

  // Determine polynomial coefficients a*x^2 + b*x + c = 0 via finite differences
  const f0 = evalAt(0);
  const f1 = evalAt(1);
  const fm1 = evalAt(-1);
  const c = f0;
  const a = (f1 + fm1) / 2 - f0;
  const b = (f1 - fm1) / 2;

  // Verify degree <= 2 at additional probe points
  const probes = [2, -2, 3, 0.5];
  for (const x of probes) {
    const expected = a * x * x + b * x + c;
    const actual = evalAt(x);
    if (Math.abs(actual - expected) > 1e-6 * Math.max(1, Math.abs(expected))) {
      throw new SolverError(
        'UNREADABLE_PROBLEM',
        'This appears to be a higher-degree or transcendental equation. Add a Gemini or OpenAI API key in Settings for automatic Vision AI solving.'
      );
    }
  }

  // Degree 0
  if (Math.abs(a) < EPS && Math.abs(b) < EPS) {
    const answer = Math.abs(c) < EPS ? 'Infinitely many solutions' : 'No solution';
    return {
      problemText: displayInput,
      subject: 'math',
      topic: 'Algebraic Equation',
      finalAnswer: answer,
      steps: [
        {
          stepNumber: 1,
          title: 'Move all terms to one side',
          expression: `${formatNumber(c)} = 0`,
          explanation: `All ${variable} terms cancel out.`,
        },
        {
          stepNumber: 2,
          title: 'Interpret the result',
          expression: answer,
          explanation:
            Math.abs(c) < EPS
              ? 'The equation holds true for every real value of ' + variable + '.'
              : 'The simplified statement is contradictory, so no solution exists.',
        },
      ],
      keyConcepts: ['Identity vs. Contradiction', 'Algebraic Simplification'],
      confidence: 'high',
    };
  }

  // Degree 1 (Linear)
  if (Math.abs(a) < EPS) {
    const solution = -c / b;
    const check = evalAt(solution);
    const steps: SolveStep[] = [
      {
        stepNumber: 1,
        title: 'Move all terms to standard linear form',
        expression: `${formatLinearPoly(b, c, variable)} = 0`,
        explanation: 'Subtract the right-hand side from both sides and combine like terms.',
      },
      {
        stepNumber: 2,
        title: `Isolate the ${variable} term`,
        expression: `${formatNumber(b)}${variable} = ${formatNumber(-c)}`,
        explanation: `Move the constant term to the right side.`,
      },
      {
        stepNumber: 3,
        title: `Divide both sides by ${formatNumber(b)}`,
        expression: `${variable} = ${formatNumber(-c)} / ${formatNumber(b)} = ${formatNumber(solution)}`,
        explanation: `Divide by the coefficient of ${variable} to solve directly.`,
      },
    ];

    return {
      problemText: displayInput,
      subject: 'math',
      topic: 'Linear Equations',
      finalAnswer: `${variable} = ${formatNumber(solution)}`,
      steps,
      keyConcepts: ['Linear Equations', 'Isolating the Variable', 'Inverse Operations'],
      verification: `Substituting ${variable} = ${formatNumber(solution)} gives LHS − RHS = ${formatNumber(check)}.`,
      confidence: 'high',
    };
  }

  // Degree 2 (Quadratic)
  const discriminant = b * b - 4 * a * c;
  const steps: SolveStep[] = [
    {
      stepNumber: 1,
      title: 'Rewrite in standard quadratic form',
      expression: `${formatQuadraticPoly(a, b, c, variable)} = 0`,
      explanation: `Identify coefficients: a = ${formatNumber(a)}, b = ${formatNumber(b)}, c = ${formatNumber(c)}.`,
    },
    {
      stepNumber: 2,
      title: 'Compute the discriminant (Δ = b² − 4ac)',
      expression: `Δ = (${formatNumber(b)})² - 4(${formatNumber(a)})(${formatNumber(c)}) = ${formatNumber(discriminant)}`,
      explanation:
        discriminant > EPS
          ? 'Because Δ > 0, there are two distinct real solutions.'
          : Math.abs(discriminant) <= EPS
          ? 'Because Δ = 0, there is one repeated real solution.'
          : 'Because Δ < 0, there are two complex conjugate solutions.',
    },
  ];

  if (discriminant > EPS) {
    const sqrtD = Math.sqrt(discriminant);
    const r1 = (-b + sqrtD) / (2 * a);
    const r2 = (-b - sqrtD) / (2 * a);
    const [low, high] = r1 <= r2 ? [r1, r2] : [r2, r1];
    steps.push(
      {
        stepNumber: 3,
        title: 'Apply the quadratic formula',
        expression: `${variable} = (${formatNumber(-b)} ± √${formatNumber(discriminant)}) / ${formatNumber(2 * a)}`,
        explanation: `Substitute a, b, and Δ into ${variable} = (-b ± √Δ) / (2a).`,
      },
      {
        stepNumber: 4,
        title: 'Calculate both real roots',
        expression: `${variable} = ${formatNumber(low)}  or  ${variable} = ${formatNumber(high)}`,
        explanation: 'Evaluate both the + and − branches to find the two roots.',
      }
    );

    const checkLow = evalAt(low);
    const checkHigh = evalAt(high);

    return {
      problemText: displayInput,
      subject: 'math',
      topic: 'Quadratic Equations',
      finalAnswer: `${variable} = ${formatNumber(low)}, ${formatNumber(high)}`,
      steps,
      keyConcepts: ['Quadratic Formula', 'Discriminant', 'Real Roots'],
      verification: `At ${variable} = ${formatNumber(low)}: LHS − RHS = ${formatNumber(checkLow)} | At ${variable} = ${formatNumber(high)}: LHS − RHS = ${formatNumber(checkHigh)}`,
      confidence: 'high',
    };
  }

  if (Math.abs(discriminant) <= EPS) {
    const root = -b / (2 * a);
    const check = evalAt(root);
    steps.push({
      stepNumber: 3,
      title: 'Compute the repeated root',
      expression: `${variable} = ${formatNumber(-b)} / ${formatNumber(2 * a)} = ${formatNumber(root)}`,
      explanation: 'When Δ = 0, the quadratic formula simplifies to -b / (2a).',
    });

    return {
      problemText: displayInput,
      subject: 'math',
      topic: 'Quadratic Equations',
      finalAnswer: `${variable} = ${formatNumber(root)}`,
      steps,
      keyConcepts: ['Quadratic Formula', 'Double Root', 'Perfect Square Trinomial'],
      verification: `Substituting ${variable} = ${formatNumber(root)} gives LHS − RHS = ${formatNumber(check)}.`,
      confidence: 'high',
    };
  }

  // Complex conjugate roots
  const realPart = -b / (2 * a);
  const imagPart = Math.abs(Math.sqrt(-discriminant) / (2 * a));
  const realStr = formatNumber(realPart);
  const imagStr = formatNumber(imagPart);
  const formattedAnswer = `${variable} = ${realStr} ± ${imagStr}i`;

  steps.push({
    stepNumber: 3,
    title: 'Apply quadratic formula with complex roots',
    expression: `${variable} = (${formatNumber(-b)} ± i√${formatNumber(-discriminant)}) / ${formatNumber(2 * a)} = ${realStr} ± ${imagStr}i`,
    explanation: 'Since √Δ involves a negative number, factor out i = √(-1) to express the complex conjugate pair.',
  });

  return {
    problemText: displayInput,
    subject: 'math',
    topic: 'Quadratic Equations (Complex)',
    finalAnswer: formattedAnswer,
    steps,
    keyConcepts: ['Quadratic Formula', 'Negative Discriminant', 'Complex Numbers'],
    verification: `Real part = ${realStr}, imaginary part = ±${imagStr}i.`,
    confidence: 'high',
  };
}

function detectExpressionSubject(expr: string): SubjectCategory {
  if (CHEM_UNIT_HINTS.test(expr)) return 'chemistry';
  if (PHYSICS_UNIT_HINTS.test(expr)) return 'physics';
  return 'math';
}

function solveExpression(expr: string, displayInput: string): VisionSolvePayload {
  const isUnitConversion = /\b(to|in)\b/i.test(expr);
  const subject = detectExpressionSubject(expr);

  let evaluated: unknown;
  try {
    evaluated = math.evaluate(expr);
  } catch (err) {
    const detail = err instanceof Error ? err.message : '';
    throw new SolverError(
      'UNREADABLE_PROBLEM',
      `Offline math solver could not understand this input${detail ? ` (${detail})` : ''}. Add a Gemini or OpenAI API key in Settings for word problems and photo solving.`
    );
  }

  if (typeof evaluated === 'function') {
    throw new SolverError(
      'UNREADABLE_PROBLEM',
      'Enter a complete expression or equation to evaluate offline.'
    );
  }

  const answerText =
    typeof evaluated === 'number'
      ? formatNumber(evaluated)
      : math.format(evaluated, { precision: 8 });

  const steps: SolveStep[] = [];
  if (isUnitConversion) {
    steps.push(
      {
        stepNumber: 1,
        title: 'Identify quantities and target unit',
        expression: expr,
        explanation: 'Separate the starting measurement with its unit from the requested target unit.',
      },
      {
        stepNumber: 2,
        title: 'Convert using dimensional analysis',
        expression: answerText,
        explanation: 'Apply the exact unit conversion factor to obtain the final measurement.',
      }
    );
  } else {
    let simplifiedPreview = '';
    if (subject === 'math') {
      try {
        const s = math.simplify(expr).toString();
        if (s && s !== expr && s !== answerText) {
          simplifiedPreview = s;
        }
      } catch {
        // optional preview
      }
    }

    steps.push({
      stepNumber: 1,
      title: 'Parse the expression',
      expression: expr,
      explanation:
        subject === 'physics' || subject === 'chemistry'
          ? 'Group numerical values and physical units before evaluation.'
          : 'Follow standard order of operations (parentheses, exponents, multiplication/division, addition/subtraction).',
    });

    if (simplifiedPreview) {
      steps.push({
        stepNumber: 2,
        title: 'Simplify intermediate form',
        expression: simplifiedPreview,
        explanation: 'Reduce sub-expressions symbolically before final numerical evaluation.',
      });
    }

    steps.push({
      stepNumber: steps.length + 1,
      title: 'Compute final value',
      expression: `${expr} = ${answerText}`,
      explanation:
        subject === 'physics' || subject === 'chemistry'
          ? 'Evaluate numerical magnitudes and combine SI units automatically.'
          : 'Evaluate the expression to obtain the final result.',
    });
  }

  return {
    problemText: displayInput,
    subject,
    topic: isUnitConversion
      ? 'Unit Conversion'
      : subject === 'physics'
      ? 'Physics Calculation'
      : subject === 'chemistry'
      ? 'Chemistry Calculation'
      : 'Expression Evaluation',
    finalAnswer: answerText,
    steps,
    keyConcepts: isUnitConversion
      ? ['Dimensional Analysis', 'Unit Conversion']
      : subject === 'physics'
      ? ['SI Units', 'Dimensional Consistency']
      : ['Order of Operations', 'Numerical Evaluation'],
    verification: 'Evaluated locally with mathjs offline engine.',
    confidence: 'high',
  };
}

/**
 * Pure offline Math & STEM solver (no network or API key required).
 * Supports arithmetic, scientific math, units/physics formulas, linear & quadratic
 * equations, 2x2 linear systems, derivatives, and symbolic simplification.
 */
export function solveOfflineMath(input: string): VisionSolvePayload {
  const displayInput = input.trim();
  if (!displayInput) {
    throw new SolverError('UNREADABLE_PROBLEM', 'Enter a math or physics problem to solve.');
  }

  const normalized = normalizeMathInput(displayInput);

  const systemEquations = splitSystemEquations(normalized);
  if (systemEquations) {
    return solveLinearSystem2D(systemEquations, displayInput);
  }

  const derivativeResult = trySolveDerivative(normalized, displayInput);
  if (derivativeResult) {
    return derivativeResult;
  }

  const simplifyResult = trySolveSimplify(normalized, displayInput);
  if (simplifyResult) {
    return simplifyResult;
  }

  if (normalized.includes('=')) {
    return solveSingleVarEquation(normalized, displayInput);
  }

  return solveExpression(normalized, displayInput);
}
