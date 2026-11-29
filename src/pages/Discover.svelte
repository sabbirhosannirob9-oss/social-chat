<script lang="ts">
  import { onMount } from 'svelte';

  import Header from '../components/Header.svelte';
  import BottomNav from '../components/BottomNav.svelte';
  import UserCard from '../components/UserCard.svelte';
  import Modal from '../components/Modal.svelte';

  import type { GenderOption } from '../lib/auth';
  import type { PresenceMeta } from '../lib/presence';
  import {
    fetchOnlineDiscoverableUsers,
    type DiscoverableUser,
    type GenderFilterOption
  } from '../lib/discovery';
  import { findRandomMatch } from '../lib/matching';
  import { createManagedController } from '../lib/lifecycle';
  import { getFriendlyErrorMessage, isAbortError } from '../lib/error-utils';

  interface Props {
    onlineUsers?: string[];
    presenceMetaByUser?: Record<string, PresenceMeta>;
    currentUserGender?: GenderOption | null;
    theme?: 'light' | 'dark';
    onChat?: (user: DiscoverableUser) => void;
    onBlock?: (user: DiscoverableUser) => void;
    onNavigate?: (tab: string) => void;
    onToggleTheme?: () => void;
  }

  let {
    onlineUsers = [],
    presenceMetaByUser = {},
    currentUserGender = null,
    theme = 'light',
    onChat,
    onBlock,
    onNavigate,
    onToggleTheme
  }: Props = $props();

  const GENDER_PREF_STORAGE_KEY = 'connect_gender_filter_v1';

  let filter = $state<GenderFilterOption>('all');
  let users = $state<DiscoverableUser[]>([]);
  let searchQuery = $state('');

  let loading = $state(true);
  let matching = $state(false);
  let error = $state('');

  let selectedMatch = $state<DiscoverableUser | null>(null);
  let showMatchModal = $state(false);

  const filters: {
    value: GenderFilterOption;
    label: string;
  }[] = [
    { value: 'all', label: 'Everyone' },
    { value: 'male', label: 'Male' },
    { value: 'female', label: 'Female' },
    { value: 'other', label: 'Other' },
    { value: 'opposite', label: 'Opposite' }
  ];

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

  let matchController: ReturnType<typeof createManagedController> | null = null;

  async function refreshUsers(showSpinner = false) {
    if (showSpinner) loading = true;
    error = '';

    try {
      users = await fetchOnlineDiscoverableUsers({
        onlineUserIds: onlineUsers,
        presenceMetaByUser,
        genderFilter: filter,
        currentUserGender,
        limit: 60
      });
    } catch (err) {
      if (!isAbortError(err)) {
        error = getFriendlyErrorMessage(err, 'Could not find people.');
      }
    } finally {
      loading = false;
    }
  }

  function changeFilter(value: GenderFilterOption) {
    if (filter === value) return;
    filter = value;
    try {
      localStorage.setItem(GENDER_PREF_STORAGE_KEY, value);
    } catch {
      // Ignore storage error
    }
    void refreshUsers(true);
  }

  function cancelRandomMatch() {
    if (matchController) {
      const ctrl = matchController;
      matchController = null;
      void ctrl.dispose();
    }
    matching = false;
  }

  async function startRandomMatch() {
    if (matching) {
      cancelRandomMatch();
      return;
    }

    matching = true;
    error = '';

    const ctrl = createManagedController();
    matchController = ctrl;

    try {
      const result = await findRandomMatch({
        onlineUserIds: onlineUsers,
        presenceMetaByUser,
        genderFilter: filter,
        currentUserGender,
        signal: ctrl.signal
      });

      if (ctrl.signal.aborted) return;

      if (!result.match) {
        error =
          result.reason === 'no_online_users'
            ? 'No one else is online right now. Try again shortly.'
            : 'No matching people found for your selected filter.';
        return;
      }

      selectedMatch = result.match;
      showMatchModal = true;
    } catch (err) {
      if (!isAbortError(err)) {
        error = getFriendlyErrorMessage(err, 'Random matching failed.');
      }
    } finally {
      if (matchController === ctrl) {
        matchController = null;
      }
      matching = false;
    }
  }

  function openSelectedMatch() {
    if (!selectedMatch) return;
    const user = selectedMatch;
    selectedMatch = null;
    showMatchModal = false;
    onChat?.(user);
  }

  onMount(() => {
    try {
      const saved = localStorage.getItem(GENDER_PREF_STORAGE_KEY) as GenderFilterOption | null;
      if (saved && ['all', 'male', 'female', 'other', 'opposite'].includes(saved)) {
        filter = saved;
      }
    } catch {
      // Ignore storage error
    }

    void refreshUsers(true);

    return () => {
      cancelRandomMatch();
    };
  });

  $effect(() => {
    onlineUsers;
    currentUserGender;
    void refreshUsers(false);
  });
</script>

<svelte:head>
  <title>Discover — Connect.</title>
  <meta
    name="description"
    content="Discover online people and find meaningful conversations."
  />
</svelte:head>

<div class="discover-page">
  <Header
    title="Discover"
    subtitle="Find your next conversation"
    {theme}
    {onToggleTheme}
  />

  <main class="discover-content">
    <section class="discover-intro">
      <span class="eyebrow">EXPLORE CONNECTIONS</span>
      <h1>Someone new,<br />a new conversation.</h1>
      <p>
        Meet people who are online and start a conversation
        without limits.
      </p>
    </section>

    <section class="random-card">
      <div class="random-content">
        <span class="random-label">QUICK CONNECTION</span>
        <h2>Meet someone new.</h2>
        <p>
          Find a random person who is online and ready to chat.
        </p>

        <div class="random-actions">
          <button
            type="button"
            class="random-button"
            onclick={startRandomMatch}
            disabled={loading || onlineUsers.length === 0}
          >
            {#if matching}
              Finding someone...
            {:else}
              <svg viewBox="0 0 24 24" fill="none">
                <path
                  d="M4 7H8L16 17H20M17 14L20 17L17 20M4 17H8L11 13M13 11L16 7H20M17 4L20 7L17 10"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
              Find a random match
            {/if}
          </button>

          {#if matching}
            <button
              type="button"
              class="cancel-match-button"
              onclick={cancelRandomMatch}
            >
              Cancel
            </button>
          {/if}
        </div>
      </div>

      <div class="random-art">
        <div class="orbit orbit-one"></div>
        <div class="orbit orbit-two"></div>
        <div class="orbit-center">
          <svg viewBox="0 0 24 24" fill="none">
            <circle
              cx="9"
              cy="8"
              r="3"
              stroke="currentColor"
              stroke-width="1.7"
            />
            <path
              d="M3.5 20C3.5 16.7 5.9 14 9 14C12.1 14 14.5 16.7 14.5 20"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
            />
            <path
              d="M16 8H22M19 5V11"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
            />
          </svg>
        </div>
      </div>
    </section>

    <section class="filter-section">
      <div class="section-heading">
        <div>
          <h2>Preferences</h2>
          <p>Choose who you would like to meet.</p>
        </div>
      </div>

      <div class="filter-options">
        {#each filters as item (item.value)}
          <button
            type="button"
            class:active={filter === item.value}
            onclick={() => changeFilter(item.value)}
          >
            {item.label}
          </button>
        {/each}
      </div>

      <p class="filter-note">
        Opposite matches male and female profiles. Other profiles
        are available through the other filters.
      </p>
    </section>

    <section class="people-section">
      <div class="section-heading">
        <div>
          <h2>Available people</h2>
          <p>{filteredUsers.length} matching people online</p>
        </div>

        <span class="online-badge">
          <span></span>
          ONLINE
        </span>
      </div>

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
          placeholder="Search by name, username, or bio..."
          aria-label="Search people"
        />

        {#if searchQuery}
          <button
            type="button"
            onclick={() => (searchQuery = '')}
            aria-label="Clear search"
          >
            ×
          </button>
        {/if}
      </label>

      {#if loading}
        <div class="empty-state">
          <span class="spinner"></span>
          <strong>Discovering people...</strong>
          <p>Finding available connections.</p>
        </div>
      {:else if error && filteredUsers.length === 0}
        <div class="empty-state error-state">
          <strong>Something went wrong</strong>
          <p>{error}</p>
          <button type="button" onclick={() => void refreshUsers(true)}>
            Try again
          </button>
        </div>
      {:else if filteredUsers.length === 0}
        <div class="empty-state">
          <div class="empty-icon">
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
            </svg>
          </div>

          <strong>
            {searchQuery
              ? 'No matching people'
              : 'No one available right now'}
          </strong>

          <p>
            {searchQuery
              ? 'Try a different search term.'
              : 'Try another preference or check again later.'}
          </p>

          {#if searchQuery}
            <button type="button" onclick={() => (searchQuery = '')}>
              Clear search
            </button>
          {:else}
            <button type="button" onclick={() => void refreshUsers(true)}>
              Refresh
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

    {#if error && filteredUsers.length > 0}
      <div class="inline-error" role="alert">
        {error}
      </div>
    {/if}

    <footer class="discover-footer">
      <strong>Connect.</strong>
      <p>Every connection starts somewhere.</p>
    </footer>
  </main>

  <BottomNav
    activeTab="discover"
    onNavigate={(tab) => onNavigate?.(tab)}
  />

  <Modal
    open={showMatchModal}
    title="Someone is waiting!"
    description={selectedMatch
      ? `You found ${selectedMatch.full_name || selectedMatch.username}. Would you like to start a conversation?`
      : ''}
    confirmText="Start chatting"
    cancelText="Not now"
    onConfirm={openSelectedMatch}
    onCancel={() => {
      showMatchModal = false;
      selectedMatch = null;
    }}
  />
</div>

<style>
  .discover-page {
    min-height: 100vh;
    padding-bottom: 90px;
    background: var(--background, #f7f8fc);
    color: var(--text, #151927);
  }

  .discover-content {
    width: min(100% - 32px, 650px);
    margin: 0 auto;
  }

  .discover-intro {
    padding: 27px 0 23px;
  }

  .eyebrow {
    color: var(--accent, #5265d8);
    font-size: 9px;
    font-weight: 800;
    letter-spacing: 1.6px;
  }

  .discover-intro h1 {
    margin: 9px 0;
    font-size: clamp(25px, 6vw, 32px);
    line-height: 1.2;
    letter-spacing: -1.1px;
    font-weight: 850;
  }

  .discover-intro p {
    max-width: 330px;
    margin: 0;
    color: var(--muted, #858b9b);
    font-size: 12px;
    line-height: 1.7;
  }

  .random-card {
    position: relative;
    min-height: 180px;
    padding: 20px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    overflow: hidden;
    border-radius: 18px;
    background: var(--accent, #5265d8);
    color: #ffffff;
    box-sizing: border-box;
  }

  .random-content {
    position: relative;
    z-index: 2;
    max-width: 290px;
  }

  .random-label {
    color: rgba(255, 255, 255, 0.72);
    font-size: 8px;
    font-weight: 800;
    letter-spacing: 1.4px;
  }

  .random-content h2 {
    margin: 9px 0 6px;
    font-size: 20px;
    font-weight: 800;
    letter-spacing: -0.5px;
  }

  .random-content p {
    max-width: 245px;
    margin: 0;
    color: rgba(255, 255, 255, 0.8);
    font-size: 10px;
    line-height: 1.6;
  }

  .random-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 15px;
  }

  .random-button {
    min-height: 37px;
    padding: 0 12px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    border: 0;
    border-radius: 9px;
    background: #ffffff;
    color: var(--accent, #5265d8);
    font-family: inherit;
    font-size: 10px;
    font-weight: 800;
    cursor: pointer;
  }

  .random-button svg {
    width: 15px;
    height: 15px;
  }

  .random-button:disabled {
    opacity: 0.55;
  }

  .cancel-match-button {
    min-height: 37px;
    padding: 0 11px;
    border: 1px solid rgba(255, 255, 255, 0.45);
    border-radius: 9px;
    background: rgba(255, 255, 255, 0.14);
    color: #ffffff;
    font-size: 10px;
    font-weight: 750;
    cursor: pointer;
  }

  .random-art {
    position: absolute;
    right: -10px;
    top: 50%;
    width: 150px;
    height: 150px;
    transform: translateY(-50%);
    display: flex;
    align-items: center;
    justify-content: center;
    color: rgba(255, 255, 255, 0.9);
  }

  .orbit {
    position: absolute;
    border: 1px solid rgba(255, 255, 255, 0.17);
    border-radius: 50%;
  }

  .orbit-one {
    width: 100px;
    height: 100px;
  }

  .orbit-two {
    width: 135px;
    height: 135px;
  }

  .orbit-center {
    width: 53px;
    height: 53px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 17px;
    background: rgba(255, 255, 255, 0.14);
    backdrop-filter: blur(5px);
  }

  .orbit-center svg {
    width: 28px;
    height: 28px;
  }

  .filter-section,
  .people-section {
    margin-top: 27px;
  }

  .section-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 13px;
  }

  .section-heading h2 {
    margin: 0;
    font-size: 15px;
    font-weight: 800;
  }

  .section-heading p {
    margin: 5px 0 0;
    color: var(--muted, #858b9b);
    font-size: 10px;
  }

  .filter-options {
    display: flex;
    flex-wrap: wrap;
    gap: 7px;
  }

  .filter-options button {
    min-height: 34px;
    padding: 0 13px;
    border: 1px solid var(--border, #e8eaf0);
    border-radius: 9px;
    background: var(--surface, #ffffff);
    color: var(--muted, #858b9b);
    font-family: inherit;
    font-size: 10px;
    font-weight: 700;
    cursor: pointer;
  }

  .filter-options button.active {
    border-color: var(--accent, #5265d8);
    background: var(--accent-soft, #edf0ff);
    color: var(--accent, #5265d8);
  }

  .filter-note {
    margin: 9px 0 0;
    color: var(--muted, #858b9b);
    font-size: 9px;
    line-height: 1.6;
  }

  .online-badge {
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 5px 8px;
    border-radius: 7px;
    background: var(--success-soft, #e8f8f1);
    color: var(--success, #20ad79);
    font-size: 8px;
    font-weight: 800;
    letter-spacing: 0.5px;
  }

  .online-badge span {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--success, #20ad79);
  }

  .search-box {
    min-height: 44px;
    padding: 0 12px;
    display: flex;
    align-items: center;
    gap: 9px;
    border: 1px solid var(--border, #e8eaf0);
    border-radius: 11px;
    background: var(--surface, #ffffff);
  }

  .search-box > svg {
    width: 17px;
    height: 17px;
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
    font-size: 11px;
  }

  .search-box input::placeholder {
    color: var(--muted, #858b9b);
  }

  .search-box button {
    border: 0;
    background: transparent;
    color: var(--muted, #858b9b);
    font-size: 19px;
    cursor: pointer;
  }

  .user-list {
    margin-top: 13px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .empty-state {
    margin-top: 13px;
    min-height: 165px;
    padding: 22px 15px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    border: 1px solid var(--border, #e8eaf0);
    border-radius: 14px;
    background: var(--surface, #ffffff);
    text-align: center;
  }

  .empty-icon {
    width: 42px;
    height: 42px;
    margin-bottom: 11px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 13px;
    background: var(--accent-soft, #edf0ff);
    color: var(--accent, #5265d8);
  }

  .empty-icon svg {
    width: 22px;
    height: 22px;
  }

  .empty-state strong {
    font-size: 12px;
  }

  .empty-state p {
    max-width: 260px;
    margin: 7px 0 0;
    color: var(--muted, #858b9b);
    font-size: 10px;
    line-height: 1.6;
  }

  .empty-state button {
    margin-top: 12px;
    padding: 8px 13px;
    border: 0;
    border-radius: 8px;
    background: var(--accent-soft, #edf0ff);
    color: var(--accent, #5265d8);
    font-size: 10px;
    font-weight: 750;
    cursor: pointer;
  }

  .error-state {
    border-color: var(--danger, #e34e65);
  }

  .spinner {
    width: 19px;
    height: 19px;
    margin-bottom: 12px;
    border: 2px solid var(--border, #e8eaf0);
    border-top-color: var(--accent, #5265d8);
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
  }

  .inline-error {
    margin-top: 12px;
    padding: 10px;
    border-radius: 9px;
    background: var(--danger-soft, #fff0f1);
    color: var(--danger, #e34e65);
    font-size: 10px;
    line-height: 1.5;
  }

  .discover-footer {
    padding: 28px 0 10px;
    text-align: center;
  }

  .discover-footer strong {
    font-size: 11px;
    letter-spacing: 1px;
  }

  .discover-footer p {
    margin: 5px 0 0;
    color: var(--muted, #858b9b);
    font-size: 9px;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  @media (prefers-reduced-motion: reduce) {
    .spinner {
      animation: none;
    }
  }
</style>