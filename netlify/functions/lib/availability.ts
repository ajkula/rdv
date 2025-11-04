import { format, parse, addMinutes, isWithinInterval, parseISO } from 'date-fns';
import { AvailableSlot, ScheduleSlot, OutlookEvent, Site } from './types';

export interface ConsultationConfig {
  sites: Site[];
  schedules: {
    monday: ScheduleSlot[];
    tuesday: ScheduleSlot[];
    wednesday: ScheduleSlot[];
    thursday: ScheduleSlot[];
    friday: ScheduleSlot[];
  };
  durations: number[];
}

const CONSULTATION_CONFIG: ConsultationConfig = {
  sites: [
    { id: 1, name: 'Cabinet Melun', address: '123 rue de Paris, 77000 Melun' },
    {
      id: 2,
      name: 'Mairie Fontainebleau',
      address: '40 rue Grande, 77300 Fontainebleau',
    },
    { id: 3, name: 'Mairie Nemours', address: '10 place Victor Hugo, 77140 Nemours' },
    { id: 4, name: 'Mairie Meaux', address: '8 rue du Palais, 77100 Meaux' },
  ],
  schedules: {
    monday: [
      { siteId: 1, start: '09:00', end: '12:00' },
      { siteId: 1, start: '14:00', end: '17:00' },
    ],
    tuesday: [
      { siteId: 2, start: '09:00', end: '12:00' },
      { siteId: 2, start: '14:00', end: '16:00' },
    ],
    wednesday: [
      { siteId: 3, start: '09:00', end: '12:00' },
      { siteId: 1, start: '14:00', end: '18:00' },
    ],
    thursday: [
      { siteId: 4, start: '09:00', end: '12:00' },
      { siteId: 4, start: '14:00', end: '17:00' },
    ],
    friday: [
      { siteId: 1, start: '09:00', end: '12:00' },
      { siteId: 1, start: '14:00', end: '16:00' },
    ],
  },
  durations: [30, 45, 60],
};

export function getConsultationConfig(): ConsultationConfig {
  return CONSULTATION_CONFIG;
}

export function getScheduleForDay(dayName: string): ScheduleSlot[] {
  const key = dayName.toLowerCase() as keyof typeof CONSULTATION_CONFIG.schedules;
  return CONSULTATION_CONFIG.schedules[key] || [];
}

export function generateTimeSlots(
  date: string,
  scheduleSlots: ScheduleSlot[],
  duration: number,
  busyEvents: OutlookEvent[]
): AvailableSlot[] {
  const availableSlots: AvailableSlot[] = [];

  for (const slot of scheduleSlots) {
    const slotStart = parse(slot.start, 'HH:mm', new Date());
    const slotEnd = parse(slot.end, 'HH:mm', new Date());

    let currentTime = slotStart;

    while (currentTime < slotEnd) {
      const slotEndTime = addMinutes(currentTime, duration);

      if (slotEndTime > slotEnd) {
        break;
      }

      const timeSlotStart = format(currentTime, 'HH:mm');
      const timeSlotEnd = format(slotEndTime, 'HH:mm');

      const isAvailable = !isSlotBusy(
        date,
        timeSlotStart,
        timeSlotEnd,
        busyEvents
      );

      if (isAvailable) {
        const site = CONSULTATION_CONFIG.sites.find((s) => s.id === slot.siteId);
        availableSlots.push({
          start: timeSlotStart,
          end: timeSlotEnd,
          siteId: slot.siteId,
          siteName: site?.name || 'Unknown',
          date,
        });
      }

      currentTime = addMinutes(currentTime, 15);
    }
  }

  return availableSlots;
}

function isSlotBusy(
  date: string,
  startTime: string,
  endTime: string,
  busyEvents: OutlookEvent[]
): boolean {
  const slotStart = parseISO(`${date}T${startTime}:00`);
  const slotEnd = parseISO(`${date}T${endTime}:00`);

  return busyEvents.some((event) => {
    const eventStart = parseISO(event.start.dateTime);
    const eventEnd = parseISO(event.end.dateTime);

    return (
      isWithinInterval(slotStart, { start: eventStart, end: eventEnd }) ||
      isWithinInterval(slotEnd, { start: eventStart, end: eventEnd }) ||
      isWithinInterval(eventStart, { start: slotStart, end: slotEnd }) ||
      isWithinInterval(eventEnd, { start: slotStart, end: slotEnd })
    );
  });
}

export function calculateCodevAvailableSpots(
  event: OutlookEvent,
  maxParticipants: number = 8
): number {
  const currentParticipants = event.attendees?.length || 0;
  return Math.max(0, maxParticipants - currentParticipants);
}

export function parseMaxParticipantsFromTitle(title: string): number {
  const match = title.match(/\((\d+)\s*places?\)/i);
  return match ? parseInt(match[1], 10) : 8;
}
