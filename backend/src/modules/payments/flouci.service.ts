import {
  Injectable,
  Optional,
  Inject,
  Logger,
  InternalServerErrorException,
} from '@nestjs/common';
import { FLOUCI_CONFIG } from './constant/payments.constant';
import { FlouciConfig, flouciRequest } from './types/payments.types';
import { HttpService } from '@nestjs/axios';
@Injectable()
export class FlouciService {
  private readonly logger = new Logger(FlouciService.name);

  constructor(
    @Optional()
    @Inject(FLOUCI_CONFIG)
    private readonly FlouciConfig: FlouciConfig | null,
    private readonly httpService: HttpService,
  ) {
    if (!this.FlouciConfig) {
      this.logger.warn('Flouci is disabled. FLOUCI_ENABLED=false');
    }

    if (this.FlouciConfig) {
      const config = this.FlouciConfig;

      this.httpService.axiosRef.interceptors.request.use((requestConfig) => {
        requestConfig.headers['Authorization'] =
          'Bearer ' + config.api_key + ':' + config.secret_key;
        return requestConfig;
      });
    }
  }

  async createPayment(params: flouciRequest): Promise<any> {
    if (!this.FlouciConfig) {
      throw new InternalServerErrorException('Flouci is not configured');
    }

    try {
      const response = await this.httpService.axiosRef.post(
        `${this.FlouciConfig.api_url}/api/v2/generate_payment`,
        params,
      );

      return response.data;
    } catch (error) {
      this.logger.error('Error creating Flouci payment intent', error);
      throw error;
    }
  }

  async getPayment(payment_id: string): Promise<any> {
    if (!this.FlouciConfig) {
      throw new InternalServerErrorException('Flouci is not configured');
    }

    try {
      const response = await this.httpService.axiosRef.post(
        `${this.FlouciConfig.api_url}/api/v2/verify_payment/${payment_id}`,
      );

      return response.data;
    } catch (error) {
      this.logger.error('Error getting Flouci payment', error);
      throw error;
    }
  }

  async refundPayment(payment_id: string): Promise<any> {
    if (!this.FlouciConfig) {
      throw new InternalServerErrorException('Flouci is not configured');
    }

    try {
      const response = await this.httpService.axiosRef.post(
        `${this.FlouciConfig.api_url}/api/v2/refund_payment`,
        { payment_id },
      );

      return response.data;
    } catch (error) {
      this.logger.error('Error refunding Flouci payment', error);
      throw error;
    }
  }

  get isEnabled(): boolean {
    return this.FlouciConfig !== null;
  }
}
