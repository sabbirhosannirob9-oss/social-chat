
<script lang="ts">
  import {
    translateMessage,
    type TranslationLanguage
  } from '../lib/translation';

  interface Props {
    id: string;
    content: string;
    createdAt: string;
    isOwn?: boolean;
    targetLanguage?: TranslationLanguage;
  }

  let {
    id,
    content,
    createdAt,
    isOwn = false,
    targetLanguage = 'en'
  }: Props = $props();

  let translatedText = $state('');
  let translating = $state(false);
  let translationVisible = $state(false);
  let translationError = $state('');

  const formattedTime = $derived(
    new Date(createdAt).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    })
  );

  async function toggleTranslation() {
    if (translationVisible) {
      translationVisible = false;
      return;
    }

    if (translatedText) {
      translationVisible = true;
      return;
    }

    translating = true;
    translationError = '';

    try {
      translatedText = await translateMessage(
        content,
        targetLanguage
      );

      translationVisible = true;
    } catch (error) {
      translationError =
        error instanceof Error
          ? error.message
          : 'Translation failed.';
    } finally {
      translating = false;
    }
  }
</script>

<div class:own-message={isOwn} class="message-row">
  <div class="message-content">
    <div class="message-bubble">
      <p class="message-text">{content}</p>

      <div class="message-meta">
        <span class="message-time">{formattedTime}</span>
      </div>
    </div>

    <div class="message-actions">
      <button
        type="button"
        class="translate-button"
        disabled={translating}
        aria-label="Translate message"
        aria-expanded={translationVisible}
        onclick={toggleTranslation}
      >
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
            stroke-linejoin="round"
          />
        </svg>

        {translating ? 'Translating...' : 'Translate'}
      </button>
    </div>

    {#if translationVisible && translatedText}
      <div class="translation-box">
        <span class="translation-label">Translation</span>
        <p>{translatedText}</p>
      </div>
    {/if}

    {#if translationError}
      <div class="translation-error">
        {translationError}
        <button
          type="button"
          onclick={toggleTranslation}
        >
          Try again
        </button>
      </div>
    {/if}
  </div>
</div>

<style>
  .message-row {
    width: 100%;
    display: flex;
    justify-content: flex-start;
    margin: 8px 0;
  }

  .message-row.own-message {
    justify-content: flex-end;
  }

  .message-content {
    max-width: min(82%, 420px);
    min-width: 0;
  }

  .message-bubble {
    padding: 11px 13px 7px;
    border: 1px solid var(--border, #e8eaf0);
    border-radius: 15px 15px 15px 4px;
    background: var(--surface, #ffffff);
    color: var(--text, #151927);
    overflow-wrap: anywhere;
  }

  .own-message .message-bubble {
    border-color: var(--accent, #5265d8);
    border-radius: 15px 15px 4px 15px;
    background: var(--accent, #5265d8);
    color: #ffffff;
  }

  .message-text {
    margin: 0;
    font-size: 13px;
    line-height: 1.6;
    white-space: pre-wrap;
  }

  .message-meta {
    display: flex;
    justify-content: flex-end;
    margin-top: 5px;
  }

  .message-time {
    font-size: 9px;
    opacity: 0.68;
  }

  .message-actions {
    display: flex;
    justify-content: flex-start;
    margin-top: 3px;
  }

  .own-message .message-actions {
    justify-content: flex-end;
  }

  .translate-button {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 4px 6px;
    border: 0;
    border-radius: 7px;
    background: transparent;
    color: var(--muted, #858b9b);
    font-size: 10px;
    cursor: pointer;
  }

  .translate-button svg {
    width: 14px;
    height: 14px;
  }

  .translate-button:disabled {
    opacity: 0.5;
    cursor: wait;
  }

  .translation-box {
    margin-top: 5px;
    padding: 10px 12px;
    border: 1px solid var(--border, #e8eaf0);
    border-left: 3px solid var(--accent, #5265d8);
    border-radius: 9px;
    background: var(--surface-muted, #f5f6fa);
    color: var(--text, #151927);
  }

  .translation-label {
    color: var(--accent, #5265d8);
    font-size: 9px;
    font-weight: 750;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }

  .translation-box p {
    margin: 5px 0 0;
    font-size: 12px;
    line-height: 1.6;
    overflow-wrap: anywhere;
  }

  .translation-error {
    margin-top: 5px;
    color: var(--danger, #e34e65);
    font-size: 10px;
  }

  .translation-error button {
    margin-left: 5px;
    border: 0;
    background: transparent;
    color: var(--accent, #5265d8);
    font-size: 10px;
    cursor: pointer;
  }
</style>
