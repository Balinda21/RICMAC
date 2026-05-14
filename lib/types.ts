export type UserRole = 'ADMIN' | 'PARTNER' | 'DRIVER' | 'CLIENT';

export interface User {
  id: string;
  email: string;
  role: UserRole;
  partnerId?: string;
  driverId?: string;
  clientId?: string;
  createdAt: string;
}

export interface Partner {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  canRequestFuel?: boolean;
  transportRatePerL?: string | number | null;
  productRatePerL?: string | number | null;
  allowableLossPercent?: string | number | null;
  createdAt: string;
}

export interface FuelRequest {
  id: string;
  partnerId: string;
  partner?: { id: string; name: string; email?: string };
  truckId?: string | null;
  truck?: { id: string; plateNumber: string; trailerPlate?: string | null } | null;
  manualPlateNumber?: string | null;
  manualTrailerPlate?: string | null;
  productType: 'PETROL' | 'DIESEL';
  quantityLitres: number;
  station?: 'MUHANGA' | 'NGOMA' | 'MUYUMBO' | null;
  notes?: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'FULFILLED';
  rejectionReason?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
}

export interface Truck {
  id: string;
  plateNumber: string;
  trailerPlate?: string;
  capacityM3: number;
  capacityAGO?: number | null;
  capacityPMS?: number | null;
  volObsLitres?: string | number | null;
  status: 'AVAILABLE' | 'IN_TRANSIT' | 'DELIVERED' | 'MAINTENANCE';
  approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  rejectionReason?: string | null;
  approvedAt?: string | null;
  isActive: boolean;
  deactivationRequestedAt?: string | null;
  deactivationReason?: string | null;
  deactivatedAt?: string | null;
  yellowCardUrl?: string | null;
  partnerId: string;
  partner?: Partner;
  drivers?: Driver[];
  createdAt: string;
}

export interface Driver {
  id: string;
  fullName: string;
  phone: string;
  licenseNumber?: string | null;
  licenseDocumentUrl?: string | null;
  passportNumber?: string | null;
  passportDocumentUrl?: string | null;
  idNumber?: string | null;
  idDocumentUrl?: string | null;
  truckId?: string | null;
  truck?: { id: string; plateNumber: string; trailerPlate?: string | null } | null;
  partnerId: string;
  partner?: Partner;
  createdAt: string;
}

export interface Client {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  createdAt: string;
}

export interface Trip {
  id: string;
  tripCode: string;
  status: 'ASSIGNED' | 'IN_TRANSIT' | 'DELIVERED' | 'CLOSED';
  truckId: string;
  driverId: string;
  truck?: Truck;
  driver?: Driver;
  loadingLocation: string;
  productType: string;
  volObsLitres: number;
  vol20cLitres?: number | null;
  offloadingQty?: number;
  totalLossL?: number;
  allowableLossL?: number;
  excessLossL?: number;
  allowableLossPercent: number;
  transportRatePerL?: number;
  productRatePerL?: number;
  debitAmount?: number;
  amountToPayUSD?: number;
  exchangeRate?: number;
  amountToPayRWF?: number;
  trailerPlate?: string;
  aaNumber?: string;
  depotName?: string;
  closedAt?: string;
  createdAt: string;
  locationUpdates?: LocationUpdate[];
  documents?: Document[];
  invoice?: { id: string; status: string; totalPayableRWF: number | string; createdAt: string } | null;
}

export interface LocationUpdate {
  id: string;
  tripId: string;
  location: string;
  updateType: 'MORNING' | 'EVENING' | 'SPECIAL';
  status: 'ON_ROUTE' | 'ARRIVED' | 'DELAYED' | 'BREAKDOWN' | 'OFFLOADED';
  notes?: string;
  createdAt: string;
}

export interface Document {
  id: string;
  tripId: string;
  documentType: string;
  fileName: string;
  fileUrl: string;
  fileSize?: number;
  createdAt: string;
}

export interface FuelingEvent {
  id: string;
  truckId: string;
  truck?: Truck;
  driverId?: string;
  driver?: Driver;
  litresFueled: number;
  pricePerLitre: number;
  totalCost: number;
  stationName?: string;
  invoiceNumber?: string;
  discountPerL?: number;
  discountAmount?: number;
  netDueAmount?: number;
  date: string;
  notes?: string;
  createdAt: string;
}

export interface Invoice {
  id: string;
  tripId?: string | null;
  partnerId?: string | null;
  periodStart: string;
  periodEnd: string;
  transportAmountUSD: number;
  transportAmountRWF: number;
  fuelAmountRWF: number;
  totalPayableRWF: number;
  status: 'PENDING' | 'PARTIAL' | 'PAID';
  notes?: string;
  payments?: Payment[];
  trip?: {
    id: string;
    tripCode: string;
    productType?: string;
    truck?: { id: string; plateNumber: string; trailerPlate?: string | null };
    driver?: { id: string; fullName: string };
  } | null;
  partner?: { id: string; name: string } | null;
  createdAt: string;
}

export interface Payment {
  id: string;
  invoiceId: string;
  paymentDate: string;
  bankName?: string;
  chequeNumber?: string;
  amountRWF?: number;
  amountUSD?: number;
  exchangeRate?: number;
  notes?: string;
  createdAt: string;
}

export type TransportProductType = 'PMS' | 'AGO' | 'KEROSENE' | 'JET_A1';
export type TransportRequestStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'ASSIGNED'
  | 'IN_TRANSIT'
  | 'DELIVERED'
  | 'REJECTED'
  | 'CANCELLED';

export interface TransportRequest {
  id: string;
  clientId: string;
  client?: { id: string; name: string; contactPerson?: string; phone?: string; email?: string };
  product: TransportProductType;
  capacityLitres: number | string;
  loadingExpectedAt: string;
  depotName: string;
  deliveryLocation?: string | null;
  notes?: string | null;
  status: TransportRequestStatus;
  tripId?: string | null;
  trip?: {
    id: string;
    tripCode: string;
    status: string;
    loadingLocation?: string;
    deliveryLocation?: string;
    productType?: string;
    createdAt?: string;
    closedAt?: string | null;
    truck?: { plateNumber: string };
    driver?: { fullName: string; phone?: string };
    locationUpdates?: LocationUpdate[];
  } | null;
  rejectionReason?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface Notification {
  id: string;
  userId: string;
  type: string;
  title?: string;
  message: string;
  read: boolean;
  isRead?: boolean;
  link?: string | null;
  tripId?: string;
  createdAt: string;
}

export interface DashboardSummary {
  activeTrips: number;
  deliveredTrips: number;
  closedTripsThisMonth: number;
  totalLitresDelivered: number;
  totalRevenueUSD: number;
  trucksAvailable: number;
  trucksInTransit: number;
  recentTrips: Trip[];
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  total?: number;
  page?: number;
  limit?: number;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  user: User;
}
