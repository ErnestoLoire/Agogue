## **3\. MODELO DE NEGOCIO, VIABILIDAD Y ANÁLISIS ESTRATÉGICO**

### **3.1 Modelo de Negocio (SaaS B2B Multi-Tenant)**

AGOGUÉ opera bajo un modelo de **Software como Servicio (SaaS) B2B Multi-Tenant**, donde todos los gimnasios clientes comparten una misma infraestructura en la nube con aislamiento lógico estricto por identificador de gimnasio (gym\_id).

El ecosistema financiero del proyecto distingue dos flujos monetarios independientes:

* **Flujo B2B (Ingresos de AGOGUÉ — Suscripción de Gimnasios):** Los propietarios de gimnasios independientes abonan un abono mensual recurrente por el uso de la plataforma Web y el acceso de sus socios a la App Mobile.  
  * **Estrategia Freemium / Prueba Gratis (FREE\_TRIAL):** Todo gimnasio nuevo accede a un período de prueba gratuito (por defecto 30 días, extensible o bonificable a discreción desde el panel de SUPER\_ADMIN para clientes iniciales o acuerdos comerciales). Durante esta etapa, el propietario visualiza en su panel los días restantes de vigencia antes de pasar a un plan pago escalonado según su volumen de socios activos (BASICO, PRO y FULL).  
* **Flujo B2C (Ingresos del Gimnasio — Cobro de Membresías a Socios):** Los socios abonan su cuota mensual en efectivo en recepción o digitalmente desde la App Mobile mediante **Mercado Pago**. El dinero transferido por Mercado Pago ingresa directamente en la cuenta vinculada del propietario del gimnasio; AGOGUÉ no actúa como intermediario financiero ni retiene comisiones por transacción, simplificando la operatoria legal e impositiva.

### **3.2Justificación de Decisiones Arquitectónicas y Tecnológicas**

Al definir el stack tecnológico de **AGOGUÉ**, se evaluaron distintas alternativas del mercado priorizando la escalabilidad multi-tenant, los costos operativos iniciales, la velocidad de desarrollo y la adecuación al contexto comercial de Argentina.

#### **1\. Elección de Supabase (PostgreSQL) frente a Firebase y AWS Amplify**

* **Modelo de Datos Relacional vs. NoSQL (Firebase):** El dominio de negocio de AGOGUÉ es altamente relacional (Gimnasios $\rightarrow$ Entrenadores/Socios $\rightarrow$ Membresías/Pagos $\rightarrow$ Rutinas $\rightarrow$ Ejercicios). Mientras que Firebase Firestore utiliza una base de datos documental NoSQL que obliga a duplicar datos y dificulta consultas complejas o reportes de cobranzas, **Supabase** provee una base de datos **PostgreSQL** completa con integridad referencial estricta y soporte nativo para **Prisma ORM**.  
* **Aislamiento Multi-Tenant (Row Level Security):** Supabase incorpora políticas de seguridad a nivel de fila (RLS) directamente en el motor de base de datos, garantizando que los registros de un gimnasio (gym\_id) nunca se crucen con los de otro, complementando la validación del backend en Node.js.  
* **Curva de Aprendizaje y Previsibilidad de Costos (AWS Amplify):** AWS Amplify presenta una curva de configuración elevada (IAM, Cognito, AppSync, DynamoDB) y un esquema de facturación variable por consumo que puede generar costos imprevistos. Supabase ofrece autenticación JWT lista para usar, almacenamiento y base de datos relacional bajo un modelo de costos predecible y sin vendor lock-in (código abierto basado en PostgreSQL estándar).

#### **2\. Elección de Mercado Pago frente a Stripe**

* **Disponibilidad Regional y Adopción Local:** Stripe no opera de manera directa para cuentas comerciales radicadas en Argentina, lo que obligaría a constituir entidades legales en el exterior o utilizar intermediarios costosos. **Mercado Pago** es el estándar de pagos digitales en Argentina, con adopción masiva por parte de los socios de gimnasios de barrio.  
* **Medios de Pago Locales:** A través de **Checkout Pro**, los socios pueden abonar su cuota no solo con tarjetas de crédito o débito, sino también con dinero en cuenta de Mercado Pago, transferencias instantáneas o redes de cobranza en efectivo, reduciendo la fricción de pago.  
* **Cobro Directo sin Intermediación (Modelo B2C):** La arquitectura de AGOGUÉ permite que cada gimnasio configure su propio mp\_access\_token, logrando que el pago de la cuota ingrese de forma directa en la cuenta del dueño del establecimiento, evitando retenciones impositivas dobles o intermediación financiera por parte de la plataforma.

### **3.3 Análisis de Factibilidad y Viabilidad**

Con el objetivo de garantizar que el proyecto sea realizable en los plazos académicos y sostenible en un entorno real, se evaluaron tres dimensiones:

#### **1\. Factibilidad Técnica**

El proyecto es plenamente viable desde el punto de vista tecnológico:

* **Stack moderno y maduro:** Se utilizan tecnologías ampliamente adoptadas en la industria con documentación abierta y soporte activo (React, Vite, Tailwind CSS, React Native con Expo, Node.js, Express, Prisma ORM y PostgreSQL en Supabase).  
* **Integraciones probadas:** Las funciones críticas de terceros se delegan en servicios estándar mediante APIs REST oficiales (**Supabase Auth** para seguridad y tokens JWT, **Mercado Pago API** para pasarela de cobros y **Brevo API** para correos transaccionales).  
* **Cero inversión en hardware propietario:** El **Modo Salón** funciona en cualquier computadora, notebook o tablet estándar con navegador web que el gimnasio ya posea en su recepción o sala de musculación.

#### 

#### **2\. Factibilidad Operativa**

El sistema se adapta a la dinámica real de los gimnasios independientes sin exigir conocimientos técnicos avanzados:

* **Curva de aprendizaje mínima:** La interfaz Web prioriza flujos directos (crear rutinas estándar clonables y registrar pagos en pocos clics), eliminando planillas en papel sin burocratizar el trabajo del entrenador.  
* **Inclusión en el salón de entrenamiento:** Para los socios que entrenan sin teléfono móvil o sin batería, el **Modo Salón por DNI** permite consultar su rutina vigente en una terminal compartida en segundos, asegurando la adopción por parte del 100 % de los alumnos.

#### **3\. Viabilidad Económica y Financiera**

Gracias a la arquitectura **Multi-Tenant**, el costo marginal de sumar un nuevo gimnasio es cercano a cero:

* **Costos iniciales de desarrollo y prueba:** Nulos, utilizando los niveles gratuitos (Free Tiers) de Supabase, Vercel, Render, Brevo y Mercado Pago Sandbox.  
* **Costos operativos en producción:** Mantener la infraestructura en la nube con planes base pagos para múltiples gimnasios simultáneos ronda entre **USD 35 y USD 50 mensuales**.  
* **Punto de equilibrio:** Con apenas **2 o 3 gimnasios suscribiéndose** a un plan mensual básico, AGOGUÉ cubre el 100 % de sus costos de servidores y servicios; a partir del cuarto cliente, el margen operativo supera el 80 %, demostrando alta escalabilidad y rentabilidad.

### 

### 

### 

### 

### 

### 

### 

### 

### 

### 

### 

### 

### 

### **3.4 Análisis FODA**

| Fortalezas (Internas) | Oportunidades (Externas) |
| :---- | :---- |
| • **Enfoque específico en musculación:** Interfaz ágil y sin módulos innecesarios (molinetes o reservas de clases grupales) que encarecen y complican otros sistemas. • **Modo Salón por DNI:** Resuelve el uso del sistema incluso cuando el socio no lleva celular al gimnasio. • **Rutinas Estándar clonables:** Ahorra horas de trabajo repetitivo a los entrenadores. • **Arquitectura Multi-Tenant escalable:** Bajos costos de servidor y gestión centralizada mediante panel SUPER\_ADMIN. | • **Alta informalidad en gimnasios de barrio:** Gran cantidad de establecimientos independientes aún operan con fichas de papel y cuadernos de cobro. • **Masificación de pagos digitales:** Alta adopción de Mercado Pago por parte de los socios en Argentina. • **Validación temprana con clientes reales:** Posibilidad de incorporar gimnasios cercanos mediante bonificaciones iniciales (FREE\_TRIAL). |
| **Debilidades (Internas)** | **Amenazas (Externas)** |
| • **Equipo unipersonal:** El desarrollo, pruebas y despliegue recaen en un único desarrollador. • **Dependencia de conectividad:** Tanto la App Mobile como el Modo Salón requieren conexión a internet estable para sincronizar rutinas y pagos. • **Alcance inicial acotado:** La primera versión no emite facturación electrónica fiscal (AFIP/ARCA) ni funciona en modo offline. | • **Resistencia al cambio:** Entrenadores o dueños acostumbrados al papel que duden en digitalizar su rutina diaria. • **Competidores consolidados:** Plataformas integrales de mayor trayectoria que puedan lanzar versiones simplificadas. • **Cambios en APIs de terceros:** Actualizaciones en las políticas o tarifas de Mercado Pago, Supabase o Brevo. |

### 

### **3.5 Mapa de Empatía**

Para alinear el diseño de interfaces con las necesidades reales del negocio, se modeló el perfil del **Entrenador / Propietario de Gimnasio Independiente** (usuario que opera diariamente la plataforma Web):

* **¿Qué piensa y siente?**  
  * Siente frustración porque pierde demasiado tiempo reescribiendo rutinas en papel y explicando los mismos ejercicios básicos todos los días.  
  * Le preocupa perder socios por falta de atención personalizada o porque se olvidan de renovar la cuota a término.  
  * Quiere modernizar su gimnasio, pero teme contratar sistemas complejos o costosos que ni él ni sus empleados sepan usar.  
* **¿Qué ve?**  
  Carpetas con fichas rotas, manchadas o extraviadas en el salón.  
  Socios detenidos mirando el celular o esperando desorientados a que el profesor se desocupe.  
  Cuadernos o planillas de Excel desordenadas donde cuesta detectar rápido quién tiene la cuota vencida.  
* **¿Qué dice y hace?**  
  * Dice frases como "Fijate en la carpeta de la letra M" o "Hoy te toca pecho y tríceps, después te anoto bien las series".  
  * Pasa gran parte de su turno cobrando cuotas en el mostrador y recordando vencimientos de palabra.  
* **¿Qué oye?**  
  * Socios preguntando constantemente "¿Cómo se hace este ejercicio?" o "¿Cuántas series me tocaban hoy?".  
  * Colegas de otros gimnasios comentando que los alumnos valoran tener su rutina y sus pagos organizados en el teléfono.  
* **Esfuerzos / Frustraciones (Pains):**  
  * Sobrecarga operativa, pérdida de control sobre pagos pendientes y dificultad para escalar la atención cuando el salón se llena en horas pico.  
* **Resultados / Beneficios esperados (Gains):**  
  * Armar y asignar una rutina en menos de 2 minutos usando plantillas estándar, saber al instante qué socios están al día y ofrecer una imagen profesional y moderna sin gastar en hardware caro.

### 

### 

### 

### 

### **3.6 Técnica SCAMPER Aplicada al Producto**

Mediante la metodología **SCAMPER**, defini las decisiones de diseño que diferencian a AGOGUÉ de las soluciones tradicionales del mercado:

* **S — Sustituir:** Se sustituyen las fichas de entrenamiento en papel y los cuadernos de cobranza manual por rutinas digitales en la nube y pagos automatizados vía Mercado Pago o registro digital en efectivo. Asimismo, se reemplazan los costosos lectores biométricos o molinetes por un acceso ágil mediante DNI en el Modo Salón.

* **C — Combinar:** Se combinan en un único ecosistema dos herramientas habitualmente separadas: un **panel administrativo Web** (gestión de cuotas, entrenadores y plantillas de entrenamiento) con una **App Mobile** enfocada en la ejecución técnica guiada para el socio.

* **A — Adaptar:** Se adapta el concepto de autoservicio al salón de musculación mediante el **Modo Salón**, permitiendo que múltiples socios consulten su rutina desde una misma tablet compartida sin comprometer la seguridad administrativa.

* **M — Modificar / Magnificar:** Se simplifica al máximo la experiencia del entrenador mediante **Rutinas Estándar clonables**, permitiendo partir de una base prearmada y ajustar solo las cargas o series de cada alumno en lugar de redactar cada plan desde cero.

* **P — Poner en otros usos:** La pantalla del **Modo Salón**, además de servir para consultar rutinas por DNI, funciona como un tablero visual de asistencia en tiempo real durante las últimas 3 horas, facilitando al entrenador saber quiénes están entrenando activamente en ese turno.

* **E — Eliminar:** Se eliminan módulos complejos que no aportan valor al gimnasio de pesas tradicional —como reservas de turnos por clase, gestión de canchas, molinetes físicos o mapas GPS complejos—, logrando un producto liviano, rápido y económico.

* **R — Reordenar / Invertir:** Se invierte la dinámica tradicional de cobro y consulta: en lugar de que el gimnasio persiga al socio para cobrarle o le entregue una ficha física, el socio gestiona su vínculo, consulta su estado de cuota y abona desde su propio celular, dejando al entrenador libre para enfocarse en la calidad técnica del entrenamiento.

### 

### 

### 

### **3.7 Buyer Persona (Cliente Ideal B2B)**

Como AGOGUÉ es un producto **SaaS B2B**, quien toma la decisión de compra y paga la suscripción mensual es el **dueño de un gimnasio independiente**.

* **Nombre ficticio:** Martín Rodríguez (36 años).  
* **Rol:** Dueño y entrenador principal de Iron Gym, un gimnasio de barrio / musculación con 90 socios activos y 2 profesores a cargo.  
* **Perfil y comportamiento digital:** Usa WhatsApp, Instagram y Mercado Pago todos los días desde su celular, y tiene una notebook o PC básica en la recepción del gimnasio. No es experto en informática; busca herramientas intuitivas que no requieran horas de capacitación.  
* **Objetivos:**  
  * Ordenar el cobro de cuotas mensuales y saber rápidamente quién tiene el abono vencido sin tener que perseguir alumnos uno por uno.  
  * Dejar de perder tiempo reescribiendo rutinas en fichas de cartón o papel que se rompen y se pierden.  
  * Diferenciarse de otros gimnasios de la zona brindando una experiencia más moderna a sus socios sin gastar fortunas.  
* **Frustraciones / Puntos de dolor (Pain Points):**  
  * Probó o averiguó sistemas de gestión tradicionales, pero le resultan **caros** (cobrados en dólares o con tarifas altas por cantidad de socios) y **llenos de funciones que no usa** (reservas de clases grupales, control de molinetes, facturación compleja).  
  * En horas pico (de 18:00 a 21:00 hs), los alumnos nuevos lo interrumpen cada cinco minutos porque no entienden qué ejercicio sigue en su ficha de papel o cómo se ejecuta.  
  * Muchos de sus socios entrenan sin llevar el celular al salón o se quedan sin batería, por lo que una app móvil por sí sola no cubre al 100 % de su público.  
* **Cómo lo convence AGOGUÉ:**  
  * Le ofrece **1 mes completo de prueba gratis (**FREE\_TRIAL) sin riesgo para cargar sus rutinas y probar el sistema con sus alumnos reales.  
  * Incluye **Rutinas Estándar clonables** (arma la rutina base una vez y la asigna en segundos) y el **Modo Salón por DNI** en la PC de recepción para los socios que entrenan sin celular.

### 

### 

### 

### 

### 

### **3.8 Aseguramiento de la Calidad (ISO/IEC 25000\)**

Para garantizar que **AGOGUÉ** cumpla con estándares profesionales de ingeniería de software, se adopta como marco de referencia la norma internacional **ISO/IEC 25000 (SQuaRE)** evolución directa de la norma **ISO 9126**, evaluando tanto la calidad del producto final como el proceso de desarrollo.

#### **1\. Evaluación de Calidad del Producto (ISO/IEC 25000 — SQuaRE)**

| Característica ISO 25000 | Subcaracterísticas Evaluadas | Aplicación Concreta en AGOGUÉ | Métrica y Valor Esperado |
| :---- | :---- | :---- | :---- |
| **Adecuación Funcional** | Completitud, corrección y pertinencia funcional. | Cobertura total del ciclo operativo del gimnasio: rutinas clonables, app móvil para socios, Modo Salón por DNI y panel SaaS para SUPER\_ADMIN. | **100 %** de los requerimientos funcionales (RF-W01 a RF-M07) verificados mediante Casos de Prueba. |
| **Eficiencia de Desempeño** | Comportamiento temporal y utilización de recursos. | Consultas indexadas por gym\_id mediante Prisma ORM y carga ligera de guías visuales embebidas sin streaming pesado. | Tiempo de respuesta de consulta de rutinas y check-in \< 2 segundos (RNF-07). |
| **Usabilidad** | Inteligibilidad, facilidad de aprendizaje y operabilidad. | Interfaces de alto contraste (RNF-04), creación de rutinas a partir de plantillas estándar y Modo Salón de acceso directo en 2 pasos (DNI $\rightarrow$ Rutina). | Tiempo de asignación de rutina por entrenador \< 2 minutos, ingreso en salón \< 10 segundos. |
| **Fiabilidad** | Madurez, disponibilidad y tolerancia a fallos. | Base de datos alojada en Supabase Cloud con respaldos diarios automáticos y validación de transacciones mediante webhooks idempotentes de Mercado Pago. | Disponibilidad del servicio \> 99 **%** (RNF-09) y 0 pagos duplicados o perdidos. |
| **Seguridad** | Confidencialidad, integridad y autenticidad. | Encriptación de contraseñas con Supabase Auth (JWT), control de acceso estricto por rol (RBAC), aislamiento multi-tenant y privacidad en Modo Salón (solo nombres visibles por 3 hs). | 0 accesos cruzados entre distintos gym\_id (CP-18) y bloqueo total sin credenciales (CP-04, CP-21). |
| **Mantenibilidad y Portabilidad** | Modularidad, capacidad de ser probado y adaptabilidad. | Arquitectura cliente-servidor desacoplada con TypeScript estricto; frontend web responsivo (RNF-05) y app móvil compatible con Android 10+ (RNF-06). | Código modularizado por capas (Rutas, Controladores, Servicios, Prisma) con tipado estático al 100 **%**. |

#### 

#### **2\. Tipos de Pruebas Aplicadas al Proyecto**

En consonancia con los atributos de calidad definidos, el plan de verificación y validación (materializado en la matriz CP-01 a CP-25) abarca cinco niveles de prueba:

* **Pruebas Funcionales (Caja Negra):** Verificación de flujos de negocio completos (alta de gimnasio, clonación de rutinas, cobro en efectivo y pagos con tarjeta Sandbox de Mercado Pago).  
* **Pruebas de Seguridad y Control de Acceso:** Validación de políticas de contraseñas fuertes, aislamiento multi-tenant entre gimnasios y bloqueo de salida en el Modo Salón.  
* **Pruebas de Usabilidad y Responsividad:** Comprobación de la correcta visualización en monitores de recepción, tablets de salón y dispositivos móviles Android.  
* **Pruebas de Integración e Interoperabilidad:** Validación de comunicación REST y Webhooks entre el backend Node.js y las APIs externas de Supabase, Mercado Pago y Brevo.  
* **Pruebas de Rendimiento:** Medición de tiempos de carga de rutinas y registro de asistencia en condiciones normales de red.

### **3.9 Proceso de desarrollo adoptado**

Para gestionar el ciclo de vida del desarrollo de manera controlada e incremental (alineado al modelo de calidad de proceso de **ISO/IEC 25000**), se seleccionó el marco ágil **Scrum** adaptado a un equipo unipersonal:

* **Justificación de la elección:** A diferencia del **Modelo Cascada** o el **Modelo Espiral** (costoso en gestión documental para un proyecto de alcance acotado), **Scrum** permite dividir el trabajo en iteraciones cortas (**Sprints**) con entregables funcionales verificables en cada etapa (Infraestructura $\rightarrow$ Core Multi-Tenant $\rightarrow$ Web y Modo Salón $\rightarrow$ Mobile $\rightarrow$ Pagos y Pruebas).  
* **Artefactos y Ceremonias Aplicadas:**  
  * **Product Backlog:** Priorización de historias de usuario y requerimientos funcionales (RF-W y RF-M).  
  * **Sprints Incrementales:** Ciclos cortos de desarrollo sincronizados con el Diagrama de Gantt y el Camino Crítico.  
  * **Revisión y Retrospectiva:** Validación continua de cada módulo contra los criterios de aceptación de los Casos de Prueba antes de avanzar al siguiente incremento.


GANTT y CAMINO CRÍTICO

