# ESTÁNDAR DE ESTRUCTURACIÓN DE INVESTIGACIONES (RAG INGESTION RULE)

## Identificador del Documento
RULE-0001

## Título
Estándar de Formateo, Estructura y Contratos de Ingesta para las Investigaciones de los 2400 Puntos de Control y Auditoría de Servicios Externos

## Versión
1.0.0

## Estado
Aprobado (Regla del Sistema)

## Propietario
Dirección de Arquitectura y Datos de la Plataforma

## Última Actualización
2026-07-13

## Relacionados
DOC-0010 (Research Master), DOC-0011 (RAG Ingestion), DOC-0012 (External Services Audit)

---

## 1. Objetivo y Propósito

Este documento establece la **regla estricta de estructura y formato** que debe cumplir cada archivo de investigación técnica redactado para alimentar el motor de conocimiento RAG de la plataforma. 

El cumplimiento de esta estructura garantiza que el **Ingestion Parser** del sistema pueda leer, segmentar y cargar de forma completamente automatizada cada punto de control en:
1. La tabla relacional `GovernanceRule` de SQLite.
2. La Base de Datos Vectorial (para búsquedas semánticas del Agente de Gobernanza).

---

## 2. Estructura Obligatoria del Archivo de Investigación

Cada punto de control investigado de los 2400 puntos (o cada auditoría de servicio externo) debe redactarse como un archivo Markdown individual o como una sección delimitada que contenga el siguiente formato exacto:

### 2.1 Bloque de Metadatos (YAML Frontmatter)
Cada regla debe comenzar con un bloque de metadatos YAML delimitado por tres guiones (`---`). Esto es crítico para la fase de pre-filtrado (*Metadata Routing*) del RAG:

```yaml
---
id: AUDIT-DB-ATOMIC-0001
domain_id: 3
subdomain: "Atomicidad de Procesos"
priority: "Indispensable"
target_language: ["TypeScript", "JavaScript"]
target_component: ["repository", "service"]
tags: ["prisma", "database", "transactions", "rollback"]
---
```

### 2.2 Secciones de Contenido Obligatorias

El archivo debe tener exactamente las siguientes secciones estructuradas con títulos H2 y H3:

```markdown
# [ID-REGLA] — [Nombre Descriptivo de la Regla]

## 1. Contexto y Detalle Técnico
Explicación profunda del riesgo técnico que mitiga esta regla. Debe detallar:
- Por qué ocurre el problema (causa raíz).
- Cuál es el impacto en seguridad, rendimiento o arquitectura de no verificarse.
- Referencias estándares (ej. OWASP A04:2021, principios SOLID, reglas de normalización).

## 2. Puntos Clave de Verificación (Checklist)
Lista de viñetas claras que detallan qué debe buscar el auditor o el parser:
- [ ] Verificación A: Presencia de un elemento específico en el código.
- [ ] Verificación B: Manejo de errores correcto.
- [ ] Verificación C: Cierre de conexiones o transacciones.

## 3. Patrón de Validación Automatizable (AST / Regex)
Definición de cómo la plataforma puede detectar el problema de forma automática:
- **Lógica de Detección:** Explicación del flujo de validación.
- **AST Pattern (si aplica):** Estructura del árbol sintáctico a buscar (ej. Nodos `CallExpression` donde el método sea `$transaction` de Prisma).
- **Regex Fallback (si aplica):** Expresión regular para análisis rápido de texto.

## 4. Plantilla de Mitigación y Corrección
- **Código Inseguro (Ejemplo):** Bloque de código con la vulnerabilidad o mala práctica.
- **Código Seguro (Ejemplo):** Bloque de código corregido que implementa la solución y que el agente puede usar de referencia de reemplazo (*drop-in replacement*).
```

---

## 3. Contrato de Ingesta del Sistema (JSON Schema)

El parser del sistema leerá el archivo Markdown estructurado según la sección anterior y generará un objeto JSON para inyectar en la base de datos. El formato esperado por el sistema es el siguiente:

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "IngestedGovernanceRule",
  "type": "object",
  "properties": {
    "id": { 
      "type": "string", 
      "pattern": "^AUDIT-[A-Z]+-[A-Z]+-[0-9]{4}$" 
    },
    "domainId": { 
      "type": "integer", 
      "minimum": 1, 
      "maximum": 12 
    },
    "subdomain": { "type": "string" },
    "name": { "type": "string" },
    "priority": { 
      "type": "string", 
      "enum": ["Indispensable", "Casual", "Ocasional"] 
    },
    "targetLanguage": { 
      "type": "array", 
      "items": { "type": "string" } 
    },
    "targetComponent": { 
      "type": "array", 
      "items": { "type": "string" } 
    },
    "context": { 
      "type": "string",
      "description": "Texto semántico limpio para generar embeddings vectoriales."
    },
    "ruleAstdPattern": { 
      "type": "string",
      "description": "Patrón abstracto de sintaxis o regex para el validador estático."
    },
    "mitigationTemplate": { 
      "type": "string",
      "description": "Código de plantilla de solución sugerido para inyectar en el agente."
    }
  },
  "required": [
    "id", 
    "domainId", 
    "subdomain", 
    "name", 
    "priority", 
    "targetLanguage", 
    "targetComponent", 
    "context", 
    "mitigationTemplate"
  ]
}
```

---

## 4. Ejemplos de Referencia de Investigación Estructurada

A continuación se presentan dos ejemplos de investigaciones estructuradas listas para ser ingeridas por el RAG.

### Ejemplo A: Regla de Desarrollo de Código (Dominio 3 - Persistencia)

```markdown
---
id: AUDIT-DB-ATOMIC-0001
domain_id: 3
subdomain: "Atomicidad de Procesos"
priority: "Indispensable"
target_language: ["TypeScript", "JavaScript"]
target_component: ["repository", "service"]
tags: ["prisma", "database", "transactions", "rollback"]
---

# AUDIT-DB-ATOMIC-0001 — Atomicidad en Procesos Delicados de Base de Datos

## 1. Contexto y Detalle Técnico
Cuando un proceso de negocio involucra múltiples operaciones de escritura relacionadas (ej. crear un usuario, registrar su cobro de suscripción y crear sus credenciales por defecto), estas deben ejecutarse bajo una transacción atómica única. De lo contrario, si una operación intermedia falla (ej. falla la pasarela de pagos tras crear el registro del usuario), la base de datos quedará en un estado inconsistente (usuarios sin suscripción activa pero registrados en el sistema).

## 2. Puntos Clave de Verificación
- [ ] Todas las operaciones de escritura secuenciales deben envolverse dentro de un bloque transaccional del ORM.
- [ ] Debe capturarse cualquier excepción interna para disparar de forma automática el Rollback de la transacción física.
- [ ] No debe confirmarse el estado exitoso ante el usuario hasta que todas las promesas de base de datos se hayan resuelto físicamente.

## 3. Patrón de Validación Automatizable (AST / Regex)
- **Lógica de Detección:** Detectar múltiples llamadas secuenciales de tipo `.create()`, `.update()` o `.delete()` sobre el cliente Prisma en la misma función que no estén dentro de un método `prisma.$transaction`.
- **Regex Fallback:** `prisma\.[a-zA-Z]+\.create` repetido en una función que no contenga `prisma\.\$transaction`.

## 4. Plantilla de Mitigación y Corrección
- **Código Inseguro (Prisma):**
```typescript
// MAL: Escrituras separadas sin bloque de transacción
const user = await prisma.user.create({ data: userData });
const subscription = await prisma.subscription.create({
  data: { userId: user.id, plan: 'Premium' }
});
```

- **Código Seguro (Prisma):**
```typescript
// BIEN: Envuelto en transacción atómica
const result = await prisma.$transaction(async (tx) => {
  const user = await tx.user.create({ data: userData });
  const subscription = await tx.subscription.create({
    data: { userId: user.id, plan: 'Premium' }
  });
  return { user, subscription };
});
```
```

---

### Ejemplo B: Regla de Auditoría de Servicios Externos (Dominio 5 - Autenticación/Seguridad)

```markdown
---
id: AUDIT-SEC-REDIS-0001
domain_id: 5
subdomain: "Gestión de Servicios Externos"
priority: "Indispensable"
target_language: ["Configuration"]
target_component: ["config"]
tags: ["redis", "security", "requirepass", "ports"]
---

# AUDIT-SEC-REDIS-0001 — Autenticación Activa en Redis (requirepass)

## 1. Contexto y Detalle Técnico
Redis está optimizado para rendimiento en red local y, por defecto, no exige contraseña. Si una instancia de Redis se despliega en un puerto expuesto externamente (`6379`) sin la directiva `requirepass` activa, un atacante remoto puede conectarse, robar los datos de caché de sesión de usuario o destruir la memoria usando comandos de administración como `FLUSHALL`.

## 2. Puntos Clave de Verificación
- [ ] La directiva `requirepass` debe estar descomentada y configurada con una contraseña fuerte en `redis.conf`.
- [ ] Si se levanta mediante contenedores, se debe inyectar la variable `REDIS_PASSWORD` o pasar el flag `--requirepass`.
- [ ] El puerto `6379` no debe mapearse directamente a la interfaz de red pública `0.0.0.0` sin protección.

## 3. Patrón de Validación Automatizable (AST / Regex)
- **Lógica de Detección:** Analizar archivos de configuración buscando la presencia de flags o parámetros sin contraseña.
- **Regex Fallback (redis.conf):** `^\s*requirepass\s+` (si no coincide, falta la directiva).
- **Regex Fallback (docker-compose):** `image:\s*redis` sin comandos adicionales que incluyan `--requirepass`.

## 4. Plantilla de Mitigación y Corrección
- **Configuración Insegura (docker-compose.yml):**
```yaml
services:
  cache:
    image: redis:7-alpine
    ports:
      - "6379:6379"
```

- **Configuración Segura (docker-compose.yml):**
```yaml
services:
  cache:
    image: redis:7-alpine
    command: redis-server --requirepass "${REDIS_PASSWORD}"
    ports:
      - "127.0.0.1:6379:6379" # Bind local seguro
```
```
