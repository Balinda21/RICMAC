export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
export const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:5000';

export const TRIP_STATUS_LABELS: Record<string, string> = {
  ASSIGNED: 'Assigned',
  IN_TRANSIT: 'In Transit',
  DELIVERED: 'Delivered',
  CLOSED: 'Closed',
};

export const TRIP_STATUS_COLORS: Record<string, string> = {
  ASSIGNED: 'bg-yellow-100 text-yellow-800',
  IN_TRANSIT: 'bg-blue-100 text-blue-800',
  DELIVERED: 'bg-green-100 text-green-800',
  CLOSED: 'bg-gray-100 text-gray-700',
};

export const TRUCK_STATUS_COLORS: Record<string, string> = {
  AVAILABLE: 'bg-green-100 text-green-800',
  IN_TRANSIT: 'bg-blue-100 text-blue-800',
  DELIVERED: 'bg-yellow-100 text-yellow-800',
  MAINTENANCE: 'bg-red-100 text-red-800',
};

export const PRODUCT_TYPES = ['DIESEL', 'PETROL', 'JET_A1', 'KEROSENE'];
export const LOADING_LOCATIONS = ['MOMBASA', 'DAR_ES_SALAAM', 'ELDORET', 'NAIROBI'];
export const UPDATE_TYPES = ['MORNING', 'EVENING', 'SPECIAL'];
export const LOCATION_STATUSES = ['ON_ROUTE', 'ARRIVED', 'DELAYED', 'BREAKDOWN'];

// Depots per loading location (country)
export const DEPOTS_BY_LOCATION: Record<string, string[]> = {
  MOMBASA: ['KOSF', 'KPC', 'Tristar', 'Vivo', 'Hashi Energy', 'Galana', 'Bakri', 'Riva'],
  DAR_ES_SALAAM: ['TIPER', 'Kurasini', 'Oryx', 'Lake Oil', 'Camel Oil', 'GBP', 'Oilcom'],
  NAIROBI: ['KPC Nairobi', 'Vivo Nairobi'],
  ELDORET: ['KPC Eldoret', 'Vivo Eldoret'],
};
