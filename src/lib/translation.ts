export type TranslationLanguage =
  | 'en'
  | 'bn'
  | 'hi'
  | 'ur'
  | 'ar'
  | 'es'
  | 'fr'
  | 'de'
  | 'pt'
  | 'tl'
  | 'id'
  | 'ja'
  | 'ko'
  | 'zh';

const SUPPORTED_LANGUAGES: TranslationLanguage[] = [
  'en', 'bn', 'hi', 'ur', 'ar',
  'es', 'fr', 'de', 'pt', 'tl',
  'id', 'ja', 'ko', 'zh'
];

export async function translateMessage(
  message: string,
  targetLanguage: TranslationLanguage,
  sourceLanguage: TranslationLanguage = 'auto' as TranslationLanguage
): Promise<string> {
  const text = message.trim();

  if (!text) {
    throw new Error('There is no text to translate.');
  }

  if (text.length > 4500) {
    throw new Error('Message is too long to translate.');
  }

  if (!SUPPORTED_LANGUAGES.includes(targetLanguage)) {
    throw new Error('Unsupported target language.');
  }

  const languagePair =
    sourceLanguage === 'auto'
      ? `autodetect|${targetLanguage}`
      : `${sourceLanguage}|${targetLanguage}`;

  const url = new URL(
    'https://api.mymemory.translated.net/get'
  );

  url.searchParams.set('q', text);
  url.searchParams.set('langpair', languagePair);

  const response = await fetch(url.toString());

  if (!response.ok) {
    throw new Error('Translation service is unavailable.');
  }

  const result = await response.json();

  if (result.responseStatus !== 200) {
    throw new Error(
      result.responseDetails || 'Translation failed.'
    );
  }

  const translatedText =
    result.responseData?.translatedText;

  if (!translatedText) {
    throw new Error('Could not translate this message.');
  }

  return translatedText;
}
