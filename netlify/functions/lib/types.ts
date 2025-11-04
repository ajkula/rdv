export interface Site {
  id: number;
  name: string;
  address: string;
}

export interface TimeSlot {
  start: string;
  end: string;
}

export interface ScheduleSlot extends TimeSlot {
  siteId: number;
}

export interface WeekSchedule {
  monday: ScheduleSlot[];
  tuesday: ScheduleSlot[];
  wednesday: ScheduleSlot[];
  thursday: ScheduleSlot[];
  friday: ScheduleSlot[];
}

export interface AvailableSlot {
  start: string;
  end: string;
  siteId: number;
  siteName: string;
  date: string;
}

export interface CodevSession {
  id: string;
  title: string;
  start: string;
  end: string;
  maxParticipants: number;
  currentParticipants: number;
  availableSpots: number;
  location?: string;
  onlineUrl?: string;
}

export interface BookingRequest {
  type: 'consultation' | 'codev';
  sessionId?: string;
  date: string;
  startTime: string;
  endTime: string;
  siteId?: number;
  participantName: string;
  participantEmail: string;
  collectivite: string;
  wantsTeams: boolean;
  duration?: number;
}

export interface BookingResponse {
  success: boolean;
  eventId?: string;
  message: string;
  teamsLink?: string;
}

export interface OutlookEvent {
  id: string;
  subject: string;
  start: {
    dateTime: string;
    timeZone: string;
  };
  end: {
    dateTime: string;
    timeZone: string;
  };
  location?: {
    displayName: string;
  };
  onlineMeeting?: {
    joinUrl: string;
  };
  attendees?: Array<{
    emailAddress: {
      address: string;
      name: string;
    };
  }>;
  categories?: string[];
}

export interface GraphError {
  statusCode: number;
  code: string;
  message: string;
}
