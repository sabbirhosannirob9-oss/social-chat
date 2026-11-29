<script lang="ts">
  import { resetPassword } from '../lib/auth';
  import { getFriendlyErrorMessage } from '../lib/error-utils';

  let {
    onBackToLogin
  }: {
    onBackToLogin?: () => void;
  } = $props();

  let email = $state('');
  let loading = $state(false);
  let errorMsg = $state('');
  let sentMsg = $state('');

  async function handleSubmit(e: SubmitEvent) {
    e.preventDefault();
    if (loading) return;

    errorMsg = '';
    sentMsg = '';

    if (!email.trim()) {
      errorMsg = 'Please enter your registered email address.';
      return;
    }

    loading = true;
    try {
      await resetPassword(email);
      sentMsg =
        'Password reset link sent! Please check your email inbox.';
    } catch (err) {
      errorMsg = getFriendlyErrorMessage(
        err,
        'Could not send reset link. Please try again.'
      );
    } finally {
      loading = false;
    }
  }
</script>

<section class="auth-page">
  <div class="auth-card">
    <div class="auth-header">
      <h1>Reset password</h1>
      <p>Enter your email to receive a password reset link</p>
    </div>

    {#if errorMsg}
      <div class="auth-alert error" role="alert">{errorMsg}</div>
    {/if}

    {#if sentMsg}
      <div class="auth-alert success" role="status">{sentMsg}</div>
    {/if}

    <form onsubmit={handleSubmit} class="auth-form" novalidate>
      <div class="field">
        <label for="reset-email">Email</label>
        <input
          id="reset-email"
          type="email"
          bind:value={email}
          placeholder="you@example.com"
          autocomplete="email"
          disabled={loading}
          required
        />
      </div>

      <button type="submit" class="primary-btn" disabled={loading}>
        {loading ? 'Sending link...' : 'Send Reset Link'}
      </button>
    </form>

    <p class="auth-footer">
      <button
        type="button"
        class="link-btn inline"
        onclick={() => onBackToLogin?.()}
        disabled={loading}
      >
        Back to Sign In
      </button>
    </p>
  </div>
</section>

<style>
  .auth-page {
    min-height: 100dvh;
    display: grid;
    place-items: center;
    padding: 1.25rem;
    padding-top: calc(1.25rem + env(safe-area-inset-top));
    padding-bottom: calc(1.25rem + env(safe-area-inset-bottom));
    background: var(--background, #080d18);
    color: var(--text, #edf0f7);
  }

  .auth-card {
    width: 100%;
    max-width: 400px;
    background: var(--surface, #111827);
    border: 1px solid var(--border, rgba(255, 255, 255, 0.1));
    border-radius: 16px;
    padding: 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1.1rem;
  }

  .auth-header h1 {
    margin: 0 0 0.25rem;
    font-size: 1.5rem;
  }

  .auth-header p {
    margin: 0;
    color: var(--muted, #929caf);
    font-size: 0.92rem;
  }

  .auth-form {
    display: flex;
    flex-direction: column;
    gap: 0.95rem;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .field label {
    font-size: 0.875rem;
    font-weight: 600;
  }

  .field input {
    width: 100%;
    padding: 0.7rem 0.85rem;
    border-radius: 10px;
    border: 1px solid var(--border, rgba(255, 255, 255, 0.15));
    background: var(--surface-muted, #1a2333);
    color: inherit;
    font-size: 0.95rem;
    box-sizing: border-box;
  }

  .primary-btn {
    width: 100%;
    padding: 0.78rem 1rem;
    border: none;
    border-radius: 10px;
    background: var(--accent, #8794ff);
    color: #080d18;
    font-size: 0.95rem;
    font-weight: 750;
    cursor: pointer;
  }

  .primary-btn:disabled {
    opacity: 0.65;
    cursor: not-allowed;
  }

  .link-btn {
    background: none;
    border: none;
    color: var(--accent, #8794ff);
    cursor: pointer;
    padding: 0;
  }

  .link-btn.inline {
    font-size: inherit;
    font-weight: 650;
  }

  .auth-alert {
    padding: 0.7rem 0.85rem;
    border-radius: 10px;
    font-size: 0.875rem;
  }

  .auth-alert.error {
    background: var(--danger-soft, rgba(239, 68, 68, 0.15));
    border: 1px solid rgba(239, 68, 68, 0.4);
    color: var(--danger, #ff788d);
  }

  .auth-alert.success {
    background: var(--success-soft, rgba(34, 197, 94, 0.15));
    border: 1px solid rgba(34, 197, 94, 0.4);
    color: var(--success, #54c99c);
  }

  .auth-footer {
    margin: 0;
    text-align: center;
    font-size: 0.9rem;
    color: var(--muted, #929caf);
  }
</style>