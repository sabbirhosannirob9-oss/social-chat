
<script lang="ts">
  import { onMount } from 'svelte';
  import {
    getInstallStatus,
    subscribeInstallStatus,
    installPWA,
    type InstallStatus
  } from '../lib/pwa';

  let status = $state<InstallStatus>(getInstallStatus());
  let installing = $state(false);
  let message = $state('');

  onMount(() => {
    return subscribeInstallStatus((nextStatus) => {
      status = nextStatus;
    });
  });

  async function handleInstall() {
    if (installing) return;

    installing = true;
    message = '';

    const installed = await installPWA();

    if (!installed) {
      message = 'Installation was cancelled or is unavailable.';
    }

    installing = false;
  }
</script>

{#if status === 'available'}
  <div class="install-card">
    <div class="install-content">
      <div class="install-icon">
        <span>+</span>
      </div>

      <div class="install-info">
        <h3>Install Connect.</h3>
        <p>Enjoy a smoother experience on your device.</p>
      </div>
    </div>

    <button
      class="install-button"
      onclick={handleInstall}
      disabled={installing}
    >
      {installing ? 'Installing...' : 'Install App'}
    </button>

    {#if message}
      <p class="install-message">{message}</p>
    {/if}
  </div>
{/if}

<style>
  .install-card {
    width: 100%;
    padding: 15px;
    display: flex;
    flex-direction: column;
    gap: 13px;
    border: 1px solid var(--border);
    border-radius: 16px;
    background: var(--surface);
    box-shadow: var(--shadow-sm);
  }

  .install-content {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .install-icon {
    width: 42px;
    height: 42px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    border-radius: 12px;
    background: var(--accent-soft);
    color: var(--accent);
    font-size: 26px;
    font-weight: 500;
  }

  .install-info {
    min-width: 0;
  }

  .install-info h3 {
    margin: 0;
    color: var(--text);
    font-size: 13px;
    font-weight: 800;
  }

  .install-info p {
    margin: 5px 0 0;
    color: var(--muted);
    font-size: 10px;
    line-height: 1.5;
  }

  .install-button {
    width: 100%;
    min-height: 42px;
    border: 0;
    border-radius: 11px;
    background: var(--accent);
    color: #fff;
    font-size: 11px;
    font-weight: 750;
  }

  .install-button:disabled {
    opacity: 0.6;
  }

  .install-message {
    margin: 0;
    color: var(--muted);
    font-size: 10px;
    line-height: 1.5;
  }
</style>
