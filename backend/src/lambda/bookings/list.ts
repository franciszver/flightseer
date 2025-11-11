import { APIGatewayProxyHandler } from 'aws-lambda';
import { getDatabase } from '../../db/client';
import { BookingRepository } from '../../db/repositories';
import { successResponse, handleError } from '../utils/response';

/**
 * Lambda handler for listing flight bookings
 */
export const handler: APIGatewayProxyHandler = async (event) => {
  try {
    const db = await getDatabase();
    const bookingRepo = new BookingRepository(db);

    const studentId = event.queryStringParameters?.studentId;
    const upcoming = event.queryStringParameters?.upcoming === 'true';

    let bookings;

    if (studentId) {
      bookings = await bookingRepo.findByStudentId(studentId);
    } else if (upcoming) {
      const hoursAhead = parseInt(event.queryStringParameters?.hoursAhead || '48');
      bookings = await bookingRepo.findUpcoming(hoursAhead);
    } else {
      bookings = await bookingRepo.findAll();
    }

    return successResponse(bookings);
  } catch (error) {
    return handleError(error);
  }
};

