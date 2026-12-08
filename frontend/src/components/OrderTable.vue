<script setup>
import { ref, onUnmounted } from 'vue';
import { useOrderStore } from '../stores/orderStore';

const orderStore = useOrderStore();
const searchInput = ref(orderStore.filters.search);
let searchTimer = null;

onUnmounted(function () {
  if (searchTimer) {
    clearTimeout(searchTimer);
  }
});

// Wait 250ms after typing stops before calling the backend API (saves server load)
function handleSearchInput() {
  if (searchTimer) {
    clearTimeout(searchTimer);
  }

  searchTimer = setTimeout(function () {
    orderStore.setSearchQuery(searchInput.value);
  }, 250);
}

function handleStatusChange(event) {
  orderStore.setStatusFilter(event.target.value);
}

function handleSortChange(event) {
  orderStore.setSortBy(event.target.value);
}

function handleResetFilters() {
  searchInput.value = '';
  orderStore.filters.status = 'All';
  orderStore.filters.search = '';
  orderStore.filters.sort = 'priority';
  orderStore.filters.page = 1;
  orderStore.loadOrders();
}

function getStatusBadgeClass(status) {
  if (status === 'Pending') {
    return 'status-pending';
  }

  if (status === 'In Progress') {
    return 'status-progress';
  }

  return 'status-completed';
}

function getStatusSymbol(status) {
  if (status === 'Pending') {
    return '○';
  }

  if (status === 'In Progress') {
    return '▶';
  }

  return '✓';
}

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

function getTopReason(order) {
  if (order.priority_reasons && order.priority_reasons.length > 0) {
    return order.priority_reasons[0];
  }

  return '';
}

function getPrimaryActionText(order) {
  if (orderStore.updatingOrderId === order.id) {
    return 'Updating...';
  }

  if (order.status === 'Pending') {
    return 'Start Production';
  }

  if (order.status === 'In Progress') {
    return 'Mark Completed';
  }

  return 'Reopen Order';
}

function formatQuantity(quantity) {
  return Number(quantity).toLocaleString();
}

function handlePrimaryStatusClick(order) {
  orderStore.changeOrderStatus(order.id, order.next_status);
}

function handlePauseClick(order) {
  orderStore.changeOrderStatus(order.id, 'Pending');
}
</script>

<template>
  <section class="panel-card" aria-labelledby="orders-table-heading">
    <div class="toolbar">
      <h2 id="orders-table-heading" class="panel-heading" style="margin: 0;">
        Production Orders Queue
      </h2>

      <div class="toolbar-controls">
        <div class="field-group toolbar-search">
          <label class="field-label" for="order-search">Search Orders</label>
          <input
            id="order-search"
            v-model="searchInput"
            type="search"
            class="field-input"
            placeholder="Search by product name or order ID..."
            aria-label="Search production orders by product name or order ID"
            @input="handleSearchInput"
          />
        </div>

        <div class="field-group">
          <label class="field-label" for="status-filter">Status</label>
          <select
            id="status-filter"
            class="field-input"
            :value="orderStore.filters.status"
            aria-label="Filter orders by status"
            @change="handleStatusChange"
          >
            <option value="All">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
          </select>
        </div>

        <div class="field-group">
          <label class="field-label" for="sort-select">Sort By</label>
          <select
            id="sort-select"
            class="field-input"
            :value="orderStore.filters.sort"
            aria-label="Sort production orders"
            @change="handleSortChange"
          >
            <option value="priority">Highest AI Priority</option>
            <option value="due_date">Earliest Due Date</option>
            <option value="quantity">Largest Quantity</option>
            <option value="newest">Newest Created</option>
          </select>
        </div>
      </div>
    </div>

    <p v-if="orderStore.isLoading" role="status" aria-live="polite">
      Loading production orders...
    </p>

    <div v-else-if="orderStore.orders.length === 0" style="padding: 1.5rem 0;">
      <p style="margin: 0 0 0.75rem; color: #526477;">
        No production orders match your current filters.
      </p>
      <button type="button" class="btn btn-secondary btn-small" @click="handleResetFilters">
        Reset Filters
      </button>
    </div>

    <div v-else class="table-wrapper">
      <table class="orders-table">
        <thead>
          <tr>
            <th scope="col">Order ID</th>
            <th scope="col">Product Name</th>
            <th scope="col">Quantity</th>
            <th scope="col">Status</th>
            <th scope="col">Due Date</th>
            <th scope="col">AI Priority</th>
            <th scope="col">Actions</th>
          </tr>
        </thead>

        <tbody>
          <tr v-for="order in orderStore.orders" :key="order.id">
            <td class="mono">
              <strong>{{ order.order_code }}</strong>
            </td>

            <td>{{ order.product_name }}</td>

            <td class="mono">{{ formatQuantity(order.quantity) }}</td>

            <td>
              <span class="badge" :class="getStatusBadgeClass(order.status)">
                <span aria-hidden="true">{{ getStatusSymbol(order.status) }}</span>
                <span>{{ order.status }}</span>
              </span>
            </td>

            <td class="mono">{{ order.due_date }}</td>

            <td>
              <span class="badge" :class="getPriorityBadgeClass(order.priority_level)">
                {{ order.priority_score }} · {{ order.priority_level }}
              </span>
              <span class="priority-subtext">{{ getTopReason(order) }}</span>
            </td>

            <td>
              <div class="action-cell">
                <button
                  type="button"
                  class="btn btn-primary btn-small"
                  :disabled="orderStore.updatingOrderId === order.id"
                  :aria-label="'Update status for ' + order.order_code"
                  @click="handlePrimaryStatusClick(order)"
                >
                  {{ getPrimaryActionText(order) }}
                </button>

                <button
                  v-if="order.status === 'In Progress'"
                  type="button"
                  class="btn btn-secondary btn-small"
                  :disabled="orderStore.updatingOrderId === order.id"
                  :aria-label="'Move ' + order.order_code + ' back to Pending'"
                  @click="handlePauseClick(order)"
                >
                  Pause
                </button>

                <button
                  type="button"
                  class="btn btn-secondary btn-small"
                  :aria-label="'View audit history for ' + order.order_code"
                  @click="orderStore.openOrderHistory(order)"
                >
                  History
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="orderStore.orders.length > 0" class="pagination-bar">
      <span>
        Page <strong>{{ orderStore.pagination.page }}</strong> of
        <strong>{{ orderStore.pagination.totalPages }}</strong>
        ({{ orderStore.pagination.totalItems }} matching orders)
      </span>

      <div class="pagination-buttons">
        <button
          type="button"
          class="btn btn-secondary btn-small"
          :disabled="orderStore.pagination.page <= 1"
          @click="orderStore.setPage(orderStore.pagination.page - 1)"
        >
          Previous
        </button>

        <button
          type="button"
          class="btn btn-secondary btn-small"
          :disabled="orderStore.pagination.page >= orderStore.pagination.totalPages"
          @click="orderStore.setPage(orderStore.pagination.page + 1)"
        >
          Next
        </button>
      </div>
    </div>
  </section>
</template>