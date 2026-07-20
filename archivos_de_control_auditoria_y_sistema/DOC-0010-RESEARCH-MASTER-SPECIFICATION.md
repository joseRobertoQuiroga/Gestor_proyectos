# DOCUMENTO MAESTRO DE INVESTIGACIÓN Y GOBERNANZA TÉCNICA

## Identificador del Documento
DOC-0010

## Título
Especificación Maestra para Auditoría, Análisis Estructural y Seguridad en Sistemas de Software

## Versión
2.0.0

## Estado
Activo (Documento Vivo)

## Propietario
Dirección de Arquitectura y Seguridad de la Plataforma

## Última Actualización
2026-07-13

## Relacionados
CONTEXT-0001, CONTEXT-0002, DOC-0002, DOC-0009

---

## 1. Resumen Ejecutivo y Objetivos

Este documento constituye la guía maestra para realizar las investigaciones técnicas profundas necesarias para alimentar la base de conocimientos y el motor de gobernanza del agente de IA. Su propósito es definir un espectro de **2400 puntos de consideración técnico-arquitectónica** y proporcionar la guía metodológica para su investigación, asegurando que cualquier base de código cargada sea auditada con un estándar riguroso de nivel industrial.

Esta versión 2.0.0 añade la caracterización detallada de la lógica estructural, las garantías de atomicidad en procesos críticos de negocio y la especificación detallada de la arquitectura de la memoria RAG (Retrieval-Augmented Generation) para el agente autónomo de gobernanza.

---

## 2. Arquitectura de la Base de Datos de Gobernanza (Knowledge Base)

Para que el sistema de gobernanza asimile estas consideraciones, se estructurará una base de datos relacional y vectorial que organice las investigaciones bajo el siguiente esquema jerárquico:

```mermaid
graph TD
    Domain[Dominio de Gobernanza: 12 Categorías] --> Subdomain[Subdominio Técnico: 20 por Dominio]
    Subdomain --> Checkpoint[Punto de Control de Auditoría: 10 por Subdominio]
    Checkpoint --> Classification[Clasificación de Prioridad: Indispensable / Casual / Ocasional]
    Checkpoint --> Rule[Regla de Validación Automatizada]
    Rule --> Context[Guía de Mitigación e Instrucción al Agente]
```

### Clasificación de Prioridad de Puntos de Control:
1. **Indispensables (Esenciales):** Requisitos críticos que de no cumplirse comprometen la estabilidad inmediata, la seguridad del dato (fugas, corrupción) o la viabilidad del despliegue.
2. **Casuales (Comunes):** Desviaciones típicas del desarrollo diario que afectan la mantenibilidad a mediano plazo, el consumo innecesario de recursos o la legibilidad de la arquitectura.
3. **Ocasionales (Bordes/Casos Especiales):** Optimizaciones avanzadas para picos extremos de tráfico, redundancias geográficas u optimizaciones micro-algorítmicas específicas.

---

## 3. Matriz General de 2400 Puntos de Control

A continuación se define la matriz detallada de gobernanza técnica estructurada en **12 dominios**, cada uno dividido en **20 subdominios** que agrupan **10 puntos de control específicos (12 x 20 x 10 = 2400 puntos de auditoría)**.

---

### DOMINIO 1: COMPLEJIDAD ALGORÍTMICA Y ANÁLIRIS DE FLUJO DE CONTROL (Puntos 1 a 200)
*Evaluación de la eficiencia matemática y computacional de los algoritmos.*

* **Subdominios Destacados:**
  * **Complejidad Temporal (Big O):** Detección de bucles anidados $O(N^2)$ en rutas críticas. [Indispensable]
  * **Complejidad Espacial:** Análisis de asignación de buffers y fugas en colecciones dinámicas. [Casual]
  * **Límites de Backtracking (ReDoS):** Detección de expresiones regulares vulnerables a Catastrophic Backtracking. [Indispensable]
  * **Operaciones de Bloqueo (Blocking I/O):** Llamadas síncronas que detienen el event loop en entornos asíncronos. [Indispensable]

---

### DOMINIO 2: ARQUITECTURA DEL SISTEMA, CALIDAD DE CÓDIGO Y COHERENCIA DE LOGICA ESTRUCTURAL (Puntos 201 a 400)
*Auditoría de legibilidad, acoplamiento, cohesión estructural y cumplimiento de principios de diseño.*

#### Clasificación Temática de Puntos de Control:

##### A. Puntos Indispensables (Esenciales)
* **AUDIT-ARCH-SOLID-0001 (Single Responsibility - SRP):** Verificación de que cada clase, módulo o componente de frontend tenga un único motivo para cambiar y controle una sola frontera del sistema.
* **AUDIT-ARCH-SOLID-0002 (Dependency Inversion - DIP):** Comprobación de que las clases de alto nivel dependan de abstracciones (interfaces), nunca de implementaciones concretas de bajo nivel.
* **AUDIT-ARCH-COUPLING-0003 (Acoplamiento Aferente/Eferente):** Medición de dependencias circulares entre módulos que bloqueen la separación de servicios en el futuro.
* **AUDIT-ARCH-CLEAN-0004 (Dirección de Dependencias):** Validación de que las capas de persistencia y red dependan del Dominio, y que el núcleo del dominio no importe nada de la infraestructura física (Clean Architecture).

##### B. Puntos Casuales (Comunes)
* **AUDIT-ARCH-SOLID-0005 (Open/Closed - OCP):** Verificación de que el comportamiento del código pueda extenderse mediante herencia o polimorfismo sin modificar el código fuente original.
* **AUDIT-ARCH-GRASP-0006 (Alta Cohesión / Bajo Acoplamiento):** Evaluación de la proximidad funcional de los métodos de una clase.
* **AUDIT-ARCH-METRIC-0007 (Complejidad Ciclomática):** Medición matemática de los caminos independientes del código; funciones con una complejidad superior a 10 deben refactorizarse.

##### C. Puntos Ocasionales (Bordes)
* **AUDIT-ARCH-PATTERN-0008 (Polimorfismo contra Switch):** Sustitución de condicionales masivos por clases derivadas bajo el patrón *Strategy*.
* **AUDIT-ARCH-SOLID-0009 (Interface Segregation - ISP):** Validación de que los clientes no sean forzados a depender de métodos de interfaces que no utilizan.

---

### DOMINIO 3: GESTIÓN DE PERSISTENCIA, BASES DE DATOS Y ATOMICIDAD DE PROCESOS (Puntos 401 a 600)
*Asegura la integridad física de los datos y el comportamiento atómico de los procesos delicados.*

#### Puntos Críticos de Atomicidad y Transaccionalidad a nivel de Negocio:

##### A. Puntos Indispensables (Esenciales)
* **AUDIT-DB-ATOMIC-0001 (Atomicidad en Procesos Delicados):** Verificación de que los procesos compuestos de negocio (ej. creación de usuario + cobro inicial + envío de correo) se ejecuten bajo el principio de "todo o nada". Si el paso 3 falla, los pasos 1 y 2 deben revertirse físicamente (*Rollback* o *Compensating Transactions*).
* **AUDIT-DB-ATOMIC-0002 (Transacciones de Base de Datos Explícitas):** Asegurar que las escrituras múltiples relacionadas utilicen bloques transaccionales del ORM/Driver (ej. `$transaction` en Prisma) con manejo estricto de excepciones.
* **AUDIT-DB-ACID-0003 (Rollback ante Fallas Inesperadas):** Validación de que las excepciones de infraestructura o desconexión a mitad de un proceso no dejen registros huérfanos o estados parciales inmutables.
* **AUDIT-DB-ATOMIC-0004 (Verificación de Confirmación de Terceros):** Asegurar que las operaciones no se marquen como completadas exitosamente en base de datos hasta recibir confirmación explícita (HTTP 2xx) de APIs externas críticas de pago o identidad.

##### B. Puntos Casuales (Comunes)
* **AUDIT-DB-PERF-0005 (Consultas N+1):** Detección de bucles de iteración que ejecutan queries individuales en lugar de joins precargados.
* **AUDIT-DB-ACID-0006 (Aislamiento de Transacciones):** Control de lecturas sucias y fantasma en operaciones simultáneas de escritura.
* **AUDIT-DB-ATOMIC-0007 (Consistencia Eventual en Colas):** Asegurar la idempotencia de mensajes en sistemas que usen colas de procesamiento asíncrono para cerrar transacciones de negocio.

##### C. Puntos Ocasionales (Bordes)
* **AUDIT-DB-LOCK-0008 (Optimistic Locking):** Uso de campos de versión en registros de alta concurrencia para evitar colisiones de actualización de datos.

---

### DOMINIO 4: DISEÑO DE APIS, GATEWAY Y PROTOCOLOS DE COMUNICACIÓN (Puntos 601 a 800)
*Regulación del flujo de información externa e interna del sistema.*

* **Subdominios Destacados:**
  * **Validación de Esquemas (Contracts):** Verificación de contratos de entrada mediante esquemas estrictos (Zod). [Indispensable]
  * **Rate Limiting:** Prevención de ataques DoS mediante límites por token o IP en el Gateway. [Indispensable]
  * **Manejo de CORS:** Restricción de orígenes cruzados aprobados para evitar el robo de tokens. [Indispensable]
  * **Circuit Breaker:** Prevención de fallos en cascada en llamadas a microservicios externos. [Casual]

---

### DOMINIO 5: SEGURIDAD EN AUTENTICACIÓN, GESTIÓN DE SESIONES Y LOGOUT (Puntos 801 a 1000)
*Validación de identidad, ciclo de vida de sesiones y destrucción de accesos.*

* **Subdominios Destacados:**
  * **OAuth2 / OIDC:** Flujos de Authorization Code Flow con PKCE. [Indispensable]
  * **JWT Expiration & Signing:** Algoritmos fuertes (RS256) y validación de expiración (`exp`). [Indispensable]
  * **Destrucción de Sesión (Logout Seguro):** Revocación física del token en el backend e invalidación de cookies HttpOnly en el cliente. [Indispensable]
  * **Almacenamiento de Tokens:** Prevención del uso de LocalStorage para guardar información sensible. [Indispensable]

---

### DOMINIO 6: CACHING, RENDIMIENTO Y GESTIÓN DE INSTANCIAS (Puntos 1001 a 1200)
*Optimización de velocidad de respuesta e infraestructura stateless.*

* **Subdominios Destacados:**
  * **Estrategias de Caché:** Implementación del patrón Cache-Aside con políticas claras de invalidación. [Casual]
  * **Mitigación de Avalanchas:** Uso de bloqueos de exclusión mutua para rellenar caché vacío. [Ocasional]
  * **Instancias Stateless:** Garantía de que los servidores no almacenen estado local de sesión. [Indispensable]

---

### DOMINIO 7: SEGURIDAD DEL FRONTEND Y MODULACIÓN DE VISTAS (Puntos 1201 a 1400)
*Seguridad en el navegador del cliente y desacoplamiento de vistas.*

* **Subdominios Destacados:**
  * **Prevención de XSS:** Sanitización estricta mediante sanitizadores de DOM (DOMPurify). [Indispensable]
  * **Content Security Policy (CSP):** Cabeceras HTTP que restrinjan inyecciones inline. [Indispensable]
  * **Route Guards:** Protección de rutas internas en el enrutador de cliente. [Indispensable]

---

### DOMINIO 8: OBSERVABILIDAD, LOGS ESTRUCTURADOS Y AUDITORÍA (Puntos 1401 a 1600)
*Instrumentación de logs estructurados y telemetría.*

* **Subdominios Destacados:**
  * **Logs JSON estructurados:** Estandarización de logs para almacenamiento e indexación. [Casual]
  * **Correlación de Peticiones:** Trazabilidad con Request/Correlation IDs. [Casual]
  * **Sanitización de PII:** Exclusión automática de datos personales y credenciales de los logs. [Indispensable]

---

### DOMINIO 9: CICLO DE VIDA DEVOPS, DEPENDENCIAS Y SEGURIDAD CI/CD (Puntos 1601 a 1800)
*Seguridad en cadena de suministro de software y despliegues automáticos.*

* **Subdominios Destacados:**
  * **Dependency Scanning:** Auditoría de librerías obsoletas y CVEs conocidos en pipelines. [Indispensable]
  * **Secret Leakage Detection:** Detección de claves API y credenciales hardcodeadas en git. [Indispensable]
  * **Docker Security:** Uso de imágenes minimalist y ejecución de contenedores sin privilegios root. [Casual]

---

### DOMINIO 10: MODELADO DE DATOS Y ESCALABILIDAD DEL DOMINIO (Puntos 1801 a 2000)
*Diseño conceptual y evolución de las reglas de dominio físico.*

* **Subdominios Destacados:**
  * **Soft Delete Global:** Lógica homogénea de borrado lógico a través del ORM. [Casual]
  * **Versionado de Datos (Auditoría):** Tablas históricas de cambios de registros de negocio. [Casual]
  * **Esquemas Evolutivos:** Migraciones no destructivas compatibles hacia atrás. [Indispensable]

---

### DOMINIO 11: NORMALIZACIÓN DE BASE DE DATOS Y COHERENCIA DE DATOS (Puntos 2001 a 2200)
*Auditoría de salud e integridad referencial física en motores de almacenamiento.*

* **Subdominios Destacados:**
  * **Cumplimiento de Formas Normales (1NF/2NF/3NF):** Eliminación de dependencias redundantes en el esquema físico. [Indispensable]
  * **Coherencia Relacional:** Validación de restricciones de integridad referencial física en la base de datos de producción. [Indispensable]
  * **Índices Redundantes:** Detección de duplicación de índices que degraden el rendimiento de escritura. [Casual]
  * **Aislamiento de Lockups:** Prevención de interbloqueos (*deadlocks*) en operaciones Concurrentes. [Indispensable]

---

### DOMINIO 12: DIMENSIONAMIENTO DE INFRAESTRUCTURA Y REQUERIMIENTO DE HARDWARE (Puntos 2201 a 2400)
*Auditoría de rendimiento del runtime en relación con las limitaciones físicas de la máquina.*

* **Subdominios Destacados:**
  * **Concurrencia del Runtime (Thread Allocation):** Análisis de cómo el lenguaje de programación utiliza los hilos de hardware de CPU. [Indispensable]
  * **Memory Footprint Scaling:** Análisis de cómo escala la memoria heap en relación con la concurrencia de peticiones de red. [Casual]
  * **Requisitos Mínimos y Recomendados:** Definición y estimación automática del hardware necesario (vCPU, RAM, disco) para operar el software de forma segura en producción. [Indispensable]

---

## 4. Guías Metodológicas de Investigación

Para poblar y mantener actualizada la base de datos de 2400 puntos en base a un repositorio específico, se deben seguir las siguientes metodologías de extracción:

### Metodología A: Análisis de Árbol Sintáctico Abstracto (AST Parsing)
El agente de IA debe examinar el código transformándolo en un árbol sintáctico estructurado en lugar de buscar coincidencias basadas en expresiones regulares simples. 
* **Uso para:** Identificar complejidades algorítmicas, bucles redundantes, inyecciones de código y llamadas blocking en funciones asíncronas.
* **Flujo de Ejecución:**
  1. Generar la representación AST del archivo en memoria del compilador.
  2. Buscar nodos tipo `ForStatement`, `WhileStatement` o `CallExpression` anidados.
  3. Calcular la profundidad máxima de anidamiento sintáctico.

### Metodología B: Auditoría de Grafo de Dependencias de Base de Datos
Inspección activa de esquemas y queries contra la base de datos.
* **Uso para:** Consultas N+1, indexación inadecuada y transacciones sin rollback seguro.
* **Flujo de Ejecución:**
  1. Parsear el esquema de persistencia (ej. `schema.prisma`) y extraer la matriz de relaciones.
  2. Rastrear todas las llamadas del repositorio para cruzar datos de consultas con modelos con relaciones activas.
  3. Cruzar los identificadores de campos en relaciones con los índices existentes para identificar consultas lentas.

### Metodología C: Modelado de Amenazas OWASP en APIs
Inspección de endpoints expuestos en el código.
* **Uso para:** Gestión de sesiones inseguras, autenticación, rate limiting y CORS.
* **Flujo de Ejecución:**
  1. Mapear todas las rutas registradas en el servidor HTTP.
  2. Verificar la presencia de hooks o middlewares de autorización (`onRequest`, `preHandler` en Fastify) por ruta.
  3. Comprobar la presencia de cabeceras de seguridad y políticas de rate limit aplicadas al endpoint.

---

## 5. Integración y Prompting del Agente de Gobernanza

El motor de gobernanza de la plataforma debe instruir al agente de IA utilizando plantillas de contexto estructuradas para cada archivo analizado.

### Plantilla de Contexto para Análisis de Archivo:
```markdown
Usted está actuando en calidad de Auditor Técnico Senior del sistema de gobernanza de software. Su tarea es analizar el código cargado utilizando la Matriz Maestra de Gobernanza (DOC-0010).

INFORMACIÓN DEL CONTEXTO:
- Proyecto: [Nombre del Proyecto]
- Estado Actual del Proyecto: [Discovered/Profiled/Reviewed/Governed/Evolving]
- Tecnologías Identificadas: [Stack de Tecnologías]
- Puntos de Control Activos a Verificar: [Lista de IDs de Puntos de Control y Reglas de Validación]

DIRECTIVAS DE ANÁLISIS:
1. Examine el archivo asignado en busca de incumplimientos estrictos a los puntos de control provistos.
2. Si detecta un fallo de seguridad, rendimiento o arquitectura, debe reportar:
   - ID de Punto de Control Fallado: (ej. AUDIT-ALG-LOOP-0004)
   - Líneas de Código Afectadas: [Rango de Líneas]
   - Gravedad: [Baja / Media / Alta / Crítica]
   - Detalle Técnico: Explicación de la debilidad en base al contexto.
   - Código Corrector Sugerido: Bloque de código refactorizado listo para drop-in reemplazo.

PROHIBICIONES:
- No ignore ningún fallo detectado.
- No altere la lógica de negocio a menos que sea un requerimiento directo de seguridad o rendimiento.
```

---

## 6. Arquitectura de Memoria RAG para Gobernanza de Código

Para que el agente de gobernanza procese el análisis sin exceder el presupuesto de tokens (context window limits), se implementará una arquitectura de generación aumentada por recuperación (RAG) de alto rendimiento estructurada de la siguiente manera:

```mermaid
graph TD
    RawCode[Código Fuente Completo] --> AST[Generador de AST y Grafos]
    AST --> Chunking[Segmentador Orientado a Semántica de Código]
    Chunking --> Embedding[Modelo de Embeddings Local / Vectorization]
    Embedding --> DBVector[Base de Datos Vectorial de Gobernanza]
    Query[Consulta del Agente] --> HybridSearch[Búsqueda Híbrida: Vector + Keyword]
    DBVector --> HybridSearch
    HybridSearch --> ContextWindow[Inyección de Contexto Mínimo Relevante]
```

### 1. Estrategia de Segmentación de Código (AST-Aware Chunking):
En lugar de dividir el código por longitud fija de caracteres (que rompe la semántica de las funciones y genera fragmentos inútiles), el sistema utilizará un parser sintáctico para dividir los archivos en base a nodos de código completos:
* **Módulos y Clases:** Cada clase se segmenta como un bloque individual, incluyendo sus cabeceras, decoradores e imports inmediatos.
* **Funciones y Métodos:** Cada función se extrae con su firma completa y cuerpo sintáctico cerrado.
* **Bloques Transaccionales:** Los flujos y procesos de negocio críticos se agrupan en su totalidad (por ejemplo, siguiendo el árbol de llamadas de una ruta controladora).

### 2. Esquema de Metadatos y Etiquetado Vectorial:
Para que las consultas a la base de datos de gobernanza recuperen contexto relevante de manera precisa y ultra-rápida, cada segmento vectorial de código se almacenará asociado a los siguientes metadatos estandarizados:
* `file_path`: Ruta absoluta del archivo en el espacio de trabajo.
* `component_type`: Identificador semántico del archivo (`controller`, `repository`, `service`, `view`, `model`).
* `ast_node_type`: Tipo de nodo (`FunctionDeclaration`, `ClassDeclaration`, `InterfaceDeclaration`).
* `governance_domain`: El Dominio Técnico de `DOC-0010` al que se vincula (ej. `DOM-3-PERSISTENCE`).
* `dependencies`: Lista de dependencias importadas directamente dentro del segmento de código.

### 3. Gestión y Presupuesto de Tokens (Token Budget Optimization):
Para mantener un tiempo de respuesta óptimo y evitar que el agente alucine debido al ruido del contexto, se establece un presupuesto máximo de tokens por llamada de auditoría:
* **Presupuesto de Contexto Máximo:** 8,000 Tokens por ejecución de análisis de archivo.
* **Distribución de Carga del Prompt:**
  * **Sistema y Reglas de Gobernanza (DOC-0010):** 1,500 Tokens (Inyectando únicamente las 5-10 reglas más relevantes recuperadas mediante similitud vectorial).
  * **Grafo de Dependencias Inmediato:** 1,000 Tokens (Fronteras y firmas de métodos relacionados).
  * **Código Bajo Análisis (Target Code Chunks):** 4,500 Tokens.
  * **Margen de Generación de Respuesta (Auditoría e Instrucción de Cambio):** 1,000 Tokens.
* **Ruteo de Búsqueda Híbrido:** Las consultas del agente combinan búsqueda semántica vectorial (para detectar similitud conceptual de errores de lógica) con búsqueda exacta por palabras clave (*Keyword BM25*) de funciones específicas, minimizando las búsquedas innecesarias en el índice vectorial.
