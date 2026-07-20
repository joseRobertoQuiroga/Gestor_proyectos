# AI Project Governance Platform

Plataforma interactiva de gobernanza activa y auditoría técnica para proyectos de desarrollo asistidos por Inteligencia Artificial. Permite a desarrolladores freelance y equipos pequeños adoptar proyectos locales, analizarlos con escaneo inteligente de directorios, generar un Digital Twin estructurado, calcular un Health Baseline, y gestionar estándares de gobernanza con seguimiento de actividad en tiempo real.

## Características Principales

- **Adopción de Espacios de Trabajo:** Escaneo recursivo de directorios locales para detectar stack tecnológico, estructura de archivos y documentación.
- **Digital Twin:** Representación estructurada del proyecto con propósito, módulos, dependencias y análisis ejecutivo.
- **Health Baseline:** Cálculo automático de 6 dimensiones: Arquitectura, Documentación, Testing, Seguridad, CI/CD y Observabilidad.
- **Análisis Ejecutivo Contextual:** Extracción de la idea central del proyecto, estado de planificación, coherencia arquitectónica (SOLID/Hexagonal) y mapa de flujos de procesos atómicos.
- **Motor de Gobernanza:** Estándares de cumplimiento (DOC-0002, TS-0001, QA-0001, OBS-0001), flujo de aprobaciones y transiciones de estado.
- **Registro de Decisiones (ADRs):** Trazabilidad de decisiones arquitectónicas persistidas en base de datos.
- **Panel de Actividad en Tiempo Real:** Log de auditoría en vivo con auto-refresco cada 10 segundos.
- **Generador de Contexto para IA:** Empaqueta estándares, métricas, ADRs y archivos seleccionados en un prompt listo para usar con motores de IA.

## Arquitectura

El sistema implementa una **Arquitectura Hexagonal/Limpia** con separación estricta entre:

```
Gestor_proyectos/
├── modules/                    # Lógica de dominio (núcleo de negocio)
│   ├── workspace-adoption/     # Scanner y adopción de proyectos
│   ├── knowledge/              # Motor de Health Baseline
│   ├── governance/             # Motor de auditoría y estándares
│   └── change-management/      # ADRs y gestión de cambios
├── platform/                   # Infraestructura y adaptadores
│   ├── server.ts               # Servidor REST Fastify
│   └── observability/          # Logger estructurado Pino
├── prisma/                     # ORM y esquema de base de datos (SQLite)
├── frontend/                   # Dashboard web (Vite + React + TypeScript)
│   └── src/
│       ├── components/         # Componentes SOLID desacoplados
│       ├── types.ts            # Definiciones TypeScript centralizadas
│       └── api.ts              # Capa de abstracción de transporte HTTP
├── documentation/              # Documentación versionada del proyecto
└── archivos_de_control_auditoria_y_sistema/  # Especificaciones maestras de gobernanza
```

## Principios SOLID Aplicados

| Principio | Aplicación |
|---|---|
| **S** — Single Responsibility | Cada componente React tiene una única responsabilidad |
| **O** — Open/Closed | Componentes extensibles vía props sin modificar lógica interna |
| **L** — Liskov Substitution | `api.ts` reemplazable por mocks sin cambiar los consumidores |
| **I** — Interface Segregation | `types.ts` declara interfaces precisas por entidad |
| **D** — Dependency Inversion | Componentes dependen de la abstracción `api.ts`, nunca de `fetch()` directamente |

## Stack Tecnológico

| Capa | Tecnología | Justificación |
|---|---|---|
| Backend | Fastify v4 + TypeScript | API REST tipada, encapsulación modular |
| Base de Datos | SQLite + Prisma ORM | Sin servidor, embebida, intercambiable por PostgreSQL |
| Frontend | Vite + React + TypeScript | HMR rápido, SPA reactiva |
| Logging | Pino | Logs estructurados JSON de bajo overhead |
| Testing | Vitest | Nativo TypeScript, colocado junto al código |
| CI/CD | GitHub Actions | Ejecución automática de linting y tests |

## Cómo Ejecutar

```bash
# Instalar dependencias
npm install

# Inicializar base de datos
npx prisma db push

# Iniciar servidor backend (incluye frontend compilado)
npm start
```

Abrir el navegador en: `http://localhost:3000`

## Documentación

- [`DOC-0009-ROADMAP.md`](./documentation/DOC-0009-ROADMAP.md) — Hoja de ruta de implementación por fases
- [`CONTEXT-0002-PROJECT-CONTEXT-LOG.md`](./documentation/CONTEXT-0002-PROJECT-CONTEXT-LOG.md) — Log de contexto y continuidad del proyecto
- [`archivos_de_control_auditoria_y_sistema/`](./archivos_de_control_auditoria_y_sistema/) — Especificaciones maestras de auditoría y gobernanza

## Estado del Proyecto

**Fase Actual:** Fase 6 Completada — Prototipo Verificado y en Producción Local  
**Próximas Fases:** Integración GitHub, PostgreSQL adapter, Motor de IA con RAG
