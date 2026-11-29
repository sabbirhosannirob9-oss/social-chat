import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

interface TranslateRequest {
  text?: string;
  message?: string;
  content?: string;
  targetLanguage?: string;
  targetLang?: string;
  sourceLanguage?: string;
  sourceLang?: string;
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const SUPPORTED_LANGUAGES = new Set([
  'en',
  'bn',
  'hi',
  'ur',
  'ar',
  'es',
  'fr',
  'de',
  'pt',
  'tl',
  'id',
  'ja',
  'ko',
  'zh'
]);

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json'
    }
  });
}

function normalizeLang(raw: unknown, allowAuto = false): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase().replace('_', '-').split('-')[0];
  if (allowAuto && cleaned === 'auto') return 'auto';
  return SUPPORTED_LANGUAGES.has(cleaned) ? cleaned : null;
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return jsonResponse({ error: 'Unauthorized request.' }, 401);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse(
        { error: 'Supabase server credentials are not configured.' },
        500
      );
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const token = authHeader.replace('Bearer ', '').trim();
    const { data: userData, error: userError } =
      await adminClient.auth.getUser(token);

    if (userError || !userData?.user) {
      return jsonResponse({ error: 'Invalid user token.' }, 401);
    }

    const body = (await req.json().catch(() => ({}))) as TranslateRequest;
    const rawText = body.text ?? body.message ?? body.content ?? '';
    const text = typeof rawText === 'string' ? rawText.trim() : '';

    if (!text) {
      return jsonResponse({ error: 'There is no text to translate.' }, 400);
    }

    if (text.length > 4500) {
      return jsonResponse(
        { error: 'Message is too long to translate.' },
        400
      );
    }

    const targetLanguage = normalizeLang(
      body.targetLanguage ?? body.targetLang,
      false
    );
    if (!targetLanguage) {
      return jsonResponse({ error: 'Unsupported target language.' }, 400);
    }

    const sourceLanguage =
      normalizeLang(body.sourceLanguage ?? body.sourceLang, true) || 'auto';

    // ঐচ্ছিক কাস্টম API থাকলে সেটি ব্যবহার, নইলে MyMemory API
    const customApiUrl = Deno.env.get('TRANSLATION_API_URL')?.trim();
    const customApiKey = Deno.env.get('TRANSLATION_API_KEY')?.trim();

    if (customApiUrl) {
      const customRes = await fetch(customApiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(customApiKey ? { Authorization: `Bearer ${customApiKey}` } : {})
        },
        body: JSON.stringify({
          text,
          targetLanguage,
          sourceLanguage
        })
      });

      if (customRes.ok) {
        const customJson = await customRes.json().catch(() => ({}));
        const translatedText =
          customJson?.translatedText ??
          customJson?.translated_text ??
          customJson?.translation;

        if (typeof translatedText === 'string' && translatedText.trim()) {
          return jsonResponse({
            translatedText: translatedText.trim(),
            targetLanguage,
            sourceLanguage
          });
        }
      }
    }

    const langpair =
      sourceLanguage === 'auto'
        ? `autodetect|${targetLanguage}`
        : `${sourceLanguage}|${targetLanguage}`;

    const url = new URL('https://api.mymemory.translated.net/get');
    url.searchParams.set('q', text);
    url.searchParams.set('langpair', langpair);

    const response = await fetch(url.toString());
    if (!response.ok) {
      return jsonResponse(
        { error: 'Translation service is unavailable.' },
        502
      );
    }

    const result = await response.json();
    if (result.responseStatus !== 200) {
      return jsonResponse(
        { error: result.responseDetails || 'Translation failed.' },
        400
      );
    }

    const translatedText = result.responseData?.translatedText;
    if (!translatedText || typeof translatedText !== 'string') {
      return jsonResponse(
        { error: 'Could not translate this message.' },
        502
      );
    }

    return jsonResponse({
      translatedText,
      targetLanguage,
      sourceLanguage
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Translation error occurred.';
    return jsonResponse({ error: message }, 500);
  }
});
