
<script lang="ts">
  type Tab = 'home' | 'discover' | 'chats' | 'profile';

  interface Props {
    activeTab?: Tab;
    unreadCount?: number;
    onNavigate?: (tab: Tab) => void;
  }

  let {
    activeTab = 'home',
    unreadCount = 0,
    onNavigate
  }: Props = $props();

  const tabs: {
    id: Tab;
    label: string;
    icon: string;
  }[] = [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'discover', label: 'Discover', icon: 'compass' },
    { id: 'chats', label: 'Chats', icon: 'message' },
    { id: 'profile', label: 'Profile', icon: 'user' }
  ];
</script>

<nav class="bottom-nav" aria-label="Main navigation">
  {#each tabs as tab}
    <button
      type="button"
      class:active={activeTab === tab.id}
      class="nav-item"
      aria-current={activeTab === tab.id ? 'page' : undefined}
      onclick={() => onNavigate?.(tab.id)}
    >
      <span class="nav-icon">
        {#if tab.icon === 'home'}
          <svg viewBox="0 0 24 24" fill="none">
            <path
              d="M3 10.5L12 3L21 10.5V20A1 1 0 0 1 20 21H4A1 1 0 0 1 3 20V10.5Z"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
            <path
              d="M9 21V14H15V21"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linejoin="round"
            />
          </svg>
        {:else if tab.icon === 'compass'}
          <svg viewBox="0 0 24 24" fill="none">
            <circle
              cx="12"
              cy="12"
              r="9"
              stroke="currentColor"
              stroke-width="1.7"
            />
            <path
              d="M15.8 8.2L13.2 13.2L8.2 15.8L10.8 10.8L15.8 8.2Z"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linejoin="round"
            />
          </svg>
        {:else if tab.icon === 'message'}
          <svg viewBox="0 0 24 24" fill="none">
            <path
              d="M20 11.5A8.5 8.5 0 0 1 11.5 20C9.8 20 8.2 19.5 6.9 18.6L3 20L4.4 16.1A8.5 8.5 0 1 1 20 11.5Z"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
            <path
              d="M8 11.5H16M8 8.5H13"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
            />
          </svg>
        {:else}
          <svg viewBox="0 0 24 24" fill="none">
            <circle
              cx="12"
              cy="8"
              r="4"
              stroke="currentColor"
              stroke-width="1.7"
            />
            <path
              d="M4 21C4.5 17.2 7.7 15 12 15C16.3 15 19.5 17.2 20 21"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
            />
          </svg>
        {/if}
      </span>

      {#if tab.id === 'chats' && unreadCount > 0}
        <span class="unread-badge">
          {unreadCount > 99 ? '99+' : unreadCount}
        </span>
      {/if}

      <span class="nav-label">{tab.label}</span>
    </button>
  {/each}
</nav>

<style>
  .bottom-nav {
    position: fixed;
    z-index: 50;
    left: 0;
    right: 0;
    bottom: 0;
    min-height: 68px;
    padding: 7px 12px max(7px, env(safe-area-inset-bottom));
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    align-items: center;
    background: var(--surface, #ffffff);
    border-top: 1px solid var(--border, #e8eaf0);
    box-sizing: border-box;
  }

  .nav-item {
    position: relative;
    min-width: 0;
    min-height: 52px;
    padding: 5px 2px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    border: 0;
    border-radius: 12px;
    background: transparent;
    color: var(--muted, #858b9b);
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }

  .nav-icon {
    width: 23px;
    height: 23px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .nav-icon svg {
    width: 22px;
    height: 22px;
  }

  .nav-label {
    font-size: 10px;
    font-weight: 550;
  }

  .nav-item.active {
    color: var(--accent, #5265d8);
  }

  .nav-item.active .nav-label {
    font-weight: 750;
  }

  .unread-badge {
    position: absolute;
    top: 1px;
    left: calc(50% + 5px);
    min-width: 16px;
    height: 16px;
    padding: 0 4px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 20px;
    background: var(--danger, #e34e65);
    color: white;
    font-size: 9px;
    font-weight: 700;
    box-sizing: border-box;
  }
</style>
