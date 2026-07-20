# GUÍA MAESTRA: PROTOCOLO, ESTANDARIZACIÓN Y ESTRUCTURA DE INVESTIGACIÓN RAG

Este documento actúa como el **Índice y Protocolo Central** para la investigación, estandarización y estructuración de los **2400 puntos de control técnico** y la **auditoría de servicios externos**. Su objetivo es regular y estandarizar cómo se realizan las investigaciones para poblar la base de datos RAG y el motor de gobernanza de la plataforma.

Todos los archivos de especificación, reglas y plantillas han sido centralizados en esta carpeta: `C:\proyectos\Gestor_proyectos\archivos_de_control_auditoria_y_sistema\`.

---

## 1. Mapa de la Carpeta de Control y Auditoría

A continuación se describe la función y el rol de cada archivo almacenado en esta carpeta:

| Código de Documento | Nombre del Archivo | Descripción y Rol en el Sistema |
|:---|:---|:---|
| **Índice / Guía** | `README-ESTANDAR-Y-PROTOCOLO-INVESTIGACION.md` | Este documento. Organiza el protocolo, la estructura de base de datos y la guía de poblamiento. |
| **DOC-0010** | [DOC-0010-RESEARCH-MASTER-SPECIFICATION.md](file:///C:/proyectos/Gestor_proyectos/archivos_de_control_auditoria_y_sistema/DOC-0010-RESEARCH-MASTER-SPECIFICATION.md) | **Especificación Maestra:** Define la matriz de 12 dominios, 20 subdominios y 2400 puntos conceptuales de control técnico. |
| **DOC-0011** | [DOC-0011-RAG-KNOWLEDGE-INGESTION-SPECIFICATION.md](file:///C:/proyectos/Gestor_proyectos/archivos_de_control_auditoria_y_sistema/DOC-0011-RAG-KNOWLEDGE-INGESTION-SPECIFICATION.md) | **Especificación del RAG:** Lógica de indexación, división de tokens, pre-filtrado e inyección en los prompts de contexto. |
| **DOC-0012** | [DOC-0012-EXTERNAL-SERVICES-AUDIT-SPECIFICATION.md](file:///C:/proyectos/Gestor_proyectos/archivos_de_control_auditoria_y_sistema/DOC-0012-EXTERNAL-SERVICES-AUDIT-SPECIFICATION.md) | **Especificación de Auditoría Externa:** Define el alcance estático y activo de bases de datos, librerías y dependencias externas. |
| **DOC-0014** | [DOC-0014-MCP-AGENT-INTEGRATION-SPECIFICATION.md](file:///C:/proyectos/Gestor_proyectos/archivos_de_control_auditoria_y_sistema/DOC-0014-MCP-AGENT-INTEGRATION-SPECIFICATION.md) | **Integración MCP:** Detalles del protocolo JSON-RPC 2.0 y la comunicación mediante herramientas estándar con IAs. |
| **RULE-0001** | [RULE-0001-RESEARCH-STRUCTURING-STANDARD.md](file:///C:/proyectos/Gestor_proyectos/archivos_de_control_auditoria_y_sistema/RULE-0001-RESEARCH-STRUCTURING-STANDARD.md) | **Estándar de Estructuración:** Define el YAML frontmatter, las secciones obligatorias del Markdown y el JSON Schema de ingesta. |

---

## 2. Protocolo de Investigación para Poblar la Base de Datos RAG

Para poblar activamente el motor de conocimientos, cada punto de investigación de control debe seguir este flujo de trabajo estandarizado:

```mermaid
graph TD
    A[Seleccionar ID en DOC-0010] --> B[Investigar Causa Raíz y Mitigación]
    B --> C[Escribir Markdown con RULE-0001]
    C --> D[Validar Frontmatter y Secciones]
    D --> E[Ejecutar Sembrado en SQLite]
    E --> F[Regla Lista para Inyección Contextual]
```

### Paso 1: Selección del Punto de Control
1. Diríjase a la matriz en el [DOC-0010-RESEARCH-MASTER-SPECIFICATION.md](file:///C:/proyectos/Gestor_proyectos/archivos_de_control_auditoria_y_sistema/DOC-0010-RESEARCH-MASTER-SPECIFICATION.md).
2. Identifique el Dominio (1 al 12) y el Subdominio correspondiente al elemento que desea investigar (ej. Dominio 3 - Gestión de Persistencia, Subdominio: Atomicidad).
3. Seleccione o cree el código identificador único (ej. `AUDIT-DB-ATOMIC-0001`).

### Paso 2: Investigación Técnica
Desarrolle el contenido técnico respondiendo a:
- ¿Cuál es la causa raíz del riesgo?
- ¿Cómo se detecta mediante código de forma estática o mediante expresiones regulares?
- ¿Cómo es el código vulnerable vs. el código seguro (Drop-in replacement)?

### Paso 3: Redacción del Archivo bajo la Norma RULE-0001
Cree un archivo `.md` (o agregue la entrada correspondiente) utilizando la plantilla estándar del apartado 4.

---

## 3. Modelo de Datos y Esquema SQLite (`GovernanceRule`)

Cada regla ingestada se almacena en la tabla `GovernanceRule` definida en el esquema de base de datos de Prisma (`schema.prisma`):

```prisma
model GovernanceRule {
  id                 String   @id // Identificador único (ej: "AUDIT-DB-ATOMIC-0001")
  domainId           Int      // ID de Dominio (1 al 12)
  subdomain          String   // Nombre del Subdominio (ej: "Atomicidad de Procesos")
  name               String   // Título corto descriptivo
  priority           String   // Prioridad ("Indispensable" | "Casual" | "Ocasional")
  targetLanguage     String   // Lenguajes objetivo separados por coma (ej: "TypeScript,JavaScript")
  targetComponent    String   // Componentes destino (ej: "repository,service")
  context            String   // Contexto semántico detallado para el motor de búsqueda híbrida
  ruleAstdPattern    String?  // Expresión regular o identificador del validador automático
  mitigationTemplate String   // Código / Recomendación de corrección segura
  createdAt          DateTime @default(now())
}
```

---

## 4. Plantilla Estandarizada de Investigación (Markdown Copiable)

Todos los investigadores (sean humanos o agentes de IA) deben utilizar este formato exacto al redactar nuevos puntos de control:

```markdown
---
id: AUDIT-XXX-XXX-0000
domain_id: 1
subdomain: "Nombre del Subdominio"
priority: "Indispensable"
target_language: ["TypeScript", "JavaScript"]
target_component: ["repository", "service"]
tags: ["etiqueta1", "etiqueta2"]
---

# AUDIT-XXX-XXX-0000 — Título de la Regla de Control

## 1. Contexto y Detalle Técnico
[Descripción técnica detallada del problema, por qué ocurre y sus consecuencias en seguridad, rendimiento o arquitectura]

## 2. Puntos Clave de Verificación (Checklist)
- [ ] Verificación 1: [Detalle de qué buscar en el código]
- [ ] Verificación 2: [Detalle de qué buscar en la estructura]
- [ ] Verificación 3: [Criterio de éxito]

## 3. Patrón de Validación Automatizable (AST / Regex)
- **Lógica de Detección:** [Explicación de cómo el parser automatiza esta comprobación]
- **Regex Fallback:** [Expresión regular para análisis rápido de texto]

## 4. Plantilla de Mitigación y Corrección
- **Código Inseguro / Mala Práctica:**
```typescript
// Ejemplo de implementación incorrecta
```

- **Código Seguro / Mitigado:**
```typescript
// Ejemplo corregido (drop-in replacement)
```
```

---

## 5. Ingesta y Población en la Base de Datos de la Plataforma

Para registrar las nuevas reglas en la base de datos local y tenerlas disponibles tanto en la API REST como en el Servidor MCP:

1. Modifique el archivo de semillas centralizado: [platform/seed-data.ts](file:///C:/proyectos/Gestor_proyectos/platform/seed-data.ts).
2. Añada el objeto estructurado dentro del array `rules` en la función `seedRules()`.
3. Reinicie la aplicación o ejecute el sembrado de datos. Dado que la aplicación corre automáticamente `seedRules()` en su rutina de arranque (`server.ts` y `mcp-server.ts`), las nuevas reglas estarán disponibles de inmediato para:
   - Evaluarse en las auditorías automáticas de la plataforma.
   - Enrutarse de forma híbrida en base a los archivos de contexto en las consultas del Agente.
   - Listarse en el panel frontend de **Security & RAG** y a través de la herramienta MCP `governance_list_rules`.
