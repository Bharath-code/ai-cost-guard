# Contributing to ai-cost-guard

Thanks for your interest in contributing. This project follows an open-core model: the core library is MIT-licensed; we welcome code, docs, and feedback.

## How to contribute

- **Bug reports**: Open an issue with steps to reproduce, environment (Node version, OS), and expected vs actual behavior.
- **Feature ideas**: Open an issue describing the use case and proposed API or behavior. Align with the [Roadmap](./README.md#roadmap) where relevant.
- **Code / docs**: Fork, branch, make changes, run the checks below, then open a pull request.

## Development setup

```bash
git clone https://github.com/your-org/oss_library.git
cd oss_library
npm install
npm run typecheck
npm run build
npm run test
```

Use Node 18+ (20+ recommended).

## Before submitting a PR

1. **Typecheck**: `npm run typecheck`
2. **Build**: `npm run build`
3. **Tests**: `npm run test`
4. **Examples** (optional): `npm run example`, `npm run example:adapters`, `npm run example:monetization`

Keep the scope of a PR focused (one fix or one feature). For new APIs, add a short note in the PR and update the README or User Guide if user-facing.

## Areas that need help

- **Adapters**: Groq, Google AI, AWS Bedrock SDK adapters (same pattern as OpenAI/Anthropic).
- **Policy packs**: Presets for HIPAA/PCI/GDPR-style rules.
- **Docs**: Tutorials, blog posts, or translations.
- **Tests**: Edge cases for budget, policy, or ROI logic.

## Code style

- TypeScript with strict mode. No new `any` unless justified.
- Prefer small, testable functions. Export only what the public API needs.
- Use existing patterns (e.g. adapters in `src/adapters/`, tests next to behavior).

## License

By contributing, you agree that your contributions will be licensed under the same MIT license as the project.
