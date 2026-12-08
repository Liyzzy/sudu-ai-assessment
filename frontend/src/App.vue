<script setup>
import { onMounted, watch } from 'vue';
import { useAuthStore } from './stores/authStore';
import { useOrderStore } from './stores/orderStore';
import LoginCard from './components/LoginCard.vue';
import SummaryCards from './components/SummaryCards.vue';
import RecommendationBanner from './components/RecommendationBanner.vue';
import OrderForm from './components/OrderForm.vue';
import OrderTable from './components/OrderTable.vue';
import OrderHistoryModal from './components/OrderHistoryModal.vue';

const authStore = useAuthStore();
const orderStore = useOrderStore();
const statusTabs = ['All', 'Pending', 'In Progress', 'Completed'];

onMounted(function () {
  if (authStore.isAuthenticated) {
    orderStore.loadOrders();
  }
});

// Automatically load orders right when the user signs in
watch(
  function () {
    return authStore.isAuthenticated;
  },
  function (isLoggedIn) {
    if (isLoggedIn) {
      orderStore.clearMessages();
      orderStore.loadOrders();
    }
  }
);

function isTabActive(statusName) {
  if (orderStore.filters.status === statusName) {
    return true;
  }

  return false;
}

function handleTabClick(statusName) {
  orderStore.setStatusFilter(statusName);
}

function handleRefreshClick() {
  orderStore.loadOrders();
}

function handleLoginSuccess() {
  orderStore.clearMessages();
  orderStore.loadOrders();
}

function handleSignOut() {
  authStore.logout();
  orderStore.orders = [];
  orderStore.clearMessages();
}

function getSignedInUserName() {
  if (authStore.user && authStore.user.name) {
    return authStore.user.name;
  }

  return 'Plant Manager';
}
</script>

<template>
  <LoginCard v-if="!authStore.isAuthenticated" @logged-in="handleLoginSuccess" />

  <div v-else>
    <header class="top-header" role="banner">
      <div class="top-header-inner">
        <div class="brand-group">
          <h1 class="brand-title">
            <span class="brand-name">SuDu AI</span>
            <span class="brand-divider">/</span>
            <span class="brand-section">Production Dashboard</span>
          </h1>
        </div>

        <div class="header-right">
          <div class="header-meta" aria-label="Signed in user">
            <span class="live-dot" aria-hidden="true"></span>
            <span>{{ getSignedInUserName() }}</span>
          </div>

          <button
            type="button"
            class="btn btn-secondary btn-small"
            @click="handleSignOut"
          >
            Sign Out
          </button>
        </div>
      </div>
    </header>

    <main class="dashboard-main">
      <div class="page-subheader">
        <h2 class="page-greeting">Production Overview</h2>

        <nav class="status-tabs" aria-label="Filter orders by status">
          <button
            v-for="tab in statusTabs"
            :key="tab"
            type="button"
            class="status-tab"
            :class="{ 'status-tab-active': isTabActive(tab) }"
            :aria-current="isTabActive(tab) ? 'page' : undefined"
            @click="handleTabClick(tab)"
          >
            {{ tab }}
          </button>
        </nav>

        <button
          type="button"
          class="btn btn-secondary btn-small"
          @click="handleRefreshClick"
        >
          Refresh Orders
        </button>
      </div>

      <div
        v-if="orderStore.errorMessage"
        class="alert-bar alert-error"
        role="alert"
        aria-live="assertive"
      >
        <span>{{ orderStore.errorMessage }}</span>
        <button
          type="button"
          class="alert-close"
          aria-label="Dismiss error message"
          @click="orderStore.clearMessages()"
        >
          Close
        </button>
      </div>

      <div
        v-if="orderStore.successMessage"
        class="alert-bar alert-success"
        role="status"
        aria-live="polite"
      >
        <span>{{ orderStore.successMessage }}</span>
        <button
          type="button"
          class="alert-close"
          aria-label="Dismiss success message"
          @click="orderStore.clearMessages()"
        >
          Close
        </button>
      </div>

      <div class="top-widgets-grid">
        <div class="widget-tray">
          <div class="widget-tray-header">
            <h2 class="widget-tray-title">
              Order Summary
              <span class="widget-tray-subtitle">Live Counts</span>
            </h2>
          </div>
          <SummaryCards />
        </div>

        <div class="widget-tray">
          <div class="widget-tray-header">
            <h2 class="widget-tray-title">
              Next Recommended Order
              <span class="widget-tray-subtitle">AI Priority</span>
            </h2>
          </div>
          <RecommendationBanner />
        </div>
      </div>

      <OrderForm />
      <OrderTable />
    </main>

    <OrderHistoryModal />
  </div>
</template>