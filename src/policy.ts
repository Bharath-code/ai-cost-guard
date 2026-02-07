export type PolicySeverity = "warn" | "block";

export type PolicyRule = {
  code: string;
  description: string;
  pattern: RegExp;
  severity: PolicySeverity;
};

export type PolicyConfig = {
  rules?: PolicyRule[];
  maxPromptChars?: number;
  treatWarningsAsErrors?: boolean;
};

export type PolicyViolation = {
  code: string;
  message: string;
  severity: PolicySeverity;
  sample?: string;
};

const DEFAULT_RULES: PolicyRule[] = [
  {
    code: "SECRET_OPENAI_KEY",
    description: "Potential OpenAI key in prompt",
    pattern: /\bsk-[A-Za-z0-9]{20,}\b/g,
    severity: "block"
  },
  {
    code: "SECRET_AWS_ACCESS_KEY",
    description: "Potential AWS access key in prompt",
    pattern: /\bAKIA[0-9A-Z]{16}\b/g,
    severity: "block"
  },
  {
    code: "PII_SSN",
    description: "Potential US SSN detected",
    pattern: /\b\d{3}-\d{2}-\d{4}\b/g,
    severity: "warn"
  },
  {
    code: "PII_EMAIL",
    description: "Email address detected",
    pattern: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    severity: "warn"
  }
];

export function evaluatePromptPolicies(
  prompt: string,
  config: PolicyConfig = {}
): PolicyViolation[] {
  const violations: PolicyViolation[] = [];
  const rules = config.rules ?? DEFAULT_RULES;

  if (config.maxPromptChars && prompt.length > config.maxPromptChars) {
    violations.push({
      code: "PROMPT_TOO_LARGE",
      message: `Prompt length ${prompt.length} exceeds maxPromptChars ${config.maxPromptChars}.`,
      severity: "warn"
    });
  }

  for (const rule of rules) {
    const matches = Array.from(prompt.matchAll(rule.pattern));
    for (const match of matches) {
      const sample = match[0].slice(0, 24);
      violations.push({
        code: rule.code,
        message: rule.description,
        severity: rule.severity,
        sample
      });
    }
  }

  return violations;
}
