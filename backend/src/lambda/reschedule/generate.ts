import { APIGatewayProxyHandler } from 'aws-lambda';
import { getDatabase } from '../../db/client';
import { BookingRepository, StudentRepository, ConflictRepository } from '../../db/repositories';
import { AIRescheduleService } from '../../services';
import { successResponse, errorResponse, handleError } from '../utils/response';
import { ErrorCode, RescheduleRequest } from '@flightseer/shared';

/**
 * Lambda handler for generating reschedule options
 */
export const handler: APIGatewayProxyHandler = async (event) => {
  try {
    if (!event.body) {
      return errorResponse(ErrorCode.VALIDATION_ERROR, 'Request body is required', 400);
    }

    const data: RescheduleRequest = JSON.parse(event.body);

    // Validate required fields
    if (!data.bookingId || !data.originalDate || !data.location || !data.trainingLevel || !data.conflictReason) {
      return errorResponse(
        ErrorCode.VALIDATION_ERROR,
        'Missing required fields',
        400
      );
    }

    const db = await getDatabase();
    const bookingRepo = new BookingRepository(db);

    // Verify booking exists
    const booking = await bookingRepo.findById(data.bookingId);
    if (!booking) {
      return errorResponse(ErrorCode.NOT_FOUND, 'Booking not found', 404);
    }

    const aiService = new AIRescheduleService();
    const response = await aiService.generateRescheduleOptions(data);

    return successResponse(response);
  } catch (error) {
    return handleError(error);
  }
};

