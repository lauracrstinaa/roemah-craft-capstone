import axios from 'axios';

const defaultBaseUrl = import.meta.env.PROD ? '/api/v1' : 'http://localhost:4000/api/v1';
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || defaultBaseUrl });

api.interceptors.request.use((cfg) => {
  const t = localStorage.getItem('token');
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    const code = err.response?.data?.error?.code;
    const isLogin = err.config?.url?.includes('/auth/login');
    if (err.response?.status === 401 && !isLogin) {
      localStorage.removeItem('token');
      sessionStorage.setItem('flash', 'Sesi berakhir, silakan login kembali');
      window.location.href = '/login';
    }
    err.userMessage =
      err.response?.data?.error?.message ||
      (err.response ? 'Terjadi kesalahan, coba lagi' : 'Tidak dapat terhubung ke server');
    err.code = code;
    return Promise.reject(err);
  }
);

export default api;
