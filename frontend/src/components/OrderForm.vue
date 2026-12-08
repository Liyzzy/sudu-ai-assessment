<script setup>
import { ref } from 'vue';
import { useOrderStore } from '../stores/orderStore';

const orderStore = useOrderStore();

const productName = ref('');
const quantity = ref('');
const dueDate = ref('');

const fieldErrors = ref({
  productName: '',
  quantity: '',
  dueDate: '',
});

function clearFieldErrors() {
  fieldErrors.value = {
    productName: '',
    quantity: '',
    dueDate: '',
  };
}

function validateForm() {
  clearFieldErrors();
  let isFormValid = true;

  if (productName.value.trim().length === 0) {
    fieldErrors.value.productName = 'Please enter a product name.';
    isFormValid = false;
  } else if (productName.value.trim().length > 150) {
    fieldErrors.value.productName = 'Product name cannot exceed 150 characters.';
    isFormValid = false;
  }

  const parsedQuantity = Number(quantity.value);
  if (quantity.value === '' || !Number.isInteger(parsedQuantity) || parsedQuantity <= 0) {
    fieldErrors.value.quantity = 'Enter a whole number greater than 0.';
    isFormValid = false;
  }

  if (dueDate.value.trim().length === 0) {
    fieldErrors.value.dueDate = 'Please select a due date.';
    isFormValid = false;
  }

  return isFormValid;
}

function getSubmitButtonText() {
  if (orderStore.isSubmitting) {
    return 'Creating...';
  }

  return '+ Create Order';
}

async function handleSubmit() {
  const isValid = validateForm();

  if (!isValid) {
    return;
  }

  const result = await orderStore.addOrder({
    product_name: productName.value.trim(),
    quantity: Number(quantity.value),
    due_date: dueDate.value,
  });

  if (result.ok) {
    productName.value = '';
    quantity.value = '';
    dueDate.value = '';
    clearFieldErrors();
  }
}
</script>

<template>
  <section class="panel-card" aria-labelledby="create-order-heading">
    <h2 id="create-order-heading" class="panel-heading">
      Create New Production Order
    </h2>

    <form class="form-grid" novalidate @submit.prevent="handleSubmit">
      <div class="field-group">
        <label class="field-label" for="product-name">Product Name</label>
        <input
          id="product-name"
          v-model="productName"
          type="text"
          class="field-input"
          placeholder="e.g., CNC Hydraulic Manifold"
          maxlength="150"
          :aria-invalid="fieldErrors.productName.length > 0"
          aria-describedby="product-name-error"
        />
        <p
          v-if="fieldErrors.productName"
          id="product-name-error"
          class="field-error"
          role="alert"
        >
          {{ fieldErrors.productName }}
        </p>
      </div>

      <div class="field-group">
        <label class="field-label" for="order-quantity">Quantity (Units)</label>
        <input
          id="order-quantity"
          v-model="quantity"
          type="number"
          min="1"
          step="1"
          class="field-input mono"
          placeholder="e.g., 250"
          :aria-invalid="fieldErrors.quantity.length > 0"
          aria-describedby="order-quantity-error"
        />
        <p
          v-if="fieldErrors.quantity"
          id="order-quantity-error"
          class="field-error"
          role="alert"
        >
          {{ fieldErrors.quantity }}
        </p>
      </div>

      <div class="field-group">
        <label class="field-label" for="order-due-date">Due Date</label>
        <input
          id="order-due-date"
          v-model="dueDate"
          type="date"
          class="field-input mono"
          :aria-invalid="fieldErrors.dueDate.length > 0"
          aria-describedby="order-due-date-error"
        />
        <p
          v-if="fieldErrors.dueDate"
          id="order-due-date-error"
          class="field-error"
          role="alert"
        >
          {{ fieldErrors.dueDate }}
        </p>
      </div>

      <div class="field-group">
        <button
          type="submit"
          class="btn btn-primary"
          :disabled="orderStore.isSubmitting"
        >
          {{ getSubmitButtonText() }}
        </button>
      </div>
    </form>
  </section>
</template>