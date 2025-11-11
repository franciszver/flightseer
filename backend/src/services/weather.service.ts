import axios from 'axios';
import { WeatherData, WeatherMinimums, WeatherConflict, WEATHER_MINIMUMS, TrainingLevel } from '@flightseer/shared';
import { getAPIKey } from '../utils/secrets';

/**
 * WeatherAPI.com response interface
 */
interface WeatherAPIResponse {
  location: {
    name: string;
    region: string;
    country: string;
    lat: number;
    lon: number;
    localtime: string;
  };
  current: {
    last_updated: string;
    temp_f: number;
    condition: {
      text: string;
      code: number;
    };
    wind_mph: number;
    wind_degree: number;
    wind_dir: string;
    pressure_mb: number;
    humidity: number;
    cloud: number;
    feelslike_f: number;
    vis_miles: number;
  };
}

/**
 * Weather service for fetching and analyzing weather data using WeatherAPI.com
 */
export class WeatherService {
  private apiKey?: string;
  private baseUrl = 'https://api.weatherapi.com/v1';

  constructor(apiKey?: string) {
    // Allow explicit API key for testing/override
    if (apiKey) {
      this.apiKey = apiKey;
    }
  }

  /**
   * Get API key from Secrets Manager or cache
   */
  private async getAPIKey(): Promise<string> {
    if (this.apiKey) {
      return this.apiKey;
    }
    
    try {
      this.apiKey = await getAPIKey('WEATHERAPI_KEY');
      if (!this.apiKey) {
        console.warn('WeatherAPI key not configured');
      }
      return this.apiKey;
    } catch (error) {
      console.error('Error fetching WeatherAPI key:', error);
      return '';
    }
  }

  /**
   * Fetch current weather for a location
   */
  async getCurrentWeather(latitude: number, longitude: number): Promise<WeatherData> {
    const apiKey = await this.getAPIKey();
    
    if (!apiKey) {
      throw new Error('WeatherAPI key not configured');
    }

    try {
      const response = await axios.get<WeatherAPIResponse>(
        `${this.baseUrl}/current.json`,
        {
          params: {
            key: apiKey,
            q: `${latitude},${longitude}`,
            aqi: 'no',
          },
        }
      );

      return this.parseWeatherData(response.data);
    } catch (error) {
      console.error('Error fetching weather data:', error);
      throw new Error('Failed to fetch weather data');
    }
  }

  /**
   * Parse WeatherAPI response to WeatherData
   */
  private parseWeatherData(data: WeatherAPIResponse): WeatherData {
    // WeatherAPI already provides visibility in miles
    const visibilityMiles = data.current.vis_miles;

    // Convert wind speed from mph to knots
    const windSpeedKnots = data.current.wind_mph * 0.868976;

    // Estimate ceiling based on cloud cover
    // WeatherAPI provides cloud cover percentage
    let ceiling: number | undefined;
    if (data.current.cloud > 50) {
      // Estimate ceiling based on cloud coverage
      if (data.current.cloud > 90) {
        ceiling = 1000; // Low overcast
      } else if (data.current.cloud > 70) {
        ceiling = 2000; // Broken clouds
      } else {
        ceiling = 3000; // Scattered clouds
      }
    }

    // Check for thunderstorms based on condition text and code
    // WeatherAPI condition codes: 1087, 1273, 1276, 1279, 1282 are thunderstorm-related
    const thunderstormCodes = [1087, 1273, 1276, 1279, 1282];
    const hasThunderstorms = 
      thunderstormCodes.includes(data.current.condition.code) ||
      data.current.condition.text.toLowerCase().includes('thunder');

    // Icing typically occurs in clouds when temp is between 32°F and -4°F
    const hasIcing =
      data.current.temp_f <= 32 &&
      data.current.temp_f >= -4 &&
      data.current.cloud > 50;

    return {
      location: {
        latitude: data.location.lat,
        longitude: data.location.lon,
      },
      timestamp: new Date(data.current.last_updated),
      visibility: visibilityMiles,
      windSpeed: windSpeedKnots,
      windDirection: data.current.wind_degree,
      cloudCover: data.current.cloud,
      ceiling,
      temperature: data.current.temp_f,
      conditions: data.current.condition.text,
      hasThunderstorms,
      hasIcing,
    };
  }

  /**
   * Check if weather conflicts with training level minimums
   */
  checkWeatherConflict(
    weatherData: WeatherData,
    trainingLevel: TrainingLevel
  ): WeatherConflict {
    const minimums = WEATHER_MINIMUMS[trainingLevel];
    const reasons: string[] = [];

    // Check visibility
    if (weatherData.visibility < minimums.minVisibility) {
      reasons.push(
        `Visibility ${weatherData.visibility.toFixed(1)} mi is below minimum ${minimums.minVisibility} mi`
      );
    }

    // Check wind speed
    if (weatherData.windSpeed > minimums.maxWindSpeed) {
      reasons.push(
        `Wind speed ${weatherData.windSpeed.toFixed(0)} kt exceeds maximum ${minimums.maxWindSpeed} kt`
      );
    }

    // Check ceiling for levels that require it
    if (minimums.minCeiling && weatherData.ceiling) {
      if (weatherData.ceiling < minimums.minCeiling) {
        reasons.push(
          `Ceiling ${weatherData.ceiling} ft is below minimum ${minimums.minCeiling} ft`
        );
      }
    }

    // Check for clear skies requirement (Student pilots)
    if (minimums.requiresClearSkies && weatherData.cloudCover > 25) {
      reasons.push(
        `Cloud cover ${weatherData.cloudCover}% exceeds clear sky requirement (max 25%)`
      );
    }

    // Check thunderstorms
    if (!minimums.allowThunderstorms && weatherData.hasThunderstorms) {
      reasons.push('Thunderstorms present - not authorized for this training level');
    }

    // Check icing
    if (!minimums.allowIcing && weatherData.hasIcing) {
      reasons.push('Icing conditions present - not authorized for this training level');
    }

    return {
      hasConflict: reasons.length > 0,
      reasons,
      weatherData,
      minimums,
    };
  }

  /**
   * Get weather forecast for the next N days (for AI rescheduling)
   * WeatherAPI.com provides forecast data in the free tier
   */
  async getWeatherForecast(
    latitude: number,
    longitude: number,
    days: number = 5
  ): Promise<string> {
    const apiKey = await this.getAPIKey();
    
    if (!apiKey) {
      return 'Weather forecast unavailable - API key not configured';
    }

    try {
      // WeatherAPI free tier supports up to 3 days forecast
      const forecastDays = Math.min(days, 3);
      
      const response = await axios.get(
        `${this.baseUrl}/forecast.json`,
        {
          params: {
            key: apiKey,
            q: `${latitude},${longitude}`,
            days: forecastDays,
            aqi: 'no',
          },
        }
      );

      const current = response.data.current;
      const forecast = response.data.forecast.forecastday;

      let forecastText = `Current conditions: ${current.condition.text}, Temperature: ${current.temp_f.toFixed(0)}°F, ` +
        `Visibility: ${current.vis_miles.toFixed(1)} mi, Winds: ${(current.wind_mph * 0.868976).toFixed(0)} kt. `;

      forecastText += `Forecast for next ${forecastDays} days: `;
      forecast.forEach((day: any, index: number) => {
        forecastText += `Day ${index + 1}: ${day.day.condition.text}, ` +
          `High ${day.day.maxtemp_f.toFixed(0)}°F, Low ${day.day.mintemp_f.toFixed(0)}°F, ` +
          `Max wind ${(day.day.maxwind_mph * 0.868976).toFixed(0)} kt. `;
      });

      return forecastText;
    } catch (error) {
      console.error('Error fetching weather forecast:', error);
      return 'Weather forecast unavailable';
    }
  }
}

