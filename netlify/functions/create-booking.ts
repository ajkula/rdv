import { Handler, HandlerEvent, HandlerContext } from '@netlify/functions';
import { graphClient } from './lib/graph-client';
import { BookingRequest, BookingResponse } from './lib/types';

function validateBookingRequest(data: unknown): BookingRequest {
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid request body');
  }

  const booking = data as Partial<BookingRequest>;

  if (!booking.type || !['consultation', 'codev'].includes(booking.type)) {
    throw new Error('Invalid booking type');
  }

  if (!booking.participantName || booking.participantName.length < 2) {
    throw new Error('Invalid participant name');
  }

  if (!booking.participantEmail || !isValidEmail(booking.participantEmail)) {
    throw new Error('Invalid participant email');
  }

  if (!booking.collectivite || booking.collectivite.length < 2) {
    throw new Error('Invalid collectivite');
  }

  if (booking.type === 'consultation') {
    if (!booking.date || !booking.startTime || !booking.endTime) {
      throw new Error('Missing date or time for consultation');
    }
    if (!booking.siteId || typeof booking.siteId !== 'number') {
      throw new Error('Missing site for consultation');
    }
  } else {
    if (!booking.sessionId) {
      throw new Error('Missing session ID for codev booking');
    }
  }

  return booking as BookingRequest;
}

function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

const handler: Handler = async (
  event: HandlerEvent,
  _context: HandlerContext
) => {
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: 'Method not allowed' }),
    };
  }

  try {
    const body = JSON.parse(event.body || '{}');
    const booking = validateBookingRequest(body);

    const eventDetails = await graphClient.createEvent(booking);

    await graphClient.sendConfirmationEmail(booking, eventDetails);

    const response: BookingResponse = {
      success: true,
      eventId: eventDetails.id,
      message: 'Booking created successfully',
      teamsLink: eventDetails.teamsLink,
    };

    return {
      statusCode: 201,
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(response),
    };
  } catch (error) {
    console.error('Error creating booking:', error);

    const statusCode = error instanceof Error &&
      error.message.includes('Invalid') ? 400 : 500;

    return {
      statusCode,
      body: JSON.stringify({
        success: false,
        error: 'Failed to create booking',
        message: error instanceof Error ? error.message : 'Unknown error',
      }),
    };
  }
};

export { handler };
