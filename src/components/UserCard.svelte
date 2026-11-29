
<script lang="ts">
  interface Props {
    userId: string;
    username: string;
    fullName?: string;
    gender?: string | null;
    birthYear?: number | null;
    online?: boolean;
    onChat?: (userId: string) => void;
    onBlock?: (userId: string) => void;
  }

  let {
    userId,
    username,
    fullName = '',
    gender = null,
    birthYear = null,
    online = true,
    onChat,
    onBlock
  }: Props = $props();

  let menuOpen = $state(false);

  const displayName = $derived(
    fullName.trim() || username
  );

  const age = $derived(
    birthYear && birthYear >= 1900
      ? new Date().getFullYear() - birthYear
      : null
  );

  const genderLabel = $derived(
    gender
      ? gender.charAt(0).toUpperCase() + gender.slice(1)
      : 'Not specified'
  );

  const initial = $derived(
    displayName.charAt(0).toUpperCase() || '?'
  );
</script>

<article class="user-card">
  <div class="card-main">
    <div class="avatar-wrap">
      <div class="avatar">
        {initial}
      </div>

      {#if online}
        <span class="online-indicator" aria-label="Online"></span>
      {/if}
    </div>

    <div class="user-details">
      <div class="name-row">
        <h3>{displayName}</h3>
        {#if age !== null}
          <span class="user-age">{age}</span>
        {/if}
      </div>

      <p class="username">@{username}</p>

      <div class="meta-row">
        <span class="gender-tag">{genderLabel}</span>

        <span class:offline={!online} class="status">
          <span class="status-dot"></span>
          {online ? 'Online now' : 'Offline'}
        </span>
      </div>
    </div>

    <button
      type="button"
      class="more-button"
      aria-label="More options"
      aria-expanded={menuOpen}
      onclick={() => menuOpen = !menuOpen}
    >
      <svg viewBox="0 0 24 24" fill="currentColor">
        <circle cx="5" cy="12" r="1.7" />
        <circle cx="12" cy="12" r="1.7" />
        <circle cx="19" cy="12" r="1.7" />
      </svg>
    </button>

    {#if menuOpen}
      <div class="user-menu">
        <button
          type="button"
          onclick={() => {
            menuOpen = false;
            onBlock?.(userId);
          }}
        >
          Block user
        </button>
      </div>
    {/if}
  </div>

  <div class="card-footer">
    <button
      type="button"
      class="chat-button"
      disabled={!online}
      onclick={() => onChat?.(userId)}
    >
      <svg viewBox="0 0 24 24" fill="none">
        <path
          d="M20 11.5A8.5 8.5 0 0 1 11.5 20C9.8 20 8.2 19.5 6.9 18.6L3 20L4.4 16.1A8.5 8.5 0 1 1 20 11.5Z"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
      {online ? 'Start conversation' : 'Currently offline'}
    </button>
  </div>
</article>

<style>
  .user-card {
    position: relative;
    width: 100%;
    padding: 16px;
    border: 1px solid var(--border, #e8eaf0);
    border-radius: 18px;
    background: var(--surface, #ffffff);
    box-sizing: border-box;
  }

  .card-main {
    position: relative;
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .avatar-wrap {
    position: relative;
    flex-shrink: 0;
  }

  .avatar {
    width: 49px;
    height: 49px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 16px;
    background: var(--accent-soft, #edf0ff);
    color: var(--accent, #5265d8);
    font-size: 20px;
    font-weight: 750;
  }

  .online-indicator {
    position: absolute;
    right: -2px;
    bottom: -2px;
    width: 12px;
    height: 12px;
    border: 2px solid var(--surface, #ffffff);
    border-radius: 50%;
    background: var(--success, #21966c);
  }

  .user-details {
    min-width: 0;
    flex: 1;
  }

  .name-row {
    display: flex;
    align-items: center;
    gap: 7px;
  }

  .name-row h3 {
    margin: 0;
    overflow: hidden;
    color: var(--text, #151927);
    font-size: 14px;
    font-weight: 750;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .user-age {
    color: var(--muted, #858b9b);
    font-size: 11px;
  }

  .username {
    margin: 4px 0 7px;
    color: var(--muted, #858b9b);
    font-size: 11px;
  }

  .meta-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 9px;
  }

  .gender-tag {
    padding: 3px 7px;
    border-radius: 6px;
    background: var(--accent-soft, #edf0ff);
    color: var(--accent, #5265d8);
    font-size: 10px;
    font-weight: 650;
  }

  .status {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    color: var(--success, #21966c);
    font-size: 10px;
    font-weight: 600;
  }

  .status.offline {
    color: var(--muted, #858b9b);
  }

  .status-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: currentColor;
  }

  .more-button {
    width: 30px;
    height: 30px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 0;
    border-radius: 9px;
    background: transparent;
    color: var(--muted, #858b9b);
    cursor: pointer;
  }

  .more-button svg {
    width: 18px;
    height: 18px;
  }

  .user-menu {
    position: absolute;
    z-index: 5;
    top: 36px;
    right: 0;
    min-width: 125px;
    padding: 5px;
    border: 1px solid var(--border, #e8eaf0);
    border-radius: 10px;
    background: var(--surface, #ffffff);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.09);
  }

  .user-menu button {
    width: 100%;
    padding: 9px;
    border: 0;
    border-radius: 7px;
    background: transparent;
    color: var(--danger, #e34e65);
    font-size: 12px;
    text-align: left;
    cursor: pointer;
  }

  .card-footer {
    margin-top: 14px;
    padding-top: 12px;
    border-top: 1px solid var(--border, #e8eaf0);
  }

  .chat-button {
    width: 100%;
    min-height: 40px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    border: 0;
    border-radius: 11px;
    background: var(--accent, #5265d8);
    color: #ffffff;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
  }

  .chat-button svg {
    width: 17px;
    height: 17px;
  }

  .chat-button:disabled {
    background: var(--surface-muted, #e9ebf1);
    color: var(--muted, #858b9b);
    cursor: not-allowed;
  }
</style>
