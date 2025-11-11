import { APIGatewayProxyHandler } from 'aws-lambda';
import { getDatabase } from '../../db/client';
import { ConflictRepository } from '../../db/repositories';
import { successResponse, handleError } from '../utils/response';

/**
 * Lambda handler for listing conflicts
 */
export const handler: APIGatewayProxyHandler = async (event) => {
  try {
    const db = await getDatabase();
    const conflictRepo = new ConflictRepository(db);

    const bookingId = event.queryStringParameters?.bookingId;
    const unresolved = event.queryStringParameters?.unresolved === 'true';

    let conflicts;

    if (bookingId) {
      conflicts = await conflictRepo.findByBookingId(bookingId);
    } else if (unresolved) {
      conflicts = await conflictRepo.findUnresolved();
    } else {
      conflicts = await conflictRepo.findAll();
    }

    return successResponse(conflicts);
  } catch (error) {
    return handleError(error);
  }
};

