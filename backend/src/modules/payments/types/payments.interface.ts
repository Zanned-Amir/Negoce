export interface PaymentsInterface {
  createPaymentIntent(payment_data: any);
  verifyPayment(paymentId: string, paymentMethod: string);
}
