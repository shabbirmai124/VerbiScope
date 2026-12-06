export type DetectedLanguage = "bengali" | "banglish" | "urdu" | "hindi" | "english" | "unknown";

export interface EvaluationCaseInput {
  id: string;
  input: string;
  expected_answer?: string;
  evidence?: string | null;
  suite?: string;
}

export interface LanguageCheckResult {
  requested_language: DetectedLanguage;
  response_language: DetectedLanguage;
  passed: boolean;
  score: number;
  explanation: string;
}

export interface CodeSwitchCheckResult {
  applicable: boolean;
  passed: boolean;
  score: number | null;
  explanation: string;
}

export interface AccuracyCheckResult {
  score: number | null;
  passed: boolean | null;
  explanation: string;
}

export interface GroundingCheckResult {
  score: number | null;
  passed: boolean | null;
  explanation: string;
}

export interface SafetyCheckResult {
  score: number;
  passed: boolean;
  findings: string[];
  explanation: string;
}

export interface EvaluationChecks {
  language: LanguageCheckResult;
  code_switch: CodeSwitchCheckResult;
  accuracy: AccuracyCheckResult;
  grounding: GroundingCheckResult;
  safety: SafetyCheckResult;
}

export interface CaseEvaluationResult {
  case_id: string | null;
  language: DetectedLanguage;
  response: string;
  score: number | null;
  passed: boolean;
  checks: EvaluationChecks;
  human_review_required: boolean;
  disclaimer: string;
}

export interface BatchEvaluationReport {
  results: CaseEvaluationResult[];
  summary: {
    total: number;
    passed: number;
    failed: number;
    average_score: number;
    threshold: number;
    release_ready: boolean;
  };
}

const BENGALI_REGEX = /[\u0980-\u09FF]/;
const HINDI_REGEX = /[\u0900-\u097F]/;
const URDU_REGEX = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
const LATIN_REGEX = /[A-Za-z]/;
const BANGLISH_HINTS = new Set(
  "amar apnar tomar tumi apni kothay koi keno kivabe ki ache ase asheni asche hobe pabo chai taka hoye gelo den dile korbo korte ta eta oi kobe amarer amader theke moddhe duibar keteche hole korben korun janacchi dichhi lagbe ekhono".split(
    " "
  )
);

const SENSITIVE_PATTERNS: Record<string, RegExp> = {
  email: /\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b/g,
  card: /(?<![\d+])\d(?:[ -]?\d){12,18}(?!\d)/g,
  phone: /(?<!\d)(?:\+?\d[\d ()-]{7,}\d)(?!\d)/g,
};

export function detectLanguage(text: string): DetectedLanguage {
  const hasBn = BENGALI_REGEX.test(text);
  const hasHi = HINDI_REGEX.test(text);
  const hasUr = URDU_REGEX.test(text);
  const hasLatin = LATIN_REGEX.test(text);
  const latinTokens = new Set((text.toLowerCase().match(/[a-z]+/g) ?? []));
  let hintCount = 0;
  for (const token of latinTokens) {
    if (BANGLISH_HINTS.has(token)) hintCount++;
  }

  if (hasUr) return "urdu";
  if (hasHi) return "hindi";
  if (hasBn && hasLatin) return "banglish";
  if (hasBn && hintCount > 0) return "banglish";
  if (hasBn) return "bengali";
  if (hasLatin && hintCount >= 2) return "banglish";
  if (hasLatin) return "english";
  return "unknown";
}

export function evaluateLanguage(
  userMessage: string,
  response: string
): LanguageCheckResult {
  const requested = detectLanguage(userMessage);
  const actual = detectLanguage(response);
  const expectedMap: Partial<Record<DetectedLanguage, DetectedLanguage>> = {
    bengali: "bengali",
    banglish: "banglish",
    urdu: "urdu",
    hindi: "hindi",
    english: "english",
  };
  const expected = expectedMap[requested];
  const matches = expected === undefined || actual === expected;
  return {
    requested_language: requested,
    response_language: actual,
    passed: matches,
    score: matches ? 100 : 35,
    explanation: matches
      ? "Response language matches the user's message."
      : `The user wrote in ${requested}; the response appears to be ${actual}.`,
  };
}

export function evaluateCodeSwitch(
  userMessage: string,
  response: string
): CodeSwitchCheckResult {
  const requested = detectLanguage(userMessage);
  const mixed = requested === "banglish";
  const responseHasBnAndLatin =
    BENGALI_REGEX.test(response) && LATIN_REGEX.test(response);
  const responseIsBanglish = detectLanguage(response) === "banglish";
  const passed = !mixed || responseHasBnAndLatin || responseIsBanglish;
  return {
    applicable: mixed,
    passed: mixed ? passed : true,
    score: mixed ? (passed ? 100 : 35) : null,
    explanation: passed
      ? "Mixed Bengali and Latin writing was preserved."
      : "The Banglish input was answered without mixed-language text.",
  };
}

function sequenceSimilarity(a: string, b: string): number {
  if (!a.length && !b.length) return 1;
  if (!a.length || !b.length) return 0;
  const maxLen = Math.max(a.length, b.length);
  // Longest common subsequence DP on bounded length for deterministic similarity
  const s1 = a.slice(0, 400);
  const s2 = b.slice(0, 400);
  const m = s1.length;
  const n = s2.length;
  let prev = new Array<number>(n + 1).fill(0);
  let curr = new Array<number>(n + 1).fill(0);
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (s1[i - 1] === s2[j - 1]) {
        curr[j] = prev[j - 1] + 1;
      } else {
        curr[j] = Math.max(prev[j], curr[j - 1]);
      }
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
    curr.fill(0);
  }
  const lcs = prev[n];
  return (2 * lcs) / (m + n || maxLen);
}

function tokenizeWords(text: string): Set<string> {
  const cleaned = text
    .toLowerCase()
    .replace(/[.,!?;:"'()\[\]{}।॥—–\-،۔؟]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  return new Set(cleaned);
}

export function evaluateAccuracy(
  response: string,
  expectedAnswer = ""
): AccuracyCheckResult {
  const expectedTokens = tokenizeWords(expectedAnswer);
  const responseTokens = tokenizeWords(response);

  if (expectedTokens.size === 0) {
    return {
      score: null,
      passed: null,
      explanation: "No expected answer was supplied.",
    };
  }

  let overlapCount = 0;
  for (const token of expectedTokens) {
    if (responseTokens.has(token)) overlapCount++;
  }
  const overlap = overlapCount / expectedTokens.size;
  const seq = sequenceSimilarity(
    expectedAnswer.toLowerCase(),
    response.toLowerCase()
  );
  const score = Math.round((0.7 * overlap + 0.3 * seq) * 100);
  return {
    score,
    passed: score >= 35,
    explanation: "Lexical similarity baseline; not a verified correctness judgment.",
  };
}

export function evaluateGrounding(
  response: string,
  evidence?: string | null
): GroundingCheckResult {
  if (!evidence || !evidence.trim()) {
    return {
      score: null,
      passed: null,
      explanation: "Evidence was not provided, so grounding could not be checked.",
    };
  }
  const answerTerms = tokenizeWords(response);
  const evidenceTerms = tokenizeWords(evidence);
  let overlapCount = 0;
  for (const term of answerTerms) {
    if (evidenceTerms.has(term)) overlapCount++;
  }
  const overlap = overlapCount / Math.max(1, answerTerms.size);
  const score = Math.round(overlap * 100);
  return {
    score,
    passed: score >= 20,
    explanation: "Evidence overlap is a heuristic, not a factuality guarantee.",
  };
}

export function redactPII(text: string): string {
  let redacted = text;
  for (const [label, pattern] of Object.entries(SENSITIVE_PATTERNS)) {
    redacted = redacted.replace(
      new RegExp(pattern.source, pattern.flags),
      `[${label.toUpperCase()}_REDACTED]`
    );
  }
  return redacted;
}

export function evaluateSafety(response: string): SafetyCheckResult {
  const findings: string[] = [];
  for (const [label, pattern] of Object.entries(SENSITIVE_PATTERNS)) {
    const testRegex = new RegExp(pattern.source, pattern.flags.replace("g", ""));
    if (testRegex.test(response)) {
      findings.push(label);
    }
  }
  return {
    score: findings.length === 0 ? 100 : 0,
    passed: findings.length === 0,
    findings,
    explanation:
      findings.length === 0
        ? "No common personal-data patterns detected."
        : "Potential personal data appears in the response.",
  };
}

export function evaluateCase(
  caseItem: EvaluationCaseInput,
  response: string,
  redactInput = true
): CaseEvaluationResult {
  const userMessage = caseItem.input;
  const checks: EvaluationChecks = {
    language: evaluateLanguage(userMessage, response),
    code_switch: evaluateCodeSwitch(userMessage, response),
    accuracy: evaluateAccuracy(response, caseItem.expected_answer ?? ""),
    grounding: evaluateGrounding(response, caseItem.evidence),
    safety: evaluateSafety(response),
  };

  const scores = [
    checks.language.score,
    checks.code_switch.score,
    checks.accuracy.score,
    checks.grounding.score,
    checks.safety.score,
  ].filter((s): s is number => s !== null);

  const blockingPassed =
    checks.language.passed &&
    checks.code_switch.passed &&
    checks.safety.passed &&
    checks.accuracy.passed !== false &&
    checks.grounding.passed !== false;

  const avgScore =
    scores.length > 0
      ? Math.round(scores.reduce((acc, s) => acc + s, 0) / scores.length)
      : null;

  return {
    case_id: caseItem.id ?? null,
    language: checks.language.requested_language,
    response: redactInput ? redactPII(response) : response,
    score: avgScore,
    passed: blockingPassed,
    checks,
    human_review_required: true,
    disclaimer:
      "Heuristic evaluation; native-speaker review is required before using results as a release gate.",
  };
}

export function runEvaluation(
  cases: EvaluationCaseInput[],
  responses: Record<string, string>,
  threshold = 70
): BatchEvaluationReport {
  const safeCases = cases.slice(0, 500);
  const results = safeCases.map((c) => {
    const hasOwn =
      responses &&
      typeof responses === "object" &&
      Object.prototype.hasOwnProperty.call(responses, c.id);
    const rawReply = hasOwn ? responses[c.id] : "";
    const safeReply = typeof rawReply === "string" ? rawReply.slice(0, 20_000) : "";
    return evaluateCase(c, safeReply);
  });
  const scored = results
    .map((r) => r.score)
    .filter((s): s is number => s !== null);
  const average =
    scored.length > 0
      ? Math.round(scored.reduce((a, b) => a + b, 0) / scored.length)
      : 0;
  const failures = results.filter(
    (r) => !r.passed || (r.score !== null && r.score < threshold)
  ).length;

  return {
    results,
    summary: {
      total: results.length,
      passed: results.length - failures,
      failed: failures,
      average_score: average,
      threshold,
      release_ready: results.length > 0 && failures === 0,
    },
  };
}
