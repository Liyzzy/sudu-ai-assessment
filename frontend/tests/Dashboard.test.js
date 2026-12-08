import { describe, test, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import OrderTable from '../src/components/OrderTable.vue';
import OrderForm from '../src/components/OrderForm.vue';
import { useOrderStore } from '../src/stores/orderStore';

describe('Production Order Dashboard Frontend Components', function () {
  let pinia;

  beforeEach(function () {
    pinia = createPinia();
    setActivePinia(pinia);
  });

  test('OrderTable renders production orders from the Pinia store', function () {
    const orderStore = useOrderStore();

    orderStore.orders = [
      {
        id: 1,
        order_code: 'PO-2026-001',
        product_name: 'CNC Aluminum Sensor Housing',
        quantity: 850,
        status: 'Pending',
        due_date: '2026-12-08',
        priority_score: 82,
        priority_level: 'Critical',
        priority_reasons: ['Due today'],
        next_status: 'In Progress',
      },
      {
        id: 2,
        order_code: 'PO-2026-002',
        product_name: 'Hydraulic Valve Block',
        quantity: 120,
        status: 'In Progress',
        due_date: '2026-12-12',
        priority_score: 54,
        priority_level: 'Medium',
        priority_reasons: ['Due in 4 days'],
        next_status: 'Completed',
      },
    ];

    orderStore.pagination = {
      page: 1,
      limit: 10,
      totalItems: 2,
      totalPages: 1,
    };

    const wrapper = mount(OrderTable, {
      global: {
        plugins: [pinia],
      },
    });

    const pageText = wrapper.text();
    expect(pageText).toContain('PO-2026-001');
    expect(pageText).toContain('CNC Aluminum Sensor Housing');
    expect(pageText).toContain('850');
    expect(pageText).toContain('Pending');
    expect(pageText).toContain('2026-12-08');
    expect(pageText).toContain('82 · Critical');
    expect(pageText).toContain('PO-2026-002');
  });

  test('OrderTable triggers status update when Start Production button is clicked', async function () {
    const orderStore = useOrderStore();

    orderStore.orders = [
      {
        id: 1,
        order_code: 'PO-2026-001',
        product_name: 'CNC Aluminum Sensor Housing',
        quantity: 850,
        status: 'Pending',
        due_date: '2026-12-08',
        priority_score: 82,
        priority_level: 'Critical',
        priority_reasons: ['Due today'],
        next_status: 'In Progress',
      },
    ];

    // Spy on changeOrderStatus so we verify the click without making a real HTTP call
    const updateSpy = vi
      .spyOn(orderStore, 'changeOrderStatus')
      .mockResolvedValue({ ok: true });

    const wrapper = mount(OrderTable, {
      global: {
        plugins: [pinia],
      },
    });

    const actionButton = wrapper.find('button[aria-label="Update status for PO-2026-001"]');
    await actionButton.trigger('click');

    expect(updateSpy).toHaveBeenCalledTimes(1);
    expect(updateSpy).toHaveBeenCalledWith(1, 'In Progress');
  });

  test('OrderForm validates empty inputs and submits valid orders to Pinia', async function () {
    const orderStore = useOrderStore();

    const addOrderSpy = vi
      .spyOn(orderStore, 'addOrder')
      .mockResolvedValue({ ok: true });

    const wrapper = mount(OrderForm, {
      global: {
        plugins: [pinia],
      },
    });

    // 1. Submit empty form -> should show validation errors and NOT call addOrder
    await wrapper.find('form').trigger('submit');
    expect(wrapper.text()).toContain('Please enter a product name.');
    expect(wrapper.text()).toContain('Enter a whole number greater than 0.');
    expect(wrapper.text()).toContain('Please select a due date.');
    expect(addOrderSpy).not.toHaveBeenCalled();

    // 2. Fill valid fields and submit -> should call addOrder and clear fields
    await wrapper.find('#product-name').setValue('Precision Servo Arm');
    await wrapper.find('#order-quantity').setValue('350');
    await wrapper.find('#order-due-date').setValue('2026-12-20');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(addOrderSpy).toHaveBeenCalledTimes(1);
    expect(addOrderSpy).toHaveBeenCalledWith({
      product_name: 'Precision Servo Arm',
      quantity: 350,
      due_date: '2026-12-20',
    });
  });
});