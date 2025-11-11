import axios from 'axios';
import { fetchAuthSession } from 'aws-amplify/auth';
import {
  Student,
  CreateStudentRequest,
  FlightBooking,
  CreateBookingRequest,
  UpdateBookingRequest,
  TFR,
  ConflictLog,
  ApiResponse,
} from '@flightseer/shared';

const API_BASE_URL = import.meta.env.VITE_API_GATEWAY_URL || 'http://localhost:3001';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use(
  async (config) => {
    try {
      const session = await fetchAuthSession();
      if (session.tokens?.idToken) {
        config.headers.Authorization = `Bearer ${session.tokens.idToken.toString()}`;
      }
    } catch (error) {
      console.warn('Failed to get auth token:', error);
      // Continue without token - will fail with 401 if auth required
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to extract data
api.interceptors.response.use(
  (response) => {
    const apiResponse: ApiResponse<any> = response.data;
    return apiResponse.data;
  },
  (error) => {
    console.error('API Error:', error);
    if (error.response?.status === 401) {
      console.error('Authentication required. Please log in.');
    }
    throw error;
  }
);

export const apiClient = {
  // Students
  getStudents: async (): Promise<Student[]> => {
    return await api.get('/students');
  },

  getStudent: async (id: string): Promise<Student> => {
    return await api.get(`/students/${id}`);
  },

  createStudent: async (data: CreateStudentRequest): Promise<Student> => {
    return await api.post('/students', data);
  },

  // Bookings
  getBookings: async (): Promise<FlightBooking[]> => {
    return await api.get('/bookings');
  },

  getUpcomingBookings: async (hoursAhead: number = 48): Promise<FlightBooking[]> => {
    return await api.get(`/bookings?upcoming=true&hoursAhead=${hoursAhead}`);
  },

  getBookingsByStudent: async (studentId: string): Promise<FlightBooking[]> => {
    return await api.get(`/bookings?studentId=${studentId}`);
  },

  createBooking: async (data: CreateBookingRequest): Promise<FlightBooking> => {
    return await api.post('/bookings', data);
  },

  updateBooking: async (id: string, data: UpdateBookingRequest): Promise<FlightBooking> => {
    return await api.patch(`/bookings/${id}`, data);
  },

  // Weather
  checkWeather: async (lat: number, lon: number, trainingLevel?: string) => {
    const params = trainingLevel ? `?trainingLevel=${trainingLevel}` : '';
    return await api.get(`/weather/${lat}/${lon}${params}`);
  },

  // TFRs
  getTFRs: async (): Promise<TFR[]> => {
    return await api.get('/tfrs');
  },

  checkTFRConflict: async (lat: number, lon: number, flightTime: string) => {
    return await api.get(`/tfrs/check?lat=${lat}&lon=${lon}&flightTime=${flightTime}`);
  },

  // Conflicts
  getConflicts: async (): Promise<ConflictLog[]> => {
    return await api.get('/conflicts');
  },

  getUnresolvedConflicts: async (): Promise<ConflictLog[]> => {
    return await api.get('/conflicts?unresolved=true');
  },

  getConflictsByBooking: async (bookingId: string): Promise<ConflictLog[]> => {
    return await api.get(`/conflicts?bookingId=${bookingId}`);
  },

  // Reschedule
  generateRescheduleOptions: async (data: any) => {
    return await api.post('/reschedule/generate', data);
  },
};

