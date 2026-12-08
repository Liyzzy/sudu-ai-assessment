import { defineStore } from 'pinia';
import { loginUser } from '../services/orderApi';

const TOKEN_STORAGE_KEY = 'sudu_auth_token';
const USER_STORAGE_KEY = 'sudu_auth_user';

function loadSavedUser() {
  const rawUser = localStorage.getItem(USER_STORAGE_KEY);

  if (!rawUser) {
    return null;
  }

  try {
    return JSON.parse(rawUser);
  } catch (error) {
    return null;
  }
}

export const useAuthStore = defineStore('auth', {
  state: function () {
    return {
      token: localStorage.getItem(TOKEN_STORAGE_KEY) || '',
      user: loadSavedUser(),
      isLoggingIn: false,
      authError: '',
    };
  },

  getters: {
    isAuthenticated: function (state) {
      if (state.token && state.token.trim().length > 0) {
        return true;
      }

      return false;
    },
  },

  actions: {
    login: async function (email, password) {
      this.isLoggingIn = true;
      this.authError = '';

      try {
        const result = await loginUser(email, password);
        // Save to localStorage first so orderApi reads the token immediately when watchers fire
        localStorage.setItem(TOKEN_STORAGE_KEY, result.token);
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(result.user));

        this.token = result.token;
        this.user = result.user;

        return { ok: true };
      } catch (error) {
        this.authError = error.message || 'Sign in failed. Please try again.';
        return {
          ok: false,
          error: this.authError,
        };
      } finally {
        this.isLoggingIn = false;
      }
    },

    logout: function () {
      this.token = '';
      this.user = null;
      this.authError = '';

      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
    },
  },
});