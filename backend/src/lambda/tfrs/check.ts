import { APIGatewayProxyHandler } from 'aws-lambda';
import { getDatabase } from '../../db/client';
import { TFRService } from '../../services';
import { successResponse, errorResponse, handleError } from '../utils/response';
import { ErrorCode } from '@flightseer/shared';

/**
 * Lambda handler for checking TFR conflicts
 */
export const handler: APIGatewayProxyHandler = async (event) => {
  try {
    const lat = event.queryStringParameters?.lat;
    const lon = event.queryStringParameters?.lon;
    const flightTime = event.queryStringParameters?.flightTime;

    if (!lat || !lon || !flightTime) {
      return errorResponse(
        ErrorCode.VALIDATION_ERROR,
        'Latitude, longitude, and flightTime are required',
        400
      );
    }

    const latitude = parseFloat(lat);
    const longitude = parseFloat(lon);
    const time = new Date(flightTime);

    if (isNaN(latitude) || isNaN(longitude) || isNaN(time.getTime())) {
      return errorResponse(ErrorCode.VALIDATION_ERROR, 'Invalid parameters', 400);
    }

    const db = await getDatabase();
    const tfrService = new TFRService(db);

    const conflict = await tfrService.checkTFRConflict(latitude, longitude, time);

    return successResponse(conflict);
  } catch (error) {
    return handleError(error);
  }
};

