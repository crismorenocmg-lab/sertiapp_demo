import type {
  ActivityOverlapAlert,
  ActivityStatus,
  AssigneeKind,
  OverlapSeverity,
  WeeklyHoursStatus,
  WeeklyHoursSummaryItem,
} from './calendar.types';
import {
  SHORT_EXCEPTION_MAX_MINUTES,
  WEEKLY_HOURS_LIMIT,
  WEEKLY_HOURS_WARNING_THRESHOLD,
} from './calendar.types';

export interface OverlapCandidateActivity {
  id: string;
  title: string;
  clientId: string;
  clientName?: string | null;
  location: string;
  status: ActivityStatus;
  technicianId: string | null;
  technicianName?: string | null;
  temporaryTechnicianId: string | null;
  temporaryTechnicianName?: string | null;
  scheduledStart: Date | string;
  scheduledEnd: Date | string;
}

function toMs(input: Date | string): number {
  return input instanceof Date ? input.getTime() : Date.parse(input);
}

function normalizeSite(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function getAssigneeInfo(activity: OverlapCandidateActivity): {
  key: string;
  kind: AssigneeKind;
  id: string;
  name: string;
} | null {
  if (activity.technicianId) {
    return {
      key: `user:${activity.technicianId}`,
      kind: 'USER',
      id: activity.technicianId,
      name: activity.technicianName?.trim() || 'Técnico de planta',
    };
  }
  if (activity.temporaryTechnicianId) {
    return {
      key: `temp:${activity.temporaryTechnicianId}`,
      kind: 'TEMPORARY',
      id: activity.temporaryTechnicianId,
      name: activity.temporaryTechnicianName?.trim() || 'Técnico temporal',
    };
  }
  return null;
}

function roundTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

export function isSameSite(a: OverlapCandidateActivity, b: OverlapCandidateActivity): boolean {
  const locA = normalizeSite(a.location);
  const locB = normalizeSite(b.location);
  if (locA && locB && locA === locB) {
    return true;
  }
  if (a.clientId && b.clientId && a.clientId === b.clientId && locA && locB) {
    return locA.includes(locB) || locB.includes(locA);
  }
  return false;
}

export function detectActivityOverlaps(
  activities: OverlapCandidateActivity[],
): ActivityOverlapAlert[] {
  const byAssignee = new Map<
    string,
    {
      kind: AssigneeKind;
      id: string;
      name: string;
      items: OverlapCandidateActivity[];
    }
  >();

  for (const act of activities) {
    if (act.status === 'CANCELADA') continue;
    const info = getAssigneeInfo(act);
    if (!info) continue;
    const bucket = byAssignee.get(info.key) ?? {
      kind: info.kind,
      id: info.id,
      name: info.name,
      items: [],
    };
    bucket.items.push(act);
    byAssignee.set(info.key, bucket);
  }

  const alerts: ActivityOverlapAlert[] = [];

  for (const [assigneeKey, group] of byAssignee.entries()) {
    const sorted = [...group.items].sort(
      (a, b) => toMs(a.scheduledStart) - toMs(b.scheduledStart),
    );

    for (let i = 0; i < sorted.length; i += 1) {
      const a = sorted[i];
      const aStart = toMs(a.scheduledStart);
      const aEnd = toMs(a.scheduledEnd);
      if (Number.isNaN(aStart) || Number.isNaN(aEnd) || aEnd <= aStart) continue;

      for (let j = i + 1; j < sorted.length; j += 1) {
        const b = sorted[j];
        const bStart = toMs(b.scheduledStart);
        const bEnd = toMs(b.scheduledEnd);
        if (Number.isNaN(bStart) || Number.isNaN(bEnd) || bEnd <= bStart) continue;

        if (bStart >= aEnd) break;

        const overlapStartMs = Math.max(aStart, bStart);
        const overlapEndMs = Math.min(aEnd, bEnd);
        if (overlapEndMs <= overlapStartMs) continue;

        const overlapMinutes = Math.round((overlapEndMs - overlapStartMs) / 60000);
        const durAMinutes = Math.round((aEnd - aStart) / 60000);
        const durBMinutes = Math.round((bEnd - bStart) / 60000);
        const shortestActivityMinutes = Math.min(durAMinutes, durBMinutes);
        const sameSite = isSameSite(a, b);
        const isException =
          sameSite &&
          shortestActivityMinutes <= SHORT_EXCEPTION_MAX_MINUTES &&
          overlapMinutes <= SHORT_EXCEPTION_MAX_MINUTES;

        const severity: OverlapSeverity = isException
          ? 'SAME_SITE_SHORT_EXCEPTION'
          : 'CONFLICT';

        const reason = isException
          ? `Excepción permitida: mismo sitio y actividad corta (${shortestActivityMinutes} min, solape ${overlapMinutes} min).`
          : sameSite
            ? `Conflicto en mismo sitio: supera ${SHORT_EXCEPTION_MAX_MINUTES} min de excepción.`
            : `Conflicto de horario: actividades en sitios distintos (${overlapMinutes} min solapados).`;

        alerts.push({
          assigneeKey,
          assigneeKind: group.kind,
          assigneeId: group.id,
          assigneeName: group.name,
          activityAId: a.id,
          activityATitle: a.title,
          activityBId: b.id,
          activityBTitle: b.title,
          severity,
          sameSite,
          overlapMinutes,
          shortestActivityMinutes,
          overlapStart: new Date(overlapStartMs).toISOString(),
          overlapEnd: new Date(overlapEndMs).toISOString(),
          reason,
        });
      }
    }
  }

  return alerts.sort((a, b) => {
    if (a.severity !== b.severity) {
      return a.severity === 'CONFLICT' ? -1 : 1;
    }
    return Date.parse(a.overlapStart) - Date.parse(b.overlapStart);
  });
}

export function computeWeeklyHours(
  activities: OverlapCandidateActivity[],
): WeeklyHoursSummaryItem[] {
  const totals = new Map<
    string,
    {
      assigneeKind: AssigneeKind;
      assigneeId: string;
      assigneeName: string;
      totalMinutes: number;
      activityCount: number;
    }
  >();

  for (const act of activities) {
    if (act.status === 'CANCELADA') continue;
    const info = getAssigneeInfo(act);
    if (!info) continue;

    const startMs = toMs(act.scheduledStart);
    const endMs = toMs(act.scheduledEnd);
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) continue;

    const minutes = (endMs - startMs) / 60000;
    const existing = totals.get(info.key) ?? {
      assigneeKind: info.kind,
      assigneeId: info.id,
      assigneeName: info.name,
      totalMinutes: 0,
      activityCount: 0,
    };
    existing.totalMinutes += minutes;
    existing.activityCount += 1;
    totals.set(info.key, existing);
  }

  return Array.from(totals.entries())
    .map(([assigneeKey, entry]) => {
      const totalHours = roundTwo(entry.totalMinutes / 60);
      const overtimeHours = roundTwo(Math.max(0, totalHours - WEEKLY_HOURS_LIMIT));
      let status: WeeklyHoursStatus = 'NORMAL';
      if (totalHours > WEEKLY_HOURS_LIMIT) {
        status = 'OVER_LIMIT';
      } else if (totalHours >= WEEKLY_HOURS_WARNING_THRESHOLD) {
        status = 'WARNING';
      }
      return {
        assigneeKey,
        assigneeKind: entry.assigneeKind,
        assigneeId: entry.assigneeId,
        assigneeName: entry.assigneeName,
        totalMinutes: Math.round(entry.totalMinutes),
        totalHours,
        activityCount: entry.activityCount,
        status,
        overtimeHours,
        needsAdjustment: totalHours > WEEKLY_HOURS_LIMIT,
      };
    })
    .sort((a, b) => b.totalHours - a.totalHours);
}
