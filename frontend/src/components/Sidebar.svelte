<script lang="ts">
  import { type Snippet } from 'svelte';
  import Icon from './Icon.svelte';
  import {
    SIDEBAR_COLLAPSED_KEY,
    SIDEBAR_WIDTH_DEFAULT,
    SIDEBAR_WIDTH_KEY,
    SIDEBAR_WIDTH_MAX,
    SIDEBAR_WIDTH_MIN,
  } from '../lib/constants';
  import type { SidebarMode } from '../lib/types';

  let {
    collapsed = $bindable(false),
    onToggle,
    onSelectMode,
    title = 'SeeKi',
    subtitle = '',
    updateAvailable = false,
    onSettingsClick = () => {},
    mode = 'tables',
    showModeSwitch = false,
    showSettingsBadge = false,
    children,
  }: {
    collapsed: boolean;
    onToggle: () => void;
    onSelectMode?: (mode: SidebarMode) => void;
    title: string;
    subtitle: string;
    updateAvailable?: boolean;
    onSettingsClick?: () => void;
    mode?: SidebarMode;
    showModeSwitch?: boolean;
    showSettingsBadge?: boolean;
    children?: Snippet;
  } = $props();

  function handleToggle() {
    const nextCollapsed = !collapsed;
    onToggle();
    localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(nextCollapsed));
  }

  function selectMode(nextMode: SidebarMode) {
    onSelectMode?.(nextMode);
  }

  function clampWidth(value: number): number {
    return Math.min(SIDEBAR_WIDTH_MAX, Math.max(SIDEBAR_WIDTH_MIN, value));
  }

  function readStoredWidth(): number {
    const raw = Number(localStorage.getItem(SIDEBAR_WIDTH_KEY));
    if (!Number.isFinite(raw) || raw <= 0) {
      return SIDEBAR_WIDTH_DEFAULT;
    }
    return clampWidth(raw);
  }

  let width = $state(readStoredWidth());
  let resizing = $state(false);

  function startResize(event: PointerEvent) {
    if (collapsed) return;
    event.preventDefault();
    resizing = true;
    const startX = event.clientX;
    const startWidth = width;

    const onMove = (moveEvent: PointerEvent) => {
      width = clampWidth(startWidth + moveEvent.clientX - startX);
    };
    const onUp = () => {
      resizing = false;
      localStorage.setItem(SIDEBAR_WIDTH_KEY, String(width));
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  function handleResizeKeydown(event: KeyboardEvent) {
    const step = event.shiftKey ? 32 : 8;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      width = clampWidth(width + (event.key === 'ArrowRight' ? step : -step));
      localStorage.setItem(SIDEBAR_WIDTH_KEY, String(width));
    }
  }

  function resetWidth() {
    width = SIDEBAR_WIDTH_DEFAULT;
    localStorage.setItem(SIDEBAR_WIDTH_KEY, String(width));
  }
</script>

<aside
  class="sidebar"
  class:collapsed
  class:resizing
  style={collapsed ? '' : `width: ${width}px; min-width: ${width}px;`}
  data-testid="app-sidebar"
>
  <div class="header">
    {#if collapsed}
      <!-- collapsed: logo mark IS the expand button — no separate chevron -->
      <button
        class="mark-toggle"
        onclick={handleToggle}
        aria-label="Expand sidebar"
        data-testid="sidebar-toggle"
      >
        <img class="mark mark-collapsed" src="{import.meta.env.BASE_URL}logo-mark.svg" alt="SeeKi" width="22" height="22" />
      </button>
    {:else}
      <div class="branding">
        <div class="title-row">
          <img class="mark" src="{import.meta.env.BASE_URL}logo-mark.svg" alt="" aria-hidden="true" width="22" height="22" />
          <span class="title">{title}</span>
        </div>
        {#if subtitle}
          <span class="subtitle">{subtitle}</span>
        {/if}
      </div>
      <!-- expanded: chevron to collapse -->
      <button
        class="toggle"
        onclick={handleToggle}
        aria-label="Collapse sidebar"
        data-testid="sidebar-toggle"
      >
        <Icon name="chevron-left" size={16} />
      </button>
    {/if}
  </div>

  {#if showModeSwitch}
    {#if collapsed}
      <div class="collapsed-modes" class:settings-active={mode === 'settings'} aria-label="Workspace mode">
        <button
          type="button"
          class="mode-icon"
          class:active={mode === 'tables'}
          aria-label="Show data workspace"
          aria-selected={mode === 'tables'}
          role="tab"
          onclick={() => selectMode('tables')}
          data-testid="sidebar-mode-data"
        >
          <Icon name="layout-grid" size={16} />
        </button>
        <button
          type="button"
          class="mode-icon"
          class:active={mode === 'settings'}
          aria-label="Show settings workspace"
          aria-selected={mode === 'settings'}
          role="tab"
          onclick={() => selectMode('settings')}
          data-testid="sidebar-mode-settings"
        >
          <span class="badge-wrapper">
            <Icon name="settings" size={16} />
            {#if showSettingsBadge}
              <span class="mode-badge"></span>
            {/if}
          </span>
        </button>
      </div>
    {:else}
      <div class="mode-switch" class:settings-active={mode === 'settings'} role="tablist" aria-label="Workspace mode">
        <button
          type="button"
          class="mode-button"
          class:active={mode === 'tables'}
          role="tab"
          aria-selected={mode === 'tables'}
          onclick={() => selectMode('tables')}
          data-testid="sidebar-mode-data"
        >
          Data
        </button>
        <button
          type="button"
          class="mode-button"
          class:active={mode === 'settings'}
          role="tab"
          aria-selected={mode === 'settings'}
          onclick={() => selectMode('settings')}
          data-testid="sidebar-mode-settings"
        >
          <span class="badge-wrapper">
            Settings
            {#if showSettingsBadge}
              <span class="mode-badge"></span>
            {/if}
          </span>
        </button>
      </div>
    {/if}
  {/if}

  <div class="content">
    {#if children}
      {@render children()}
    {/if}
  </div>

  {#if !collapsed}
    <div class="footer">
      <span class="footer-text">Powered by SeeKi</span>
    </div>
    <div
      class="resize-handle"
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize sidebar"
      aria-valuenow={width}
      aria-valuemin={SIDEBAR_WIDTH_MIN}
      aria-valuemax={SIDEBAR_WIDTH_MAX}
      tabindex="0"
      title="Drag to resize. Double-click to reset."
      onpointerdown={startResize}
      ondblclick={resetWidth}
      onkeydown={handleResizeKeydown}
      data-testid="sidebar-resize-handle"
    ></div>
  {/if}
</aside>

<style>
  /* ── Sidebar redesign: frosted-quartz slab (width from tokens.css --sk-sidebar-width) ── */
  .sidebar {
    width: var(--sk-sidebar-width);
    min-width: var(--sk-sidebar-width);
    height: 100vh;
    position: relative;
    display: flex;
    flex-direction: column;
    /* frosted quartz: gradient overlay on glass base */
    background:
      linear-gradient(180deg, rgba(var(--marble-frost-rgb), 0.26) 0%, rgba(var(--marble-frost-rgb), 0.10) 100%),
      var(--sk-glass-sidebar);
    backdrop-filter: var(--sk-glass-sidebar-blur);
    -webkit-backdrop-filter: var(--sk-glass-sidebar-blur);
    border-right: 1px solid var(--sk-border);
    box-shadow: 1px 0 0 rgba(255, 255, 255, 0.45), 8px 0 28px rgba(var(--marble-vein-rgb), 0.045);
    transition: width var(--sk-motion-panel) ease, min-width var(--sk-motion-panel) ease;
    overflow: hidden;
  }

  .sidebar.collapsed {
    width: var(--sk-sidebar-collapsed);
    min-width: var(--sk-sidebar-collapsed);
  }

  /* while dragging, the width transition would lag behind the pointer */
  .sidebar.resizing {
    transition: none;
    user-select: none;
  }

  /* ── Resize handle: invisible strip on the right edge, accent line on hover ── */
  .resize-handle {
    position: absolute;
    top: 0;
    right: 0;
    width: 6px;
    height: 100%;
    cursor: col-resize;
    z-index: 5;
    touch-action: none;
  }

  .resize-handle:hover,
  .sidebar.resizing .resize-handle {
    background: linear-gradient(
      to right,
      transparent,
      rgba(var(--marble-active-rgb), 0.35)
    );
  }

  .resize-handle:focus-visible {
    outline: 2px solid var(--sk-focus-ring);
    outline-offset: -2px;
  }

  /* ── Header ── */
  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--sk-space-lg);
    border-bottom: 1px solid var(--sk-border-light);
  }

  .collapsed .header {
    justify-content: center;
    padding: var(--sk-space-md);
  }

  .branding {
    display: flex;
    flex-direction: column;
    gap: var(--sk-space-xs);
    min-width: 0;
  }

  .title-row {
    display: flex;
    align-items: center;
    gap: var(--sk-space-sm);
    min-width: 0;
  }

  .mark {
    flex-shrink: 0;
    display: block;
  }

  /* collapsed: logo mark IS the expand button (hover affordance) */
  .mark-collapsed {
    display: block;
  }

  .title {
    font-size: var(--sk-font-size-lg);
    font-weight: 600;
    color: var(--sk-text);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .subtitle {
    font-size: var(--sk-font-size-sm);
    color: var(--sk-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .toggle,
  .mode-icon,
  .mode-button {
    display: flex;
    align-items: center;
    justify-content: center;
    border: none;
    cursor: pointer;
  }

  /* expanded: chevron to collapse */
  .toggle {
    width: 24px;
    height: 24px;
    background: none;
    color: var(--sk-muted);
    border-radius: var(--sk-radius-sm);
    flex-shrink: 0;
    transition: background var(--sk-motion-feedback) ease, color var(--sk-motion-feedback) ease;
  }

  .toggle:hover {
    background: var(--sk-border);
    color: var(--sk-text);
  }

  .toggle:focus-visible {
    outline: 2px solid var(--sk-data-strong);
    outline-offset: 2px;
  }

  /* collapsed: mark-toggle wraps the logo and acts as the expand button */
  .mark-toggle {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 34px;
    height: 34px;
    padding: 0;
    background: none;
    border: none;
    border-radius: var(--sk-radius-md);
    cursor: pointer;
    transition: background var(--sk-motion-feedback) ease, box-shadow var(--sk-motion-feedback) ease;
  }

  .mark-toggle:hover {
    background: var(--sk-border);
    box-shadow: inset 0 0 0 1px var(--sk-border-light);
  }

  .mark-toggle:focus-visible {
    outline: 2px solid var(--sk-data-strong);
    outline-offset: 2px;
  }

  /* ── Mode switch (expanded) — amber sliding pill ── */
  .mode-switch {
    position: relative;
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: var(--sk-space-xs);
    padding: var(--sk-space-xs);
    background: rgba(var(--marble-vein-rgb), 0.05);
    border-radius: var(--sk-radius-lg);
    margin: var(--sk-space-sm) var(--sk-space-sm) 0;
  }

  .mode-switch::before {
    content: '';
    position: absolute;
    top: var(--sk-space-xs);
    left: var(--sk-space-xs);
    width: calc(50% - var(--sk-space-xs) * 1.5);
    height: calc(100% - var(--sk-space-xs) * 2);
    background: rgba(var(--marble-count-rgb), 0.18);
    border-radius: var(--sk-radius-sm);
    transition: transform var(--sk-motion-panel) cubic-bezier(0.4, 0, 0.2, 1);
    z-index: 0;
  }

  .mode-switch.settings-active::before {
    transform: translateX(calc(100% + var(--sk-space-xs)));
  }

  .mode-button {
    position: relative;
    z-index: 1;
    border-radius: var(--sk-radius-sm);
    background: transparent;
    color: var(--sk-secondary-strong);
    padding: var(--sk-space-sm);
    font: inherit;
    font-weight: 500;
    transition: color var(--sk-motion-control) ease;
  }

  .mode-button.active {
    color: var(--sk-text);
  }

  .mode-button:focus-visible {
    outline: 2px solid var(--sk-data-strong);
    outline-offset: 2px;
  }

  /* ── Mode switch (collapsed) ── */
  .collapsed-modes {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--sk-space-xs);
    padding: var(--sk-space-sm) 0;
    border-bottom: 1px solid var(--sk-border-light);
  }

  .collapsed-modes::before {
    content: '';
    position: absolute;
    top: var(--sk-space-sm);
    left: 50%;
    transform: translateX(-50%) translateY(0);
    width: 32px;
    height: 32px;
    background: rgba(var(--marble-count-rgb), 0.18);
    border-radius: var(--sk-radius-sm);
    transition: transform var(--sk-motion-panel) cubic-bezier(0.4, 0, 0.2, 1);
    z-index: 0;
  }

  .collapsed-modes.settings-active::before {
    transform: translateX(-50%) translateY(calc(32px + var(--sk-space-xs)));
  }

  .mode-icon {
    position: relative;
    z-index: 1;
    width: 32px;
    height: 32px;
    margin: 0 auto;
    border-radius: var(--sk-radius-sm);
    background: transparent;
    color: var(--sk-secondary-strong);
    transition: color var(--sk-motion-control) ease;
  }

  .mode-icon.active {
    color: var(--sk-text);
  }

  .mode-icon:focus-visible {
    outline: 2px solid var(--sk-data-strong);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    .mode-switch::before,
    .collapsed-modes::before {
      transition: none;
    }
  }

  /* ── Badge dot on mode buttons ── */
  .badge-wrapper {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: var(--sk-space-sm);
  }

  .mode-badge {
    width: 8px;
    height: 8px;
    border-radius: var(--sk-radius-pill);
    background: var(--sk-accent);
  }

  .collapsed-modes .mode-badge {
    position: absolute;
    top: -4px;
    right: -4px;
  }

  /* ── Content area — roomier padding, room for expandable sections ── */
  .content {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
    overflow-y: auto;
    overflow-x: hidden;
    padding: var(--sk-space-md) var(--sk-space-sm);
    gap: var(--sk-space-lg);
  }

  /* ── Footer ── */
  .footer {
    padding: var(--sk-space-md) var(--sk-space-lg);
    font-size: var(--sk-font-size-xs);
    color: var(--sk-faded);
    border-top: 1px solid var(--sk-border-lighter);
  }

  .footer-text {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Narrow "don't break": the expanded sidebar at full width swallows most of a
     phone viewport and squeezes the grid into horizontal overflow. Trim its width
     so the grid stays usable — still a visible, usable sidebar, not a drawer. */
  @media (max-width: 430px) {
    .sidebar:not(.collapsed) {
      width: 180px;
      min-width: 180px;
    }
  }
</style>
