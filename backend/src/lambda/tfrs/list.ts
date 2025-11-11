import { APIGatewayProxyHandler } from 'aws-lambda';
import { getDatabase } from '../../db/client';
import { TFRService } from '../../services';
import { successResponse, handleError } from '../utils/response';

/**
 * Lambda handler for listing active TFRs
 */
export const handler: APIGatewayProxyHandler = async (event) => {
  try {
    const db = await getDatabase();
    const tfrService = new TFRService(db);

    const activeOnly = event.queryStringParameters?.active !== 'false';

    const tfrs = activeOnly
      ? await tfrService.getActiveTFRs()
      : await tfrService['tfrRepo'].findAll();

    return successResponse(tfrs);
  } catch (error) {
    return handleError(error);
  }
};

