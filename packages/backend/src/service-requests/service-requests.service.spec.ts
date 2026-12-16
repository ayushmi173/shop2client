import { ServiceRequestsService } from './service-requests.service';

describe('ServiceRequestsService history serialization', () => {
  const service = Object.create(
    ServiceRequestsService.prototype,
  ) as ServiceRequestsService;

  const completedRequest = () => ({
    id: 'request-1',
    requestNumber: 'SR-2026-000001',
    title: 'Repair leaking tap',
    description: 'Kitchen tap is leaking',
    status: 'COMPLETED',
    urgency: 'NORMAL',
    userId: 'customer-1',
    workerId: 'worker-1',
    profession: { id: 'profession-1', name: 'Plumber', slug: 'plumber' },
    createdAt: new Date('2026-01-01T10:00:00.000Z'),
    completedAt: new Date('2026-01-02T10:00:00.000Z'),
    estimatedPrice: '100',
    finalPrice: '125',
    completionPhotos: ['https://cdn.example.com/completed.jpg'],
    paymentStatus: 'PAID',
    sitePhotos: [] as string[],
    statusHistory: [] as Array<{ status: string; reason?: string }>,
  });

  it('includes final price, completion date, and photos for the customer', () => {
    const result = (service as any).mapToListItem(
      completedRequest(),
      'customer-1',
    );

    expect(result).toMatchObject({
      estimatedPrice: 100,
      finalPrice: 125,
      completedAt: new Date('2026-01-02T10:00:00.000Z'),
      completionPhotos: ['https://cdn.example.com/completed.jpg'],
    });
  });

  it('includes completion photos for the assigned worker', () => {
    const result = (service as any).mapToListItem(
      completedRequest(),
      'worker-1',
    );

    expect(result.completionPhotos).toEqual([
      'https://cdn.example.com/completed.jpg',
    ]);
  });

  it('does not expose completion photos to other or anonymous viewers', () => {
    const request = completedRequest();

    expect(
      (service as any).mapToListItem(request, 'another-worker')
        .completionPhotos,
    ).toEqual([]);
    expect((service as any).mapToListItem(request).completionPhotos).toEqual(
      [],
    );
  });

  it('marks requests that expired without a worker response', () => {
    const request = completedRequest();
    request.statusHistory = [
      {
        status: 'REJECTED',
        reason: 'WORKER_RESPONSE_TIMEOUT',
      },
    ];

    const result = (service as any).mapToListItem(request, 'customer-1');

    expect(result.responseTimedOut).toBe(true);
  });
});
