<script setup>
import { onMounted, onUnmounted } from 'vue';
import { useOrderStore } from '../stores/orderStore';

const orderStore = useOrderStore();

function handleKeyDown(event) {
  if (event.key === 'Escape' && orderStore.selectedHistoryOrder) {
    orderStore.closeOrderHistory();
  }
}

onMounted(function () {
  window.addEventListener('keydown', handleKeyDown);
});

onUnmounted(function () {
  window.removeEventListener('keydown', handleKeyDown);
});

function formatTransitionHeading(entry) {
  if (!entry.previous_status) {
    return `Created as ${entry.new_status}`;
  }

  return `${entry.previous_status} → ${entry.new_status}`;
}

function formatTimestamp(rawTimestamp) {
  if (!rawTimestamp) {
    return '';
  }

  // Convert SQLite "YYYY-MM-DD HH:MM:SS" into ISO UTC format for clean display
  let normalized = rawTimestamp;
  if (normalized.indexOf('T') === -1) {
    normalized = `${normalized.replace(' ', 'T')}Z`;
  }

  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    return rawTimestamp;
  }

  return parsed.toLocaleString();
}
</script>

<template>
  <div
    v-if="orderStore.selectedHistoryOrder"
    class="modal-backdrop"
    role="dialog"
    aria-modal="true"
    aria-labelledby="history-modal-title"
    @click.self="orderStore.closeOrderHistory()"
  >
    <div class="modal-box">
      <div class="modal-header">
        <div>
          <h2 id="history-modal-title" class="panel-heading" style="margin: 0;">
            Audit Trail —
            <span class="mono">{{ orderStore.selectedHistoryOrder.order_code }}</span>
          </h2>
          <p style="margin: 0.25rem 0 0; color: #526477; font-size: 0.92rem;">
            {{ orderStore.selectedHistoryOrder.product_name }}
          </p>
        </div>

        <button
          type="button"
          class="btn btn-secondary btn-small"
          aria-label="Close audit history modal"
          @click="orderStore.closeOrderHistory()"
        >
          Close
        </button>
      </div>

      <p v-if="orderStore.isLoadingHistory" role="status">
        Loading status history...
      </p>

      <ul v-else class="history-list">
        <li
          v-for="entry in orderStore.orderHistory"
          :key="entry.id"
          class="history-item"
        >
          <div class="history-change">{{ formatTransitionHeading(entry) }}</div>
          <p class="history-note">{{ entry.note }}</p>
          <div class="history-time mono">{{ formatTimestamp(entry.changed_at) }}</div>
        </li>
      </ul>
    </div>
  </div>
</template>