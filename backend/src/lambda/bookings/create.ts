import { APIGatewayProxyHandler } from 'aws-lambda';
import { getDatabase } from '../../db/client';
import { BookingRepository, StudentRepository } from '../../db/repositories';
import { successResponse, errorResponse, handleError } from '../utils/response';
import { CreateBookingRequest, ErrorCode } from '@flightseer/shared';

/**
 * Lambda handler for creating a flight booking
 */
export const handler: APIGatewayProxyHandler = async (event) => {
  try {
    if (!event.body) {
      return errorResponse(ErrorCode.VALIDATION_ERROR, 'Request body is required', 400);
    }

    const data: CreateBookingRequest = JSON.parse(event.body);

    // Validate required fields
    if (!data.studentId || !data.scheduledDate || !data.departureLocation) {
      return errorResponse(
        ErrorCode.VALIDATION_ERROR,
        'Missing required fields: studentId, scheduledDate, departureLocation',
        400
      );
    }

    const db = await getDatabase();
    const bookingRepo = new BookingRepository(db);
    const studentRepo = new StudentRepository(db);

    // Verify student exists
    const student = await studentRepo.findById(data.studentId);
    if (!student) {
      return errorResponse(ErrorCode.NOT_FOUND, 'Student not found', 404);
    }

    const booking = await bookingRepo.create(data);

    return successResponse(booking, 201);
  } catch (error) {
    return handleError(error);
  }
};

