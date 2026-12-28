import { useMemo } from 'react';
import { AlertTriangle, Building2, Clock, Plus } from 'lucide-react';
import type {
  ActivityOverlapAlert,
  CalendarActivityItem,
  OverlapSeverity,
} from '../calendar.types';

interface DayTaskBadgeInfo {
  total: number;
  overdue: number;
}

interface WeeklyScheduleGridProps {
  days: Date[];
  activities: CalendarActivityItem[];
  overlaps: ActivityOverlapAlert[];
  isOpsLeader: boolean;
  filteredBySingleTechnician: boolean;
  taskCountByDay?: Record<string, DayTaskBadgeInfo>;
  onOpenTasks?: () => void;
  onSelectActivity: (activity: CalendarActivityItem) => void;
  onClickSlot?: (day: Date, hour: number) => void;
}

const DEFAULT_START_HOUR = 6;
const DEFAULT_END_HOUR = 20;
const HOUR_ROW_HEIGHT = 48;

function toDayKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--:--';
  return d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: false });
}

interface PositionedBlock {
  activity: CalendarActivityItem;
  topPx: number;
  heightPx: number;
  column: number;
  totalColumns: number;
  severity: OverlapSeverity | null;
}

function layoutDayBlocks(
  dayActivities: CalendarActivityItem[],
  startHour: number,
  endHour: number,
  severityByActivityId: Map<string, OverlapSeverity>,
): PositionedBlock[] {
  const sorted = [...dayActivities].sort(
    (a, b) => Date.parse(a.scheduledStart) - Date.parse(b.scheduledStart),
  );

  // Asignación voraz de columnas para que eventos solapados sean visibles lado a lado
  const columnsEndMs: number[] = [];
  const rawBlocks: Array<{
    activity: CalendarActivityItem;
    startMin: number;
    endMin: number;
    column: number;
  }> = [];

  for (const act of sorted) {
    const startDate = new Date(act.scheduledStart);
    const endDate = new Date(act.scheduledEnd);
    const rawStartMin = startDate.getHours() * 60 + startDate.getMinutes();
    const rawEndMin = Math.max(
      rawStartMin + 25,
      endDate.getHours() * 60 + endDate.getMinutes(),
    );

    const clampedStart = Math.max(startHour * 60, rawStartMin);
    const clampedEnd = Math.min(endHour * 60, Math.max(clampedStart + 25, rawEndMin));

    let colIndex = columnsEndMs.findIndex((endMin) => endMin <= rawStartMin);
    if (colIndex === -1) {
      colIndex = columnsEndMs.length;
      columnsEndMs.push(rawEndMin);
    } else {
      columnsEndMs[colIndex] = rawEndMin;
    }

    rawBlocks.push({
      activity: act,
      startMin: clampedStart,
      endMin: clampedEnd,
      column: colIndex,
    });
  }

  const totalColumns = Math.max(1, columnsEndMs.length);
  return rawBlocks.map((b) => ({
    activity: b.activity,
    topPx: ((b.startMin - startHour * 60) / 60) * HOUR_ROW_HEIGHT,
    heightPx: Math.max(26, ((b.endMin - b.startMin) / 60) * HOUR_ROW_HEIGHT - 2),
    column: b.column,
    totalColumns,
    severity: severityByActivityId.get(b.activity.id) ?? null,
  }));
}

export function WeeklyScheduleGrid({
  days,
  activities,
  overlaps,
  isOpsLeader,
  filteredBySingleTechnician,
  taskCountByDay,
  onOpenTasks,
  onSelectActivity,
  onClickSlot,
}: WeeklyScheduleGridProps) {
  const { startHour, endHour, hours } = useMemo(() => {
    let minH = DEFAULT_START_HOUR;
    let maxH = DEFAULT_END_HOUR;

    for (const act of activities) {
      const s = new Date(act.scheduledStart);
      const e = new Date(act.scheduledEnd);
      if (!Number.isNaN(s.getTime())) {
        minH = Math.min(minH, Math.floor(s.getHours()));
      }
      if (!Number.isNaN(e.getTime())) {
        const endCeil = e.getMinutes() > 0 ? e.getHours() + 1 : e.getHours();
        maxH = Math.max(maxH, Math.min(24, endCeil));
      }
    }

    const list: number[] = [];
    for (let h = minH; h < maxH; h += 1) {
      list.push(h);
    }
    return { startHour: minH, endHour: maxH, hours: list };
  }, [activities]);

  const severityByActivityId = useMemo(() => {
    const map = new Map<string, OverlapSeverity>();
    if (!isOpsLeader) return map;
    for (const alert of overlaps) {
      for (const id of [alert.activityAId, alert.activityBId]) {
        const prev = map.get(id);
        if (prev !== 'CONFLICT') {
          map.set(id, alert.severity);
        }
      }
    }
    return map;
  }, [overlaps, isOpsLeader]);

  const activitiesByDay = useMemo(() => {
    const map = new Map<string, CalendarActivityItem[]>();
    for (const act of activities) {
      const key = toDayKey(new Date(act.scheduledStart));
      const list = map.get(key) ?? [];
      list.push(act);
      map.set(key, list);
    }
    return map;
  }, [activities]);

  const todayKey = toDayKey(new Date());
  const totalHeight = hours.length * HOUR_ROW_HEIGHT;

  return (
    <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
      <div className="overflow-x-auto">
        <div style={{ minWidth: '860px' }}>
          {/* Cabecera de días */}
          <div
            className="grid border-b border-[var(--line)]"
            style={{
              gridTemplateColumns: '64px repeat(7, minmax(112px, 1fr))',
              background: 'var(--bg)',
            }}
          >
            <div className="p-2 text-[11px] font-semibold flex items-center justify-center" style={{ color: 'var(--muted)' }}>
              Hora
            </div>
            {days.map((day) => {
              const key = toDayKey(day);
              const isToday = key === todayKey;
              const count = (activitiesByDay.get(key) ?? []).length;
              const taskBadge = taskCountByDay?.[key];
              return (
                <div
                  key={key}
                  className="p-2 border-l border-[var(--line)] text-center"
                  style={isToday ? { background: 'rgba(56, 189, 248, 0.12)' } : undefined}
                >
                  <div
                    className="text-[11px] uppercase tracking-wide font-semibold"
                    style={{ color: isToday ? 'var(--blue)' : 'var(--muted)' }}
                  >
                    {day.toLocaleDateString('es-CO', { weekday: 'short' })}
                  </div>
                  <div className="flex items-center justify-center gap-1.5 mt-0.5">
                    <span
                      className="text-sm font-bold"
                      style={{ color: isToday ? 'var(--blue)' : 'var(--text)' }}
                    >
                      {day.getDate()}
                    </span>
                    {count > 0 && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full font-semibold" style={{ background: 'var(--line)', color: 'var(--text)' }}>
                        {count}
                      </span>
                    )}
                  </div>
                  {taskBadge && taskBadge.total > 0 && (
                    <button
                      type="button"
                      onClick={() => onOpenTasks?.()}
                      title={
                        taskBadge.overdue > 0
                          ? `${taskBadge.total} tarea(s) (${taskBadge.overdue} retrasada(s))`
                          : `${taskBadge.total} tarea(s) pendiente(s)`
                      }
                      className="mt-1 inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full font-semibold hover:opacity-80"
                      style={
                        taskBadge.overdue > 0
                          ? { background: 'rgba(220, 38, 38, 0.14)', color: '#dc2626' }
                          : { background: 'rgba(56, 189, 248, 0.14)', color: 'var(--blue)' }
                      }
                    >
                      ✓ {taskBadge.total} {taskBadge.total === 1 ? 'tarea' : 'tareas'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Cuerpo horario */}
          <div
            className="grid relative"
            style={{
              gridTemplateColumns: '64px repeat(7, minmax(112px, 1fr))',
              height: `${totalHeight}px`,
            }}
          >
            {/* Columna de horas */}
            <div className="relative" style={{ background: 'var(--bg)' }}>
              {hours.map((hour, idx) => (
                <div
                  key={hour}
                  className="absolute left-0 right-0 pr-2 text-right text-[11px] font-medium border-t border-[var(--line)]"
                  style={{
                    top: `${idx * HOUR_ROW_HEIGHT}px`,
                    height: `${HOUR_ROW_HEIGHT}px`,
                    color: 'var(--muted)',
                  }}
                >
                  <span className="relative -top-0.5">{String(hour).padStart(2, '0')}:00</span>
                </div>
              ))}
            </div>

            {/* Columnas por día */}
            {days.map((day) => {
              const key = toDayKey(day);
              const isToday = key === todayKey;
              const dayActs = activitiesByDay.get(key) ?? [];
              const blocks = layoutDayBlocks(dayActs, startHour, endHour, severityByActivityId);

              return (
                <div
                  key={key}
                  className="relative border-l border-[var(--line)]"
                  style={{
                    background: isToday ? 'rgba(56, 189, 248, 0.04)' : undefined,
                  }}
                >
                  {/* Líneas / franjas libres */}
                  {hours.map((hour, idx) => {
                    const isClickable = Boolean(isOpsLeader && onClickSlot);
                    return (
                      <button
                        key={hour}
                        type="button"
                        disabled={!isClickable}
                        onClick={() => onClickSlot?.(day, hour)}
                        title={
                          isClickable
                            ? `Programar el ${day.toLocaleDateString('es-CO')} a las ${String(hour).padStart(2, '0')}:00`
                            : undefined
                        }
                        className={`group absolute left-0 right-0 border-t border-[var(--line)] text-left transition-colors ${
                          isClickable ? 'hover:bg-[rgba(56,189,248,0.10)] cursor-pointer' : 'cursor-default'
                        }`}
                        style={{
                          top: `${idx * HOUR_ROW_HEIGHT}px`,
                          height: `${HOUR_ROW_HEIGHT}px`,
                          background: filteredBySingleTechnician ? 'rgba(34, 197, 94, 0.03)' : 'transparent',
                        }}
                      >
                        {isClickable && (
                          <span className="hidden group-hover:inline-flex items-center gap-0.5 text-[10px] font-medium px-1" style={{ color: 'var(--blue)' }}>
                            <Plus className="w-3 h-3" /> {String(hour).padStart(2, '0')}:00
                          </span>
                        )}
                      </button>
                    );
                  })}

                  {/* Bloques de actividad */}
                  {blocks.map(({ activity: act, topPx, heightPx, column, totalColumns, severity }) => {
                    const widthPct = 100 / totalColumns;
                    const leftPct = column * widthPct;
                    const isUnassigned = !act.technicianId && !act.temporaryTechnicianId;
                    const isTemp = Boolean(act.temporaryTechnicianId);
                    const isOtherCompany =
                      Boolean(act.representedCompany) && act.representedCompany !== 'SERTIC';
                    const isDone = act.status === 'COMPLETADA';
                    const isCancelled = act.status === 'CANCELADA';

                    let borderColor = 'var(--blue)';
                    let bgColor = 'rgba(56, 189, 248, 0.14)';
                    if (isCancelled) {
                      borderColor = 'var(--muted)';
                      bgColor = 'rgba(148, 163, 184, 0.12)';
                    } else if (severity === 'CONFLICT') {
                      borderColor = '#dc2626';
                      bgColor = 'rgba(220, 38, 38, 0.14)';
                    } else if (severity === 'SAME_SITE_SHORT_EXCEPTION') {
                      borderColor = '#d97706';
                      bgColor = 'rgba(217, 119, 6, 0.14)';
                    } else if (isDone) {
                      borderColor = 'var(--green)';
                      bgColor = 'rgba(34, 197, 94, 0.14)';
                    } else if (isUnassigned) {
                      borderColor = '#a855f7';
                      bgColor = 'rgba(168, 85, 247, 0.14)';
                    } else if (act.priority === 'URGENTE' || act.priority === 'ALTA') {
                      borderColor = '#ea580c';
                      bgColor = 'rgba(234, 88, 12, 0.13)';
                    }

                    const assigneeLabel = act.technician
                      ? act.technician.fullName
                      : act.temporaryTechnician
                        ? `${act.temporaryTechnician.fullName} (Temp)`
                        : 'Sin asignar';

                    return (
                      <button
                        key={act.id}
                        type="button"
                        onClick={() => onSelectActivity(act)}
                        style={{
                          position: 'absolute',
                          top: `${topPx + 1}px`,
                          height: `${heightPx}px`,
                          left: `calc(${leftPct}% + 2px)`,
                          width: `calc(${widthPct}% - 4px)`,
                          borderLeft: `3px solid ${borderColor}`,
                          borderTop: severity ? `1px solid ${borderColor}` : '1px solid var(--line)',
                          borderRight: severity ? `1px solid ${borderColor}` : '1px solid var(--line)',
                          borderBottom: severity ? `1px solid ${borderColor}` : '1px solid var(--line)',
                          background: bgColor,
                          color: 'var(--text)',
                          opacity: isCancelled ? 0.6 : 1,
                        }}
                        className="rounded-md px-1.5 py-1 text-left overflow-hidden flex flex-col justify-start shadow-sm hover:brightness-95 transition"
                      >
                        <div className="flex items-center justify-between gap-1 text-[10px] font-bold leading-tight">
                          <span className="inline-flex items-center gap-0.5 truncate">
                            <Clock className="w-2.5 h-2.5 shrink-0" />
                            {formatTime(act.scheduledStart)}–{formatTime(act.scheduledEnd)}
                          </span>
                          {severity && (
                            <AlertTriangle
                              className="w-3 h-3 shrink-0"
                              style={{ color: severity === 'CONFLICT' ? '#dc2626' : '#d97706' }}
                            />
                          )}
                        </div>
                        <div className="text-[11px] font-semibold leading-tight truncate mt-0.5">
                          {act.title}
                        </div>
                        {heightPx >= 44 && (
                          <div className="text-[10px] truncate mt-0.5" style={{ color: 'var(--muted)' }}>
                            {act.location}
                          </div>
                        )}
                        {heightPx >= 60 && (
                          <div className="flex flex-wrap items-center gap-1 mt-auto pt-0.5">
                            {isOpsLeader && (
                              <span className="text-[9px] font-semibold px-1 rounded bg-black/10 truncate max-w-full">
                                {assigneeLabel}
                              </span>
                            )}
                            {isTemp && isOpsLeader && (
                              <span className="text-[9px] font-bold px-1 rounded" style={{ background: '#fef3c7', color: '#92400e' }}>
                                Temp
                              </span>
                            )}
                            {isOtherCompany && (
                              <span className="inline-flex items-center gap-0.5 text-[9px] font-bold px-1 rounded" style={{ background: '#dbeafe', color: '#1e40af' }}>
                                <Building2 className="w-2.5 h-2.5" />
                                {act.representedCompany}
                              </span>
                            )}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {filteredBySingleTechnician && (
        <div
          className="px-3 py-2 text-xs border-t border-[var(--line)] flex items-center justify-between gap-2"
          style={{ background: 'rgba(34, 197, 94, 0.06)', color: 'var(--muted)' }}
        >
          <span>
            Vista filtrada por técnico: los espacios en blanco representan franjas libres de la semana.
          </span>
          {isOpsLeader && <span>Haz clic en una hora libre para programar.</span>}
        </div>
      )}
    </div>
  );
}
