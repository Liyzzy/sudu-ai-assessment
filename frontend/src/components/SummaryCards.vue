<script setup>
import { useOrderStore } from '../stores/orderStore';

const orderStore = useOrderStore();

function isFilterActive(statusName) {
  if (orderStore.filters.status === statusName) {
    return true;
  }

  return false;
}

function handleCardClick(statusName) {
  orderStore.setStatusFilter(statusName);
}
</script>

<template>
  <section class="summary-grid" aria-label="Production order summary counts">
    <button
      type="button"
      class="summary-card"
      :class="{ 'summary-card-active': isFilterActive('All') }"
      :aria-pressed="isFilterActive('All')"
      @click="handleCardClick('All')"
    >
      <span class="summary-label">Total Orders</span>
      <span class="summary-value mono">{{ orderStore.summary.total }}</span>
      <span class="summary-hint">Click to view all orders</span>
    </button>

    <button
      type="button"
      class="summary-card"
      :class="{ 'summary-card-active': isFilterActive('Pending') }"
      :aria-pressed="isFilterActive('Pending')"
      @click="handleCardClick('Pending')"
    >
      <span class="summary-label">○ Pending Queue</span>
      <span class="summary-value mono">{{ orderStore.summary.pending }}</span>
      <span class="summary-hint">Waiting to start production</span>
    </button>

    <button
      type="button"
      class="summary-card"
      :class="{ 'summary-card-active': isFilterActive('In Progress') }"
      :aria-pressed="isFilterActive('In Progress')"
      @click="handleCardClick('In Progress')"
    >
      <span class="summary-label">▶ In Progress</span>
      <span class="summary-value mono">{{ orderStore.summary.inProgress }}</span>
      <span class="summary-hint">Active on factory floor</span>
    </button>

    <button
      type="button"
      class="summary-card"
      :class="{ 'summary-card-active': isFilterActive('Completed') }"
      :aria-pressed="isFilterActive('Completed')"
      @click="handleCardClick('Completed')"
    >
      <span class="summary-label">✓ Completed</span>
      <span class="summary-value mono">{{ orderStore.summary.completed }}</span>
      <span class="summary-hint">Finished batches</span>
    </button>
  </section>
</template>