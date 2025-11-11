import { APIGatewayProxyHandler } from 'aws-lambda';
import { WeatherService } from '../../services';
import { successResponse, errorResponse, handleError } from '../utils/response';
import { ErrorCode, TrainingLevel } from '@flightseer/shared';

/**
 * Lambda handler for checking weather and conflicts
 */
export const handler: APIGatewayProxyHandler = async (event) => {
  try {
    const lat = event.pathParameters?.lat;
    const lon = event.pathParameters?.lon;
    const trainingLevel = event.queryStringParameters?.trainingLevel as TrainingLevel;

    if (!lat || !lon) {
      return errorResponse(
        ErrorCode.VALIDATION_ERROR,
        'Latitude and longitude are required',
        400
      );
    }

    const latitude = parseFloat(lat);
    const longitude = parseFloat(lon);

    if (isNaN(latitude) || isNaN(longitude)) {
      return errorResponse(ErrorCode.VALIDATION_ERROR, 'Invalid coordinates', 400);
    }

    const weatherService = new WeatherService();
    const weatherData = await weatherService.getCurrentWeather(latitude, longitude);

    // If training level is provided, check for conflicts
    let conflict = null;
    if (trainingLevel) {
      conflict = weatherService.checkWeatherConflict(weatherData, trainingLevel);
    }

    return successResponse({
      weather: weatherData,
      conflict,
    });
  } catch (error) {
    return handleError(error);
  }
};

