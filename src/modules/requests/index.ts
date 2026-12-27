import { createElement } from 'react';

export { RequestsView } from './components/RequestsView';
export { requestsApi } from './requests.service';
export type {
  ClientOption,
  ConvertRequestPayload,
  CreateRequestPayload,
  RequestFilters,
  RequestPriority,
  RequestStatus,
  ReviewRequestPayload,
  ServiceCatalogItem,
  ServiceRequestItem,
  TechnicianOption,
} from './requests.types';

export function RequestsModulePlaceholder() {
  return createElement(
    'div',
    { className: 'rounded-xl border border-slate-200 bg-white p-4' },
    createElement(
      'div',
      { className: 'flex items-center justify-between' },
      createElement(
        'h3',
        { className: 'text-sm font-semibold text-slate-900' },
        'Solicitudes de Servicio (`requests`)',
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
      'Creación de solicitudes por clientes y conversión a actividades asignadas por administración.',
    ),
  );
}
