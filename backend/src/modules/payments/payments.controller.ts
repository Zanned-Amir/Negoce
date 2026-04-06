import {
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  type RawBodyRequest,
  Req,
} from '@nestjs/common';
import { StripeService } from './stripe.service';
import { Paginate, type PaginateQuery } from 'nestjs-paginate';
import { PaymentsService } from './payments.service';
import { Public } from 'src/common/decorator/public.decorator';

@Controller('payments')
export class PaymentsController {
  constructor(
    private readonly stripeService: StripeService,
    private readonly paymentsService: PaymentsService,
  ) {}

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('stripe/webhook')
  async handleWebhook(
    @Headers('stripe-signature') sig: string,
    @Req() req: RawBodyRequest<Request>,
  ) {
    await this.stripeService.processWebhook(req, sig);
    return { received: true };
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('flouci/webhook')
  async handleFlouciWebhook() {}

  @Get('t')
  async transactions(@Paginate() query: PaginateQuery) {
    return await this.paymentsService.getTransactions(query);
  }
}
