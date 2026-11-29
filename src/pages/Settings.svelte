<script lang="ts">
  import { onMount } from 'svelte';

  import Header from '../components/Header.svelte';
  import BottomNav from '../components/BottomNav.svelte';
  import Modal from '../components/Modal.svelte';

  import { getCurrentUser } from '../lib/auth';
  import { supabase } from '../lib/supabase';
  import type { GenderFilterOption } from '../lib/discovery';
  import {
    getPushPermissionState,
    subscribeToPushNotifications,
    unsubscribeFromPushNotifications,
    type PushPermissionState
  } from '../lib/notifications';
  import { getFriendlyErrorMessage } from '../lib/error-utils';

  type TranslationLanguage = 'bn' | 'en' | 'hi' | 'ar' | 'es';

  interface Props {
    theme?: 'light' | 'dark';
    targetLanguage?: TranslationLanguage;
    onToggleTheme?: () => void;
    onThemeChange?: (theme: 'light' | 'dark') => void;
    onLanguageChange?: (language: TranslationLanguage) => void;
    onNavigate?: (tab: string) => void;
    onSignOut?: () => void | Promise<void>;
  }

  let {
    theme = 'light',
    targetLanguage = 'en',
    onToggleTheme,
    onThemeChange,
    onLanguageChange,
    onNavigate,
    onSignOut
  }: Props = $props();

  const GENDER_PREF_STORAGE_KEY = 'connect_gender_filter_v1';

  let genderFilter = $state<GenderFilterOption>('all');
  let language = $state<TranslationLanguage>('en');
  let pushPermission = $state<PushPermissionState>('default');
  let pushSubscribed = $state(false);
  let pushBusy = $state(false);

  $effect(() => {
    language = targetLanguage;
  });

  let blockedUsers = $state<{
    id: string;
    blocked_id: string;
    created_at: string;
  }[]>([]);

  let loading = $state(true);
  let error = $state('');
  let success = $state('');

  let showSignOutModal = $state(false);
  let actionLoading = $state(false);

  const genderOptions: { value: GenderFilterOption; label: string }[] = [
    { value: 'all', label: 'Everyone' },
    { value: 'male', label: 'Male' },
    { value: 'female', label: 'Female' },
    { value: 'other', label: 'Other' },
    { value: 'opposite', label: 'Opposite gender' }
  ];

  const languageOptions: {
    value: TranslationLanguage;
    label: string;
  }[] = [
    { value: 'bn', label: 'Bengali (BN)' },
    { value: 'en', label: 'English (EN)' },
    { value: 'hi', label: 'Hindi (HI)' },
    { value: 'ar', label: 'Arabic (AR)' },
    { value: 'es', label: 'Spanish (ES)' }
  ];

  onMount(() => {
    let active = true;

    async function initialize() {
      loading = true;
      error = '';

      try {
        const savedFilter = localStorage.getItem(GENDER_PREF_STORAGE_KEY) as GenderFilterOption | null;
        if (savedFilter && ['all', 'male', 'female', 'other', 'opposite'].includes(savedFilter)) {
          genderFilter = savedFilter;
        }

        pushPermission = getPushPermissionState();

        const user = await getCurrentUser();
        if (user) {
          const [blockedRes, subRes] = await Promise.all([
            supabase
              .from('blocked_users')
              .select('id, blocked_id, created_at')
              .eq('blocker_id', user.id)
              .order('created_at', { ascending: false }),
            supabase
              .from('push_subscriptions')
              .select('id')
              .eq('user_id', user.id)
              .limit(1)
          ]);

          if (!active) return;

          if (!blockedRes.error && blockedRes.data) {
            blockedUsers = blockedRes.data;
          }

          if (!subRes.error && subRes.data && subRes.data.length > 0 && pushPermission === 'granted') {
            pushSubscribed = true;
          }
        }
      } catch (err) {
        if (!active) return;
        error = getFriendlyErrorMessage(err, 'Could not load settings.');
      } finally {
        if (active) loading = false;
      }
    }

    void initialize();

    return () => {
      active = false;
    };
  });

  function updateGender(value: GenderFilterOption) {
    genderFilter = value;
    try {
      localStorage.setItem(GENDER_PREF_STORAGE_KEY, value);
    } catch {
      // Ignore storage error
    }
    success = 'Matching preference updated.';
  }

  function updateLanguage(value: string) {
    language = value as TranslationLanguage;
    onLanguageChange?.(language);
    success = 'Translation language updated.';
  }

  function updateTheme(value: 'light' | 'dark') {
    if (value === theme) return;
    onThemeChange?.(value);
    if (!onThemeChange) {
      onToggleTheme?.();
    }
    success = 'Appearance updated.';
  }

  async function togglePushNotifications() {
    if (pushBusy) return;
    pushBusy = true;
    error = '';
    success = '';

    try {
      if (pushSubscribed) {
        await unsubscribeFromPushNotifications();
        pushSubscribed = false;
        success = 'Push notifications disabled.';
      } else {
        const enabled = await subscribeToPushNotifications();
        pushPermission = getPushPermissionState();
        pushSubscribed = enabled;
        success = enabled
          ? 'Push notifications enabled for new messages.'
          : 'Notification permission was not granted.';
      }
    } catch (err) {
      error = getFriendlyErrorMessage(err, 'Could not update push notification setting.');
    } finally {
      pushBusy = false;
    }
  }

  async function handleUnblock(blockedUserId: string) {
    if (actionLoading) return;
    actionLoading = true;
    error = '';
    success = '';

    try {
      const user = await getCurrentUser();
      if (!user) throw new Error('Please sign in again.');

      const { error: delError } = await supabase
        .from('blocked_users')
        .delete()
        .eq('blocker_id', user.id)
        .eq('blocked_id', blockedUserId);

      if (delError) throw delError;

      blockedUsers = blockedUsers.filter((item) => item.blocked_id !== blockedUserId);
      success = 'User unblocked.';
    } catch (err) {
      error = getFriendlyErrorMessage(err, 'Could not unblock this user.');
    } finally {
      actionLoading = false;
    }
  }

  async function handleSignOut() {
    if (actionLoading) return;
    actionLoading = true;
    error = '';

    try {
      await onSignOut?.();
      showSignOutModal = false;
    } catch (err) {
      error = getFriendlyErrorMessage(err, 'Could not sign out.');
    } finally {
      actionLoading = false;
    }
  }
</script>

<svelte:head>
  <title>Settings — Connect.</title>
</svelte:head>

<div class="settings-page">
  <Header
    title="Settings"
    subtitle="Make Connect. yours"
    {theme}
    {onToggleTheme}
  />

  <main class="settings-content">
    <section class="settings-intro">
      <span class="eyebrow">PERSONALIZATION</span>
      <h1>Your preferences.</h1>
      <p>Manage your experience, notifications, and privacy.</p>
    </section>

    {#if error}
      <div class="notice error-notice" role="alert">
        {error}
      </div>
    {/if}

    {#if success}
      <div class="notice success-notice" role="status">
        {success}
      </div>
    {/if}

    {#if loading}
      <div class="loading-state">
        <span></span>
        Loading your settings...
      </div>
    {:else}
      <section class="settings-section">
        <div class="section-title">
          <h2>Appearance</h2>
          <p>Choose how Connect. looks.</p>
        </div>

        <div class="theme-options">
          <button
            type="button"
            class:active={theme === 'light'}
            onclick={() => updateTheme('light')}
          >
            <span class="theme-preview light-preview">
              <span></span>
              <i></i>
            </span>
            <strong>Light</strong>
            {#if theme === 'light'}
              <span class="selected-mark">✓</span>
            {/if}
          </button>

          <button
            type="button"
            class:active={theme === 'dark'}
            onclick={() => updateTheme('dark')}
          >
            <span class="theme-preview dark-preview">
              <span></span>
              <i></i>
            </span>
            <strong>Dark</strong>
            {#if theme === 'dark'}
              <span class="selected-mark">✓</span>
            {/if}
          </button>
        </div>
      </section>

      <section class="settings-section">
        <div class="section-title">
          <h2>Notifications</h2>
          <p>Receive alerts when someone messages you.</p>
        </div>

        <div class="push-row">
          <div>
            <strong>Web Push Alerts</strong>
            <p>
              Status: {pushPermission === 'unsupported' ? 'Unsupported on device' : pushPermission}
            </p>
          </div>

          <button
            type="button"
            class="push-toggle-btn"
            disabled={pushBusy || pushPermission === 'unsupported'}
            onclick={togglePushNotifications}
          >
            {pushBusy ? 'Updating...' : pushSubscribed ? 'Disable' : 'Enable'}
          </button>
        </div>
      </section>

      <section class="settings-section">
        <div class="section-title">
          <h2>Matching preferences</h2>
          <p>Choose the people you want to discover.</p>
        </div>

        <label class="field-label" for="gender-filter">
          Gender preference
        </label>

        <select
          id="gender-filter"
          value={genderFilter}
          onchange={(event) =>
            updateGender(event.currentTarget.value as GenderFilterOption)}
        >
          {#each genderOptions as option (option.value)}
            <option value={option.value}>
              {option.label}
            </option>
          {/each}
        </select>

        <span class="field-hint">
          Your preference is used when discovering and matching online people.
        </span>
      </section>

      <section class="settings-section">
        <div class="section-title">
          <h2>Translation</h2>
          <p>Choose the default language for translated messages.</p>
        </div>

        <label class="field-label" for="translation-language">
          Preferred language
        </label>

        <select
          id="translation-language"
          value={language}
          onchange={(event) => updateLanguage(event.currentTarget.value)}
        >
          {#each languageOptions as option (option.value)}
            <option value={option.value}>
              {option.label}
            </option>
          {/each}
        </select>

        <span class="field-hint">
          Translation is optional and available directly inside messages.
        </span>
      </section>

      <section class="settings-section">
        <div class="section-title">
          <h2>Blocked users</h2>
          <p>Manage people you have blocked.</p>
        </div>

        {#if blockedUsers.length === 0}
          <div class="simple-empty">
            <span>No blocked users</span>
          </div>
        {:else}
          <div class="blocked-list">
            {#each blockedUsers as user (user.blocked_id)}
              <div class="blocked-row">
                <div class="blocked-avatar">U</div>

                <div class="blocked-info">
                  <strong>Blocked account</strong>
                  <span>Unavailable in discovery and chat</span>
                </div>

                <button
                  type="button"
                  class="unblock-button"
                  disabled={actionLoading}
                  onclick={() => handleUnblock(user.blocked_id)}
                >
                  Unblock
                </button>
              </div>
            {/each}
          </div>
        {/if}
      </section>

      <section class="settings-section account-section">
        <div class="section-title">
          <h2>Account</h2>
          <p>Manage your Connect. session.</p>
        </div>

        <button
          type="button"
          class="signout-button"
          onclick={() => (showSignOutModal = true)}
        >
          <svg viewBox="0 0 24 24" fill="none">
            <path
              d="M10 17L15 12L10 7M15 12H3M14 3H19C20.1 3 21 3.9 21 5V19C21 20.1 20.1 21 19 21H14"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
          Sign out
        </button>
      </section>
    {/if}

    <footer class="settings-footer">
      <strong>Connect.</strong>
      <p>Meaningful conversations, without the noise.</p>
      <span>Version 1.0.0</span>
    </footer>
  </main>

  <BottomNav
    activeTab="settings"
    onNavigate={(tab) => onNavigate?.(tab)}
  />

  <Modal
    open={showSignOutModal}
    title="Sign out?"
    description="You will need to sign in again to continue using Connect."
    confirmText="Sign out"
    variant="danger"
    loading={actionLoading}
    onConfirm={handleSignOut}
    onCancel={() => (showSignOutModal = false)}
  />
</div>

<style>
  .settings-page {
    min-height: 100vh;
    padding-bottom: 90px;
    background: var(--background, #f7f8fc);
    color: var(--text, #151927);
  }

  .settings-content {
    width: min(100% - 32px, 650px);
    margin: 0 auto;
  }

  .settings-intro {
    padding: 27px 0 22px;
  }

  .eyebrow {
    color: var(--accent, #5265d8);
    font-size: 9px;
    font-weight: 800;
    letter-spacing: 1.5px;
  }

  .settings-intro h1 {
    margin: 8px 0 6px;
    font-size: 27px;
    letter-spacing: -1px;
    font-weight: 850;
  }

  .settings-intro p {
    margin: 0;
    color: var(--muted, #858b9b);
    font-size: 11px;
  }

  .settings-section {
    margin-bottom: 13px;
    padding: 17px 15px;
    border: 1px solid var(--border, #e8eaf0);
    border-radius: 15px;
    background: var(--surface, #ffffff);
  }

  .section-title {
    margin-bottom: 14px;
  }

  .section-title h2 {
    margin: 0;
    font-size: 13px;
    font-weight: 800;
  }

  .section-title p {
    margin: 5px 0 0;
    color: var(--muted, #858b9b);
    font-size: 10px;
    line-height: 1.5;
  }

  .theme-options {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }

  .theme-options button {
    position: relative;
    min-width: 0;
    padding: 10px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    border: 1px solid var(--border, #e8eaf0);
    border-radius: 11px;
    background: var(--surface, #ffffff);
    color: var(--text, #151927);
    text-align: left;
    font-family: inherit;
    cursor: pointer;
  }

  .theme-options button.active {
    border-color: var(--accent, #5265d8);
    background: var(--accent-soft, #edf0ff);
  }

  .theme-options strong {
    font-size: 10px;
  }

  .theme-preview {
    height: 47px;
    padding: 7px;
    display: flex;
    flex-direction: column;
    gap: 5px;
    border-radius: 7px;
  }

  .light-preview {
    background: #f1f2f7;
  }

  .dark-preview {
    background: #151b2b;
  }

  .theme-preview span {
    width: 65%;
    height: 6px;
    border-radius: 4px;
    background: #aab1c1;
  }

  .theme-preview i {
    width: 85%;
    height: 16px;
    border-radius: 5px;
    background: #ffffff;
  }

  .dark-preview i {
    background: #30394e;
  }

  .selected-mark {
    position: absolute;
    top: 8px;
    right: 9px;
    color: var(--accent, #5265d8);
    font-size: 12px;
    font-weight: 800;
  }

  .push-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .push-row strong {
    font-size: 11px;
  }

  .push-row p {
    margin: 4px 0 0;
    color: var(--muted, #858b9b);
    font-size: 9px;
  }

  .push-toggle-btn {
    padding: 8px 13px;
    border: 0;
    border-radius: 9px;
    background: var(--accent-soft, #edf0ff);
    color: var(--accent, #5265d8);
    font-size: 10px;
    font-weight: 750;
    cursor: pointer;
  }

  .push-toggle-btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .field-label {
    display: block;
    margin-bottom: 7px;
    color: var(--text, #151927);
    font-size: 10px;
    font-weight: 700;
  }

  .settings-section select {
    width: 100%;
    min-height: 42px;
    padding: 0 11px;
    border: 1px solid var(--border, #e8eaf0);
    border-radius: 9px;
    outline: none;
    background: var(--background, #f7f8fc);
    color: var(--text, #151927);
    font-family: inherit;
    font-size: 11px;
  }

  .settings-section select:focus {
    border-color: var(--accent, #5265d8);
  }

  .field-hint {
    display: block;
    margin-top: 8px;
    color: var(--muted, #858b9b);
    font-size: 9px;
    line-height: 1.5;
  }

  .simple-empty {
    padding: 14px;
    border-radius: 9px;
    background: var(--surface-muted, #f1f2f6);
    color: var(--muted, #858b9b);
    text-align: center;
    font-size: 10px;
  }

  .blocked-list {
    display: flex;
    flex-direction: column;
    gap: 9px;
  }

  .blocked-row {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 9px;
    border-radius: 10px;
    background: var(--surface-muted, #f1f2f6);
  }

  .blocked-avatar {
    width: 34px;
    height: 34px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 10px;
    background: var(--accent-soft, #edf0ff);
    color: var(--accent, #5265d8);
    font-size: 12px;
    font-weight: 800;
  }

  .blocked-info {
    min-width: 0;
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .blocked-info strong {
    font-size: 10px;
  }

  .blocked-info span {
    color: var(--muted, #858b9b);
    font-size: 9px;
  }

  .unblock-button {
    padding: 7px 9px;
    border: 1px solid var(--border, #e8eaf0);
    border-radius: 7px;
    background: var(--surface, #ffffff);
    color: var(--accent, #5265d8);
    font-size: 9px;
    font-weight: 750;
    cursor: pointer;
  }

  .unblock-button:disabled {
    opacity: 0.5;
  }

  .signout-button {
    width: 100%;
    min-height: 42px;
    padding: 0 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    border: 1px solid var(--danger, #e34e65);
    border-radius: 10px;
    background: var(--danger-soft, #fff0f1);
    color: var(--danger, #e34e65);
    font-family: inherit;
    font-size: 11px;
    font-weight: 800;
    cursor: pointer;
  }

  .signout-button svg {
    width: 16px;
    height: 16px;
  }

  .settings-footer {
    padding: 22px 0 12px;
    text-align: center;
  }

  .settings-footer strong {
    font-size: 11px;
    letter-spacing: 1px;
  }

  .settings-footer p {
    margin: 5px 0;
    color: var(--muted, #858b9b);
    font-size: 9px;
  }

  .settings-footer span {
    color: var(--muted, #858b9b);
    font-size: 8px;
  }

  .notice {
    margin-bottom: 12px;
    padding: 10px 12px;
    border-radius: 9px;
    font-size: 10px;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }

  .error-notice {
    background: var(--danger-soft, #fff0f1);
    color: var(--danger, #e34e65);
  }

  .success-notice {
    background: var(--success-soft, #e8f8f1);
    color: var(--success, #20ad79);
  }

  .loading-state {
    min-height: 150px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    color: var(--muted, #858b9b);
    font-size: 11px;
  }

  .loading-state span {
    width: 15px;
    height: 15px;
    border: 2px solid var(--border, #e8eaf0);
    border-top-color: var(--accent, #5265d8);
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  @media (prefers-reduced-motion: reduce) {
    .loading-state span {
      animation: none;
    }
  }
</style>