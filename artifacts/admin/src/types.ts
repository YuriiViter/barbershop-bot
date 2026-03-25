export interface Barber {
  id: number;
  name: string;
  active: boolean;
}

export type BookingStatus = 'pending' | 'confirmed' | 'cancelled';

export interface Booking {
  id: number;
  telegramUserId: string;
  telegramUsername: string | null;
  firstName: string;
  service: string;
  barberId: number;
  barberName: string | null;
  appointmentDate: string;
  appointmentTime: string;
  status: BookingStatus;
  createdAt: string;
}

export interface Stats {
  total: number;
  pending: number;
  confirmed: number;
  cancelled: number;
  revenue: number;
}
