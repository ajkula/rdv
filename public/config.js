const CONFIG = {
  API_BASE_URL: window.location.origin + '/api',

  isDevelopment: () => {
    return window.location.hostname === 'localhost' ||
           window.location.hostname === '127.0.0.1';
  },

  isProduction: () => {
    return !CONFIG.isDevelopment();
  },

  getApiUrl: (endpoint) => {
    return `${CONFIG.API_BASE_URL}/${endpoint}`;
  }
};
