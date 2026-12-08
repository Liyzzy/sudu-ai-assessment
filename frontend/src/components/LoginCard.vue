<script setup>
import { ref } from 'vue';
import { useAuthStore } from '../stores/authStore';

const emit = defineEmits(['logged-in']);
const authStore = useAuthStore();

const email = ref('');
const password = ref('');

function fillDemoCredentials() {
  email.value = 'manager@sudu.ai';
  password.value = 'sudu2026';
}

function getSignInButtonText() {
  if (authStore.isLoggingIn) {
    return 'Signing in...';
  }

  return 'Sign In to Dashboard';
}

async function handleLoginSubmit() {
  const result = await authStore.login(email.value, password.value);

  if (result.ok) {
    emit('logged-in');
  }
}
</script>

<template>
  <main class="login-page">
    <div class="login-tray">
      <div class="login-card">
        <div class="login-header">
          <div class="brand-name" style="font-size: 1.15rem;">SuDu AI</div>
          <h1 class="login-title">Production Dashboard Sign In</h1>
          <p class="login-subtitle">
            Sign in with your plant manager account to access the ERP order queue.
          </p>
        </div>

        <div v-if="authStore.authError" class="alert-bar alert-error" role="alert">
          <span>{{ authStore.authError }}</span>
        </div>

        <form class="login-form" @submit.prevent="handleLoginSubmit">
          <div class="field-group">
            <label class="field-label" for="login-email">Email Address</label>
            <input
              id="login-email"
              v-model="email"
              type="email"
              class="field-input"
              placeholder="manager@sudu.ai"
              autocomplete="username"
              required
            />
          </div>

          <div class="field-group">
            <label class="field-label" for="login-password">Password</label>
            <input
              id="login-password"
              v-model="password"
              type="password"
              class="field-input"
              placeholder="Enter your password"
              autocomplete="current-password"
              required
            />
          </div>

          <button
            type="submit"
            class="btn btn-primary"
            style="width: 100%;"
            :disabled="authStore.isLoggingIn"
          >
            {{ getSignInButtonText() }}
          </button>
        </form>

        <div class="demo-box">
          <div>
            <div class="demo-box-title">Demo Reviewer Account</div>
            <div class="demo-box-creds mono">
              manager@sudu.ai · sudu2026
            </div>
          </div>

          <button
            type="button"
            class="btn btn-secondary btn-small"
            @click="fillDemoCredentials"
          >
            Fill Demo
          </button>
        </div>
      </div>
    </div>
  </main>
</template>