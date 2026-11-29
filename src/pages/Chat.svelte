<script lang="ts">
  import { onMount, tick } from 'svelte';

  import Header from '../components/Header.svelte';
  import Message from '../components/Message.svelte';
  import ChatInput from '../components/ChatInput.svelte';
  import Modal from '../components/Modal.svelte';

  import { getCurrentUser } from '../lib/auth';
  import {
    getMessagesPage,
    markConversationAsRead,
    sendMessage,
    subscribeToUserMessages,
    type ChatMessage
  } from '../lib/messages';
  import { createTypingChannel } from '../lib/presence';
  import { blockUser, isBlockedBetween } from '../lib/blocks';
  import { triggerPushNotificationEdge } from '../lib/notifications';
  import { createManagedController } from '../lib/lifecycle';
  import { getFriendlyErrorMessage } from '../lib/error-utils';

  interface Props {
    peerId: string;
    username: string;
    fullName?: string;
    online?: boolean;
    theme?: 'light' | 'dark';
    targetLanguage?: 'bn' | 'en' | 'hi' | 'ar' | 'es';
    onBack?: () => void;
    onBlocked?: () => void;
    onToggleTheme?: () => void;
  }

  let {
    peerId,
    username,
    fullName = '',
    online = false,
    theme = 'light',
    targetLanguage = 'en',
    onBack,
    onBlocked,
    onToggleTheme
  }: Props = $props();

  let messages = $state<ChatMessage[]>([]);
  let hasMore = $state(false);
  let loading = $state(true);
  let loadingOlder = $state(false);
  let error = $state('');
  let isBlocked = $state(false);
  let peerTyping = $state(false);
  let actionLoading = $state(false);
  let showBlockModal = $state(false);
  let scrollContainer = $state<HTMLDivElement | null>(null);
  let currentUserId = $state('');

  let typingChannel: ReturnType<typeof createTypingChannel> | null = null;
  let lastTypingSentAt = 0;

  const displayName = $derived(fullName || username);

  async function scrollToBottom() {
    await tick();
    if (scrollContainer) {
      scrollContainer.scrollTop = scrollContainer.scrollHeight;
    }
  }

  async function loadInitialConversation() {
    loading = true;
    error = '';

    try {
      const user = await getCurrentUser();
      if (!user) {
        throw new Error('Please sign in again.');
      }
      currentUserId = user.id;

      const blocked = await isBlockedBetween(peerId);
      if (blocked) {
        isBlocked = true;
        messages = [];
        hasMore = false;
        return;
      }

      isBlocked = false;
      const page = await getMessagesPage({ peerUserId: peerId, limit: 30 });
      messages = page.messages;
      hasMore = page.hasMore;

      await markConversationAsRead(peerId).catch(() => {});
      await scrollToBottom();
    } catch (err) {
      error = getFriendlyErrorMessage(err, 'Could not load conversation.');
    } finally {
      loading = false;
    }
  }

  async function loadOlderMessages() {
    if (loadingOlder || !hasMore || messages.length === 0) return;

    loadingOlder = true;
    const oldest = messages[0];
    const prevHeight = scrollContainer?.scrollHeight ?? 0;

    try {
      const page = await getMessagesPage({
        peerUserId: peerId,
        limit: 25,
        beforeTimestamp: oldest.created_at
      });

      const existingIds = new Set(messages.map((m) => m.id));
      const freshOlder = page.messages.filter((m) => !existingIds.has(m.id));
      messages = [...freshOlder, ...messages];
      hasMore = page.hasMore;

      await tick();
      if (scrollContainer) {
        const nextHeight = scrollContainer.scrollHeight;
        scrollContainer.scrollTop = Math.max(0, nextHeight - prevHeight);
      }
    } catch (err) {
      error = getFriendlyErrorMessage(err, 'Could not load older messages.');
    } finally {
      loadingOlder = false;
    }
  }

  function handleTypingSignal() {
    if (!typingChannel || isBlocked) return;
    const now = Date.now();
    if (now - lastTypingSentAt < 1200) return;
    lastTypingSentAt = now;
    void typingChannel.sendTyping(true);
  }

  async function handleSend(content: string) {
    if (isBlocked) {
      throw new Error('This conversation is unavailable.');
    }

    error = '';
    const sent = await sendMessage(peerId, content);

    if (!messages.some((m) => m.id === sent.id)) {
      messages = [...messages, sent];
    }

    if (typingChannel) {
      void typingChannel.sendTyping(false);
    }

    triggerPushNotificationEdge({
      recipientUserId: peerId,
      title: `New message from @${username || displayName}`,
      body: sent.content,
      peerUserId: currentUserId,
      tag: `msg-${currentUserId}`
    });

    await scrollToBottom();
  }

  async function handleBlock() {
    if (actionLoading) return;
    actionLoading = true;

    try {
      await blockUser(peerId);
      isBlocked = true;
      messages = [];
      showBlockModal = false;
      onBlocked?.();
    } catch (err) {
      error = getFriendlyErrorMessage(err, 'Could not block this user.');
    } finally {
      actionLoading = false;
    }
  }

  onMount(() => {
    const ctrl = createManagedController();
    let disposed = false;

    void (async () => {
      await loadInitialConversation();
      if (disposed || !currentUserId) return;

      const msgSub = subscribeToUserMessages({
        currentUserId,
        onInsert: (msg) => {
          if (disposed) return;
          const isThreadMessage =
            (msg.sender_id === peerId && msg.receiver_id === currentUserId) ||
            (msg.sender_id === currentUserId && msg.receiver_id === peerId);

          if (!isThreadMessage) return;
          if (!messages.some((item) => item.id === msg.id)) {
            messages = [...messages, msg];
            if (msg.sender_id === peerId) {
              void markConversationAsRead(peerId).catch(() => {});
            }
            void scrollToBottom();
          }
        },
        onUpdate: (updated) => {
          if (disposed) return;
          messages = messages.map((item) =>
            item.id === updated.id ? updated : item
          );
        },
        onDelete: (deleted) => {
          if (disposed) return;
          messages = messages.filter((item) => item.id !== deleted.id);
        }
      });

      msgSub.start();
      ctrl.add(() => msgSub.stop());

      const tChannel = createTypingChannel({
        currentUserId,
        peerUserId: peerId,
        onPeerTypingChange: (isTyping) => {
          if (!disposed) {
            peerTyping = isTyping;
          }
        }
      });

      typingChannel = tChannel;
      tChannel.start();
      ctrl.add(async () => {
        typingChannel = null;
        await tChannel.stop();
      });
    })();

    return () => {
      disposed = true;
      void ctrl.dispose();
    };
  });
</script>

<svelte:head>
  <title>{displayName} — Connect.</title>
  <meta
    name="description"
    content="A private conversation on Connect."
  />
</svelte:head>

<div class="chat-page">
  <Header
    title={username}
    subtitle={isBlocked
      ? 'Conversation unavailable'
      : peerTyping
        ? 'Typing...'
        : online
          ? 'Online now'
          : 'Offline'}
    online={online && !isBlocked}
    showBack={true}
    onBack={onBack}
    {theme}
    {onToggleTheme}
  />

  <main class="chat-main">
    <div class="chat-profile">
      <div class="profile-avatar">
        {username.charAt(0).toUpperCase()}
        <span class:active={online && !isBlocked}></span>
      </div>

      <div class="profile-info">
        <strong>{displayName}</strong>
        <span>
          {#if isBlocked}
            Conversation unavailable
          {:else if peerTyping}
            <i></i> Typing a message...
          {:else if online}
            <i></i> Available to chat
          {:else}
            Offline
          {/if}
        </span>
      </div>

      <div class="chat-actions">
        <button
          type="button"
          class="action-button block-action"
          aria-label="Block user"
          title="Block user"
          onclick={() => (showBlockModal = true)}
          disabled={isBlocked}
        >
          <svg viewBox="0 0 24 24" fill="none">
            <circle
              cx="12"
              cy="12"
              r="9"
              stroke="currentColor"
              stroke-width="1.7"
            />
            <path
              d="M5.6 5.6L18.4 18.4"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
            />
          </svg>
        </button>
      </div>
    </div>

    <section class="messages-area" bind:this={scrollContainer}>
      <div class="conversation-start">
        <span class="conversation-line"></span>
        <span>PRIVATE CONVERSATION</span>
        <span class="conversation-line"></span>
      </div>

      {#if hasMore && !loading}
        <div class="load-more-wrap">
          <button
            type="button"
            class="load-more-btn"
            onclick={loadOlderMessages}
            disabled={loadingOlder}
          >
            {loadingOlder ? 'Loading...' : 'Load older messages'}
          </button>
        </div>
      {/if}

      {#if loading}
        <div class="chat-state">
          <span class="small-spinner"></span>
          <p>Loading conversation...</p>
        </div>
      {:else if isBlocked}
        <div class="chat-state">
          <div class="state-icon">⊘</div>
          <strong>Conversation unavailable</strong>
          <p>You cannot exchange messages with this user.</p>
        </div>
      {:else if error && messages.length === 0}
        <div class="chat-state">
          <strong>Couldn't load messages</strong>
          <p>{error}</p>
          <button type="button" onclick={loadInitialConversation}>
            Try again
          </button>
        </div>
      {:else if messages.length === 0}
        <div class="chat-state empty-chat">
          <div class="state-icon">
            <svg viewBox="0 0 24 24" fill="none">
              <path
                d="M20 11.5A7.5 7.5 0 0 1 12.5 19H5L3 21V11.5A7.5 7.5 0 0 1 10.5 4H12.5A7.5 7.5 0 0 1 20 11.5Z"
                stroke="currentColor"
                stroke-width="1.6"
                stroke-linejoin="round"
              />
              <path
                d="M8 11H15M8 14H12"
                stroke="currentColor"
                stroke-width="1.6"
                stroke-linecap="round"
              />
            </svg>
          </div>

          <strong>Start with a hello.</strong>
          <p>A good conversation can begin with just a few words.</p>
        </div>
      {:else}
        <div class="message-list">
          {#each messages as message (message.id)}
            <Message
              id={message.id}
              content={message.content}
              createdAt={message.created_at}
              isOwn={message.sender_id === currentUserId}
              {targetLanguage}
            />
          {/each}
        </div>
      {/if}

      {#if peerTyping && !isBlocked}
        <div class="typing-indicator">
          {displayName} is typing...
        </div>
      {/if}

      {#if error && messages.length > 0}
        <div class="inline-error" role="alert">
          {error}
        </div>
      {/if}
    </section>

    <div class="chat-composer">
      {#if isBlocked}
        <div class="blocked-notice">
          This conversation is unavailable.
        </div>
      {:else}
        <ChatInput
          onSend={handleSend}
          disabled={loading}
          placeholder="Write a message..."
          maxLength={4000}
          oninput={handleTypingSignal}
        />
      {/if}
    </div>
  </main>

  <Modal
    open={showBlockModal}
    title="Block this user?"
    description="They will no longer be able to exchange messages with you. This action can be reversed later."
    confirmText="Block user"
    variant="danger"
    loading={actionLoading}
    onConfirm={handleBlock}
    onCancel={() => (showBlockModal = false)}
  />
</div>

<style>
  .chat-page {
    height: 100dvh;
    min-height: 450px;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    background: var(--background, #f7f8fc);
    color: var(--text, #151927);
  }

  .chat-main {
    width: min(100%, 680px);
    flex: 1;
    min-height: 0;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
  }

  .chat-profile {
    min-height: 69px;
    padding: 9px 16px;
    display: flex;
    align-items: center;
    gap: 10px;
    border-bottom: 1px solid var(--border, #e8eaf0);
    background: var(--surface, #ffffff);
    box-sizing: border-box;
  }

  .profile-avatar {
    position: relative;
    width: 40px;
    height: 40px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 13px;
    background: var(--accent-soft, #edf0ff);
    color: var(--accent, #5265d8);
    font-size: 16px;
    font-weight: 800;
  }

  .profile-avatar > span {
    position: absolute;
    right: -2px;
    bottom: -2px;
    width: 10px;
    height: 10px;
    border: 2px solid var(--surface, #ffffff);
    border-radius: 50%;
    background: var(--muted, #858b9b);
  }

  .profile-avatar > span.active {
    background: var(--success, #20ad79);
  }

  .profile-info {
    min-width: 0;
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }

  .profile-info strong {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 12px;
    font-weight: 800;
  }

  .profile-info > span {
    display: flex;
    align-items: center;
    gap: 5px;
    color: var(--muted, #858b9b);
    font-size: 10px;
  }

  .profile-info i {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--success, #20ad79);
  }

  .chat-actions {
    display: flex;
    gap: 5px;
  }

  .action-button {
    width: 34px;
    height: 34px;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 0;
    border-radius: 9px;
    background: var(--surface-muted, #f1f2f6);
    color: var(--muted, #858b9b);
    cursor: pointer;
  }

  .action-button svg {
    width: 17px;
    height: 17px;
  }

  .block-action {
    color: var(--danger, #e34e65);
  }

  .action-button:disabled {
    opacity: 0.35;
  }

  .messages-area {
    flex: 1;
    min-height: 0;
    padding: 15px 13px 20px;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-color: var(--border, #e8eaf0) transparent;
  }

  .conversation-start {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    margin-bottom: 14px;
    color: var(--muted, #858b9b);
    font-size: 8px;
    font-weight: 800;
    letter-spacing: 1px;
  }

  .conversation-line {
    width: 30px;
    height: 1px;
    background: var(--border, #e8eaf0);
  }

  .load-more-wrap {
    display: flex;
    justify-content: center;
    margin-bottom: 12px;
  }

  .load-more-btn {
    padding: 6px 12px;
    border: 1px solid var(--border, #e8eaf0);
    border-radius: 8px;
    background: var(--surface, #ffffff);
    color: var(--accent, #5265d8);
    font-size: 10px;
    font-weight: 700;
    cursor: pointer;
  }

  .message-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .typing-indicator {
    margin-top: 8px;
    color: var(--muted, #858b9b);
    font-size: 10px;
    font-style: italic;
  }

  .chat-state {
    min-height: 190px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
  }

  .chat-state strong {
    margin-top: 11px;
    font-size: 13px;
  }

  .chat-state p {
    max-width: 250px;
    margin: 7px 0 0;
    color: var(--muted, #858b9b);
    font-size: 11px;
    line-height: 1.6;
  }

  .chat-state button {
    margin-top: 12px;
    padding: 8px 14px;
    border: 0;
    border-radius: 8px;
    background: var(--accent-soft, #edf0ff);
    color: var(--accent, #5265d8);
    font-weight: 700;
    font-size: 11px;
    cursor: pointer;
  }

  .state-icon {
    width: 43px;
    height: 43px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 14px;
    background: var(--accent-soft, #edf0ff);
    color: var(--accent, #5265d8);
    font-size: 23px;
  }

  .state-icon svg {
    width: 22px;
    height: 22px;
  }

  .small-spinner {
    width: 19px;
    height: 19px;
    border: 2px solid var(--border, #e8eaf0);
    border-top-color: var(--accent, #5265d8);
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
  }

  .chat-composer {
    flex-shrink: 0;
    padding: 10px 12px max(10px, env(safe-area-inset-bottom));
    border-top: 1px solid var(--border, #e8eaf0);
    background: var(--surface, #ffffff);
  }

  .blocked-notice {
    padding: 12px;
    border-radius: 10px;
    background: var(--danger-soft, #fff0f1);
    color: var(--danger, #e34e65);
    text-align: center;
    font-size: 11px;
    font-weight: 650;
  }

  .inline-error {
    margin: 12px 0;
    padding: 9px;
    border-radius: 8px;
    background: var(--danger-soft, #fff0f1);
    color: var(--danger, #e34e65);
    font-size: 10px;
    overflow-wrap: anywhere;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  @media (prefers-reduced-motion: reduce) {
    .small-spinner {
      animation: none;
    }
  }
</style>