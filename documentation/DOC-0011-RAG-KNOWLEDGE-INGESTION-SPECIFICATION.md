# ESPECIFICACIÓN DE INGESTA Y ESTRUCTURA DE DATOS RAG

## Identificador del Documento
DOC-0011

## Título
Especificación para Ingesta, Indexación y Consumo de Conocimientos en Memoria RAG

## Versión
1.0.0

## Estado
Activo (Documento Vivo)

## Propietario
Dirección de Arquitectura y Datos de la Plataforma

## Última Actualización
2026-07-13

## Relacionados
CONTEXT-0002, DOC-0009, DOC-0010, DOC-0012

---

## 1. Propósito y Enfoque de Optimización

Para evitar el desperdicio de tokens de contexto (costo y latencia) y evitar sobrecargar el modelo con reglas irrelevantes, la base de datos de 2400 puntos de control (`DOC-0010`) no se inyecta completa en el prompt. 

Este documento detalla la **estrategia de estructuración, particionado y carga progresiva** de los datos para que el agente de gobernanza tenga acceso inmediato a los puntos de control exactos mediante una arquitectura RAG (Retrieval-Augmented Generation) ultra-eficiente.

---

## 2. Esquema Físico de Almacenamiento (SQLite / JSON)

Los 2400 puntos de control de gobernanza se estructuran en archivos JSON estáticos dentro de la carpeta `/knowledge-base` o se cargan en la base de datos relacional SQLite (`dev.db`) en la tabla `GovernanceRule`.

### Definición del Esquema de Datos (JSON Schema):
```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "GovernanceRule",
  "type": "object",
  "properties": {
    "id": { "type": "string", "pattern": "^AUDIT-[A-Z]+-[A-Z]+-[0-9]{4}$" },
    "domainId": { "type": "integer", "minimum": 1, "maximum": 12 },
    "subdomain": { "type": "string" },
    "name": { "type": "string" },
    "priority": { "type": "string", "enum": ["Indispensable", "Casual", "Ocasional"] },
    "targetLanguage": { "type": "array", "items": { "type": "string" } },
    "targetComponent": { "type": "array", "items": { "type": "string" } },
    "context": { "type": "string" },
    "ruleAstdPattern": { "type": "string" },
    "mitigationTemplate": { "type": "string" }
  },
  "required": ["id", "domainId", "subdomain", "name", "priority", "targetLanguage", "targetComponent", "context", "mitigationTemplate"]
}
```

---

## 3. Estrategia de Segmentación e Indexación Vectorial

Para habilitar la búsqueda semántica, cada regla de gobernanza y cada fragmento de código analizado se vectoriza y almacena en un índice de embeddings (usando modelos ligeros locales como `all-MiniLM-L6-v2` u OpenAI `text-embedding-3-small`).

### Estructura del Vector y Metadatos en Base de Datos Vectorial:

| Campo de Metadato | Tipo de Dato | Propósito en el Ruteo RAG |
| :--- | :--- | :--- |
| `id` | String | Identificador único de la regla o fragmento. |
| `text_content` | String | El texto plano que se procesará en embeddings (cuerpo de la regla o código). |
| `meta_language` | String | Lenguaje detectado (ej. `TypeScript`, `SQL`, `Python`, `Docker`). |
| `meta_component` | String | Capa de la aplicación (ej. `repository`, `controller`, `view`, `config`). |
| `meta_domain` | String | ID de Dominio Técnico para filtrado directo. |
| `meta_priority` | String | Permite forzar la recuperación de reglas de tipo `Indispensable`. |

---

## 4. Pipeline de Carga y Consumo Progresivo (Inference Pipeline)

Para minimizar el consumo de tokens y maximizar el rendimiento, el sistema de gobernanza ejecuta el siguiente flujo automatizado de tres fases en cada llamada del agente:

```mermaid
sequenceDiagram
    participant S as Scanner (LocalFolder)
    participant R as RAG Query Router
    participant DB as Vector / SQLite DB
    participant P as Prompt Builder
    participant A as AI Agent

    S->>R: 1. Envía Metadatos del Archivo (ej. path, lenguaje, imports)
    R->>DB: 2. Consulta reglas filtradas por Metadatos (Lenguaje + Componente)
    DB-->>R: Retorna subconjunto de Reglas (filtrado por metadatos)
    R->>DB: 3. Ejecuta Búsqueda Híbrida Semántica (BM25 + Vector)
    DB-->>R: Retorna las 5 reglas con mayor relevancia conceptual
    R->>P: Envía reglas seleccionadas y código fuente
    P->>A: 4. Ensambla y envía Prompt de Auditoría Optimizado (Max 8K Tokens)
```

### Detalle de las Fases del Pipeline:

1. **Fase 1: Pre-filtrado por Metadatos (Metadata Routing):**
   * Si el archivo a auditar es `user.repository.ts`, el enrutador RAG identifica automáticamente: `meta_language = "TypeScript"` y `meta_component = "repository"`.
   * El sistema descarta inmediatamente las reglas de frontend (Dominio 7), despliegue (Dominio 9) o bases de datos no relacionales que no apliquen, reduciendo la base de búsqueda de 2400 reglas a menos de 50.
2. **Fase 2: Búsqueda Híbrida (Relevance Scoring):**
   * El sistema calcula la similitud vectorial entre el código fuente del archivo y el campo `context` de las reglas pre-filtradas.
   * Se aplica un filtro adicional por palabras clave (*Keyword Search*) de los imports del archivo (ej. si el archivo importa `prisma`, se priorizan las reglas asociadas a Prisma del Dominio 3 y 11).
   * Solo se seleccionan las **5 reglas con mayor relevancia o puntuación**.
3. **Fase 3: Ensamblado del Prompt y Control de Tokens (Token Budgeting):**
   * Las 5 reglas seleccionadas y el archivo fuente se inyectan en la plantilla del prompt.
   * Si el archivo fuente es demasiado grande, se segmenta utilizando la división orientada a AST (*AST-Aware Chunking*), enviando un segmento a la vez al agente y agregando los resultados parciales al final.

---

## 5. Gestión del Historial de Auditoría

Para evitar sobrecargar la memoria de la conversación, los resultados de auditorías pasadas no se inyectan en el prompt actual. En su lugar:
* Cada fallo detectado se registra en la tabla `ActivityLog` y en la tabla `Recommendation` de SQLite.
* El agente solo recibe el estado de las recomendaciones abiertas del archivo específico que está editando, reduciendo el consumo de tokens en llamadas subsecuentes.
