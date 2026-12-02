<!-- src/components/CardList.svelte -->
<script lang="ts">
  import { untrack } from "svelte";
  import { GripVertical, Search, X } from "@lucide/svelte";
  import Sortable from "sortablejs";
  import { cardStore, viewModeStore } from "../store";

  let { onopenCard } = $props<{
    onopenCard: (cardId: string) => void;
  }>();

  let query = $state("");
  let listElement = $state<HTMLElement | null>(null);
  let sortableInstance: Sortable | null = null;

  let isSearching = $derived(query.trim().length > 0);
  let isGrid = $derived(viewModeStore.current === "grid");

  let filtered = $derived(
    cardStore.items.filter((card) => {
      const q = query.trim().toLowerCase();
      if (!q) return true;
      return (
        card.store_name.toLowerCase().includes(q) ||
        (card.card_name && card.card_name.toLowerCase().includes(q)) ||
        card.barcode_number.toLowerCase().includes(q) ||
        (card.customer_number &&
          card.customer_number.toLowerCase().includes(q)) ||
        (card.notes && card.notes.toLowerCase().includes(q))
      );
    }),
  );

  // Create Sortable once per mounted list element
  $effect(() => {
    if (!listElement) return;

    const sortable = Sortable.create(listElement, {
      handle: ".grab-handle",
      animation: 150,
      ghostClass: "sortable-ghost",
      disabled: untrack(() => isSearching),
      onEnd: (evt) => {
        if (isSearching) return;
        if (
          evt.oldIndex === undefined ||
          evt.newIndex === undefined ||
          evt.oldIndex === evt.newIndex
        ) {
          return;
        }
        cardStore.reorder(evt.oldIndex, evt.newIndex);
      },
    });
    sortableInstance = sortable;

    return () => {
      sortable.destroy();
      if (sortableInstance === sortable) {
        sortableInstance = null;
      }
    };
  });

  // Toggle drag reordering without recreating Sortable while searching
  $effect(() => {
    sortableInstance?.option("disabled", isSearching);
  });

  function handleCardKeydown(e: KeyboardEvent, id: string) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onopenCard(id);
    }
  }
</script>

{#if cardStore.items.length > 0}
  <div class="search-bar">
    <Search size={18} class="search-icon" />
    <input
      type="search"
      aria-label="Search cards"
      placeholder="Search cards..."
      bind:value={query}
      class="search-input"
    />
    {#if query}
      <button
        type="button"
        class="search-clear-btn"
        onclick={() => (query = "")}
        aria-label="Clear search"
      >
        <X size={16} />
      </button>
    {/if}
  </div>
{/if}

{#if cardStore.items.length === 0}
  <p class="empty-state">No cards saved yet.</p>
{:else if filtered.length === 0}
  <p class="empty-state">No cards match "{query}".</p>
{:else}
  <div id="cardList" class:grid-view={isGrid} bind:this={listElement}>
    {#each filtered as card (card.id)}
      <div
        class="card"
        class:grid-card={isGrid}
        data-id={card.id}
        style="--card-accent: {card.color};"
      >
        {#if !isSearching}
          <div class="grab-handle" aria-label="Reorder card">
            <GripVertical size={isGrid ? 16 : 20} />
          </div>
        {/if}

        <div
          class="card-content"
          role="button"
          tabindex="0"
          onclick={() => onopenCard(card.id)}
          onkeydown={(e) => handleCardKeydown(e, card.id)}
        >
          {#if card.card_name}
            <div class="title-with-badge">
              <strong>{card.card_name}</strong>
              <span class="brand-pill">{card.store_name}</span>
            </div>
          {:else}
            <strong>{card.store_name}</strong>
          {/if}
          <span class="barcode-text">{card.barcode_number}</span>
        </div>
      </div>
    {/each}
  </div>
{/if}

<style>
  .search-bar {
    position: relative;
    display: flex;
    align-items: center;
    margin-bottom: 14px;
  }

  :global(.search-icon) {
    position: absolute;
    left: 14px;
    color: var(--text-secondary);
    pointer-events: none;
  }

  .search-input {
    width: 100%;
    margin: 0;
    padding: 11px 40px 11px 40px;
    border-radius: 12px;
    font-size: 0.95rem;
  }

  .search-clear-btn {
    position: absolute;
    right: 10px;
    background: transparent;
    border: none;
    color: var(--text-secondary);
    padding: 6px;
    cursor: pointer;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .search-clear-btn:hover {
    color: var(--text-primary);
  }

  .empty-state {
    color: var(--text-secondary);
    margin: 36px 0;
    text-align: center;
    font-size: 0.95rem;
  }

  .title-with-badge {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .brand-pill {
    font-size: 0.72rem;
    font-weight: 600;
    padding: 2px 7px;
    background: var(--bg-body);
    border: 1px solid var(--border-color);
    border-radius: 6px;
    color: var(--text-secondary);
  }

  #cardList .card {
    border-left: 6px solid var(--card-accent);
  }

  #cardList.grid-view {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  #cardList.grid-view .grid-card {
    margin: 0;
    padding: 0;
    border-left: 1px solid var(--card-border);
    border-top: 5px solid var(--card-accent);
    flex-direction: column;
    align-items: stretch;
    position: relative;
    min-height: 92px;
  }

  #cardList.grid-view .grid-card .grab-handle {
    position: absolute;
    top: 4px;
    right: 4px;
    padding: 6px;
    opacity: 0.65;
  }

  #cardList.grid-view .grid-card .card-content {
    padding: 12px 28px 12px 12px;
    gap: 4px;
    height: 100%;
    justify-content: space-between;
  }

  #cardList.grid-view .grid-card .card-content strong {
    font-size: 0.96rem;
    line-height: 1.25;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  #cardList.grid-view .grid-card .barcode-text {
    font-size: 0.76rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
