import { APIGatewayProxyHandler } from 'aws-lambda';
import { getDatabase } from '../../db/client';
import { BookingRepository } from '../../db/repositories';
import { successResponse, errorResponse, handleError } from '../utils/response';
import { UpdateBookingRequest, ErrorCode } from '@flightseer/shared';

/**
 * Lambda handler for updating a flight booking
 */
export const handler: APIGatewayProxyHandler = async (event) => {
  try {
    const bookingId = event.pathParameters?.id;

    if (!bookingId) {
      return errorResponse(ErrorCode.VALIDATION_ERROR, 'Booking ID is required', 400);
    }

    if (!event.body) {
      return errorResponse(ErrorCode.VALIDATION_ERROR, 'Request body is required', 400);
    }

    const data: UpdateBookingRequest = JSON.parse(event.body);

    const db = await getDatabase();
    const bookingRepo = new BookingRepository(db);

    const booking = await bookingRepo.update(bookingId, data);

    if (!booking) {
      return errorResponse(ErrorCode.NOT_FOUND, 'Booking not found', 404);
    }

    return successResponse(booking);
  } catch (error) {
    return handleError(error);
  }
};

