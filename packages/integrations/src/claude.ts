import Anthropic from '@anthropic-ai/sdk';

/**
 * Claude-powered contract/document review. Sends a base64 PDF as a `document`
 * content block and constrains the output to a JSON schema so the result can be
 * persisted and rendered directly. Default model is Opus 4.8 (configurable in
 * Settings). Runs inside a Temporal activity.
 */

export const DEFAULT_REVIEW_MODEL = 'claude-opus-4-8';

export interface RiskFlag {
  severity: 'low' | 'medium' | 'high';
  clause: string;
  note: string;
}

export interface DocumentReviewResult {
  summary: string;
  parties: string[];
  effectiveDate: string;
  expiryDate: string;
  governingLaw: string;
  terminationSummary: string;
  keyObligations: string[];
  riskFlags: RiskFlag[];
}

export interface ReviewOutcome {
  result: DocumentReviewResult;
  model: string;
  tokensUsed: number;
}

const REVIEW_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    summary: { type: 'string' },
    parties: { type: 'array', items: { type: 'string' } },
    effectiveDate: { type: 'string' },
    expiryDate: { type: 'string' },
    governingLaw: { type: 'string' },
    terminationSummary: { type: 'string' },
    keyObligations: { type: 'array', items: { type: 'string' } },
    riskFlags: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          severity: { type: 'string', enum: ['low', 'medium', 'high'] },
          clause: { type: 'string' },
          note: { type: 'string' },
        },
        required: ['severity', 'clause', 'note'],
      },
    },
  },
  required: [
    'summary',
    'parties',
    'effectiveDate',
    'expiryDate',
    'governingLaw',
    'terminationSummary',
    'keyObligations',
    'riskFlags',
  ],
} as const;

function systemPrompt(docType: string): string {
  return [
    `You are a contracts analyst reviewing a ${docType}. Read the attached PDF and`,
    'produce a structured review. Be precise and conservative: only state facts',
    'present in the document. For riskFlags, surface unusual, one-sided, or',
    'high-exposure terms (auto-renewal, uncapped liability, broad indemnity,',
    'assignment, exclusivity, non-standard termination). Use empty strings/arrays',
    'when the document does not specify something — never invent values.',
  ].join(' ');
}

export interface ReviewInput {
  pdfBase64: string;
  docType: string;
  apiKey: string;
  model?: string;
}

/** Run a document review. Throws on API errors (Temporal retries the activity). */
export async function reviewDocument(input: ReviewInput): Promise<ReviewOutcome> {
  const client = new Anthropic({ apiKey: input.apiKey });
  const model = input.model ?? DEFAULT_REVIEW_MODEL;

  // The current API supports `adaptive` thinking + `output_config.format`; the
  // pinned SDK's request types lag, so build the params untyped and cast.
  const params = {
    model,
    max_tokens: 8000,
    thinking: { type: 'adaptive' },
    output_config: { format: { type: 'json_schema', schema: REVIEW_SCHEMA } },
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'document',
            source: { type: 'base64', media_type: 'application/pdf', data: input.pdfBase64 },
          },
          {
            type: 'text',
            text: `${systemPrompt(input.docType)}\n\nReturn only the structured review.`,
          },
        ],
      },
    ],
  };

  const message = await client.messages.create(
    params as unknown as Anthropic.MessageCreateParamsNonStreaming,
  );

  const text = message.content
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('');

  let result: DocumentReviewResult;
  try {
    result = JSON.parse(text) as DocumentReviewResult;
  } catch {
    throw new Error('Claude returned a non-JSON review payload');
  }

  return {
    result,
    model,
    tokensUsed: (message.usage?.input_tokens ?? 0) + (message.usage?.output_tokens ?? 0),
  };
}
