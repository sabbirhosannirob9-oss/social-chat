<script lang="ts">
  import { signIn } from '../lib/auth';
  import { getFriendlyErrorMessage } from '../lib/error-utils';

  let {
    onSuccess,
    onSwitchToSignup,
    onSwitchToForgot
  }: {
    onSuccess?: () => void;
    onSwitchToSignup?: () => void;
    onSwitchToForgot?: () => void;
  } = $props();

  let email = $state('');
  let password = $state('');
  let showPassword = $state(false);
  let loading = $state(false);
  let errorMsg = $state('');

  async function handleSubmit(e: SubmitEvent) {
    e.preventDefault();
    if (loading) return;

    errorMsg = '';
    if (!email.trim() || !password) {
      errorMsg = 'Please enter both email and password.';
      return;
    }

    loading = true;
    try {
      await signIn(email, password);
      onSuccess?.();
    } catch (err) {
      errorMsg = getFriendlyErrorMessage(
        err,
        'Sign in failed. Please check your credentials.'
      );
    } finally {
      loading = false;
    }
  }
</script>

<section class="auth-page">
  <div class="auth-card">
    <div class="auth-header">
      <h1>Welcome back</h1>
      <p>Sign in to continue to Connect.</p>
    </div>

    {#if errorMsg}
      <div class="auth-alert error" role="alert">{errorMsg}</div>
    {/if}

    <form onsubmit={handleSubmit} class="auth-form" novalidate>
      <div class="field">
        <label for="login-email">Email</label>
        <input
          id="login-email"
          type="email"
          bind:value={email}
          placeholder="you@example.com"
          autocomplete="email"
          disabled={loading}
          required
        />
      </div>

      <div class="field">
        <label for="login-password">Password</label>
        <div class="password-wrap">
          <input
            id="login-password"
            type={showPassword ? 'text' : 'password'}
            bind:value={password}
            placeholder="Enter your password"
            autocomplete="current-password"
            disabled={loading}
            required
          />
          <button
            type="button"
            class="toggle-btn"
            onclick={() => (showPassword = !showPassword)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? 'Hide' : 'Show'}
          </button>
        </div>
      </div>

      <div class="actions-row">
        <button
          type="button"
          class="link-btn"
          onclick={() => onSwitchToForgot?.()}
          disabled={loading}
        >
          Forgot password?
        </button>
      </div>

      <button type="submit" class="primary-btn" disabled={loading}>
        {loading ? 'Signing in...' : 'Sign In'}
      </button>
    </form>

    <p class="auth-footer">
      Don't have an account?
      <button
        type="button"
        class="link-btn inline"
        onclick={() => onSwitchToSignup?.()}
        disabled={loading}
      >
        Sign up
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

  .password-wrap {
    position: relative;
    display: flex;
    align-items: center;
  }

  .password-wrap input {
    padding-right: 4rem;
  }

  .toggle-btn {
    position: absolute;
    right: 0.5rem;
    background: transparent;
    border: none;
    color: var(--accent, #8794ff);
    font-size: 0.8rem;
    font-weight: 650;
    cursor: pointer;
    padding: 0.25rem 0.45rem;
  }

  .actions-row {
    display: flex;
    justify-content: flex-end;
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
    font-size: 0.85rem;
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

  .auth-footer {
    margin: 0;
    text-align: center;
    font-size: 0.9rem;
    color: var(--muted, #929caf);
  }
</style>