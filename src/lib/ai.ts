export interface AIRequestOptions {
  model?: string;
  max_tokens?: number;
  temperature?: number;
  jsonResponse?: boolean;
  useThinking?: boolean;
  thinkingLevel?: 'HIGH' | 'LOW';
}

export async function askAI(
  messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>,
  apiKey?: string,
  opts: AIRequestOptions = {}
): Promise<string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (apiKey) {
    if (apiKey.startsWith('gsk_')) {
      headers['X-Groq-Key'] = apiKey;
    } else if (apiKey.startsWith('AIza')) {
      headers['X-Gemini-Key'] = apiKey;
    } else {
      headers['X-Api-Key'] = apiKey;
    }
  }

  const res = await fetch('/api/ai', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      messages,
      model: opts.model || 'gemini-3.5-flash',
      max_tokens: opts.max_tokens,
      temperature: opts.temperature ?? 0.7,
      jsonResponse: opts.jsonResponse ?? false,
      useThinking: opts.useThinking ?? false,
      thinkingLevel: opts.thinkingLevel || 'HIGH',
    }),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `Server Error ${res.status}`);
  }

  const data = await res.json();
  return data.content || '';
}

export async function askAIJSON<T = any>(
  messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>,
  apiKey?: string,
  opts: AIRequestOptions = {}
): Promise<T> {
  const raw = await askAI(messages, apiKey, { ...opts, jsonResponse: true, temperature: opts.temperature ?? 0.3 });
  try {
    const cleaned = raw.replace(/```json|```/gi, '').trim();
    return JSON.parse(cleaned);
  } catch (err) {
    console.error('Failed to parse AI JSON response:', raw);
    throw new Error('Received invalid JSON structure from AI');
  }
}
