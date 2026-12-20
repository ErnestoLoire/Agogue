  
**ANÁLISIS DE SISTEMAS**  
PROPUESTA DE PROYECTO   
TRABAJO FINAL DE CARRERA

**AGOGUÉ**  
Ernesto Adrian Loire

# **Índice**

[1	INTRODUCCIÓN](#introducción)	  
[1.1	Objetivo del Documento](#objetivo-del-documento)	  
[1.2	Descripción del equipo](#descripción-del-equipo)	

[2	DESCRIPCIÓN DEL PROYECTO](#descripción-del-proyecto)	  
[2.1	Nombre](#nombre)	  
[2.2	Alcance](#alcance)	  
[2.3	Tecnología](#tecnología)	  
[2.4	Necesidades a satisfacer / Oportunidad a ofrecer](#necesidades-a-satisfacer-/-oportunidad-a-ofrecer)	  
[2.5	Beneficios esperados](#beneficios-esperados)	  
[2.6	Investigación de mercado](#investigación-de-mercado)

	  
	

1. # **INTRODUCCIÓN** {#introducción}

AGOGUÉ es una plataforma integral (Web y Mobile) diseñada para resolver los dos principales cuellos de botella operativos de los gimnasios independientes: la gestión manual de las rutinas de entrenamiento y el seguimiento administrativo de los cobros de membresías.

Actualmente, la dinámica tradicional depende de planillas en papel que se extravían, se deterioran o resultan difíciles de interpretar para el socio, lo que genera demoras en el salón y sobrecarga a los entrenadores con explicaciones repetitivas. Paralelamente, la falta de control automatizado sobre los vencimientos obliga al personal a realizar un seguimiento manual para reclamar pagos pendientes. AGOGUÉ digitaliza y conecta ambos frentes: brinda autonomía al socio desde su teléfono móvil para consultar y comprender su rutina paso a paso, mientras centraliza en la web la creación de planes y el control de cuotas para propietarios y entrenadores.

1. ## **Objetivo del Documento** {#objetivo-del-documento}

El presente documento tiene como finalidad definir el alcance, los límites, la arquitectura tecnológica y la viabilidad del proyecto AGOGUÉ, desarrollado en el marco del Seminario de Sistemas de la carrera Analista de Sistemas de la Escuela Da Vinci.

**Objetivos específicos:**

* Dar autonomía al socio en el salón de entrenamiento: Proveer una aplicación móvil donde el usuario visualice su rutina asignada con instrucciones claras de ejecución, evitando esperas innecesarias y desmotivación.  
    
* Optimizar el tiempo operativo de los entrenadores: Eliminar el uso de fichas físicas en papel mediante un entorno web ágil para diseñar, modificar y asignar rutinas personalizadas.  
    
* Automatizar el control y cobro de membresías: Centralizar el registro de pagos (efectivo y Mercado Pago) y el estado de vigencia de los socios para evitar demoras administrativas y facilitar el pago en término.

  2. ## **Descripción del equipo** {#descripción-del-equipo}

**Integrante:** Ernesto Adrian Loire

**Experiencia y conocimientos sobre la temática y la tecnología relacionada con el proyecto:**  
Experiencia creando Bases de datos y creando consultas a estas, maquetado de páginas web con HTML y CSS , armado aplicaciones de escritorio con Java y C\# ,también de aplicaciones móviles con en android studio con Java, estudiando para concentrar conocimientos en TypeScript,React ,React Native y NodeJs.

**Necesidades requeridas de capacitación:**  
Reforzar conocimientos  en TypeScript,React ,React Native y NodeJs.

2. # **DESCRIPCIÓN DEL PROYECTO** {#descripción-del-proyecto}

   1. ## **Nombre**  {#nombre}

Nombre del proyecto: “AGOGUÉ”

2. ## **Alcance**  {#alcance}

El alcance del proyecto AGOGUÉ abarca el desarrollo de una solución multiplataforma orientada a la gestión operativa de gimnasios independientes de musculación, conectando la administración del establecimiento con la experiencia diaria del socio en el salón de entrenamiento.  
El sistema se divide en dos canales complementarios con roles y responsabilidades bien definidos:

* **Plataforma Web (Administración y Gestión):** Destinada a Propietarios y Entrenadores. Centraliza la configuración del gimnasio, el alta de entrenadores, la administración de planes de membresía, el control de cobranzas y el diseño y asignación de rutinas personalizadas.  
* **Aplicación Móvil (Experiencia del Socio):** Destinada a los Socios (Clientes). Funciona como su herramienta de autonomía dentro y fuera del gimnasio, permitiéndoles buscar gimnasios por nombres, consultar el estado de su cuota, abonar membresías de forma digital y visualizar sus rutinas asignadas con guías de ejecución.  
* **Módulo Terminal Modo Salón:** El sistema incorpora una interfaz web optimizada para tablets o tótems ubicados dentro del salón de entrenamiento. Al ingresar su DNI, el socio registra su asistencia (salon\_sessions) y accede directamente a su rutina asignada. Al presionar "Volver", la pantalla principal de la terminal exhibe durante un lapso de 3 horas un listado de acceso rápido con los socios presentes en sala.Vencido ese plazo, el socio desaparece automáticamente de la lista manteniendo su registro histórico. A fin de resguardar la privacidad, el listado muestra únicamente el nombre del socio (sin exponer DNI, contacto ni estado financiero), permitiendo que cualquier usuario en sala toque su propio nombre para consultar su rutina de forma ágil durante su entrenamiento.  
* **Panel de Administración SaaS y Modelo de Negocio (RF-W10):** AGOGUÉ opera bajo un modelo B2B de suscripción mensual por gimnasio, que se activa automáticamente cuando el propietario registra su gimnasio en la plataforma.El rol SUPER\_ADMIN dispone de un panel exclusivo para supervisar los gimnasios registrados, habilitar o actualizar sus planes tras el pago de la suscripción, otorgar bonificaciones o extensiones del período de prueba y suspender cuentas morosas.. Por su parte, los cobros de cuotas de los socios se procesan mediante Checkout Pro de Mercado Pago utilizando el mp\_access\_token configurado por cada propietario, ingresando los fondos de forma directa en la cuenta del dueño del gimnasio sin intermediación financiera de la plataforma.

| Nombre de la funcionalidad | Descripción de la funcionalidad | Tipificación de la funcionalidad | Aplica a Web, Mobile o ambas |
| ----- | ----- | ----- | ----- |
| Autenticación y Control de Roles | Registro e inicio de sesión seguro mediante credenciales únicas. El sistema asigna permisos diferenciados según el usuario (Super\_Admin,Propietario, Entrenador o Socio). | Seguridad / Lógica de Negocio | Ambas |
| Creación y configuración del gimnasio  | Permite al propietario dar de alta su gimnasio, define su identidad visual (nombre, logo, color,ubicación) | ABM / Lógica de negocio | Web  |
| Gestión de pagos y membresías | Permite administrar las membresías de los socios, incluyendo su creación, modificación, asignación y seguimiento de vencimientos. Contempla el registro de pagos en efectivo o mediante Mercado Pago. Al vencer una membresía, el socio contará con un período de gracia y el propietario o el entrenador podrán decidir su suspensión si el pago continúa pendiente. Los socios podrán consultar el estado de sus membresías y realizar pagos digitales. | ABM / Lógica de negocio / Consulta | Web y Mobile  |
| Planificación de rutinas  | Permite a los entrenadores armar planes de entrenamiento personalizados seleccionando ejercicios del catálogo (con series, repeticiones y descansos), asignarlos a cada socio y también agregar ejercicios al catálogo. | Lógica de negocio/ABM | Web |
| Visualización y ejecución de rutinas | Permite a los socios consultar las rutinas que les fueron asignadas, visualizar los ejercicios y sus indicaciones (series, repeticiones y ejecución), y registrar la realización de sus entrenamientos. | Consulta/Lógica de negocio  | Mobile  |
| Registro de clientes | Permite a los usuarios registrarse en AGOGUÉ y vincularse a un gimnasio disponible en la plataforma y activar su membresía para acceder a sus funcionalidades como socios. | Alta / Lógica de negocio  | Mobile |
| Gestión de entrenadores | Permite al propietario incorporar entrenadores a su establecimiento y habilitarlos para registrar cobros en efectivo además de crear y asignar rutinas. | Alta / Modificación / Lógica de negocio | Web |
| Búsqueda de gimnasios | Permite a los socios buscar gimnasios registrados en AGOGUÉ mediante su nombre.  | Consulta / Lógica de negocio | Mobile |
|  |  |  |  |

## **Límites del Sistema**

Con el objetivo de garantizar una entrega funcional, estable y auditable para el Seminario de Sistemas, por el momento quedan fuera del alcance de esta versión inicial:

* Facturación electrónica fiscal (AFIP/ARCA): El procesamiento de pagos mediante Mercado Pago y el registro en efectivo tienen fines de gestión interna y control de vigencia de membresías, el sistema no emitirá facturas fiscales homologadas.  
    
* Control de acceso físico por hardware: No se contemplan integraciones con molinetes, lectores, códigos QR físicos para la apertura de puertas en el establecimiento.  
    
* Módulos médicos, nutricionales o métricas avanzadas: El sistema por el momento se enfoca exclusivamente en rutinas de entrenamiento físico, no incluye planes de alimentación, seguimiento clínico ni generación automática de rutinas mediante inteligencia artificial.  
    
* Alojamiento propio de videos pesados: Las guías visuales de los ejercicios se implementarán mediante enlaces embebidos externos o recursos gráficos ligeros optimizados, evitando el procesamiento de streaming de video en servidor propio.

  3. ## **Tecnología**  {#tecnología}

| Lenguaje de programación | Web /Aplicación de escritorio | HTML,CSS, TypeScript |
| :---- | :---- | :---- |
|  | **Aplicación mobile** | TypeScript |
| **Frameworks** |  | **Web:** React \+ Vite \+ Tailwind CSS **Mobile:** React Native **Backend:** Node.js \+ Express |
| **Base de datos** |  | PostgreSQL (alojada en Supabase) |
| **Sistema operativo** |  | Windows(entorno de desarrollo)/Web(multiplataforma),Android  |
| **API de autenticación** |  | SupaBase Auth |
| **Otras APIS** |  | Brevo API,API de Mercado Pago |
| **ORM** |  | Prisma ORM |
| **Hosting / Infraestructura** |  | Vercel (Frontend Web y API) y Supabase Cloud (Base de Datos) |


  

  4. ## **Necesidades a satisfacer / Oportunidad a ofrecer** {#necesidades-a-satisfacer-/-oportunidad-a-ofrecer}

En los gimnasios independientes y de musculación persisten procesos analógicos que afectan tanto la rentabilidad del negocio como la adherencia de los clientes:

* Pérdida de tiempo y desmotivación del socio: Las rutinas impresas o escritas en carpetas se rompen, se pierden o contienen abreviaturas técnicas que el alumno no comprende. Al no saber cómo ejecutar un ejercicio, el socio debe esperar a que el entrenador se desocupe, perdiendo ritmo de entrenamiento y motivación.  
    
* Sobrecarga operativa del entrenador: El personal dedica gran parte de su turno a buscar fichas físicas, reescribir rutinas y explicar repetidamente movimientos básicos, restando tiempo para corregir posturas o brindar atención personalizada de calidad.  
    
* Fricción en la cobranza y control de vencimientos: El seguimiento manual en planillas provoca olvidos en las fechas de vencimiento, obliga al personal a perseguir incómodamente a los socios para cobrar la cuota y dificulta conocer en tiempo real quién tiene su membresía al día.

AGOGUÉ aprovecha la universalidad de los teléfonos móviles en el gimnasio para convertir el celular del socio en su guía de entrenamiento y medio de pago, liberando al equipo del gimnasio de tareas repetitivas.

5. ## **Beneficios esperados** {#beneficios-esperados}

La implementación de AGOGUÉ genera una mejora sustancial en la administración de los gimnasios independientes y en la dinámica diaria dentro del salón de entrenamiento, optimizando los tiempos operativos tanto de los entrenadores como de los socios en comparación con la gestión manual tradicional.

La plataforma transforma la manera en que los gimnasios operan y se vinculan con sus clientes en tres niveles:

* Para los gimnasios (Propietarios): Mayor eficiencia administrativa y retención de clientes gracias a una gestión ordenada de las membresías y cobros, eliminando la necesidad de perseguir pagos manualmente y evitando la deserción provocada por tiempos muertos en el salón.  
    
* Para los entrenadores: Reducción drástica de tareas repetitivas (como reescribir fichas de papel o explicar continuamente ejercicios básicos), permitiéndoles destinar su tiempo a corregir posturas, diseñar rutinas personalizadas y brindar una atención de mayor calidad.  
    
* Para los socios (Usuarios finales): Mayor autonomía, motivación y seguridad al entrenar. Al contar con su rutina siempre disponible en el celular junto con guías visuales de ejecución —incluso fuera del horario de gimnasio—, el socio evita esperas innecesarias, comprende cómo realizar cada ejercicio correctamente y aprovecha mejor su tiempo de entrenamiento.

|  | Situación Actual (Sin AGOGUÉ) | Situación Post Implementación (Con AGOGUÉ) |
| :---- | :---- | :---- |
| **Soporte de Rutinas** | Fichas de papel en carpetas físicas que se deterioran, se traspapelan o se pierden. | Rutinas 100 % digitales disponibles en el celular del socio en todo momento, sin riesgo de pérdida. |
| **Experiencia del Socio** | Dependencia constante del entrenador para entender ejercicios, tiempos muertos y desmotivación. | Autonomía para consultar series, repeticiones y guías visuales de ejecución al instante. |
| **Trabajo del Entrenador** | Alta carga administrativa reescribiendo planillas y explicando ejercicios básicos de forma repetitiva. | Creación y asignación rápida de planes desde la Web, enfocando su tiempo en la supervisión técnica. |
| **Gestión de Cobranzas** | Control manual de vencimientos y necesidad de reclamar pagos personalmente a los socios. | Visibilidad clara del estado de cada membresía (Activa/Vencida) y pago ágil mediante Mercado Pago o registro rápido en efectivo. |

  6. ## **Investigación de mercado** {#investigación-de-mercado}

| Mercado |  |  |  |
| ----- | ----- | ----- | ----- |
| **Nombre de la aplicación del mercado** | **Funcionalidad de la aplicación presente en el mercado** | **Funcionalidad aplicación propuesta** | **Justificación de las diferencias entre las funcionalidades** |
| AppFit | Sistema integral de gestión administrativa orientado a centros deportivos multideportivos (reservas de clases grupales, control de molinetes, facturación y CRM complejo). | Gestión enfocada exclusivamente en rutinas personalizadas de musculación y control ágil de membresías y cobros para gimnasios independientes. | Los gimnasios de pesas tradicionales no requieren reservas de turnos por clase ni módulos complejos. AGOGUÉ ofrece una interfaz directa y una curva de aprendizaje mínima tanto para el dueño como para el entrenador. |
| Onfit | Aplicación móvil y portal exclusivo para los socios de esa cadena de gimnasios (permite ver sucursales de la marca, pagar cuotas internas y consultar rutinas prearmadas de la franquicia). | Plataforma abierta multi-gimnasio donde cualquier establecimiento independiente puede darse de alta, configurar su dirección, datos y gestionar sus propios socios y entrenadores. | A diferencia de OnFit, AGOGUÉ democratiza la tecnología para gimnasios de barrio o independientes, permitiendo al socio buscar y vincularse al gimnasio de su elección. |
| Planillas de Cálculo / Carpeta Física | Registro manual de pagos en cuadernos o Excel y entrega de rutinas escritas en fichas de papel archivadas en carpetas dentro del salón. | Digitalización unificada en la nube: app móvil para que el socio consulte su rutina y pague online, sincronizada con un panel web para el control administrativo. | Elimina el extravío y deterioro de fichas físicas, evita que el socio pierda tiempo esperando explicaciones del entrenador y automatiza el seguimiento de vencimientos.  |
| CrossHero | Plataforma de gestión orientada principalmente a boxes de CrossFit y entrenamiento funcional (WODs diarios, reservas de turnos por cupo y ranking competitivo). | Gestión centrada en musculación tradicional y planes personalizados por socio, con rutinas estándar clonables y terminal de acceso rápido en salón por DNI. | En un gimnasio de musculación los socios no reservan turnos por clase ni compiten por tiempos; necesitan seguimiento individual de series, repeticiones y cargas sin depender del celular. |
| Trainingym | Software empresarial integral para grandes cadenas de gimnasios (CRM comercial, encuestas de satisfacción, marketing automatizado y control de acceso biométrico). | Solución liviana, económica y directa enfocada en resolver los dos problemas operativos críticos del gimnasio de barrio: rutinas digitales y control de cuotas. | Las funcionalidades corporativas y el costo en dólares resultan excesivos para independientes, donde se prioriza simplicidad operativa y cobro directo vía Mercado Pago. |

