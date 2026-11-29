<script lang="ts">
  interface Props {
    open?: boolean;
    title?: string;
    description?: string;
    confirmText?: string;
    cancelText?: string;
    variant?: 'default' | 'danger';
    loading?: boolean;
    onConfirm?: () => void | Promise<void>;
    onCancel?: () => void;
  }

  let {
    open = false,
    title = 'Are you sure?',
    description = '',
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    variant = 'default',
    loading = false,
    onConfirm,
    onCancel
  }: Props = $props();

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape' && !loading) {
      onCancel?.();
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
  <div
    class="modal-overlay"
    role="presentation"
    onclick={(event) => {
      if (
        event.target === event.currentTarget &&
        !loading
      ) {
        onCancel?.();
      }
    }}
  >
    <div
      class="modal-dialog"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      aria-describedby="modal-description"
      tabindex="-1"
    >
      <div class:danger-icon={variant === 'danger'} class="modal-icon">
        {#if variant === 'danger'}
          <svg viewBox="0 0 24 24" fill="none">
            <path
              d="M12 3L21 19H3L12 3Z"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linejoin="round"
            />
            <path
              d="M12 9V13M12 16.5V17"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
            />
          </svg>
        {:else}
          <svg viewBox="0 0 24 24" fill="none">
            <circle
              cx="12"
              cy="12"
              r="9"
              stroke="currentColor"
              stroke-width="1.7"
            />
            <path
              d="M12 11V16M12 7.5V8"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
            />
          </svg>
        {/if}
      </div>

      <h2 id="modal-title">{title}</h2>

      {#if description}
        <p id="modal-description">{description}</p>
      {/if}

      <div class="modal-actions">
        <button
          type="button"
          class="cancel-button"
          disabled={loading}
          onclick={() => onCancel?.()}
        >
          {cancelText}
        </button>

        <button
          type="button"
          class:danger-button={variant === 'danger'}
          class="confirm-button"
          disabled={loading}
          onclick={() => onConfirm?.()}
        >
          {#if loading}
            Processing...
          {:else}
            {confirmText}
          {/if}
        </button>
      </div>
    </div>
  </div>
{/if}

<style>
  .modal-overlay {
    position: fixed;
    z-index: 200;
    inset: 0;
    padding: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(8, 13, 28, 0.48);
    box-sizing: border-box;
    animation: overlay-in 0.15s ease;
  }

  .modal-dialog {
    width: 100%;
    max-width: 340px;
    padding: 23px 20px 18px;
    border: 1px solid var(--border, #e8eaf0);
    border-radius: 20px;
    background: var(--surface, #ffffff);
    color: var(--text, #151927);
    text-align: center;
    box-shadow: 0 18px 60px rgba(0, 0, 0, 0.16);
    animation: dialog-in 0.18s ease;
  }

  .modal-icon {
    width: 46px;
    height: 46px;
    margin: 0 auto 14px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 15px;
    background: var(--accent-soft, #edf0ff);
    color: var(--accent, #5265d8);
  }

  .modal-icon.danger-icon {
    background: var(--danger-soft, #fff0f1);
    color: var(--danger, #e34e65);
  }

  .modal-icon svg {
    width: 23px;
    height: 23px;
  }

  .modal-dialog h2 {
    margin: 0;
    font-size: 17px;
    font-weight: 750;
    letter-spacing: -0.3px;
  }

  .modal-dialog p {
    margin: 9px 0 20px;
    color: var(--muted, #858b9b);
    font-size: 12px;
    line-height: 1.65;
  }

  .modal-actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 9px;
  }

  .modal-actions button {
    min-height: 42px;
    padding: 0 12px;
    border: 0;
    border-radius: 11px;
    font-family: inherit;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
  }

  .cancel-button {
    background: var(--surface-muted, #f1f2f6);
    color: var(--text, #151927);
  }

  .confirm-button {
    background: var(--accent, #5265d8);
    color: #ffffff;
  }

  .confirm-button.danger-button {
    background: var(--danger, #e34e65);
  }

  .modal-actions button:disabled {
    opacity: 0.55;
    cursor: wait;
  }

  @keyframes overlay-in {
    from { opacity: 0; }
    to { opacity: 1; }
  }

  @keyframes dialog-in {
    from {
      opacity: 0;
      transform: translateY(8px) scale(0.98);
    }
    to {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .modal-overlay,
    .modal-dialog {
      animation: none;
    }
  }
</style>