<script setup>
import { useOrderStore } from '../stores/orderStore';

const orderStore = useOrderStore();

function getPriorityBadgeClass(level) {
  if (level === 'Critical') {
    return 'priority-critical';
  }

  if (level === 'High') {
    return 'priority-high';
  }

  if (level === 'Medium') {
    return 'priority-medium';
  }

  if (level === 'Done') {
    return 'priority-done';
  }

  return 'priority-low';
}

function getActionLabel(order) {
  if (orderStore.updatingOrderId === order.id) {
    return 'Updating...';
  }

  if (order.status === 'Pending') {
    return 'Start Production Now';
  }

  if (order.status === 'In Progress') {
    return 'Mark Batch Completed';
  }

  return 'Update Status';
}

function handleRecommendedAction() {
  const order = orderStore.recommendedNextOrder;

  if (!order) {
    return;
  }

  orderStore.changeOrderStatus(order.id, order.next_status);
}
</script>

<template>
  <section class="recommend-card" aria-label="AI recommended next production order">
    <template v-if="orderStore.isLoading">
      <div>
        <span class="recommend-tag">SuDu AI Priority Recommendation</span>
        <h2 class="recommend-title">Loading production queue...</h2>
        <p class="recommend-meta">
          Fetching active orders and calculating priority scores.
        </p>
      </div>
    </template>

    <template v-else-if="orderStore.recommendedNextOrder">
      <div>
        <span class="recommend-tag">SuDu AI Priority Recommendation</span>

        <h2 class="recommend-title">
          <span class="mono">{{ orderStore.recommendedNextOrder.order_code }}</span>
          — {{ orderStore.recommendedNextOrder.product_name }}
        </h2>

        <p class="recommend-meta">
          Quantity:
          <strong class="mono">{{ orderStore.recommendedNextOrder.quantity }}</strong> units
          · Due Date:
          <strong class="mono">{{ orderStore.recommendedNextOrder.due_date }}</strong>
          · Current Status:
          <strong>{{ orderStore.recommendedNextOrder.status }}</strong>
        </p>

        <div class="reason-list" aria-label="Reasons for priority score">
          <span
            v-for="(reason, index) in orderStore.recommendedNextOrder.priority_reasons"
            :key="index"
            class="reason-pill"
          >
            {{ reason }}
          </span>
        </div>
      </div>

      <div class="recommend-actions">
        <span
          class="badge"
          :class="getPriorityBadgeClass(orderStore.recommendedNextOrder.priority_level)"
        >
          Priority {{ orderStore.recommendedNextOrder.priority_score }}/100 ·
          {{ orderStore.recommendedNextOrder.priority_level }}
        </span>

        <button
          type="button"
          class="btn btn-primary"
          :disabled="orderStore.updatingOrderId === orderStore.recommendedNextOrder.id"
          @click="handleRecommendedAction"
        >
          {{ getActionLabel(orderStore.recommendedNextOrder) }}
        </button>
      </div>
    </template>

    <template v-else>
      <div>
        <span class="recommend-tag">SuDu AI Priority Recommendation</span>
        <h2 class="recommend-title">All production orders are completed!</h2>
        <p class="recommend-meta">
          Create a new production order below to schedule your next manufacturing batch.
        </p>
      </div>
    </template>
  </section>
</template>