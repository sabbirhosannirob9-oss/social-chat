<script lang="ts">
  import Header from '../components/Header.svelte';
  import BottomNav from '../components/BottomNav.svelte';
  import UserCard from '../components/UserCard.svelte';

  import type { DiscoverableUser } from '../lib/discovery';

  interface Props {
    users?: DiscoverableUser[];
    loading?: boolean;
    error?: string;
    theme?: 'light' | 'dark';
    onRefresh?: () => void | Promise<void>;
    onChat?: (user: DiscoverableUser) => void;
    onBlock?: (user: DiscoverableUser) => void;
    onNavigate?: (tab: string) => void;
    onToggleTheme?: () => void;
  }

  let {
    users = [],
    loading = false,
    error = '',
    theme = 'light',
    onRefresh,
    onChat,
    onBlock,
    onNavigate,
    onToggleTheme
  }: Props = $props();

  let searchQuery = $state('');

  const filteredUsers = $derived(
    users.filter((user) => {
      const query = searchQuery.trim().toLowerCase();
      if (!query) return true;

      return (
        user.username.toLowerCase().includes(query) ||
        user.full_name.toLowerCase().includes(query) ||
        (user.bio || '').toLowerCase().includes(query)
      );
    })
  );

  function refresh() {
    if (!loading) {
      void onRefresh?.();
    }
  }
</script>

<svelte:head>
  <title>Home — Connect.</title>
  <meta
    name="description"
    content="Discover people who are online and start meaningful conversations."
  />
</svelte:head>

<div class="home-page">
  <Header
    title="Connect."
    subtitle="Meaningful conversations"
    online={true}
    {theme}
    {onToggleTheme}
  />

  <main class="home-content">
    <section class="welcome-section">
      <div>
        <span class="eyebrow">YOUR SPACE</span>
        <h1>Good to see you.</h1>
        <p>There are people around the world ready to connect.</p>
      </div>

      <div class="welcome-decoration">
        <svg viewBox="0 0 64 64" fill="none">
          <circle cx="32" cy="32" r="28" stroke="currentColor" stroke-opacity=".15" />
          <circle cx="32" cy="32" r="19" stroke="currentColor" stroke-opacity=".3" />
          <circle cx="32" cy="32" r="9" fill="currentColor" fill-opacity=".12" />
          <circle cx="32" cy="32" r="4" fill="currentColor" />
        </svg>
      </div>
    </section>

    <section class="online-overview">
      <div class="online-info">
        <span class="online-indicator"></span>
        <div>
          <strong>{users.length}</strong>
          <span>people online</span>
        </div>
      </div>

      <button
        class="refresh-button"
        type="button"
        onclick={refresh}
        disabled={loading}
        aria-label="Refresh online users"
      >
        <svg class:rotating={loading} viewBox="0 0 24 24" fill="none">
          <path
            d="M20 7V3M20 7H16M20 7A8 8 0 1 0 21 13"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
        <span>Refresh</span>
      </button>
    </section>

    <section class="search-section">
      <label class="search-box">
        <svg viewBox="0 0 24 24" fill="none">
          <circle
            cx="10.8"
            cy="10.8"
            r="6.8"
            stroke="currentColor"
            stroke-width="1.7"
          />
          <path
            d="M16 16L21 21"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linecap="round"
          />
        </svg>

        <input
          type="search"
          bind:value={searchQuery}
          placeholder="Search people..."
          aria-label="Search online people"
        />

        {#if searchQuery}
          <button
            type="button"
            class="clear-search"
            onclick={() => (searchQuery = '')}
            aria-label="Clear search"
          >
            ×
          </button>
        {/if}
      </label>
    </section>

    <section class="people-section">
      <div class="section-heading">
        <div>
          <h2>People online</h2>
          <p>Find someone to have a conversation with.</p>
        </div>

        <span class="live-label">
          <span></span>
          LIVE
        </span>
      </div>

      {#if loading && users.length === 0}
        <div class="state-card">
          <div class="state-symbol">
            <span class="small-spinner"></span>
          </div>
          <strong>Finding people...</strong>
          <p>Checking who's available right now.</p>
        </div>
      {:else if error}
        <div class="state-card error-state">
          <div class="state-symbol">!</div>
          <strong>Couldn't load people</strong>
          <p>{error}</p>
          <button type="button" onclick={refresh}>
            Try again
          </button>
        </div>
      {:else if filteredUsers.length === 0}
        <div class="state-card">
          <div class="state-symbol">
            <svg viewBox="0 0 24 24" fill="none">
              <circle
                cx="10"
                cy="8"
                r="3"
                stroke="currentColor"
                stroke-width="1.6"
              />
              <path
                d="M4 20C4 16.7 6.7 14 10 14C13.3 14 16 16.7 16 20"
                stroke="currentColor"
                stroke-width="1.6"
                stroke-linecap="round"
              />
              <path
                d="M17 9H22M19.5 6.5V11.5"
                stroke="currentColor"
                stroke-width="1.6"
                stroke-linecap="round"
              />
            </svg>
          </div>

          <strong>
            {searchQuery ? 'No matching people' : 'No one online yet'}
          </strong>

          <p>
            {searchQuery
              ? 'Try another username, name, or bio.'
              : 'Check back in a moment. New people may join soon.'}
          </p>

          {#if searchQuery}
            <button type="button" onclick={() => (searchQuery = '')}>
              Clear search
            </button>
          {:else}
            <button type="button" onclick={refresh}>
              Check again
            </button>
          {/if}
        </div>
      {:else}
        <div class="user-list">
          {#each filteredUsers as user (user.id)}
            <UserCard
              userId={user.id}
              username={user.username}
              fullName={user.full_name}
              gender={user.gender ?? undefined}
              birthYear={user.birth_year ?? undefined}
              online={true}
              onChat={() => onChat?.(user)}
              onBlock={() => onBlock?.(user)}
            />
          {/each}
        </div>
      {/if}
    </section>

    <button
      type="button"
      class="discover-banner"
      onclick={() => onNavigate?.('discover')}
    >
      <div class="discover-icon">
        <svg viewBox="0 0 24 24" fill="none">
          <path
            d="M12 3L14.7 9.3L21 12L14.7 14.7L12 21L9.3 14.7L3 12L9.3 9.3L12 3Z"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linejoin="round"
          />
        </svg>
      </div>

      <div class="discover-copy">
        <strong>Discover more people</strong>
        <span>Explore available connections and preferences.</span>
      </div>

      <span class="discover-arrow">→</span>
    </button>

    <footer class="home-footer">
      <span>Connect.</span>
      <p>Good conversations begin with a simple hello.</p>
    </footer>
  </main>

  <BottomNav
    activeTab="home"
    onNavigate={(tab) => onNavigate?.(tab)}
  />
</div>

<style>
  .home-page {
    min-height: 100vh;
    padding-bottom: 90px;
    background: var(--background, #f7f8fc);
    color: var(--text, #151927);
  }

  .home-content {
    width: min(100% - 32px, 650px);
    margin: 0 auto;
  }

  .welcome-section {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 29px 0 25px;
    overflow: hidden;
  }

  .eyebrow {
    color: var(--accent, #5265d8);
    font-size: 9px;
    font-weight: 800;
    letter-spacing: 1.7px;
  }

  .welcome-section h1 {
    margin: 9px 0 7px;
    font-size: clamp(23px, 6vw, 30px);
    line-height: 1.2;
    letter-spacing: -1px;
    font-weight: 800;
  }

  .welcome-section p {
    max-width: 280px;
    margin: 0;
    color: var(--muted, #858b9b);
    font-size: 12px;
    line-height: 1.6;
  }

  .welcome-decoration {
    flex-shrink: 0;
    width: 66px;
    color: var(--accent, #5265d8);
    opacity: 0.8;
  }

  .welcome-decoration svg {
    width: 100%;
  }

  .online-overview {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 13px 14px;
    border: 1px solid var(--border, #e8eaf0);
    border-radius: 14px;
    background: var(--surface, #ffffff);
  }

  .online-info {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .online-indicator,
  .live-label span {
    width: 8px;
    height: 8px;
    flex-shrink: 0;
    border-radius: 50%;
    background: var(--success, #20ad79);
  }

  .online-info strong {
    font-size: 17px;
    font-weight: 800;
  }

  .online-info div span {
    margin-left: 6px;
    color: var(--muted, #858b9b);
    font-size: 11px;
  }

  .refresh-button {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 7px 9px;
    border: 0;
    border-radius: 8px;
    background: var(--accent-soft, #edf0ff);
    color: var(--accent, #5265d8);
    font-family: inherit;
    font-size: 10px;
    font-weight: 700;
    cursor: pointer;
  }

  .refresh-button svg {
    width: 14px;
    height: 14px;
  }

  .refresh-button:disabled {
    opacity: 0.5;
  }

  .rotating {
    animation: rotate 1s linear infinite;
  }

  .search-section {
    margin-top: 17px;
  }

  .search-box {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 46px;
    padding: 0 13px;
    border: 1px solid var(--border, #e8eaf0);
    border-radius: 12px;
    background: var(--surface, #ffffff);
  }

  .search-box > svg {
    width: 18px;
    height: 18px;
    flex-shrink: 0;
    color: var(--muted, #858b9b);
  }

  .search-box input {
    width: 100%;
    min-width: 0;
    border: 0;
    outline: 0;
    background: transparent;
    color: var(--text, #151927);
    font-family: inherit;
    font-size: 12px;
  }

  .search-box input::placeholder {
    color: var(--muted, #858b9b);
  }

  .clear-search {
    border: 0;
    background: transparent;
    color: var(--muted, #858b9b);
    font-size: 20px;
    cursor: pointer;
  }

  .people-section {
    margin-top: 28px;
  }

  .section-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 14px;
  }

  .section-heading h2 {
    margin: 0;
    font-size: 16px;
    font-weight: 800;
    letter-spacing: -0.3px;
  }

  .section-heading p {
    margin: 5px 0 0;
    color: var(--muted, #858b9b);
    font-size: 10px;
  }

  .live-label {
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 5px 8px;
    border-radius: 7px;
    background: var(--success-soft, #e8f8f1);
    color: var(--success, #20ad79);
    font-size: 9px;
    font-weight: 800;
    letter-spacing: 0.6px;
  }

  .live-label span {
    width: 6px;
    height: 6px;
  }

  .user-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .state-card {
    padding: 27px 18px;
    border: 1px solid var(--border, #e8eaf0);
    border-radius: 15px;
    background: var(--surface, #ffffff);
    text-align: center;
  }

  .state-symbol {
    width: 43px;
    height: 43px;
    margin: 0 auto 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 14px;
    background: var(--accent-soft, #edf0ff);
    color: var(--accent, #5265d8);
    font-size: 20px;
    font-weight: 800;
  }

  .state-symbol svg {
    width: 22px;
    height: 22px;
  }

  .state-card strong {
    display: block;
    font-size: 13px;
  }

  .state-card p {
    margin: 7px auto 0;
    max-width: 260px;
    color: var(--muted, #858b9b);
    font-size: 11px;
    line-height: 1.6;
    overflow-wrap: anywhere;
  }

  .state-card button {
    margin-top: 13px;
    padding: 8px 15px;
    border: 0;
    border-radius: 9px;
    background: var(--accent-soft, #edf0ff);
    color: var(--accent, #5265d8);
    font-family: inherit;
    font-size: 11px;
    font-weight: 750;
    cursor: pointer;
  }

  .error-state .state-symbol {
    background: var(--danger-soft, #fff0f1);
    color: var(--danger, #e34e65);
  }

  .small-spinner {
    width: 18px;
    height: 18px;
    border: 2px solid var(--border, #e8eaf0);
    border-top-color: var(--accent, #5265d8);
    border-radius: 50%;
    animation: rotate 0.8s linear infinite;
  }

  .discover-banner {
    width: 100%;
    margin-top: 23px;
    padding: 14px;
    display: flex;
    align-items: center;
    gap: 11px;
    border: 1px solid var(--border, #e8eaf0);
    border-radius: 14px;
    background: var(--surface, #ffffff);
    color: var(--text, #151927);
    text-align: left;
    font-family: inherit;
    cursor: pointer;
  }

  .discover-icon {
    width: 39px;
    height: 39px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 12px;
    background: var(--accent-soft, #edf0ff);
    color: var(--accent, #5265d8);
  }

  .discover-icon svg {
    width: 21px;
    height: 21px;
  }

  .discover-copy {
    min-width: 0;
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 4px;
  }

  .discover-copy strong {
    font-size: 11px;
  }

  .discover-copy span {
    color: var(--muted, #858b9b);
    font-size: 9px;
    line-height: 1.5;
  }

  .discover-arrow {
    color: var(--accent, #5265d8);
    font-size: 20px;
  }

  .home-footer {
    padding: 27px 0 10px;
    text-align: center;
  }

  .home-footer span {
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 1px;
  }

  .home-footer p {
    margin: 5px 0 0;
    color: var(--muted, #858b9b);
    font-size: 9px;
  }

  @keyframes rotate {
    to { transform: rotate(360deg); }
  }

  @media (prefers-reduced-motion: reduce) {
    .rotating,
    .small-spinner {
      animation: none;
    }
  }
</style>