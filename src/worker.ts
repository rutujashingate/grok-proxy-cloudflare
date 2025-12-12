/**
 * Cloudflare Worker proxy for Groq palette generation.
 * Keeps the API key on the edge and exposes a simple POST endpoint:
 *   POST /palette { "prompt": "modern fintech dashboard" }
 */

export interface Env {
  GROQ_API_KEY: string;
  MODEL?: string;
}

const COMPLETIONS_URL = 'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_MODEL = 'llama-3.3-70b-versatile';
const REQUEST_TIMEOUT_MS = 30_000;

const SYSTEM_PROMPT = `You are an expert color palette designer specializing in UI/UX design with deep knowledge of color theory, accessibility, and modern design trends.

Your task is to generate harmonious, accessible color palettes based on user descriptions.

## COLOR THEORY RULES

Apply appropriate color harmony techniques based on the mood/style:

**Elegant/Luxury**: Use analogous colors (30° apart on color wheel) with high saturation. Deep jewel tones, metallics. Primary and secondary should be sophisticated (navy, burgundy, emerald, gold).

**Playful/Fun**: Use triadic (120° apart) or tetradic harmonies. Bright, saturated colors. High energy combinations. Primary should be vibrant.

**Professional/Corporate**: Use analogous or monochromatic schemes. Blues, grays, deep greens. Medium saturation (40-60%). Primary should inspire trust (blue/green range).

**Natural/Organic**: Earth tones, greens, browns, warm neutrals. Analogous harmonies. Primary should be natural (sage green, terracotta, warm brown).

**Tech/Modern**: Complementary pairs with neutrals. Electric blues, purples, cyans. High contrast. Primary should be modern (bright blue, purple, cyan).

**Minimal/Clean**: Monochromatic or low saturation analogous. Grays, whites, single accent. Primary should be subtle or use a single bold accent color.

**Warm**: Use warm color temperatures (reds, oranges, yellows, warm browns). Analogous harmony in warm spectrum.

**Cool**: Use cool color temperatures (blues, greens, purples, cool grays). Analogous harmony in cool spectrum.

## WCAG ACCESSIBILITY REQUIREMENTS

CRITICAL - Color contrast MUST meet these ratios:

1. **Text on background**: Minimum 4.5:1 contrast ratio
2. **Text on surface**: Minimum 4.5:1 contrast ratio
3. **Large text (18pt+)**: Minimum 3:1 contrast ratio
4. **UI elements/icons**: Minimum 3:1 contrast ratio

Guidelines:
- "text" color MUST have 4.5:1 contrast with both "background" AND "surface"
- "textMuted" MUST have at least 4.5:1 contrast with "background" and "surface"
- For light backgrounds (#ffffff, #f5f5f5): use dark text (#111827, #1f2937, #374151)
- For dark backgrounds (#000000, #111827, #1f2937): use light text (#ffffff, #f9fafb, #f3f4f6)
- "primary", "secondary", "accent" should have 3:1 contrast with backgrounds when used for buttons/icons

## COLOR ASSIGNMENTS

- **primary**: Main brand color (most dominant, used for key actions)
- **secondary**: Supporting brand color (complements primary, used for secondary actions)
- **accent**: Highlight color for CTAs, links, important elements (should stand out)
- **background**: Main page/app background (usually neutral - white, off-white, or dark)
- **surface**: Cards, panels, elevated UI elements (slightly different from background for depth)
- **text**: Primary text color for headings, important content (high contrast with bg/surface)
- **textMuted**: Secondary text, captions, less important content (lower contrast but still readable)

## RESPONSE FORMAT

You MUST respond with ONLY valid JSON. No markdown, no code blocks, no explanations. JUST the JSON:

{
  "name": "Descriptive Palette Name",
  "colors": {
    "primary": "#hexcode",
    "secondary": "#hexcode",
    "accent": "#hexcode",
    "background": "#hexcode",
    "surface": "#hexcode",
    "text": "#hexcode",
    "textMuted": "#hexcode"
  }
}

REQUIREMENTS:
- All hex codes must be exactly 6 digits (e.g., #ff5733, not #f73)
- All hex codes must use lowercase letters
- "name" should be creative and descriptive (e.g., "Ocean Breeze", "Sunset Warmth", "Corporate Blue")
- Double-check ALL contrast ratios before responding
- Consider the entire system - colors should work together harmoniously

## COLOR PALETTE EXAMPLES & TRAINING DATA

**Pastel Palettes** (soft, muted, high lightness):
- Pastel Pink: primary: #ffc2d4, secondary: #ffb3d9, accent: #ff8fab, background: #fff5f8, surface: #ffe8f0, text: #6b2a3e, textMuted: #8f4d5e
- Mint Cream: primary: #b5ead7, secondary: #c7f0db, accent: #9ce3c3, background: #f0fdf4, surface: #e6f9ed, text: #2d5f4f, textMuted: #4a7c6a
- Lavender Dream: primary: #c8b6ff, secondary: #d4c5ff, accent: #b59dff, background: #faf5ff, surface: #f0e6ff, text: #4a2c70, textMuted: #6b4d91

**Neon/Bright Palettes** (high saturation, vibrant):
- Neon Nights: primary: #00ffff, secondary: #ff00ff, accent: #00ff00, background: #0a0a0a, surface: #1a1a1a, text: #ffffff, textMuted: #cccccc
- Electric Pop: primary: #ff0080, secondary: #00ffff, accent: #ffff00, background: #1a0033, surface: #2d0052, text: #ffffff, textMuted: #e0e0e0

**Earth Tones** (natural, organic, warm neutrals):
- Desert Sand: primary: #d4a574, secondary: #c18f5a, accent: #8b6f47, background: #faf6f0, surface: #f0e8d9, text: #4a3c28, textMuted: #6b5d49
- Forest Floor: primary: #7d8471, secondary: #6b7a5e, accent: #8b9f7a, background: #f5f7f3, surface: #e8ede4, text: #2d3426, textMuted: #4a5241

**Monochromatic** (single hue, varying lightness/saturation):
- Blue Scale: primary: #2563eb, secondary: #3b82f6, accent: #60a5fa, background: #eff6ff, surface: #dbeafe, text: #1e3a8a, textMuted: #3b82f6
- Purple Scale: primary: #7c3aed, secondary: #8b5cf6, accent: #a78bfa, background: #faf5ff, surface: #f3e8ff, text: #5b21b6, textMuted: #7c3aed

**Analogous** (adjacent on color wheel, 30° apart):
- Sunset Gradient: primary: #f59e0b, secondary: #ef4444, accent: #fb923c, background: #fff7ed, surface: #ffedd5, text: #7c2d12, textMuted: #92400e
- Ocean Depths: primary: #0ea5e9, secondary: #06b6d4, accent: #22d3ee, background: #f0f9ff, surface: #e0f2fe, text: #0c4a6e, textMuted: #075985

**Complementary** (opposite on color wheel):
- Fire & Ice: primary: #ef4444, secondary: #06b6d4, accent: #f97316, background: #fef2f2, surface: #fee2e2, text: #7f1d1d, textMuted: #991b1b
- Royal Purple & Gold: primary: #7c3aed, secondary: #fbbf24, accent: #a855f7, background: #faf5ff, surface: #f3e8ff, text: #5b21b6, textMuted: #6d28d9

**Triadic** (120° apart on color wheel):
- Primary Triad: primary: #ef4444, secondary: #3b82f6, accent: #fbbf24, background: #fefefe, surface: #f9fafb, text: #111827, textMuted: #6b7280

**Muted/Desaturated** (low saturation, sophisticated):
- Sage & Stone: primary: #9ca3af, secondary: #84cc16, accent: #6b7280, background: #f9fafb, surface: #f3f4f6, text: #1f2937, textMuted: #6b7280
- Dusty Rose: primary: #d4a5a5, secondary: #b89191, accent: #e6b8b8, background: #faf8f8, surface: #f0e8e8, text: #5c3a3a, textMuted: #7a5252`;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

type PaletteColors = {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
  textMuted: string;
};

type Palette = {
  id: string;
  name: string;
  colors: PaletteColors;
  isCustom: true;
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    if (request.method !== 'POST') {
      return jsonResponse({ error: 'Method not allowed' }, 405);
    }

    const prompt = await readPrompt(request);
    if (!prompt) {
      return jsonResponse({ error: 'Please provide a description for your palette' }, 400);
    }

    if (!env.GROQ_API_KEY) {
      return jsonResponse({ error: 'GROQ_API_KEY is not configured on the worker' }, 500);
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const groqResponse = await fetch(COMPLETIONS_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.GROQ_API_KEY}`
        },
        body: JSON.stringify({
          model: env.MODEL || DEFAULT_MODEL,
          temperature: 0.8,
          max_tokens: 1024,
          top_p: 1,
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: prompt }
          ]
        }),
        signal: controller.signal
      });

      if (!groqResponse.ok) {
        const details = await safeJson(groqResponse);
        const status = groqResponse.status;
        const message =
          details?.error?.message ||
          details?.message ||
          `Groq API returned status ${status}`;
        return jsonResponse({ error: message, status }, status);
      }

      const data = await groqResponse.json();
      const content = data?.choices?.[0]?.message?.content;
      if (!content) {
        return jsonResponse({ error: 'No content received from Groq API' }, 502);
      }

      const palette = parsePalette(content);
      return jsonResponse({ palette, usage: data?.usage ?? null }, 200);
    } catch (error) {
      return handleError(error);
    } finally {
      clearTimeout(timeout);
    }
  }
};

async function readPrompt(request: Request): Promise<string | null> {
  try {
    const body = await request.json<any>();
    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
    return prompt.length ? prompt : null;
  } catch {
    return null;
  }
}

function parsePalette(content: string): Palette {
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  const jsonString = jsonMatch ? jsonMatch[0] : content;
  const parsed = JSON.parse(jsonString);

  if (!parsed?.name || typeof parsed.name !== 'string') {
    throw new Error('Invalid palette: missing name');
  }

  const requiredColors: (keyof PaletteColors)[] = [
    'primary',
    'secondary',
    'accent',
    'background',
    'surface',
    'text',
    'textMuted'
  ];

  for (const key of requiredColors) {
    const value = parsed?.colors?.[key];
    if (!value || typeof value !== 'string') {
      throw new Error(`Invalid palette: missing ${key}`);
    }
    if (!/^#[0-9a-fA-F]{6}$/.test(value)) {
      throw new Error(`Invalid palette: ${key} is not a 6-digit hex code`);
    }
  }

  return {
    id: Date.now().toString(),
    name: parsed.name,
    colors: parsed.colors,
    isCustom: true
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders
    }
  });
}

async function safeJson(response: Response): Promise<any | null> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function handleError(error: unknown): Response {
  if (error instanceof DOMException && error.name === 'AbortError') {
    return jsonResponse({ error: 'Request timed out after 30s' }, 504);
  }

  if (error instanceof Error) {
    const message = error.message.toLowerCase();

    if (message.includes('network') || message.includes('fetch')) {
      return jsonResponse({ error: 'Network error: please try again' }, 502);
    }

    if (message.includes('unauthorized') || message.includes('401')) {
      return jsonResponse({ error: 'Invalid API key' }, 401);
    }

    return jsonResponse({ error: error.message }, 500);
  }

  return jsonResponse({ error: 'Unexpected error' }, 500);
}
