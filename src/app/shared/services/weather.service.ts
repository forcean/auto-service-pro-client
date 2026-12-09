import { HttpBackend, HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { timeout } from 'rxjs/operators';

export interface IWeatherSnapshot {
  temperature: number;
  humidity: number;
  windSpeed: number;
  weatherCode: number;
  observedAt: string;
  timezone: string;
}

interface IOpenMeteoResponse {
  current?: {
    temperature_2m?: number;
    relative_humidity_2m?: number;
    wind_speed_10m?: number;
    weather_code?: number;
    time?: string;
  };
  timezone?: string;
}

/** Reads current weather without sending the application's auth token to a third party. */
@Injectable({ providedIn: 'root' })
export class WeatherService {
  private readonly httpClient: HttpClient;
  private readonly endpoint = 'https://api.open-meteo.com/v1/forecast';

  constructor(httpBackend: HttpBackend) {
    this.httpClient = new HttpClient(httpBackend);
  }

  async getCurrent(latitude: number, longitude: number): Promise<IWeatherSnapshot> {
    const params = new HttpParams()
      .set('latitude', latitude)
      .set('longitude', longitude)
      .set('current', 'temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m')
      .set('timezone', 'Asia/Bangkok');
    const response = await firstValueFrom(
      this.httpClient.get<IOpenMeteoResponse>(this.endpoint, { params }).pipe(timeout(5000)),
    );
    const current = response.current;
    if (!current || current.temperature_2m === undefined || current.weather_code === undefined) {
      throw new Error('Weather response is incomplete');
    }
    return {
      temperature: current.temperature_2m,
      humidity: current.relative_humidity_2m ?? 0,
      windSpeed: current.wind_speed_10m ?? 0,
      weatherCode: current.weather_code,
      observedAt: current.time ?? new Date().toISOString(),
      timezone: response.timezone ?? 'Asia/Bangkok',
    };
  }
}
