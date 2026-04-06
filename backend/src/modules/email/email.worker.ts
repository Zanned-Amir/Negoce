import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  EMAIL_QUEUE,
  EmailMetadata,
  EMAIL_TEMPLATES,
} from './types/email.types';
import { EmailService } from './email.service';

@Processor(EMAIL_QUEUE)
@Injectable()
export class EmailWorker extends WorkerHost {
  private readonly logger = new Logger(EmailWorker.name);
  constructor(
    private readonly configService: ConfigService,
    private readonly emailService: EmailService,
  ) {
    super();
  }

  private readonly templateDescriptions: Record<string, string> = {
    [EMAIL_TEMPLATES.welcome]: 'Welcome',
    [EMAIL_TEMPLATES.verification]: 'Verification',
    [EMAIL_TEMPLATES.verificationOTP]: 'Verification OTP',
    [EMAIL_TEMPLATES.passwordReset]: 'Password reset',
    [EMAIL_TEMPLATES.passwordResetOTP]: 'Password reset OTP',
    [EMAIL_TEMPLATES.passwordChanged]: 'Password changed',
    [EMAIL_TEMPLATES.adminPasswordChanged]: 'Admin password changed',
    [EMAIL_TEMPLATES.changeEmail]: 'Change email confirmation',
    [EMAIL_TEMPLATES.emailChanged]: 'Email changed notification',
    [EMAIL_TEMPLATES.m2faOTP]: 'M2FA OTP',
    [EMAIL_TEMPLATES.userCreated]: 'User created',
  };

  async process(job: Job<EmailMetadata, any, string>): Promise<void> {
    const { template, to, subject, context } = job.data;

    try {
      if (!this.templateDescriptions[template]) {
        throw new Error(`Unknown email template: ${template}`);
      }

      await this.emailService.sendMail(template, to, subject, context);
      this.logger.log(
        `📧 ${this.templateDescriptions[template]} email sent to ${to}`,
        EmailWorker.name,
      );
    } catch (error) {
      this.logger.error(
        `❌ Error processing email job ${job.id}: ${error instanceof Error ? error.message : error}`,
        EmailWorker.name,
      );
      throw error;
    }
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job<EmailMetadata, any, string>) {
    this.logger.log(
      `✅ Email job ${job.id} completed - ${job.data.template} template sent to ${job.data.to}`,
      EmailWorker.name,
    );
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<EmailMetadata, any, string>, error: Error) {
    this.logger.error(
      `❌ Email job ${job.id} failed - ${job.data.template} template to ${job.data.to}: ${error.message}`,
      EmailWorker.name,
    );
  }
}
