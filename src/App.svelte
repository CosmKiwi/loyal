<!-- src/App.svelte -->
<script lang="ts">
  import CardList from "./components/CardList.svelte";
  import AddCard from "./components/AddCard.svelte";
  import CardDetail from "./components/CardDetail.svelte";
  import Settings from "./components/Settings.svelte";
  import { cardStore, viewModeStore } from "./store";
  import {
    Plus,
    Settings as SettingsIcon,
    LayoutGrid,
    List,
  } from "@lucide/svelte";
  import heroImage from "./assets/loyal_hero.png";

  let activeCardId = $state<string | null>(null);
  let showAddCard = $state(false);
  let showSettings = $state(false);
  let hasPushedHistory = false;

  let activeCard = $derived(
    cardStore.items.find((c) => c.id === activeCardId),
  );

  function pushOverlayHistory(overlay: "card" | "add" | "settings") {
    if (!hasPushedHistory) {
      history.pushState({ loyalOverlay: overlay }, "");
      hasPushedHistory = true;
    }
  }

  function closeOverlays(fromPopState = false) {
    activeCardId = null;
    showAddCard = false;
    showSettings = false;

    if (!fromPopState && hasPushedHistory) {
      hasPushedHistory = false;
      history.back();
    } else {
      hasPushedHistory = false;
    }
  }

  // Rehydrate state and handle cold wake-ups from mobile deep sleep
  $effect(() => {
    function handleGlobalWake() {
      if (document.visibilityState === "visible") {
        cardStore.rehydrate();
      }
    }

    function handlePopState() {
      if (hasPushedHistory || activeCardId || showAddCard || showSettings) {
        closeOverlays(true);
      }
    }

    window.addEventListener("pageshow", handleGlobalWake);
    document.addEventListener("visibilitychange", handleGlobalWake);
    document.addEventListener("resume", handleGlobalWake);
    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("pageshow", handleGlobalWake);
      document.removeEventListener("visibilitychange", handleGlobalWake);
      document.removeEventListener("resume", handleGlobalWake);
      window.removeEventListener("popstate", handlePopState);
    };
  });

  function handleOpenCard(id: string) {
    activeCardId = id;
    pushOverlayHistory("card");
  }

  function handleOpenAddCard() {
    showAddCard = true;
    pushOverlayHistory("add");
  }

  function handleOpenSettings() {
    showSettings = true;
    pushOverlayHistory("settings");
  }

  function handleCloseOverlay() {
    closeOverlays(false);
  }

  function handleDeleteCard() {
    if (activeCardId) {
      cardStore.remove(activeCardId);
      closeOverlays(false);
    }
  }
</script>

<div class="app-shell">
  <header class="brand-header">
    <div class="header-top-bar">
      <button
        class="icon-btn-header"
        aria-label="Settings"
        onclick={handleOpenSettings}
      >
        <SettingsIcon size={24} />
      </button>
    </div>
    <img src={heroImage} alt="Loyal" class="hero-image" />
  </header>

  <main class="container">
    <div class="section-header">
      <h2>My Cards</h2>
      {#if cardStore.items.length > 0}
        <button
          type="button"
          class="view-toggle-btn"
          aria-label={viewModeStore.current === "grid"
            ? "Switch to list view"
            : "Switch to grid view"}
          onclick={() =>
            (viewModeStore.current =
              viewModeStore.current === "grid" ? "list" : "grid")}
        >
          {#if viewModeStore.current === "grid"}
            <List size={18} />
          {:else}
            <LayoutGrid size={18} />
          {/if}
        </button>
      {/if}
    </div>
    <CardList onopenCard={handleOpenCard} />
  </main>

  <button
    class="fab"
    aria-label="Add new card"
    onclick={handleOpenAddCard}
  >
    <Plus size={30} />
  </button>

  {#if showAddCard}
    <AddCard onclose={handleCloseOverlay} />
  {/if}

  {#if showSettings}
    <Settings onclose={handleCloseOverlay} />
  {/if}

  {#if activeCard}
    <CardDetail
      card={activeCard}
      onclose={handleCloseOverlay}
      ondelete={handleDeleteCard}
    />
  {/if}
</div>
