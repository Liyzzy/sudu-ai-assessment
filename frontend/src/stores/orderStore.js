import { defineStore } from 'pinia';
import {
  fetchOrders,
  createOrder,
  updateOrderStatus,
  fetchOrderHistory,
} from '../services/orderApi';

export const useOrderStore = defineStore('orders', {
  // All shared data stored in one place for every component to read
  state: function () {
    return {
      orders: [],
      pagination: {
        page: 1,
        limit: 10,
        totalItems: 0,
        totalPages: 1,
      },
      summary: {
        total: 0,
        pending: 0,
        inProgress: 0,
        completed: 0,
      },
      recommendedNextOrder: null,
      filters: {
        status: 'All',
        search: '',
        sort: 'priority',
        page: 1,
        limit: 10,
      },
      isLoading: false,
      isSubmitting: false,
      updatingOrderId: null,
      errorMessage: '',
      successMessage: '',
      selectedHistoryOrder: null,
      orderHistory: [],
      isLoadingHistory: false,
    };
  },

  // Actions that components call to load, create, or update data
  actions: {
    clearMessages: function () {
      this.errorMessage = '';
      this.successMessage = '';
    },

    loadOrders: async function () {
      this.isLoading = true;
      this.errorMessage = '';

      try {
        const result = await fetchOrders(this.filters);
        this.orders = result.data;
        this.pagination = result.pagination;
        this.summary = result.summary;
        this.recommendedNextOrder = result.recommendedNextOrder;
      } catch (error) {
        this.errorMessage = error.message || 'Could not load production orders.';
      } finally {
        this.isLoading = false;
      }
    },

    addOrder: async function (orderData) {
      this.isSubmitting = true;
      this.errorMessage = '';
      this.successMessage = '';

      try {
        const result = await createOrder(orderData);
        this.filters.page = 1;
        await this.loadOrders();
        this.successMessage = `Created ${result.data.order_code} (${result.data.product_name}).`;

        return {
          ok: true,
          data: result.data,
        };
      } catch (error) {
        const message = error.message || 'Could not create production order.';
        this.errorMessage = message;

        return {
          ok: false,
          error: message,
        };
      } finally {
        this.isSubmitting = false;
      }
    },

    changeOrderStatus: async function (orderId, nextStatus, note) {
      this.updatingOrderId = orderId;
      this.errorMessage = '';
      this.successMessage = '';

      try {
        const result = await updateOrderStatus(orderId, nextStatus, note);
        await this.loadOrders();
        this.successMessage = `Updated ${result.data.order_code} to "${result.data.status}".`;

        // If the audit history modal is open for this order, refresh it too
        if (this.selectedHistoryOrder && this.selectedHistoryOrder.id === orderId) {
          await this.openOrderHistory(result.data);
        }

        return {
          ok: true,
          data: result.data,
        };
      } catch (error) {
        const message = error.message || 'Could not update order status.';
        this.errorMessage = message;

        return {
          ok: false,
          error: message,
        };
      } finally {
        this.updatingOrderId = null;
      }
    },

    openOrderHistory: async function (order) {
      this.selectedHistoryOrder = order;
      this.orderHistory = [];
      this.isLoadingHistory = true;

      try {
        const result = await fetchOrderHistory(order.id);
        this.orderHistory = result.data;
      } catch (error) {
        this.errorMessage = error.message || 'Could not load order history.';
      } finally {
        this.isLoadingHistory = false;
      }
    },

    closeOrderHistory: function () {
      this.selectedHistoryOrder = null;
      this.orderHistory = [];
    },

    setStatusFilter: async function (newStatus) {
      this.filters.status = newStatus;
      this.filters.page = 1;
      await this.loadOrders();
    },

    setSearchQuery: async function (newSearch) {
      this.filters.search = newSearch;
      this.filters.page = 1;
      await this.loadOrders();
    },

    setSortBy: async function (newSort) {
      this.filters.sort = newSort;
      this.filters.page = 1;
      await this.loadOrders();
    },

    setPage: async function (newPage) {
      if (newPage < 1 || newPage > this.pagination.totalPages) {
        return;
      }

      this.filters.page = newPage;
      await this.loadOrders();
    },
  },
});