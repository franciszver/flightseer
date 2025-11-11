import { generateObject } from 'ai';
import { openai } from '@ai-sdk/openai';
import { z } from 'zod';
import {
  RescheduleRequest,
  RescheduleResponse,
  RescheduleOption,
} from '@flightseer/shared';
import { getAPIKey } from '../utils/secrets';

/**
 * AI-powered rescheduling service using OpenAI
 */
export class AIRescheduleService {
  private apiKey?: string;
  private lookaheadDays: number;

  constructor(apiKey?: string, lookaheadDays: number = 14) {
    // Allow explicit API key for testing/override
    if (apiKey) {
      this.apiKey = apiKey;
    }
    this.lookaheadDays = lookaheadDays;
  }

  /**
   * Get API key from Secrets Manager or cache
   */
  private async getAPIKey(): Promise<string> {
    if (this.apiKey) {
      return this.apiKey;
    }
    
    try {
      this.apiKey = await getAPIKey('OPENAI_API_KEY');
      if (!this.apiKey) {
        console.warn('OpenAI API key not configured');
      }
      return this.apiKey;
    } catch (error) {
      console.error('Error fetching OpenAI API key:', error);
      return '';
    }
  }

  /**
   * Generate rescheduling options using AI
   */
  async generateRescheduleOptions(
    request: RescheduleRequest
  ): Promise<RescheduleResponse> {
    const lookaheadDays = request.lookaheadDays || this.lookaheadDays;
    const endDate = new Date(request.originalDate);
    endDate.setDate(endDate.getDate() + lookaheadDays);

    // Build the prompt for the AI
    const prompt = `You are an aviation scheduling assistant for FlightSeer. A flight lesson has been cancelled due to: ${request.conflictReason}

Original flight details:
- Scheduled Date: ${request.originalDate.toISOString()}
- Location: Lat ${request.location.latitude}, Lon ${request.location.longitude}
- Training Level: ${request.trainingLevel}

Please suggest 3-5 alternative dates and times for rescheduling this flight lesson within the next ${lookaheadDays} days (by ${endDate.toISOString()}).

Consider the following:
1. Weather patterns typically improve 24-48 hours after a weather system passes
2. TFRs are temporary - suggest times after the restriction ends
3. Avoid scheduling during typical bad weather periods (early morning fog, afternoon thunderstorms in summer)
4. Consider the training level - student pilots need better conditions than instrument-rated pilots
5. Provide specific reasoning for each suggestion

For each option, provide:
- A specific date and time (in ISO format)
- Clear reasoning why this time is better
- Expected weather conditions (if known)
- Confidence level (High/Medium/Low)

IMPORTANT: You must provide informational suggestions only. Do NOT make go/no-go decisions. Always include a disclaimer that pilots must verify conditions with official sources.`;

    const apiKey = await this.getAPIKey();
    
    if (!apiKey) {
      console.warn('OpenAI API key not configured, using fallback options');
      return this.generateFallbackOptions(request, lookaheadDays);
    }

    try {
      // Define the schema for structured output
      const rescheduleSchema: any = z.object({
        options: z.array(
          z.object({
            suggestedDate: z.string(),
            reasoning: z.string(),
            weatherForecast: z.string().optional(),
            confidence: z.enum(['High', 'Medium', 'Low']),
          })
        ),
      });

      // Generate structured output using AI SDK
      const result: any = await generateObject({
        model: openai('gpt-4-turbo', { apiKey }),
        schema: rescheduleSchema,
        prompt,
      });

      // Convert string dates to Date objects
      const options: RescheduleOption[] = (result.object.options as any[]).map((opt: any) => ({
        suggestedDate: new Date(opt.suggestedDate),
        reasoning: opt.reasoning,
        weatherForecast: opt.weatherForecast,
        confidence: opt.confidence,
      }));

      return {
        bookingId: request.bookingId,
        options,
        generatedAt: new Date(),
      };
    } catch (error) {
      console.error('Error generating reschedule options:', error);
      
      // Fallback to simple rule-based suggestions if AI fails
      return this.generateFallbackOptions(request, lookaheadDays);
    }
  }

  /**
   * Fallback method for generating reschedule options without AI
   */
  private generateFallbackOptions(
    request: RescheduleRequest,
    lookaheadDays: number
  ): RescheduleResponse {
    const options: RescheduleOption[] = [];
    const originalDate = new Date(request.originalDate);

    // Suggest 3 options: +2 days, +4 days, +7 days
    const offsets = [2, 4, 7];

    for (const offset of offsets) {
      const suggestedDate = new Date(originalDate);
      suggestedDate.setDate(suggestedDate.getDate() + offset);

      options.push({
        suggestedDate,
        reasoning: `${offset} days after original date allows weather systems to pass and conditions to improve. This provides adequate time for planning and preparation.`,
        weatherForecast: 'Weather forecast unavailable - please check current conditions',
        confidence: 'Medium',
      });
    }

    return {
      bookingId: request.bookingId,
      options,
      generatedAt: new Date(),
    };
  }
}

