# Plan de Trabajo: SERTIAPP Demo (100% LocalStorage & Acceso Público)

Este proyecto (`z:\projects\sertiapp-demo` / `/srv/ai-workspace/projects/sertiapp-demo`) es una réplica funcional e independiente del frontend de **SERTIAPP**, diseñada para demostraciones por Internet sin depender del servidor backend, PostgreSQL ni Redis. Toda la sesión, navegación, roles (RBAC) y operaciones CRUD se ejecutan y persisten directamente en el navegador mediante `localStorage`.

---

## 🏗️ Etapa 1: Aislamiento y Estructura Base del Proyecto
Garantizar que el proyecto original (`z:\projects\sertiapp`) permanezca intacto creando un entorno autónomo para la demo.

- [x] **Fase 1.1**: Crear el directorio independiente `z:\projects\sertiapp-demo` y redactar este plan de trabajo (`PLAN_DE_TRABAJO.md`).
- [x] **Fase 1.2**: Copiar la estructura del frontend original (`public`, `src`, `index.html`, `package.json`, `tailwind.config.js`, `postcss.config.js`, `tsconfig.json`, `vite.config.ts`) hacia `z:\projects\sertiapp-demo`, excluyendo `node_modules` y artefactos de compilación.
- [x] **Fase 1.3**: Configurar `vite.config.ts` en el proyecto demo (puerto `5174`, `host: '0.0.0.0'`, `allowedHosts: true`, sin proxy a backend) para no colisionar con el proyecto real (`5173`).

---

## 💾 Etapa 2: Motor de Base de Datos y Semilla en LocalStorage
Construir una capa de persistencia local (`mock-db.ts`) que inicialice datos realistas y mantenga todos los cambios del usuario en `localStorage`.

- [x] **Fase 2.1**: Definir el esquema unificado de almacenamiento en `localStorage` bajo la clave `sertiapp.demo.db.v1` (usuarios, clientes, catálogo de servicios, solicitudes, actividades de calendario/pendientes y actas firmadas) más soporte para restablecer datos de fábrica (`resetDemoDb`).
- [x] **Fase 2.2**: Implementar la semilla automática (*seed*) con usuarios de prueba (`admin@sertic.lan`, `tecnico@sertic.lan`, `cliente@sertic.lan`), clientes, catálogo de servicios, solicitudes, actividades y actas firmadas.

---

## ⚙️ Etapa 3: Simulación de Endpoints y Reglas de Negocio (Interceptor Local)
Reemplazar las llamadas HTTP por un enrutador local en `http-client.ts` que procese cada operación en memoria y `localStorage`.

- [x] **Fase 3.1 — Autenticación y Sesión (`/auth/*`)**
- [x] **Fase 3.2 — Usuarios, Roles y Clientes (`/users/*`, `/clients/*`)**
- [x] **Fase 3.3 — Actividades y Ejecución en Campo (`/activities/*`)**
- [x] **Fase 3.4 — Calendario y Programación (`/calendar/activities/*`)**
- [x] **Fase 3.5 — Solicitudes de Servicio (`/requests/*`)**
- [x] **Fase 3.6 — Actas de Servicio y Firmas Digitales (`/service-reports/*`)**

---

## 🎨 Etapa 4: Mejoras UX para Modo Demo e Instalación
- [x] **Fase 4.1**: Botones de acceso rápido en 1 clic en `LoginView.tsx` + botón para reiniciar datos demo.
- [x] **Fase 4.2**: Validación de compilación TypeScript (`tsc --noEmit`) sin errores.

---

## 🚀 Etapa 5: Despliegue en Servidor Docker (`192.168.1.14`)
- [x] **Fase 5.1**: [Dockerfile](file:///z:/projects/sertiapp-demo/Dockerfile) multi-etapa con Nginx Alpine (< 25MB RAM).
- [x] **Fase 5.2**: [nginx.conf](file:///z:/projects/sertiapp-demo/nginx.conf) con soporte SPA (`try_files $uri $uri/ /index.html;`) y compresión gzip.
- [x] **Fase 5.3**: [docker-compose.yml](file:///z:/projects/sertiapp-demo/docker-compose.yml) con los servicios `sertiapp-demo` y `sertiapp-demo-ngrok`.
- [x] **Fase 5.4**: Enlace público activo:
  - 🔗 **https://dining-grazing-implicit.ngrok-free.dev**
