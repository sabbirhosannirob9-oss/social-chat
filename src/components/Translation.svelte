
<script lang="ts">
  import {
    translateMessage,
    type TranslationLanguage
  } from '../lib/translation';

  interface Props {
    message: string;
    targetLanguage?: TranslationLanguage;
  }

  let {
    message,
    targetLanguage = 'en'
  }: Props = $props();

  let translatedText = $state('');
  let selectedLanguage = $state<TranslationLanguage>(targetLanguage);
  let visible = $state(false);
  let loading = $state(false);
  let error = $state('');

  const languages: {
    code: TranslationLanguage;
    name: string;
  }[] = [
    { code: 'en', name: 'English' },
    { code: 'bn', name: 'Bengali' },
    { code: 'hi', name: 'Hindi' },
    { code: 'ur', name: 'Urdu' },
    { code: 'ar', name: 'Arabic' },
    { code: 'es', name: 'Spanish' },
    { code: 'fr', name: 'French' },
    { code: 'de', name: 'German' },
    { code: 'pt', name: 'Portuguese' },
    { code: 'tl', name: 'Filipino' },
    { code: 'id', name: 'Indonesian' },
    { code: 'ja', name: 'Japanese' },
    { code: 'ko', name: 'Korean' },
    { code: 'zh', name: 'Chinese' }
  ];

  let cache = new Map<string, string>();

  async function runTranslation() {
    const text = message.trim();

    if (!text) return;

    const cacheKey = `${selectedLanguage}:${text}`;

    if (cache.has(cacheKey)) {
      translatedText = cache.get(cacheKey)!;
      visible = true;
      error = '';
      return;
    }

    loading = true;
    error = '';

    try {
      const result = await translateMessage(
        text,
        selectedLanguage
      );

      cache.set(cacheKey, result);
      translatedText = result;
      visible = true;
    } catch (err) {
      error = err instanceof Error
        ? err.message
        : 'Translation failed. Please try again.';
    } finally {
      loading = false;
    }
  }

  function changeLanguage(value: string) {
    selectedLanguage = value as TranslationLanguage;
    translatedText = '';
    visible = false;
    error = '';
  }

  function toggleTranslation() {
    if (visible) {
      visible = false;
      return;
    }

    void runTranslation();
  }
</script>

<div class="translation-component">
  <div class="translation-toolbar">
    <div class="translation-heading">
      <svg viewBox="0 0 24 24" fill="none">
        <path
          d="M4 5H14M9 3V5M11.5 5C10.8 9 8.2 12.2 4.5 14M6 9C7.2 10.8 8.7 12.1 10.5 13"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linecap="round"
        />
        <path
          d="M14 20L18 10L22 20M15.5 16H20.5"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linecap="round"
        />
      </svg>
      <span>Translate</span>
    </div>

    <select
      value={selectedLanguage}
      onchange={(event) =>
        changeLanguage(event.currentTarget.value)}
      aria-label="Choose translation language"
    >
      {#each languages as language}
        <option value={language.code}>
          {language.name}
        </option>
      {/each}
    </select>
  </div>

  <button
    type="button"
    class="translation-toggle"
    disabled={loading || !message.trim()}
    onclick={toggleTranslation}
  >
    {#if loading}
      Translating...
    {:else if visible}
      Hide translation
    {:else}
      Show translation
    {/if}

    <span>{visible ? '−' : '+'}</span>
  </button>

  {#if loading}
    <div class="translation-loading">
      <span class="loading-dot"></span>
      <span>Preparing translation...</span>
    </div>
  {/if}

  {#if visible && translatedText}
    <div class="translation-result">
      <span class="result-label">Translated text</span>
      <p>{translatedText}</p>
    </div>
  {/if}

  {#if error}
    <div class="translation-error" role="alert">
      <span>{error}</span>
      <button
        type="button"
        onclick={runTranslation}
        disabled={loading}
      >
        Retry
      </button>
    </div>
  {/if}
</div>

<style>
  .translation-component {
    margin-top: 7px;
    padding: 10px 11px;
    border: 1px solid var(--border, #e8eaf0);
    border-radius: 12px;
    background: var(--surface-muted, #f7f8fb);
    color: var(--text, #151927);
  }

  .translation-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .translation-heading {
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--accent, #5265d8);
    font-size: 11px;
    font-weight: 750;
  }

  .translation-heading svg {
    width: 16px;
    height: 16px;
  }

  .translation-toolbar select {
    max-width: 120px;
    padding: 6px 8px;
    border: 1px solid var(--border, #e8eaf0);
    border-radius: 8px;
    outline: none;
    background: var(--surface, #ffffff);
    color: var(--text, #151927);
    font-family: inherit;
    font-size: 10px;
  }

  .translation-toggle {
    width: 100%;
    margin-top: 9px;
    padding: 7px 9px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    border: 0;
    border-radius: 8px;
    background: var(--surface, #ffffff);
    color: var(--text, #151927);
    font-size: 11px;
    font-weight: 650;
    cursor: pointer;
  }

  .translation-toggle span {
    color: var(--accent, #5265d8);
    font-size: 17px;
  }

  .translation-toggle:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .translation-loading {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 10px;
    color: var(--muted, #858b9b);
    font-size: 10px;
  }

  .loading-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--accent, #5265d8);
    animation: pulse 1s ease-in-out infinite;
  }

  .translation-result {
    margin-top: 10px;
    padding: 10px;
    border-left: 2px solid var(--accent, #5265d8);
    border-radius: 5px;
    background: var(--surface, #ffffff);
  }

  .result-label {
    color: var(--accent, #5265d8);
    font-size: 9px;
    font-weight: 750;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }

  .translation-result p {
    margin: 6px 0 0;
    font-size: 12px;
    line-height: 1.65;
    overflow-wrap: anywhere;
  }

  .translation-error {
    margin-top: 9px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    color: var(--danger, #e34e65);
    font-size: 10px;
  }

  .translation-error button {
    border: 0;
    background: transparent;
    color: var(--accent, #5265d8);
    font-size: 10px;
    font-weight: 700;
    cursor: pointer;
  }

  @keyframes pulse {
    50% {
      opacity: 0.3;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .loading-dot {
      animation: none;
    }
  }
</style>
