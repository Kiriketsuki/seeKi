<script lang="ts">
  import Icon from './Icon.svelte';
  import type { TableInfo, ViewTemplateId } from '../lib/types';

  type TemplateCard = {
    id: ViewTemplateId;
    title: string;
    description: string;
    icon: string;
  };

  const cards: TemplateCard[] = [
    {
      id: 'most-recent-per-group',
      title: 'Most recent per group',
      description: 'Keep one row per entity and pull the newest value for each one.',
      icon: 'layers',
    },
    {
      id: 'counts-per-day',
      title: 'Counts per day',
      description: 'Bucket a timestamp by day and count how many rows landed there.',
      icon: 'calendar',
    },
    {
      id: 'top-n-per-group',
      title: 'Top N per group',
      description: 'Rank rows inside each group and keep only the highest rows.',
      icon: 'trophy',
    },
    {
      id: 'totals-by-week',
      title: 'Totals by week',
      description: 'Bucket time by week and sum a numeric measure per bucket.',
      icon: 'sum',
    },
    {
      id: 'previous-row-delta',
      title: 'Previous-row delta',
      description: 'Compare this row to the previous row for the same entity.',
      icon: 'compare',
    },
    {
      id: 'scratch',
      title: 'Start from scratch',
      description: 'Build a view column by column from the grid.',
      icon: 'spark',
    },
  ];

  let {
    tables = [],
    baseValue = '',
    onBaseChange,
    onSelect,
    onCancel,
  }: {
    tables: TableInfo[];
    baseValue: string;
    onBaseChange: (value: string) => void;
    onSelect: (template: ViewTemplateId) => void;
    onCancel: () => void;
  } = $props();
</script>

<section class="template-gallery" data-testid="view-template-gallery">
  <div class="template-gallery__header">
    <div>
      <p class="eyebrow">Create view</p>
      <h2>Start with a ready-made shape</h2>
      <p class="copy">
        Pick a starting point, then refine it in the grid without dropping into SQL terms.
      </p>
    </div>
    <div class="template-gallery__actions">
      <button type="button" class="secondary" onclick={onCancel}>Cancel</button>
    </div>
  </div>

  <label class="field">
    <span>Starting from</span>
    <select value={baseValue} onchange={(event) => onBaseChange((event.currentTarget as HTMLSelectElement).value)}>
      {#each tables as table (`${table.schema}.${table.name}`)}
        <option value={`${table.schema}.${table.name}`}>{table.schema}.{table.name}</option>
      {/each}
    </select>
  </label>

  <div class="template-grid">
    {#each cards as card (card.id)}
      <button
        type="button"
        class="template-card"
        data-testid={`view-template-${card.id}`}
        onclick={() => onSelect(card.id)}
      >
        <span class="template-card__icon">
          <Icon name={card.icon} size={18} />
        </span>
        <span class="template-card__body">
          <strong>{card.title}</strong>
          <span>{card.description}</span>
        </span>
      </button>
    {/each}
  </div>
</section>

<style>
  .template-gallery {
    display: flex;
    flex-direction: column;
    gap: var(--sk-space-xl);
    padding: var(--sk-space-xl) var(--sk-space-2xl);
    overflow: auto;
  }

  .template-gallery__header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--sk-space-lg);
  }

  .template-gallery__header h2,
  .template-gallery__header p {
    margin: 0;
  }

  .eyebrow {
    margin: 0 0 var(--sk-space-xs);
    color: var(--sk-accent-active-strong);
    font-size: var(--sk-font-size-xs);
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .copy {
    margin-top: var(--sk-space-sm);
    color: var(--sk-secondary-strong);
    line-height: 1.5;
    max-width: 58ch;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: var(--sk-space-xs);
    max-width: 360px;
    font-size: var(--sk-font-size-sm);
    color: var(--sk-secondary-strong);
  }

  .field select {
    border: 1px solid var(--sk-border-input);
    border-radius: var(--sk-radius-md);
    background: var(--sk-glass-input);
    color: var(--sk-text);
    padding: var(--sk-space-sm) var(--sk-space-md);
    font: inherit;
    outline: none;
  }

  .field select:focus {
    border-color: rgba(var(--sk-accent-active-rgb), 0.45);
    box-shadow: 0 0 0 2px var(--sk-ring-data);
  }

  .template-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: var(--sk-space-md);
  }

  .template-card {
    display: flex;
    align-items: flex-start;
    gap: var(--sk-space-md);
    min-height: 150px;
    border: 1px solid var(--sk-border-light);
    border-radius: var(--sk-radius-lg);
    background:
      linear-gradient(145deg, rgba(var(--sk-accent-active-rgb), 0.08), rgba(255, 255, 255, 0.92)),
      rgba(255, 255, 255, 0.82);
    box-shadow: var(--sk-shadow-card);
    color: var(--sk-text);
    cursor: pointer;
    padding: var(--sk-space-lg);
    text-align: left;
    transition:
      transform var(--sk-motion-panel) ease,
      border-color var(--sk-motion-panel) ease,
      box-shadow var(--sk-motion-panel) ease;
  }

  .template-card:hover {
    border-color: rgba(var(--sk-accent-active-rgb), 0.32);
    box-shadow: var(--sk-shadow-pop);
  }

  .template-card__icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    border-radius: var(--sk-radius-md);
    background: rgba(255, 255, 255, 0.76);
    color: var(--sk-accent-active-strong);
    flex-shrink: 0;
  }

  @media (prefers-reduced-motion: no-preference) {
    .template-card:hover { transform: translateY(-2px); }
  }

  .template-card__body {
    display: flex;
    flex-direction: column;
    gap: var(--sk-space-sm);
  }

  .template-card__body strong {
    font-size: var(--sk-font-size-md);
  }

  .template-card__body span:last-child {
    color: var(--sk-secondary-strong);
    line-height: 1.45;
    font-size: var(--sk-font-size-sm);
  }

  .secondary {
    border: 1px solid var(--sk-border-input);
    border-radius: var(--sk-radius-md);
    background: var(--sk-glass-button);
    color: var(--sk-text);
    cursor: pointer;
    font: inherit;
    font-size: var(--sk-font-size-body);
    font-weight: 500;
    padding: var(--sk-space-sm) var(--sk-space-lg);
    display: inline-flex;
    align-items: center;
    gap: var(--sk-space-sm);
    transition: background var(--sk-motion-control) ease, border-color var(--sk-motion-control) ease, box-shadow var(--sk-motion-control) ease;
  }

  .secondary:hover:not(:disabled) {
    background: var(--sk-glass-button);
    border-color: rgba(var(--sk-accent-active-rgb), 0.24);
    box-shadow: var(--sk-shadow-card);
  }
</style>
