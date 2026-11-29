
<script lang="ts">
  interface Props {
    onSend: (message: string) => Promise<void> | void;
    disabled?: boolean;
    placeholder?: string;
    maxLength?: number;
  }

  let {
    onSend,
    disabled = false,
    placeholder = 'Write a message...',
    maxLength = 4000
  }: Props = $props();

  let message = $state('');
  let sending = $state(false);
  let error = $state('');
  let textareaElement: HTMLTextAreaElement;

  const remaining = $derived(
    maxLength - message.length
  );

  const canSend = $derived(
    message.trim().length > 0 &&
    message.length <= maxLength &&
    !sending &&
    !disabled
  );

  function resizeInput() {
    if (!textareaElement) return;

    textareaElement.style.height = 'auto';
    textareaElement.style.height =
      Math.min(textareaElement.scrollHeight, 120) + 'px';
  }

  async function send() {
    const text = message.trim();

    if (!text || !canSend) return;

    sending = true;
    error = '';

    try {
      await onSend(text);
      message = '';
      resizeInput();
    } catch (err) {
      error = err instanceof Error
        ? err.message
        : 'Message could not be sent. Please try again.';
    } finally {
      sending = false;
    }
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void send();
    }
  }
</script>

<div class="composer-wrap">
  {#if error}
    <div class="composer-error" role="alert">
      <span>{error}</span>
      <button type="button" onclick={() => error = ''}>
        Dismiss
      </button>
    </div>
  {/if}

  <div class:composer-disabled={disabled} class="composer">
    <textarea
      bind:this={textareaElement}
      bind:value={message}
      placeholder={disabled ? 'Messaging unavailable' : placeholder}
      rows="1"
      maxlength={maxLength}
      disabled={disabled || sending}
      oninput={resizeInput}
      onkeydown={handleKeydown}
      aria-label="Write a message"
    ></textarea>

    <div class="composer-actions">
      <div class="composer-hint">
        {#if sending}
          <span>Sending...</span>
        {:else if message.length > maxLength * 0.9}
          <span class:limit-warning={remaining < 100}>
            {remaining} characters left
          </span>
        {:else}
          <span>Enter to send · Shift + Enter for new line</span>
        {/if}
      </div>

      <button
        type="button"
        class:ready={canSend}
        class="send-button"
        disabled={!canSend}
        aria-label="Send message"
        onclick={send}
      >
        {#if sending}
          <svg viewBox="0 0 24 24" fill="none">
            <circle
              cx="12"
              cy="12"
              r="8"
              stroke="currentColor"
              stroke-width="2"
              stroke-dasharray="35 15"
              stroke-linecap="round"
            />
          </svg>
        {:else}
          <svg viewBox="0 0 24 24" fill="none">
            <path
              d="M4 12L20 4L15 20L11 13L4 12Z"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
            <path
              d="M11 13L20 4"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
            />
          </svg>
        {/if}
      </button>
    </div>
  </div>
</div>

<style>
  .composer-wrap {
    width: 100%;
    padding: 10px 12px;
    box-sizing: border-box;
    background: var(--surface, #ffffff);
    border-top: 1px solid var(--border, #e8eaf0);
  }

  .composer {
    width: 100%;
    padding: 10px 11px 8px;
    border: 1px solid var(--border, #e8eaf0);
    border-radius: 17px;
    background: var(--surface-muted, #f7f8fb);
    box-sizing: border-box;
    transition: border-color 0.15s ease;
  }

  .composer:focus-within {
    border-color: var(--accent, #5265d8);
  }

  .composer textarea {
    display: block;
    width: 100%;
    max-height: 120px;
    min-height: 25px;
    padding: 3px 2px;
    resize: none;
    overflow-y: auto;
    border: 0;
    outline: none;
    background: transparent;
    color: var(--text, #151927);
    font-family: inherit;
    font-size: 13px;
    line-height: 1.6;
    box-sizing: border-box;
  }

  .composer textarea::placeholder {
    color: var(--muted, #858b9b);
  }

  .composer-actions {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-top: 6px;
  }

  .composer-hint {
    min-width: 0;
    overflow: hidden;
    color: var(--muted, #858b9b);
    font-size: 9px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .limit-warning {
    color: var(--danger, #e34e65);
  }

  .send-button {
    width: 37px;
    height: 37px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 0;
    border-radius: 12px;
    background: var(--surface-muted, #e9ebf1);
    color: var(--muted, #858b9b);
    cursor: not-allowed;
    transition: background 0.15s ease;
  }

  .send-button.ready {
    background: var(--accent, #5265d8);
    color: white;
    cursor: pointer;
  }

  .send-button svg {
    width: 19px;
    height: 19px;
  }

  .composer-disabled {
    opacity: 0.55;
  }

  .composer-error {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
    padding: 9px 11px;
    border-radius: 9px;
    background: var(--danger-soft, #fff0f1);
    color: var(--danger, #e34e65);
    font-size: 11px;
  }

  .composer-error button {
    border: 0;
    background: transparent;
    color: inherit;
    font-weight: 700;
    cursor: pointer;
  }

  @media (prefers-reduced-motion: reduce) {
    .composer,
    .send-button {
      transition: none;
    }
  }
</style>
