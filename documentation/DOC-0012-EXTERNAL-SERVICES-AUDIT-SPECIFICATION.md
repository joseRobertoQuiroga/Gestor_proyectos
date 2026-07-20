# ESPECIFICACIÓN DE AUDITORÍA DE SERVICIOS Y MEDIOS EXTERNOS

## Identificador del Documento
DOC-0012

## Título
Especificación de Gobernanza para Servicios, Bases de Datos y Librerías de Terceros

## Versión
1.0.0

## Estado
Activo (Documento Vivo)

## Propietario
Dirección de Seguridad y Gobernanza de Terceros

## Última Actualización
2026-07-13

## Relacionados
CONTEXT-0002, DOC-0009, DOC-0010, DOC-0011

---

## 1. Propósito y Filosofía de Auditoría de Terceros

El software moderno depende de bases de datos, APIs externas y componentes Open Source. Estos servicios introducen vulnerabilidades, puertos mal configurados y código deprecado.

Este documento establece la **lógica de pensamiento y actuación** que debe seguir el agente de gobernanza para auditar estas dependencias. Define la separación técnica entre un **Análisis Superficial** (optimizado para consumo mínimo de tokens) y un **Análisis Profundo** (ejecución de pruebas y validaciones exhaustivas).

---

## 2. Marco Lógico de Actuación del Agente (Reasoning Framework)

Al evaluar servicios externos, el agente no debe alucinar vulnerabilidades. Debe seguir un razonamiento estructurado basado en hechos concretos:

```mermaid
graph TD
    Identify[1. Identificar Dependencia / Servicio en Configuración] --> FetchVersion[2. Extraer Versión Exacta y Tipo de Servicio]
    FetchVersion --> Compare[3. Comparar con Base de Datos de CVEs / Gaps Conocidos]
    Compare --> ModeSelection{4. Determinar Modo de Análisis solicitado}
    ModeSelection -->|Superficial| MatchConfig[5A. Validar parámetros de configuración críticos en código]
    ModeSelection -->|Profundo| ActiveVerify[5B. Verificar archivos de entorno y probar vectores de conexión]
    MatchConfig --> Report[6. Reportar hallazgos con propuesta de mitigación estándar]
    ActiveVerify --> Report
```

---

## 3. Niveles de Análisis

Para balancear el consumo de tokens con el nivel de seguridad requerido, se definen dos modos de auditoría:

### 3.1 Análisis Superficial (Ahorro de Contexto y Tokens)
* **Objetivo:** Identificar vulnerabilidades evidentes, puertos inseguros y librerías obsoletas mediante análisis estático rápido.
* **Consumo de Contexto:** Bajo (menos de 2,000 tokens por archivo analizado).
* **Flujo Metodológico:**
  1. El sistema lee únicamente los archivos de dependencias (`package.json`, `requirements.txt`, `Cargo.toml`) y configuraciones principales (`docker-compose.yml`, `nginx.conf`, `tsconfig.json`).
  2. El agente busca puertos expuestos estándar de bases de datos que apunten a interfaces públicas (`0.0.0.0` o sin bind local).
  3. Compara las versiones declaradas contra la lista de parches recomendados de la comunidad y vulnerabilidades críticas conocidas (CVEs populares).
  4. **Restricción:** No se analizan árboles de dependencias secundarias ni se valida el estado activo de los servicios.

### 3.2 Análisis Profundo (Extenso y Detallado)
* **Objetivo:** Realizar una inspección minuciosa de la configuración de red física, dependencias indirectas y simular pequeñas validaciones de conexión.
* **Consumo de Contexto:** Alto (sin optimización estricta de tokens; procesa logs de arranque, variables de entorno y dependencias transitivas).
* **Flujo Metodológico:**
  1. **Análisis de Variables de Entorno:** Examina archivos `.env`, configuraciones secretas (validando que no se expongan en git) y configuraciones de cifrado de red (TLS/SSL).
  2. **Exploración de Dependencias Transitivas:** Analiza archivos de bloqueo (`package-lock.json`, `pnpm-lock.yaml`, `poetry.lock`) para rastrear librerías secundarias vulnerables.
  3. **Vectores de Prueba (Micro-test vectors):** Genera pequeños fragmentos de código de prueba para verificar si el servicio externo responde correctamente a credenciales vacías, si fuerza SSL, o si es vulnerable a inyección de consultas comunes.

---

## 4. Gaps y Vulnerabilidades Comunes por Servicio (Database & Libraries)

Para nutrir la base de conocimiento del RAG, se documentan las principales vulnerabilidades y malas prácticas recurrentes en las tecnologías más usadas por la comunidad:

### 4.1 Motores de Bases de Datos Relacionales

#### A. SQLite (Entorno Ligero / Local)
* **Vulnerabilidades y Gaps Comunes:**
  * **Permisos del Archivo `.db`:** Archivos guardados con permisos globales de lectura/escritura en el sistema operativo, permitiendo a otros procesos locales leer datos sensibles.
  * **Exposición en Control de Versiones:** Base de datos guardada directamente en carpetas sin añadir al `.gitignore`.
  * **Falta de Cifrado en Reposo:** Archivo SQLite guardado en texto claro en disco sin extensiones como SQLCipher.
* **Lógica de Mitigación:** Validar los permisos del archivo en el bootstrap del servidor y agregar el archivo de base de datos explícitamente al `.gitignore`.

#### B. PostgreSQL / MySQL / SQL Server
* **Vulnerabilidades y Gaps Comunes:**
  * **Credenciales por Defecto / Vacías:** Conexiones que utilizan usuarios como `root` o `sa` sin contraseña en la configuración de desarrollo.
  * **Exposición de Puertos por Defecto:** Configuración de escucha global en puertos estándar (`5432`, `3306`, `1433`) mapeados a `0.0.0.0` en lugar de `127.0.0.1` en entornos locales o de red interna.
  * **Conexiones sin Encriptar:** Configuración del cliente que deshabilita SSL/TLS (`ssl=false` o `rejectUnauthorized=false`).
* **Lógica de Mitigación:** Forzar cabeceras de conexión SSL en los archivos de entorno y restringir el bind a localhost en configuraciones Docker/Service.

### 4.2 Motores de Bases de Datos No Relacionales y Grafos

#### A. Redis (Caché y Mensajería)
* **Vulnerabilidades y Gaps Comunes:**
  * ** requirepass Desactivado:** Instancias de Redis iniciadas sin configurar contraseña de acceso.
  * **Exposición del puerto 6379:** Permite a atacantes ejecutar comandos destructivos (como `FLUSHALL`) u obtener volcados de memoria remotamente.
* **Lógica de Mitigación:** Verificar que la directiva `requirepass` esté activa en `redis.conf` y el puerto no esté mapeado a la red pública.

#### B. MongoDB
* **Vulnerabilidades y Gaps Comunes:**
  * **Acceso de Administración por Defecto:** Mongo configurado sin control de acceso activo (`security.authorization` en `disabled`).
  * **Exposición del puerto 27017:** Facilita ataques de secuestro de datos (*Ransomware* de bases de datos).
* **Lógica de Mitigación:** Forzar `security.authorization: enabled` en la configuración YAML de MongoDB.

### 4.3 Módulos y Librerías Open Source Comunes

#### A. Integraciones de Autenticación y Nube (ej. OpenCloud, Nextcloud)
* **Vulnerabilidades y Gaps Comunes:**
  * **Puertos de Administración Expuestos:** Consolas de administración web expuestas en puertos no estándar sin encriptar.
  * **Instancias Virtualizadas con Permisos Elevados:** Contenedores que corren en modo `--privileged` permitiendo escapes de contenedor al sistema host.
  * **Secretos de Cifrado Estáticos:** Claves JWT de desarrollo compartidas en los repositorios de código abierto.
* **Lógica de Mitigación:** Reemplazar secretos de cifrado estáticos por variables de entorno dinámicas cargadas en producción y deshabilitar privilegios elevados en archivos de orquestación de contenedores.
