
<script lang="ts">
  interface Props {
    title?: string;
    subtitle?: string;
    online?: boolean;
    showBack?: boolean;
    onBack?: () => void;
    theme?: 'light' | 'dark';
    onToggleTheme?: () => void;
  }

  let {
    title = 'Connect.',
    subtitle = 'Meaningful conversations',
    online = false,
    showBack = false,
    onBack,
    theme = 'light',
    onToggleTheme
  }: Props = $props();
</script>

<header class="app-header">
  <div class="header-left">
    {#if showBack}
      <button
        class="icon-button back-button"
        type="button"
        aria-label="Go back"
        onclick={() => onBack?.()}
      >
        <svg viewBox="0 0 24 24" fill="none">
          <path
            d="M15 18L9 12L15 6"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </button>
    {/if}

    <div class="brand-mark" aria-hidden="true">
      <span></span>
      <span></span>
      <span></span>
    </div>

    <div class="brand-info">
      <div class="brand-title">{title}</div>
      <div class="brand-subtitle">{subtitle}</div>
    </div>
  </div>

  <div class="header-right">
    {#if online}
      <div class="online-indicator">
        <span class="online-dot"></span>
        <span>Online</span>
      </div>
    {/if}

    <button
      class="icon-button theme-button"
      type="button"
      aria-label="Toggle theme"
      onclick={() => onToggleTheme?.()}
    >
      {#if theme === 'dark'}
        <svg viewBox="0 0 24 24" fill="none">
          <circle
            cx="12"
            cy="12"
            r="4"
            stroke="currentColor"
            stroke-width="1.7"
          />
          <path
            d="M12 2V4M12 20V22M4.93 4.93L6.34 6.34M17.66 17.66L19.07 19.07M2 12H4M20 12H22M4.93 19.07L6.34 17.66M17.66 6.34L19.07 4.93"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linecap="round"
          />
        </svg>
      {:else}
        <svg viewBox="0 0 24 24" fill="none">
          <path
            d="M20.2 15.1A8.4 8.4 0 0 1 8.9 3.8A8.5 8.5 0 1 0 20.2 15.1Z"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      {/if}
    </button>
  </div>
</header>

<style>
  .app-header {
    width: 100%;
    min-height: 68px;
    padding: 12px 18px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    box-sizing: border-box;
    background: var(--surface, #ffffff);
    border-bottom: 1px solid var(--border, #e8eaf0);
  }

  .header-left,
  .header-right {
    display: flex;
    align-items: center;
    min-width: 0;
  }

  .header-left {
    gap: 11px;
  }

  .header-right {
    gap: 12px;
  }

  .brand-mark {
    width: 35px;
    height: 35px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 3px;
    flex-shrink: 0;
    background: var(--accent-soft, #edf0ff);
  }

  .brand-mark span {
    width: 4px;
    border-radius: 5px;
    background: var(--accent, #5265d8);
  }

  .brand-mark span:nth-child(1) {
    height: 10px;
  }

  .brand-mark span:nth-child(2) {
    height: 17px;
  }

  .brand-mark span:nth-child(3) {
    height: 13px;
  }

  .brand-info {
    min-width: 0;
  }

  .brand-title {
    font-size: 17px;
    font-weight: 750;
    letter-spacing: -0.5px;
    color: var(--text, #151927);
  }

  .brand-subtitle {
    margin-top: 3px;
    font-size: 11px;
    color: var(--muted, #858b9b);
    white-space: nowrap;
  }

  .online-indicator {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    font-weight: 600;
    color: var(--success, #21966c);
  }

  .online-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: currentColor;
  }

  .icon-button {
    width: 37px;
    height: 37px;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    border: 1px solid var(--border, #e8eaf0);
    border-radius: 12px;
    background: transparent;
    color: var(--text, #151927);
    cursor: pointer;
  }

  .icon-button svg {
    width: 19px;
    height: 19px;
  }

  .icon-button:active {
    transform: scale(0.96);
  }

  @media (max-width: 360px) {
    .app-header {
      padding-inline: 12px;
    }

    .brand-subtitle {
      display: none;
    }

    .online-indicator {
      font-size: 10px;
    }
  }
</style>
