import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL || (typeof window !== 'undefined' ? '/api' : 'http://localhost:3001/api');
export const api = axios.create({ baseURL, timeout: 15000 });
const ADMIN_WID_KEY = 'fintax_admin_workshop_id';
const ADMIN_WNAME_KEY = 'fintax_admin_workshop_name';

export function setAdminWorkshopContext(id: string, name: string) {
  sessionStorage.setItem(ADMIN_WID_KEY, id);
  sessionStorage.setItem(ADMIN_WNAME_KEY, name);
}
export function getAdminWorkshopContext(): { id: string; name: string } | null {
  const id = sessionStorage.getItem(ADMIN_WID_KEY);
  if (!id) return null;
  return { id, name: sessionStorage.getItem(ADMIN_WNAME_KEY) || id };
}
export function clearAdminWorkshopContext() {
  sessionStorage.removeItem(ADMIN_WID_KEY);
  sessionStorage.removeItem(ADMIN_WNAME_KEY);
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('fintax_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  const adminWorkshopId = typeof window !== 'undefined' ? sessionStorage.getItem(ADMIN_WID_KEY) : null;
  if (adminWorkshopId) config.headers['X-Workshop-Id'] = adminWorkshopId;
  return config;
});
api.interceptors.response.use((response) => response, (error) => {
  if (error.response?.status === 401 && !String(error.config?.url || '').includes('/auth/login')) {
    localStorage.removeItem('fintax_token');
    localStorage.removeItem('fintax_user');
    window.dispatchEvent(new Event('fintax:unauthorized'));
  }
  return Promise.reject(error);
});

export type Role = 'ADMIN' | 'OWNER' | 'ACCOUNTANT' | 'WAREHOUSE' | 'WORKSHOP' | 'APPLICANT';
export type User = {
  id: string;
  email: string;
  name: string;
  role: Role;
  roleLabel: string;
  isAdmin?: boolean;
  isOwner?: boolean;
  accountingEnabled?: boolean;
  workshopId?: string;
  workshopName?: string;
  permissions?: { entities: string[] | '*'; actions: string[] | '*' };
};
export type RecordRow = Record<string, unknown> & { id: string; status?: string; syncStatus?: string };
export const messageOf = (error: unknown) => {
  if (axios.isAxiosError(error)) return String(error.response?.data?.error || error.message || 'Không thể kết nối máy chủ.');
  return error instanceof Error ? error.message : 'Đã có lỗi xảy ra.';
};
export const getRecords = async <T = RecordRow>(entity: string) => (await api.get<T[]>(`/${entity}`)).data;
export const createRecord = async <T = RecordRow>(entity: string, data: object) => (await api.post<T>(`/${entity}`, data)).data;
export const updateRecord = async <T = RecordRow>(entity: string, id: string, data: object) => (await api.put<T>(`/${entity}/${id}`, data)).data;
export const actionRecord = async <T = RecordRow>(entity: string, id: string, action: string, data: object = {}) => (await api.post<T>(`/${entity}/${id}/actions/${action}`, data)).data;
export { formatMoney as formatVnd, vietnamDate as formatDate, displayLabel as statusLabel } from './presentation';

export const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
