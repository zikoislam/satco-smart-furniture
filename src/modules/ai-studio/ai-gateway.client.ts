export type AIProviderType = 'AI_GATEWAY' | 'FAL' | 'GEMINI' | 'OPENAI' | 'FALLBACK';

export interface AIVisionClientConfig {
  provider: AIProviderType;
  apiKey?: string;
  modelName?: string;
}

export interface AIGeneratedImageResponse {
  imageUri: string | null;
  providerUsed: AIProviderType;
  fallbackReason?: string;
}

export interface AICommandRefinement {
  titleEn?: string;
  titleAr?: string;
  descriptionEn?: string;
  descriptionAr?: string;
  visualPrompt?: string;
}

const VERCEL_GATEWAY_BASE = 'https://ai-gateway.vercel.sh/v1';

function normalizeSecretEnv(raw: string | undefined, keyName: string): string | undefined {
  if (!raw) return undefined;
  let cleaned = raw.trim().replace(/^["']|["']$/g, '').trim();
  const prefixRe = new RegExp(`^${keyName}=`, 'i');
  cleaned = cleaned.replace(prefixRe, '').replace(/^Bearer\s+/i, '').trim();
  cleaned = cleaned.replace(/^["']|["']$/g, '').trim();
  return cleaned.length > 0 ? cleaned : undefined;
}

/**
 * Resolves the highest-priority configured AI provider from env variables.
 * Priority: AI_GATEWAY_API_KEY -> FAL_KEY -> GEMINI_API_KEY -> OPENAI_API_KEY -> FALLBACK
 */
export function detectVisionClientConfig(): AIVisionClientConfig {
  const gatewayKey =
    normalizeSecretEnv(process.env.AI_GATEWAY_API_KEY, 'AI_GATEWAY_API_KEY') ||
    normalizeSecretEnv(process.env.VERCEL_OIDC_TOKEN, 'VERCEL_OIDC_TOKEN');
  if (gatewayKey) {
    return {
      provider: 'AI_GATEWAY',
      apiKey: gatewayKey,
      modelName:
        process.env.AI_GATEWAY_IMAGE_MODEL?.trim() || 'google/gemini-2.5-flash-image',
    };
  }

  const falKey = normalizeSecretEnv(process.env.FAL_KEY, 'FAL_KEY');
  if (falKey) {
    return {
      provider: 'FAL',
      apiKey: falKey,
      modelName: process.env.FAL_IMAGE_MODEL?.trim() || 'fal-ai/flux/dev/image-to-image',
    };
  }

  const geminiKey = normalizeSecretEnv(process.env.GEMINI_API_KEY, 'GEMINI_API_KEY');
  if (geminiKey) {
    return {
      provider: 'GEMINI',
      apiKey: geminiKey,
      modelName: process.env.GEMINI_IMAGE_MODEL?.trim() || 'gemini-2.5-flash-image-preview',
    };
  }

  const openaiKey = normalizeSecretEnv(process.env.OPENAI_API_KEY, 'OPENAI_API_KEY');
  if (openaiKey) {
    return {
      provider: 'OPENAI',
      apiKey: openaiKey,
      modelName: process.env.OPENAI_MODEL?.trim() || 'gpt-image-1',
    };
  }

  return { provider: 'FALLBACK' };
}

/**
 * Extracts an image URL or data URI from heterogeneous chat/image API payloads.
 */
function extractImageUriFromPayload(data: any): string | null {
  // 1. Standard /v1/images/generations format
  const genFirst = data?.data?.[0];
  if (genFirst?.url && typeof genFirst.url === 'string') return genFirst.url;
  if (genFirst?.b64_json && typeof genFirst.b64_json === 'string') {
    return `data:image/png;base64,${genFirst.b64_json}`;
  }

  // 2. Chat completions multimodal image array (Vercel AI Gateway / Gemini Image)
  const msg = data?.choices?.[0]?.message;
  const images = msg?.images;
  if (Array.isArray(images) && images.length > 0) {
    const firstImg = images[0];
    if (typeof firstImg === 'string') return firstImg;
    if (firstImg?.image_url?.url) return firstImg.image_url.url;
    if (firstImg?.url) return firstImg.url;
  }

  // 3. Content parts array
  if (Array.isArray(msg?.content)) {
    for (const part of msg.content) {
      if (part?.type === 'image_url' && part?.image_url?.url) {
        return part.image_url.url;
      }
      if (part?.inlineData?.data) {
        const mime = part.inlineData.mimeType || 'image/png';
        return `data:${mime};base64,${part.inlineData.data}`;
      }
    }
  }

  // 4. Inline data URI inside markdown/string response
  if (typeof msg?.content === 'string') {
    const match = msg.content.match(/data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+/);
    if (match) return match[0];
  }

  // 5. Direct Google Gemini generateContent response
  const candidates = data?.candidates?.[0]?.content?.parts;
  if (Array.isArray(candidates)) {
    for (const part of candidates) {
      if (part?.inlineData?.data) {
        const mime = part.inlineData.mimeType || 'image/png';
        return `data:${mime};base64,${part.inlineData.data}`;
      }
    }
  }

  return null;
}

/**
 * Uses AI Gateway text/multimodal LLM to interpret user command into bilingual architectural title/description
 * plus an optimized photorealistic image prompt. Fails gracefully to null.
 */
export async function refineConceptCommandViaGateway(
  apiKey: string,
  params: {
    roomType: string;
    interiorStyle: string;
    budgetTier: string;
    userPrompt?: string;
    widthMm?: number;
    heightMm?: number;
    materialSummary?: string;
  }
): Promise<AICommandRefinement | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);

    const response = await fetch(`${VERCEL_GATEWAY_BASE}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: process.env.AI_GATEWAY_TEXT_MODEL?.trim() || 'google/gemini-2.5-flash',
        temperature: 0.4,
        messages: [
          {
            role: 'system',
            content:
              'You are a Senior Interior Architect at SATCO Saudi Smart Furniture (Jeddah). Respond ONLY with valid JSON containing keys: titleEn, titleAr, descriptionEn, descriptionAr, visualPrompt (a detailed 1-sentence photorealistic 8k interior architecture render prompt incorporating Egger wood panels, architectural LED lighting, and the exact user request).',
          },
          {
            role: 'user',
            content: JSON.stringify(params),
          },
        ],
      }),
    });

    clearTimeout(timeout);
    if (!response.ok) return null;

    const data = await response.json();
    const raw = data?.choices?.[0]?.message?.content;
    if (typeof raw !== 'string') return null;

    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;

    const parsed = JSON.parse(jsonMatch[0]);
    return {
      titleEn: typeof parsed.titleEn === 'string' ? parsed.titleEn : undefined,
      titleAr: typeof parsed.titleAr === 'string' ? parsed.titleAr : undefined,
      descriptionEn: typeof parsed.descriptionEn === 'string' ? parsed.descriptionEn : undefined,
      descriptionAr: typeof parsed.descriptionAr === 'string' ? parsed.descriptionAr : undefined,
      visualPrompt: typeof parsed.visualPrompt === 'string' ? parsed.visualPrompt : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Calls Vercel AI Gateway for photorealistic room generation OR multimodal photo in-painting.
 * Tries multimodal Gemini Image chat endpoint first (supports photo + mask editing!),
 * then falls back to /v1/images/generations for text-to-image if no photo was provided.
 */
export async function generateOrEditImageViaGateway(
  apiKey: string,
  options: {
    prompt: string;
    roomPhotoBase64?: string;
    maskBase64?: string;
    runtimeOidcToken?: string;
  }
): Promise<AIGeneratedImageResponse> {
  const imageModels = [
    process.env.AI_GATEWAY_IMAGE_MODEL?.trim() || 'google/gemini-2.5-flash-image',
    'google/gemini-3.1-flash-image',
    'google/gemini-3-pro-image',
  ];

  // Try configured key + Vercel request header OIDC token (x-vercel-oidc-token) + env OIDC token
  const envOidc = normalizeSecretEnv(process.env.VERCEL_OIDC_TOKEN, 'VERCEL_OIDC_TOKEN');
  const headerOidc = normalizeSecretEnv(options.runtimeOidcToken, 'VERCEL_OIDC_TOKEN');
  const authCandidates = Array.from(
    new Set([apiKey, headerOidc, envOidc].filter((v): v is string => Boolean(v)))
  );

  let lastErrorReason: string | undefined;

  for (const token of authCandidates) {
    let authRejected = false;

    // Step 1: Multimodal Image Generation / Editing via chat/completions
    for (const model of imageModels) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 32000);

        const contentParts: any[] = [{ type: 'text', text: options.prompt }];
        if (options.roomPhotoBase64) {
          contentParts.push({
            type: 'image_url',
            image_url: { url: options.roomPhotoBase64 },
          });
        }
        if (options.maskBase64) {
          contentParts.push({
            type: 'image_url',
            image_url: { url: options.maskBase64 },
          });
        }

        const response = await fetch(`${VERCEL_GATEWAY_BASE}/chat/completions`, {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            model,
            modalities: ['image', 'text'],
            messages: [{ role: 'user', content: contentParts }],
          }),
        });

        clearTimeout(timeout);

        if (response.ok) {
          const data = await response.json();
          const extracted = extractImageUriFromPayload(data);
          if (extracted) {
            return { imageUri: extracted, providerUsed: 'AI_GATEWAY' };
          }
          lastErrorReason = `AI Gateway (${model}) returned text without image output`;
        } else {
          const errText = await response.text().catch(() => '');
          lastErrorReason = `AI Gateway HTTP ${response.status}: ${errText.slice(0, 140)}`;
          if (response.status === 401 || response.status === 402 || response.status === 403) {
            authRejected = true;
            break;
          }
        }
      } catch (err: any) {
        lastErrorReason = err?.message || 'AI Gateway timeout or network failure';
      }
    }

    // Step 2: Dedicated Image Generation endpoint fallback on AI Gateway (text-to-image only)
    if (!authRejected && !options.roomPhotoBase64) {
      const dedicatedModels = ['bfl/flux-3-image', 'bfl/flux-2-pro', 'bfl/flux-pro-1.1', 'openai/gpt-image-1'];
      for (const model of dedicatedModels) {
        try {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 28000);

          const response = await fetch(`${VERCEL_GATEWAY_BASE}/images/generations`, {
            method: 'POST',
            signal: controller.signal,
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              model,
              prompt: options.prompt,
              n: 1,
              size: '1024x1024',
            }),
          });

          clearTimeout(timeout);
          if (response.ok) {
            const data = await response.json();
            const extracted = extractImageUriFromPayload(data);
            if (extracted) {
              return { imageUri: extracted, providerUsed: 'AI_GATEWAY' };
            }
          } else {
            const errText = await response.text().catch(() => '');
            lastErrorReason = `AI Gateway Images HTTP ${response.status}: ${errText.slice(0, 140)}`;
            if (response.status === 401 || response.status === 402 || response.status === 403) {
              break;
            }
          }
        } catch (err: any) {
          lastErrorReason = err?.message || 'AI Gateway image generation error';
        }
      }
    }
  }

  return {
    imageUri: null,
    providerUsed: 'FALLBACK',
    fallbackReason: lastErrorReason || 'AI Gateway did not return a rendered image',
  };
}

/**
 * Direct Google Gemini API image generation / editing (if GEMINI_API_KEY is configured directly).
 */
export async function generateOrEditImageViaGemini(
  apiKey: string,
  options: {
    prompt: string;
    roomPhotoBase64?: string;
    maskBase64?: string;
  }
): Promise<AIGeneratedImageResponse> {
  try {
    const model = process.env.GEMINI_IMAGE_MODEL?.trim() || 'gemini-2.5-flash-image-preview';
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    const parts: any[] = [{ text: options.prompt }];
    for (const b64 of [options.roomPhotoBase64, options.maskBase64]) {
      if (!b64) continue;
      const match = b64.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
      parts.push({
        inlineData: {
          mimeType: match?.[1] || 'image/jpeg',
          data: match?.[2] || b64,
        },
      });
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    const response = await fetch(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: { responseModalities: ['TEXT', 'IMAGE'] },
      }),
    });
    clearTimeout(timeout);

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      return {
        imageUri: null,
        providerUsed: 'FALLBACK',
        fallbackReason: `Gemini HTTP ${response.status}: ${errText.slice(0, 140)}`,
      };
    }

    const data = await response.json();
    const extracted = extractImageUriFromPayload(data);
    if (extracted) {
      return { imageUri: extracted, providerUsed: 'GEMINI' };
    }
    return {
      imageUri: null,
      providerUsed: 'FALLBACK',
      fallbackReason: 'Gemini returned no image payload',
    };
  } catch (err: any) {
    return {
      imageUri: null,
      providerUsed: 'FALLBACK',
      fallbackReason: err?.message || 'Gemini connection error',
    };
  }
}

/**
 * Direct OpenAI image generation / edit (if OPENAI_API_KEY is configured directly).
 */
export async function generateOrEditImageViaOpenAI(
  apiKey: string,
  options: {
    prompt: string;
    roomPhotoBase64?: string;
  }
): Promise<AIGeneratedImageResponse> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);

    const response = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL?.trim() || 'dall-e-3',
        prompt: options.prompt,
        n: 1,
        size: '1024x1024',
      }),
    });
    clearTimeout(timeout);

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      return {
        imageUri: null,
        providerUsed: 'FALLBACK',
        fallbackReason: `OpenAI HTTP ${response.status}: ${errText.slice(0, 140)}`,
      };
    }

    const data = await response.json();
    const extracted = extractImageUriFromPayload(data);
    if (extracted) {
      return { imageUri: extracted, providerUsed: 'OPENAI' };
    }
    return {
      imageUri: null,
      providerUsed: 'FALLBACK',
      fallbackReason: 'OpenAI returned no image URL',
    };
  } catch (err: any) {
    return {
      imageUri: null,
      providerUsed: 'FALLBACK',
      fallbackReason: err?.message || 'OpenAI connection error',
    };
  }
}
