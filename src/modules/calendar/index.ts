import { createElement } from 'react';

export { CalendarView } from './components/CalendarView';
export { calendarApi } from './calendar.service';
export type {
  ActivityStatus,
  CalendarActivityItem,
  CalendarCatalogService,
  CalendarClientOption,
  CalendarFilters,
  CalendarSummary,
  CalendarTechnicianOption,
  ChecklistItem,
  CreateCalendarActivityPayload,
  RequestPriority,
  UpdateCalendarActivityPayload,
} from './calendar.types';

export function CalendarModulePlaceholder() {
  return createElement(
    'div',
    { className: 'rounded-xl border border-slate-200 bg-white p-4' },
    createElement(
      'div',
      { className: 'flex items-center justify-between' },
      createElement(
        'h3',
        { className: 'text-sm font-semibold text-slate-900' },
        'Calendario (`calendar`)',
      ),
      createElement(
        'span',
        { className: 'text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700' },
        'Operativo',
      ),
    ),
    createElement(
      'p',
      { className: 'text-xs text-slate-500 mt-1' },
      'Vista semanal/mensual de actividades programadas filtrable por técnico, cliente y estado.',
    ),
  );
}
